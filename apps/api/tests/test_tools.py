"""Tests for the server tools, with files made here: a photo-heavy PDF, a marks table, English and Urdu text."""

import io
import os
import random

import pymupdf
import pytest
from docx import Document
from fastapi.testclient import TestClient
from openpyxl import load_workbook
from PIL import Image, ImageDraw, ImageFont

from app.main import app
from app.tools import ocr_ready

client = TestClient(app)
FONTS = "C:/Windows/Fonts"


def pdf_bytes(doc: pymupdf.Document) -> bytes:
    data = doc.tobytes()
    doc.close()
    return data


def photo_pdf(pages: int = 3) -> bytes:
    """Pages with big noisy photos, like a scanned form saved by a phone: about 3 MB"""
    doc = pymupdf.open()
    rng = random.Random(1)
    for _ in range(pages):
        image = Image.effect_noise((1700, 2200), 60).convert("RGB")
        draw = ImageDraw.Draw(image)
        for _ in range(30):
            x, y = rng.randrange(1700), rng.randrange(2200)
            draw.rectangle([x, y, x + 200, y + 120], fill=tuple(rng.randrange(256) for _ in range(3)))
        out = io.BytesIO()
        image.save(out, "JPEG", quality=95)
        page = doc.new_page(width=595, height=842)
        page.insert_image(page.rect, stream=out.getvalue())
    return pdf_bytes(doc)


def text_pdf(pages: int = 1) -> bytes:
    doc = pymupdf.open()
    for n in range(pages):
        page = doc.new_page()
        page.insert_text((72, 72), f"Assignment page {n + 1}", fontsize=20)
        page.insert_text((72, 110), "Human-Computer Interaction is about people.", fontsize=12)
    return pdf_bytes(doc)


def table_pdf() -> bytes:
    """A marks sheet with ruled lines, the way most university PDFs are made"""
    rows = [["Roll no.", "Name", "Marks", "Fee (Rs)"], ["041", "Ali", "67", "25,000"], ["042", "Ayesha", "74", "25,000"], ["043", "Hamza", "61.5", "1,250.50"]]
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 60), "Semester results", fontsize=16)
    x0, y0, w, h = 72, 80, 110, 24
    for r, row in enumerate(rows):
        for c, value in enumerate(row):
            rect = pymupdf.Rect(x0 + c * w, y0 + r * h, x0 + (c + 1) * w, y0 + (r + 1) * h)
            page.draw_rect(rect, color=(0, 0, 0), width=0.8)
            page.insert_text((rect.x0 + 5, rect.y1 - 8), value, fontsize=11)
    return pdf_bytes(doc)


def english_image() -> bytes:
    image = Image.new("RGB", (1400, 500), "white")
    draw = ImageDraw.Draw(image)
    font = ImageFont.truetype(f"{FONTS}/arial.ttf", 64)
    draw.text((60, 80), "FEE CHALLAN", fill="black", font=font)
    draw.text((60, 220), "Total amount 25000", fill="black", font=font)
    out = io.BytesIO()
    image.save(out, "PNG")
    return out.getvalue()


URDU_LINES = ["پاکستان ایک خوبصورت ملک ہے", "طالب علم کا نام محمد علی", "یہ ایک اچھی کتاب ہے", "کل رقم پچیس ہزار روپے"]


def urdu_pdf(font: str = "arial.ttf") -> bytes:
    """Typed Urdu, like a printed form (PyMuPDF joins the letters properly)"""
    doc = pymupdf.open()
    page = doc.new_page()
    css = f'@font-face {{font-family: urdu; src: url("{FONTS}/{font}");}} * {{font-family: urdu; font-size: 22px;}}'
    page.insert_htmlbox(pymupdf.Rect(60, 60, 540, 600), "".join(f'<p dir="rtl">{line}</p>' for line in URDU_LINES), css=css)
    return pdf_bytes(doc)


def post(path: str, data: bytes, name: str, **fields):
    return client.post(path, files={"file": (name, data)}, data=fields)


# ---------- health ----------


def test_health():
    body = client.get("/health").json()
    assert body["ok"] and body["max_mb"] == 10 and body["max_pages"] == 20


# ---------- Compress PDF ----------


def test_compress_to_target():
    original = photo_pdf()
    assert len(original) > 2 * 1024 * 1024
    response = post("/compress-pdf", original, "form.pdf", target_mb="1")
    assert response.status_code == 200
    assert len(response.content) <= 1024 * 1024
    assert response.headers["X-Fits"] == "1" and response.headers["X-Pages"] == "3"
    assert pymupdf.open(stream=response.content, filetype="pdf").page_count == 3


