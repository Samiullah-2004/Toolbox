"""Week 7 document tools: Document Scanner, Auto-Redact and Document Type Detection."""

import io
import json
import re
from dataclasses import dataclass

import cv2
import numpy as np
import pymupdf
from PIL import Image

from app.files import ToolError, is_pdf, open_image, open_pdf
from app.tools import ocr_words

# ---------- Document Scanner ----------


def _to_cv(image: Image.Image) -> np.ndarray:
    return cv2.cvtColor(np.array(image.convert("RGB")), cv2.COLOR_RGB2BGR)


def _order(points: np.ndarray) -> np.ndarray:
    """Top-left, top-right, bottom-right, bottom-left"""
    s = points.sum(axis=1)
    d = np.diff(points, axis=1).ravel()
    return np.array([points[np.argmin(s)], points[np.argmin(d)], points[np.argmax(s)], points[np.argmax(d)]], dtype=np.float32)


def find_corners(data: bytes) -> dict:
    """Where the paper is in the photo, as fractions of the width and height (so the screen can show it)"""
    image = _to_cv(open_image(data))
    height, width = image.shape[:2]
    scale = 1000 / max(height, width)
    small = cv2.resize(image, (round(width * scale), round(height * scale))) if scale < 1 else image
    gray = cv2.GaussianBlur(cv2.cvtColor(small, cv2.COLOR_BGR2GRAY), (5, 5), 0)
    edges = cv2.dilate(cv2.Canny(gray, 50, 150), np.ones((3, 3), np.uint8), iterations=2)
    contours, _ = cv2.findContours(edges, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
    area = small.shape[0] * small.shape[1]
    for contour in sorted(contours, key=cv2.contourArea, reverse=True)[:8]:
        approx = cv2.approxPolyDP(contour, 0.02 * cv2.arcLength(contour, True), True)
        if len(approx) == 4 and cv2.contourArea(approx) > 0.2 * area:
            corners = _order(approx.reshape(4, 2).astype(np.float32))
            sh, sw = small.shape[:2]
            return {"found": True, "corners": [[float(x / sw), float(y / sh)] for x, y in corners]}
    # no clear paper edge: the whole photo, which the person can then adjust
    return {"found": False, "corners": [[0.02, 0.02], [0.98, 0.02], [0.98, 0.98], [0.02, 0.98]]}


def _straighten(image: np.ndarray, corners: list[list[float]]) -> np.ndarray:
    height, width = image.shape[:2]
    points = np.array([[x * width, y * height] for x, y in corners], dtype=np.float32)
    tl, tr, br, bl = points
    out_w = int(max(np.linalg.norm(tr - tl), np.linalg.norm(br - bl)))
    out_h = int(max(np.linalg.norm(bl - tl), np.linalg.norm(br - tr)))
    # corners dragged together, onto one line, or crossed over would make an empty or twisted page
    area = cv2.contourArea(points)
    if min(out_w, out_h) < 40 or area < 0.02 * width * height or not cv2.isContourConvex(points):
        raise ToolError("The corners are too close together or crossed over. Drag each one to a corner of the paper.")
    target = np.array([[0, 0], [out_w - 1, 0], [out_w - 1, out_h - 1], [0, out_h - 1]], dtype=np.float32)
    return cv2.warpPerspective(image, cv2.getPerspectiveTransform(points, target), (out_w, out_h))


def _clean(page: np.ndarray, look: str) -> np.ndarray:
    """Removes shadows and uneven light, then gives the look the person chose"""
    if look == "colour":
        # brighten the paper evenly, keep the colours (stamps, photos)
        lab = cv2.cvtColor(page, cv2.COLOR_BGR2LAB)
        light = lab[:, :, 0]
        background = cv2.medianBlur(cv2.dilate(light, np.ones((7, 7), np.uint8)), 31)
        lab[:, :, 0] = cv2.normalize(255 - cv2.absdiff(light, background), None, 0, 255, cv2.NORM_MINMAX)
        return cv2.cvtColor(lab, cv2.COLOR_LAB2BGR)
    gray = cv2.cvtColor(page, cv2.COLOR_BGR2GRAY)
    background = cv2.medianBlur(cv2.dilate(gray, np.ones((7, 7), np.uint8)), 31)
    flat = cv2.normalize(255 - cv2.absdiff(gray, background), None, 0, 255, cv2.NORM_MINMAX)
    if look == "grey":
        return flat
    return cv2.adaptiveThreshold(flat, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, 31, 12)


MAX_PHOTOS = 20


def check_photo_count(count: int) -> None:
    if count > MAX_PHOTOS:
        raise ToolError(f"Scan up to {MAX_PHOTOS} photos at a time.")


def scan(files: list[bytes], corners: list[list[list[float]] | None], look: str) -> bytes:
    if look not in ("colour", "grey", "bw"):
        raise ToolError("Choose colour, grey or black and white.")
    if not files:
        raise ToolError("Choose at least one photo.")
    check_photo_count(len(files))
    doc = pymupdf.open()
    for data, chosen in zip(files, corners):
        if is_pdf(data):
            raise ToolError("Document Scanner takes photos (JPG or PNG), not PDFs.")
        image = _to_cv(open_image(data))
        page = _clean(_straighten(image, chosen or find_corners(data)["corners"]), look)
        ok, encoded = cv2.imencode(".png" if look == "bw" else ".jpg", page, [] if look == "bw" else [cv2.IMWRITE_JPEG_QUALITY, 85])
        if not ok:
            raise ToolError("A photo couldn't be saved. Try another one.")
        height, width = page.shape[:2]
        # A4 width, the photo's own shape
        pdf_page = doc.new_page(width=595, height=595 * height / width)
        pdf_page.insert_image(pdf_page.rect, stream=encoded.tobytes())
    return doc.tobytes(garbage=3, deflate=True)


def parse_corners(raw: str | None, count: int) -> list[list[list[float]] | None]:
    """The corners the person adjusted on screen, one list per photo, or nothing to find them again"""
    if not raw:
        return [None] * count
    try:
        corners = json.loads(raw)
    except ValueError as error:
        raise ToolError("The corners couldn't be read. Try again.") from error

    def is_number(v) -> bool:
        return isinstance(v, (int, float)) and not isinstance(v, bool) and 0 <= v <= 1

    def is_quad(item) -> bool:
        return isinstance(item, list) and len(item) == 4 and all(isinstance(p, list) and len(p) == 2 and all(is_number(v) for v in p) for p in item)

    if not (isinstance(corners, list) and len(corners) == count and all(item is None or is_quad(item) for item in corners)):
        raise ToolError("The corners couldn't be read. Try again.")
    return corners


# ---------- Auto-Redact ----------

PATTERNS = {
    "cnic": re.compile(r"\b\d{5}-\d{7}-\d\b|\b\d{13}\b"),
    "phone": re.compile(r"(?<!\d)(?:\+92[- ]?|0092[- ]?|0)3\d{2}[- ]?\d{7}(?!\d)"),
    "iban": re.compile(r"\bPK\d{2} ?[A-Z]{4}(?: ?\d){16}\b"),
    "email": re.compile(r"\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b"),
}
LABELS = {"cnic": "CNIC number", "phone": "Phone number", "iban": "Bank account (IBAN)", "email": "Email address"}


@dataclass
class Found:
    kind: str
    text: str
    page: int
    boxes: list[tuple[float, float, float, float]]  # in page points (PDF) or pixels (image)


def _find_in_lines(lines: list[tuple[str, list[tuple[int, int, tuple]]]], page: int, kinds: set[str]) -> list[Found]:
    """lines: text, plus where each word starts and ends in it with its box"""
    found = []
    for text, words in lines:
        for kind in kinds:
            for match in PATTERNS[kind].finditer(text):
                boxes = [box for start, end, box in words if start < match.end() and end > match.start()]
                if boxes:
                    found.append(Found(kind, match.group(), page, boxes))
    return found


def _pdf_lines(page: pymupdf.Page):
    """Each line of a text PDF page, with its words' places"""
    lines: dict[tuple[int, int], list] = {}
    for x0, y0, x1, y1, word, block, line, _ in page.get_text("words"):
        lines.setdefault((block, line), []).append((word, (x0, y0, x1, y1)))
    for words in lines.values():
        text, spans = "", []
        for word, box in words:
            if text:
                text += " "
            spans.append((len(text), len(text) + len(word), box))
            text += word
        yield text, spans


def _image_lines(image: Image.Image):
    """Each line of a photo or scan (read with OCR), with its words' places in pixels"""
    lines: dict[tuple[int, int, int], list] = {}
    for word, box, key in ocr_words(image):
        lines.setdefault(key, []).append((word, box))
    for words in lines.values():
        text, spans = "", []
        for word, box in words:
            if text:
                text += " "
            spans.append((len(text), len(text) + len(word), box))
            text += word
        yield text, spans


def _page_image(page: pymupdf.Page) -> Image.Image:
    pixmap = page.get_pixmap(dpi=PAGE_DPI)
    return Image.frombytes("RGB", (pixmap.width, pixmap.height), pixmap.samples)


PAGE_DPI = 200


def _has_pictures(page: pymupdf.Page) -> bool:
    """Pictures big enough to hold readable details (a pasted CNIC photo, a scan under a typed heading)"""
    page_area = abs(page.rect)
    return any(abs(pymupdf.Rect(info["bbox"]) & page.rect) > 0.02 * page_area for info in page.get_image_info())


def _overlaps(box: tuple, others: list[Found]) -> bool:
    rect = pymupdf.Rect(box)
    return any(rect.intersects(pymupdf.Rect(other)) for item in others for other in item.boxes)


def find_private(data: bytes, kinds: set[str]) -> list[Found]:
    if is_pdf(data):
        doc = open_pdf(data)
        found = []
        for number, page in enumerate(doc, start=1):
            if not page.get_text().strip():
                found += _find_in_lines(list(_image_lines(_page_image(page))), number, kinds)
                continue
            in_text = _find_in_lines(list(_pdf_lines(page)), number, kinds)
            found += in_text
            if _has_pictures(page):
                # details inside the page's pictures, read with OCR; their boxes move from pixels to page points
                scale = 72 / PAGE_DPI
                for item in _find_in_lines(list(_image_lines(_page_image(page))), number, kinds):
                    item.boxes = [tuple(v * scale for v in box) for box in item.boxes]
                    if not any(_overlaps(box, in_text) for box in item.boxes):  # already found in the text
                        found.append(item)
        return found
    return _find_in_lines(list(_image_lines(open_image(data))), 1, kinds)


def redact(data: bytes, kinds: set[str]) -> tuple[bytes, str, int]:
    """Blacks out the chosen kinds of detail for good. Returns the file, its type and how many were hidden."""
    if not kinds or not kinds <= set(PATTERNS):
        raise ToolError("Choose at least one kind of detail to hide.")
    found = find_private(data, kinds)
    if is_pdf(data):
        doc = open_pdf(data)
        for number, page in enumerate(doc, start=1):
            mine = [item for item in found if item.page == number]
            if not mine:
                continue
            if page.get_text().strip():
                for item in mine:
                    for box in item.boxes:
                        page.add_redact_annot(pymupdf.Rect(box).irect, fill=(0, 0, 0))
                # removes the text underneath, not just covers it, so it can't be copied back out;
                # picture pixels under a box are wiped too, for details found inside pictures
                page.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_PIXELS)
            else:
                # a scanned page: black boxes drawn into the picture itself, then the page is rebuilt
                image = _page_image(page)
                pixels = np.array(image)
                for item in mine:
                    for x0, y0, x1, y1 in item.boxes:
                        pixels[max(0, int(y0) - 3) : int(y1) + 3, max(0, int(x0) - 3) : int(x1) + 3] = 0
                out = io.BytesIO()
                Image.fromarray(pixels).save(out, "PNG")
                rect = page.rect
                page.clean_contents()
                for xref in [img[0] for img in page.get_images()]:
                    page.delete_image(xref)
                page.add_redact_annot(rect, fill=(1, 1, 1))
                page.apply_redactions()
                page.insert_image(rect, stream=out.getvalue())
        return doc.tobytes(garbage=4, deflate=True), "application/pdf", len(found)
    image = open_image(data).convert("RGB")
    pixels = np.array(image)
    for item in found:
        for x0, y0, x1, y1 in item.boxes:
            pixels[max(0, int(y0) - 3) : int(y1) + 3, max(0, int(x0) - 3) : int(x1) + 3] = 0
    out = io.BytesIO()
    Image.fromarray(pixels).save(out, "PNG")
    return out.getvalue(), "image/png", len(found)


