"""The work behind each server tool. Each function takes the file's bytes and returns the result's bytes."""

import io
import os
import re
import shutil
import tempfile
from dataclasses import dataclass
from pathlib import Path

import pdfplumber
import pymupdf
import pytesseract
from docx import Document as WordDocument
from openpyxl import Workbook
from openpyxl.styles import Font
from PIL import Image

from app.files import ToolError, is_pdf, open_image, open_pdf

# ---------- Compress PDF ----------

# From gentle to strong: (largest picture resolution in DPI, JPEG quality). The first that fits wins,
# so the PDF loses only as much quality as it has to.
COMPRESSION_STEPS = [(200, 80), (150, 75), (150, 60), (120, 55), (100, 50), (85, 42), (72, 35)]


@dataclass
class Compressed:
    data: bytes
    fits: bool
    pages: int


def _compact(doc: pymupdf.Document) -> bytes:
    # drop unused objects and compress everything that can be compressed without losing anything
    return doc.tobytes(garbage=4, deflate=True, deflate_images=True, deflate_fonts=True, use_objstms=1, clean=True)


def compress_pdf(data: bytes, target_bytes: int) -> Compressed:
    doc = open_pdf(data)
    pages = doc.page_count
    smallest = _compact(doc)
    if len(smallest) <= target_bytes:
        return Compressed(smallest, True, pages)
    for dpi, quality in COMPRESSION_STEPS:
        attempt = open_pdf(data)
        attempt.rewrite_images(dpi_threshold=dpi + 10, dpi_target=dpi, quality=quality)
        result = _compact(attempt)
        if len(result) < len(smallest):
            smallest = result
        if len(result) <= target_bytes:
            return Compressed(result, True, pages)
    return Compressed(smallest, False, pages)


# ---------- OCR ----------

LANGUAGES = {"urdu": "urd", "english": "eng", "both": "urd+eng"}
TESSDATA = Path(__file__).resolve().parent.parent / "tessdata"


def _find_tesseract() -> str | None:
    """Tesseract from TESSERACT_CMD, the PATH, or its usual Windows folder"""
    for candidate in (os.environ.get("TESSERACT_CMD"), shutil.which("tesseract"), r"C:\Program Files\Tesseract-OCR\tesseract.exe"):
        if candidate and Path(candidate).exists():
            return candidate
    return None


def ocr_ready() -> bool:
    return _find_tesseract() is not None and all((TESSDATA / f"{code}.traineddata").exists() for code in ("urd", "eng"))