def test_compress_impossible_target_gives_smallest():
    original = photo_pdf(1)
    response = post("/compress-pdf", original, "form.pdf", target_mb="0.1")
    assert response.status_code == 200 and response.headers["X-Fits"] == "0"
    assert len(response.content) < len(original) / 3


def test_compress_bad_target():
    assert post("/compress-pdf", text_pdf(), "a.pdf", target_mb="0").status_code == 422


# ---------- OCR ----------

needs_ocr = pytest.mark.skipif(not ocr_ready(), reason="Tesseract or its language files are not installed")


@needs_ocr
def test_ocr_english_image():
    response = post("/ocr", english_image(), "challan.png", language="english")
    assert response.status_code == 200
    text = response.json()["text"].upper()
    assert "FEE CHALLAN" in text and "25000" in text


@needs_ocr
def test_ocr_urdu_reads_every_line():
    # Tesseract's page mode drops some right-to-left lines; each must come back, in order
    response = post("/ocr", urdu_pdf(), "urdu.pdf", language="urdu")
    assert response.status_code == 200 and response.json()["pages"] == 1
    assert response.json()["text"].split("\n") == URDU_LINES


@needs_ocr
def test_ocr_urdu_nastaliq():
    # calligraphic Nastaliq is harder; most words should still be right
    text = post("/ocr", urdu_pdf("UrdType.ttf"), "urdu.pdf", language="urdu").json()["text"]
    words = " ".join(URDU_LINES).split()
    assert sum(word in text for word in words) >= len(words) * 0.6, text


# ---------- PDF to Word ----------


def test_pdf_to_word_keep_layout():
    response = post("/pdf-to-word", text_pdf(2), "a.pdf", layout="keep")
    assert response.status_code == 200
    text = "\n".join(p.text for p in Document(io.BytesIO(response.content)).paragraphs)
    assert "Assignment page 1" in text and "Assignment page 2" in text


def test_pdf_to_word_text_only():
    response = post("/pdf-to-word", text_pdf(1), "a.pdf", layout="text")
    paragraphs = [p.text for p in Document(io.BytesIO(response.content)).paragraphs if p.text]
    assert paragraphs[:2] == ["Assignment page 1", "Human-Computer Interaction is about people."]


def test_pdf_to_word_scan_explains():
    response = post("/pdf-to-word", photo_pdf(1), "scan.pdf")
    assert response.status_code == 422 and "OCR" in response.json()["detail"]


# ---------- PDF to Excel ----------


def test_pdf_to_excel_numbers_are_numbers():
    response = post("/pdf-to-excel", table_pdf(), "marks.pdf", sheets="each")
    assert response.status_code == 200 and response.headers["X-Tables"] == "1"
    sheet = load_workbook(io.BytesIO(response.content)).active
    assert [c.value for c in sheet[1]] == ["Roll no.", "Name", "Marks", "Fee (Rs)"]
    assert sheet["C2"].value == 67 and sheet["D2"].value == 25000 and sheet["D4"].value == 1250.5 and sheet["C4"].value == 61.5
    assert sheet["A2"].value == 41  # roll numbers read as numbers too


def test_pdf_to_excel_no_tables():
    response = post("/pdf-to-excel", text_pdf(), "a.pdf")
    assert response.status_code == 422 and "No tables" in response.json()["detail"]


# ---------- problems with the file ----------


def test_not_a_pdf():
    response = post("/compress-pdf", b"hello", "a.pdf", target_mb="1")
    assert response.status_code == 422 and "isn't a PDF" in response.json()["detail"]


def test_damaged_pdf():
    response = post("/pdf-to-word", b"%PDF-1.7 broken", "a.pdf")
    assert response.status_code == 422 and "damaged" in response.json()["detail"]


def test_password_pdf():
    doc = pymupdf.open(stream=text_pdf(), filetype="pdf")
    locked = doc.tobytes(encryption=pymupdf.PDF_ENCRYPT_AES_256, user_pw="secret", owner_pw="owner")
    response = post("/pdf-to-word", locked, "a.pdf")
    assert response.status_code == 422 and "password" in response.json()["detail"]


def test_too_many_pages():
    response = post("/pdf-to-word", text_pdf(21), "long.pdf")
    assert response.status_code == 422 and "21 pages" in response.json()["detail"]


def test_too_big():
    response = post("/compress-pdf", b"%PDF" + os.urandom(11 * 1024 * 1024), "big.pdf", target_mb="1")
    assert response.status_code == 413 and "10 MB" in response.json()["detail"]


def test_empty_file():
    assert post("/ocr", b"", "a.png").status_code == 422


def test_wrong_option():
    assert post("/ocr", english_image(), "a.png", language="french").status_code == 422


def test_cors_lets_the_website_read_counts():
    response = client.options("/pdf-to-excel", headers={"Origin": "http://localhost:3000", "Access-Control-Request-Method": "POST"})
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"