def mask(text: str) -> str:
    """Shows enough to recognise a detail without repeating it in full: 35202-*******-1"""
    keep = 2 if len(text) < 12 else 4
    return text[:keep] + "".join("*" if ch.isalnum() else ch for ch in text[keep:-2]) + text[-2:]


# ---------- Document Type Detection ----------

# Each type: words or patterns that point to it, with how strongly
SIGNS: dict[str, list[tuple[str, int]]] = {
    "cnic": [(r"national identity card", 5), (r"\b\d{5}-\d{7}-\d\b", 5), (r"islamic republic of pakistan", 2), (r"identity number", 3), (r"شناختی کارڈ", 5), (r"date of (?:issue|expiry)", 1)],
    "passport": [(r"\bpassport\b", 5), (r"P<PAK", 6), (r"nationality", 2), (r"place of birth", 2), (r"date of expiry", 1)],
    "degree": [(r"\bdegree\b", 4), (r"bachelor|master|doctor of", 3), (r"conferred|awarded", 3), (r"vice.?chancellor", 2), (r"\buniversity\b", 1)],
    "transcript": [(r"\btranscript\b", 5), (r"\bc?gpa\b", 4), (r"credit hours?", 3), (r"semester", 2), (r"grade", 1)],
    "fee-challan": [(r"challan", 5), (r"\bfee\b", 2), (r"due date", 3), (r"bank copy|student copy", 4), (r"voucher", 3)],
    "invoice": [(r"\binvoice\b", 5), (r"\bgst\b|sales tax|\bntn\b", 3), (r"subtotal|sub total", 3), (r"bill to", 3), (r"\bqty\b|quantity", 2)],
    "bank-statement": [(r"statement of account|account statement", 5), (r"opening balance|closing balance", 4), (r"\bIBAN\b", 2), (r"debit", 1), (r"credit", 1)],
    "cv": [(r"curriculum vitae|\bresume\b", 5), (r"work experience|experience", 2), (r"education", 2), (r"\bskills\b", 2), (r"references", 1)],
}
TYPES = {
    "cnic": ("CNIC", ["redact", "passport-photo"]),
    "passport": ("Passport", ["redact", "compress-pdf"]),
    "degree": ("Degree", ["compress-pdf", "merge-pdf"]),
    "transcript": ("Transcript", ["pdf-to-excel", "compress-pdf"]),
    "fee-challan": ("Fee challan", ["pdf-to-excel", "ocr"]),
    "invoice": ("Invoice", ["pdf-to-excel", "ocr"]),
    "bank-statement": ("Bank statement", ["pdf-to-excel", "redact"]),
    "cv": ("CV or resume", ["pdf-to-word", "compress-pdf"]),
}