def _ink_bands(image: Image.Image, min_gap: int = 12) -> list[tuple[int, int]]:
    """Rows of the page that have ink on them, from top to bottom: roughly, the lines of text"""
    ink = image.point(lambda p: 255 if p < 128 else 0)
    width, height = ink.size
    pixels = ink.load()
    step = max(1, width // 400)
    bands, start, gap = [], None, 0
    for y in range(height):
        if any(pixels[x, y] for x in range(0, width, step)):
            start = y if start is None else start
            gap = 0
        elif start is not None:
            gap += 1
            if gap > min_gap:
                bands.append((start, y - gap))
                start, gap = None, 0
    if start is not None:
        bands.append((start, height))
    return [(a, b) for a, b in bands if b - a >= 8]


def _line_text(line: Image.Image, lang: str) -> str:
    """Reads one line on its own; kept only if Tesseract is fairly sure (so stamps and logos don't add noise)"""
    data = pytesseract.image_to_data(line, lang=lang, config="--psm 13", output_type=pytesseract.Output.DICT)
    words = [(word, float(conf)) for word, conf in zip(data["text"], data["conf"]) if word.strip() and float(conf) >= 0]
    if not words or sum(conf for _, conf in words) / len(words) < 60:
        return ""
    return " ".join(word for word, _ in words)


def _prepare_tesseract():
    command = _find_tesseract()
    if not command or not ocr_ready():
        raise ToolError("The text reader isn't set up on the server yet. Please try again later.", 503)
    pytesseract.pytesseract.tesseract_cmd = command
    # Tesseract finds the language files through TESSDATA_PREFIX (a quoted --tessdata-dir breaks on Windows)
    os.environ["TESSDATA_PREFIX"] = str(TESSDATA)


def _enlarged_gray(image: Image.Image) -> tuple[Image.Image, float]:
    """Grey and at least 1500 px wide, which helps Tesseract with small phone-photo text. Returns the scale used."""
    gray = image.convert("L")
    if gray.width >= 1500:
        return gray, 1.0
    scale = 1500 / gray.width
    return gray.resize((round(gray.width * scale), round(gray.height * scale)), Image.Resampling.LANCZOS), scale


def ocr_words(image: Image.Image, lang: str = "eng"):
    """Every word Tesseract reads, with its box in the original picture's pixels and its line"""
    _prepare_tesseract()
    gray, scale = _enlarged_gray(image)
    data = pytesseract.image_to_data(gray, lang=lang, config="--psm 3", output_type=pytesseract.Output.DICT)
    for i, word in enumerate(data["text"]):
        if word.strip():
            x, y, w, h = (data[key][i] / scale for key in ("left", "top", "width", "height"))
            yield word, (x, y, x + w, y + h), (data["block_num"][i], data["par_num"][i], data["line_num"][i])


def _read_image(image: Image.Image, language: str) -> str:
    _prepare_tesseract()
    gray, _ = _enlarged_gray(image)
    lang = LANGUAGES[language]

    # 1. The whole page at once, which keeps columns and paragraphs in order
    data = pytesseract.image_to_data(gray, lang=lang, config="--psm 3", output_type=pytesseract.Output.DICT)
    lines: dict[tuple[int, int, int], dict] = {}
    for i, word in enumerate(data["text"]):
        if not word.strip():
            continue
        key = (data["block_num"][i], data["par_num"][i], data["line_num"][i])
        top, bottom = data["top"][i], data["top"][i] + data["height"][i]
        line = lines.setdefault(key, {"top": top, "bottom": bottom, "words": []})
        line["top"], line["bottom"] = min(line["top"], top), max(line["bottom"], bottom)
        line["words"].append(word)
    found = [(line["top"], line["bottom"], " ".join(line["words"])) for line in lines.values()]

    # 2. Urdu: the page mode sometimes skips whole right-to-left lines. Read any line of ink it left empty
    #    on its own, which Tesseract handles much better.
    if "urd" in lang:
        for a, b in _ink_bands(gray)[:80]:
            if any(min(b, bottom) - max(a, top) > 0.4 * (b - a) for top, bottom, _ in found):
                continue
            box = gray.crop((0, a, gray.width, b)).point(lambda p: 255 if p < 128 else 0).getbbox()
            if not box:
                continue
            crop = gray.crop((max(0, box[0] - 20), max(0, a - 12), min(gray.width, box[2] + 20), min(gray.height, b + 12)))
            text = _line_text(crop, lang)
            if text:
                found.append((a, b, text))

    # top to bottom, keeping Tesseract's order for lines on the same row (columns)
    return "\n".join(text for _, _, text in sorted(found, key=lambda line: line[0])).strip()


@dataclass
class OcrResult:
    text: str
    pages: int


def ocr(data: bytes, language: str) -> OcrResult:
    if language not in LANGUAGES:
        raise ToolError("Choose Urdu, English or both.")
    if is_pdf(data):
        doc = open_pdf(data)
        texts = []
        for number, page in enumerate(doc, start=1):
            pixmap = page.get_pixmap(dpi=300)
            image = Image.frombytes("RGB" if pixmap.n < 4 else "RGBA", (pixmap.width, pixmap.height), pixmap.samples)
            texts.append((number, _read_image(image, language)))
        text = "\n\n".join(f"--- Page {n} ---\n{t}" if len(texts) > 1 else t for n, t in texts)
        return OcrResult(text, len(texts))
    return OcrResult(_read_image(open_image(data), language), 1)


# ---------- PDF to Word ----------


def pdf_to_word(data: bytes, keep_layout: bool) -> bytes:
    doc = open_pdf(data)
    if not any(page.get_text().strip() for page in doc):
        raise ToolError("This PDF is a scan with no text in it. Use OCR first to read the text.")
    if not keep_layout:
        # just the text, one paragraph per block, a page break between pages
        word = WordDocument()
        for number, page in enumerate(doc):
            if number:
                word.add_page_break()
            for block in page.get_text("blocks", sort=True):
                text = re.sub(r"\s*\n\s*", " ", block[4]).strip()
                if text:
                    word.add_paragraph(text)
        out = io.BytesIO()
        word.save(out)
        return out.getvalue()

    from pdf2docx import Converter

    with tempfile.TemporaryDirectory() as folder:
        source = Path(folder) / "in.pdf"
        target = Path(folder) / "out.docx"
        source.write_bytes(data)
        converter = Converter(str(source))
        try:
            converter.convert(str(target), multi_processing=False)
        finally:
            converter.close()
        return target.read_bytes()


# ---------- PDF tables to Excel ----------

NUMBER = re.compile(r"^-?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$")


def _cell(value: str | None):
    """Numbers become real numbers (so Excel can add them up); "1,250.50" too"""
    if value is None:
        return None
    text = " ".join(value.split())
    if NUMBER.match(text):
        number = float(text.replace(",", ""))
        return int(number) if number.is_integer() else number
    return text


@dataclass
class Tables:
    data: bytes
    count: int


def pdf_to_excel(data: bytes, one_sheet: bool) -> Tables:
    open_pdf(data)  # same checks as the other tools: readable, unlocked, not too long
    found: list[tuple[int, list[list[str | None]]]] = []
    with pdfplumber.open(io.BytesIO(data)) as pdf:
        for number, page in enumerate(pdf.pages, start=1):
            for table in page.extract_tables():
                rows = [row for row in table if any(cell and cell.strip() for cell in row)]
                if len(rows) >= 2:
                    found.append((number, rows))
    if not found:
        raise ToolError("No tables were found in this PDF. Tables need lines or clear columns to be found.")

    book = Workbook()
    bold = Font(bold=True)
    if one_sheet:
        sheet = book.active
        sheet.title = "Tables"
        for index, (page, rows) in enumerate(found, start=1):
            if sheet.max_row > 1:
                sheet.append([])
            sheet.append([f"Table {index} (page {page})"])
            sheet.cell(sheet.max_row, 1).font = bold
            for r, row in enumerate(rows):
                sheet.append([_cell(cell) for cell in row])
                if r == 0:
                    for cell in sheet[sheet.max_row]:
                        cell.font = bold
    else:
        book.remove(book.active)
        for index, (page, rows) in enumerate(found, start=1):
            sheet = book.create_sheet(f"Table {index} (p{page})")
            for r, row in enumerate(rows):
                sheet.append([_cell(cell) for cell in row])
                if r == 0:
                    for cell in sheet[1]:
                        cell.font = bold
    out = io.BytesIO()
    book.save(out)
    return Tables(out.getvalue(), len(found))
