"""Protection against harmful or careless requests: security headers, upload limits checked before any
upload is read, and files built to use up memory (a small file describing a gigantic picture or page)."""

import io

import pymupdf
from fastapi.testclient import TestClient
from PIL import Image

from app.main import app

client = TestClient(app)


def png(image: Image.Image) -> bytes:
    out = io.BytesIO()
    image.save(out, "PNG")
    return out.getvalue()


# ---------- Security headers ----------


def test_every_answer_has_security_headers():
    for response in (client.get("/health"), client.get("/share/nothing-here-at-all"), client.post("/detect", files={"file": ("a.txt", b"hi")})):
        assert response.headers["x-content-type-options"] == "nosniff"
        assert response.headers["x-frame-options"] == "DENY"
        assert response.headers["referrer-policy"] == "no-referrer"
        assert "sandbox" in response.headers["content-security-policy"]
        assert "frame-ancestors 'none'" in response.headers["content-security-policy"]


def test_a_shared_web_page_cannot_run_on_the_server():
    """Someone shares an .html file with a script: it downloads, and even if opened it runs nothing"""
    page = b"<html><script>alert(document.cookie)</script></html>"
    made = client.post("/share", files={"file": ("trap.html", page, "text/html")}).json()
    response = client.get(f"/share/{made['id']}/file")
    assert response.content == page
    assert response.headers["content-disposition"].startswith("attachment")
    assert response.headers["x-content-type-options"] == "nosniff"
    assert "sandbox" in response.headers["content-security-policy"]


def test_the_website_can_still_read_refusals():
    """Answers from the protection layer still carry CORS headers, so the website can show the message"""
    response = client.post(
        "/ocr",
        content=b"x" * (12 * 1024 * 1024),
        headers={"origin": "http://localhost:3100", "content-type": "multipart/form-data; boundary=x"},
    )
    assert response.status_code == 413
    assert response.headers["access-control-allow-origin"] == "http://localhost:3100"


def test_errors_never_show_internal_details():
    response = client.post("/compress-pdf", files={"file": ("a.pdf", b"%PDF-1.4 broken")}, data={"target_mb": "1"})
    body = response.json()
    assert response.status_code == 422 and set(body) == {"detail"}
    assert "Traceback" not in body["detail"] and "pymupdf" not in body["detail"].lower()


# ---------- Upload limits, checked before anything is read ----------


def test_too_big_is_refused_before_reading():
    response = client.post("/ocr", content=b"x" * (12 * 1024 * 1024), headers={"content-type": "multipart/form-data; boundary=x"})
    assert response.status_code == 413 and "under 10 MB" in response.json()["detail"]


def test_upload_without_a_size_is_refused():
    """Hand-made requests that stream without saying their size could otherwise fill the disk"""

    def stream():
        yield b"--x\r\n"
        yield b'Content-Disposition: form-data; name="file"; filename="a.pdf"\r\n\r\n%PDF\r\n--x--\r\n'

    response = client.post("/ocr", content=stream(), headers={"content-type": "multipart/form-data; boundary=x"})
    assert response.status_code == 411


def test_the_scanner_may_send_several_photos():
    """Its limit is 20 photos, so 12 MB in total is fine (it fails later only because these aren't photos)"""
    files = [("files", (f"{i}.png", b"\x89PNG" + b"x" * (6 * 1024 * 1024))) for i in range(2)]
    response = client.post("/scan", files=files)
    assert response.status_code == 422 and "under 10 MB" not in response.json()["detail"]


# ---------- Files built to use up memory ----------


def test_a_gigantic_picture_in_a_small_file_is_refused():
    bomb = png(Image.new("1", (10_000, 10_000)))  # 100 megapixels, only a few KB as a file
    assert len(bomb) < 100_000
    response = client.post("/ocr", files={"file": ("bomb.png", bomb)}, data={"language": "english"})
    assert response.status_code == 413 and "10000 x 10000" in response.json()["detail"]


def test_a_gigantic_pdf_page_is_refused():
    doc = pymupdf.open()
    doc.new_page(width=3000, height=3000)  # about 1 x 1 metre
    response = client.post("/ocr", files={"file": ("poster.pdf", doc.tobytes())}, data={"language": "english"})
    assert response.status_code == 422 and "up to A2" in response.json()["detail"]


def test_the_page_limit_keeps_rendering_under_the_picture_limit():
    """A page just under the limit, drawn at the highest resolution used (OCR, 300 dpi), stays under 60 megapixels"""
    from app.files import HIGHEST_DPI, MAX_PAGE_AREA, MAX_PIXELS

    assert MAX_PAGE_AREA * (HIGHEST_DPI / 72) ** 2 <= MAX_PIXELS + 1
    doc = pymupdf.open()
    doc.new_page(width=1684, height=2600)  # 4.4 million square points: about 76 megapixels at 300 dpi
    response = client.post("/ocr", files={"file": ("big.pdf", doc.tobytes())}, data={"language": "english"})
    assert response.status_code == 422


def test_a_pdf_with_a_broken_page_gets_the_damaged_message(monkeypatch):
    import app.files as files

    real_open = files.pymupdf.open

    class BrokenPages:
        def __init__(self, doc):
            self.doc = doc

        def __getattr__(self, name):
            return getattr(self.doc, name)

        def __getitem__(self, index):
            raise RuntimeError("cannot load page")

    monkeypatch.setattr(files.pymupdf, "open", lambda *a, **k: BrokenPages(real_open(*a, **k)))
    doc = real_open()
    doc.new_page()
    response = client.post("/ocr", files={"file": ("broken.pdf", doc.tobytes())}, data={"language": "english"})
    assert response.status_code == 422 and "damaged" in response.json()["detail"]


def test_ordinary_phone_photos_and_pages_still_work():
    from app.files import open_image, open_pdf

    photo = Image.new("RGB", (4000, 3000), "white")  # 12 megapixels
    out = io.BytesIO()
    photo.save(out, "JPEG")
    assert open_image(out.getvalue()).size == (4000, 3000)
    doc = pymupdf.open()
    doc.new_page(width=1191, height=1684)  # A2
    assert open_pdf(doc.tobytes()).page_count == 1