def document_text(data: bytes) -> str:
    if is_pdf(data):
        doc = open_pdf(data)
        text = "\n".join(page.get_text() for page in doc)
        if text.strip():
            return text
        return "\n".join(" ".join(word for word, _, _ in ocr_words(_page_image(page), "urd+eng")) for page in doc)
    return " ".join(word for word, _, _ in ocr_words(open_image(data), "urd+eng"))


def detect(data: bytes) -> dict:
    text = document_text(data)
    if not text.strip():
        raise ToolError("No text could be read in this file, so its type can't be told. Try a clearer photo.")
    scores = {}
    reasons = {}
    for kind, signs in SIGNS.items():
        hits = [(pattern, weight) for pattern, weight in signs if re.search(pattern, text, re.IGNORECASE)]
        scores[kind] = sum(weight for _, weight in hits)
        reasons[kind] = [re.search(pattern, text, re.IGNORECASE).group() for pattern, _ in hits]
    best = max(scores, key=scores.get)
    ranked = sorted(scores.values(), reverse=True)
    if ranked[0] < 4:
        return {"type": "unknown", "label": "Not sure", "confidence": "low", "reasons": [], "next": ["ocr"]}
    # sure when the signs are strong and clearly ahead of the next type
    confidence = "high" if ranked[0] >= 8 and ranked[0] >= 2 * max(ranked[1], 1) else "medium"
    label, next_tools = TYPES[best]
    return {"type": best, "label": label, "confidence": confidence, "reasons": reasons[best][:4], "next": next_tools}
