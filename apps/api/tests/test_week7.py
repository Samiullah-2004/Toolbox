"""Week 7 tools: Document Scanner, Auto-Redact, Document Type Detection, Noise Removal, Speech to Text,
Subtitles, Translate Subtitles, Text to Speech. Test files are made here."""

import io
import os
import re
import wave
from functools import lru_cache

import numpy as np
import pymupdf
import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFont

os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
from app.main import app  # noqa: E402
from app.speech import speech_ready, translation_ready  # noqa: E402
from app.tools import ocr_ready  # noqa: E402

client = TestClient(app)
FONTS = "C:/Windows/Fonts"


def post(path: str, data: bytes, name: str, **fields):
    return client.post(path, files={"file": (name, data)}, data=fields)


def png(image: Image.Image) -> bytes:
    out = io.BytesIO()
    image.save(out, "PNG")
    return out.getvalue()


def paper_photo() -> bytes:
    """A white page lying at an angle on a dark wooden table, with a shadow across it, like a phone photo"""
    photo = Image.new("RGB", (1600, 1200), (70, 45, 30))
    draw = ImageDraw.Draw(photo)
    corners = [(380, 160), (1240, 230), (1180, 1080), (300, 1000)]
    draw.polygon(corners, fill=(235, 232, 225))
    font = ImageFont.truetype(f"{FONTS}/arial.ttf", 34)
    for i, line in enumerate(["ADMISSION FORM", "Name: Ayesha Khan", "Program: BS Computer Science"]):
        draw.text((460, 300 + i * 70), line, fill=(20, 20, 20), font=font)
    shadow = Image.new("L", photo.size, 0)
    ImageDraw.Draw(shadow).polygon([(700, 0), (1600, 0), (1600, 1200), (1100, 1200)], fill=60)
    photo = Image.composite(Image.new("RGB", photo.size, (0, 0, 0)), photo, shadow)
    return png(photo)


PRIVATE = ["CNIC: 35202-1234567-1", "Phone: 0300-1234567", "IBAN: PK36SCBL0000001123456702", "Email: ayesha.khan@example.com"]


def private_pdf() -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), "Admission form", fontsize=18)
    page.insert_text((72, 110), "Name: Ayesha Khan", fontsize=12)
    for i, line in enumerate(PRIVATE):
        page.insert_text((72, 140 + i * 24), line, fontsize=12)
    return doc.tobytes()


def private_image() -> bytes:
    image = Image.new("RGB", (1400, 420), "white")
    draw = ImageDraw.Draw(image)
    font = ImageFont.truetype(f"{FONTS}/arial.ttf", 48)
    draw.text((60, 60), "Name: Ayesha Khan", fill="black", font=font)
    draw.text((60, 160), "CNIC: 35202-1234567-1", fill="black", font=font)
    draw.text((60, 260), "Phone: 0300-1234567", fill="black", font=font)
    return png(image)


def text_pdf(lines: list[str]) -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    for i, line in enumerate(lines):
        page.insert_text((72, 72 + i * 24), line, fontsize=12)
    return doc.tobytes()


def as_wav(samples: np.ndarray, rate: int) -> bytes:
    out = io.BytesIO()
    with wave.open(out, "wb") as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(rate)
        file.writeframes((np.clip(samples, -1, 1) * 32767).astype(np.int16).tobytes())
    return out.getvalue()


def aligned(result: np.ndarray, clean: np.ndarray) -> np.ndarray:
    """The result lined up with the clean speech (MP3 adds a small delay at the start)"""
    n = min(result.size, clean.size) - 2000
    lag = max(range(0, 2000), key=lambda lag: float(np.dot(result[lag : lag + n], clean[:n])))
    return result[lag : lag + n]


def matched_error(result: np.ndarray, clean: np.ndarray) -> float:
    """How far the result is from the clean speech once the volume is matched: lower means cleaner"""
    part = aligned(result, clean)
    reference = clean[: part.size]
    scale = float(np.dot(part, reference) / np.dot(part, part))
    return float(np.sqrt(np.mean((scale * part - reference) ** 2)))


needs_ocr = pytest.mark.skipif(not ocr_ready(), reason="Tesseract is not set up")
needs_whisper = pytest.mark.skipif(not speech_ready(), reason="Whisper model is not downloaded")
needs_translation = pytest.mark.skipif(not translation_ready(), reason="translation models are not installed")


@lru_cache(maxsize=4)
def spoken(text: str, voice: str) -> bytes:
    """Real speech made with the Text to Speech tool (needs the internet)"""
    response = client.post("/speak", data={"text": text, "voice": voice, "speed": "1"})
    if response.status_code != 200:
        pytest.skip("the voice service can't be reached")
    return response.content


# ---------- Document Scanner ----------


def test_scanner_finds_the_paper():
    body = post("/scan/corners", paper_photo(), "photo.png").json()
    assert body["found"] is True
    expected = [(380, 160), (1240, 230), (1180, 1080), (300, 1000)]
    for (x, y), (ex, ey) in zip(body["corners"], expected):
        assert abs(x * 1600 - ex) < 25 and abs(y * 1200 - ey) < 25


@needs_ocr
def test_scanner_straightens_and_cleans():
    response = client.post("/scan", files=[("files", ("photo.png", paper_photo()))], data={"look": "bw"})
    assert response.status_code == 200 and response.headers["X-Pages"] == "1"
    page = pymupdf.open(stream=response.content, filetype="pdf")[0]
    pixmap = page.get_pixmap(dpi=150)
    image = Image.frombytes("RGB", (pixmap.width, pixmap.height), pixmap.samples).convert("L")
    pixels = np.array(image)
    # black and white: almost every pixel is paper white or ink black, and the table is gone
    assert np.mean((pixels > 30) & (pixels < 225)) < 0.05
    assert np.mean(pixels > 200) > 0.85
    from app.tools import ocr

    assert "ADMISSION FORM" in ocr(response.content, "english").text.upper()


def test_scanner_uses_adjusted_corners_and_many_photos():
    corners = '[[[0,0],[1,0],[1,1],[0,1]], null]'
    response = client.post("/scan", files=[("files", ("a.png", paper_photo())), ("files", ("b.png", paper_photo()))], data={"corners": corners, "look": "colour"})
    assert response.status_code == 200
    doc = pymupdf.open(stream=response.content, filetype="pdf")
    assert doc.page_count == 2
    # the first page kept the whole photo (4:3); the second was cropped to the paper, which is almost square
    assert abs(doc[0].rect.height / doc[0].rect.width - 0.75) < 0.01
    assert 0.9 < doc[1].rect.height / doc[1].rect.width < 1.05


@pytest.mark.parametrize("corners", ["[[1,2]]", "[[1,2,3,4]]", '[[[0,0],[1,0],[1,1],["a",1]]]', "[[[0,0],[1,0],[1,1],[true,1]]]", "not json"])
def test_scanner_bad_corners(corners):
    response = client.post("/scan", files=[("files", ("a.png", paper_photo()))], data={"corners": corners})
    assert response.status_code == 422 and "corners" in response.json()["detail"]


@pytest.mark.parametrize("corners", ["[[[0.5,0.5],[0.5,0.5],[0.5,0.5],[0.5,0.5]]]", "[[[0,0],[1,1],[1,0],[0,1]]]", "[[[0,0],[1,0],[1,0.01],[0,0.01]]]"])
def test_scanner_corners_together_or_crossed(corners):
    """Dragged into one spot, crossed over, or flattened onto a line: a clear message, not a crash"""
    response = client.post("/scan", files=[("files", ("a.png", paper_photo()))], data={"corners": corners})
    assert response.status_code == 422 and "Drag each one" in response.json()["detail"]


def test_scanner_too_many_photos():
    photo = png(Image.new("RGB", (40, 40), "white"))
    response = client.post("/scan", files=[("files", (f"{i}.png", photo)) for i in range(21)])
    assert response.status_code == 422 and "20" in response.json()["detail"]


# ---------- Auto-Redact ----------


def test_redact_finds_and_masks():
    items = post("/redact/find", private_pdf(), "form.pdf").json()["items"]
    assert sorted(item["kind"] for item in items) == ["cnic", "email", "iban", "phone"]
    cnic = next(item for item in items if item["kind"] == "cnic")
    assert cnic["text"] != "35202-1234567-1" and cnic["text"].startswith("3520") and "*" in cnic["text"]


def test_redact_removes_text_for_good():
    response = post("/redact", private_pdf(), "form.pdf", kinds="cnic,iban")
    assert response.status_code == 200 and response.headers["X-Hidden"] == "2"
    text = pymupdf.open(stream=response.content, filetype="pdf")[0].get_text()
    assert "35202-1234567-1" not in text and "PK36SCBL" not in text
    # what wasn't chosen is still there
    assert "0300-1234567" in text and "Ayesha Khan" in text


@needs_ocr
def test_redact_photo():
    response = post("/redact", private_image(), "cnic.png", kinds="cnic")
    assert response.status_code == 200 and response.headers["content-type"] == "image/png"
    from app.tools import ocr

    text = ocr(response.content, "english").text
    assert "35202" not in text and "0300" in text


@needs_ocr
def test_redact_finds_details_inside_a_picture_on_a_text_page():
    """A typed heading over a pasted photo of a CNIC: the number in the photo is found and wiped too"""
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 60), "Applicant documents", fontsize=16)
    page.insert_image(pymupdf.Rect(72, 90, 523, 225), stream=private_image())
    pdf = doc.tobytes()
    items = post("/redact/find", pdf, "documents.pdf").json()["items"]
    assert {"cnic", "phone"} <= {item["kind"] for item in items}
    response = post("/redact", pdf, "documents.pdf", kinds="cnic")
    assert response.status_code == 200
    out = pymupdf.open(stream=response.content, filetype="pdf")
    assert "Applicant documents" in out[0].get_text()
    from app.tools import ocr

    text = ocr(response.content, "english").text
    assert "35202" not in text and "0300" in text


def test_redact_nothing_chosen():
    assert post("/redact", private_pdf(), "form.pdf", kinds="").status_code == 422


# ---------- Document Type Detection ----------


@pytest.mark.parametrize(
    ("lines", "kind"),
    [
        (["ISLAMIC REPUBLIC OF PAKISTAN", "NATIONAL IDENTITY CARD", "Identity Number 35202-1234567-1"], "cnic"),
        (["University of the Punjab", "Official Transcript", "CGPA 3.62", "Credit Hours 132", "Semester 8"], "transcript"),
        (["INVOICE", "Bill To: Ali Traders", "Qty 4", "Subtotal 12,000", "Sales Tax 17%"], "invoice"),
        (["HBL Fee Challan", "Bank Copy", "Due Date: 15 November", "Fee: Rs 25,000"], "fee-challan"),
        (["Curriculum Vitae", "Education", "Work Experience", "Skills"], "cv"),
    ],
)
def test_detect_types(lines, kind):
    body = post("/detect", text_pdf(lines), "doc.pdf").json()
    assert body["type"] == kind and body["confidence"] in ("high", "medium") and body["next"] and body["reasons"]


def test_detect_not_sure():
    body = post("/detect", text_pdf(["Hello", "This is a note to myself"]), "doc.pdf").json()
    assert body["type"] == "unknown"


# ---------- Noise Removal ----------


def test_noise_removal_cleans_real_speech():
    from app.speech import decode

    clean = decode(spoken("Today we will learn about usability testing with real users.", "en-female"), 16000)
    noisy = clean + np.random.default_rng(1).normal(0, 0.05, clean.size).astype(np.float32)
    response = post("/noise", as_wav(noisy, 16000), "voice.wav", strength="medium")
    assert response.status_code == 200 and response.headers["content-type"] in ("audio/mpeg", "audio/wav")
    result = decode(response.content, 16000)
    # closer to the clean speech than the noisy recording was ...
    assert matched_error(result, clean) < 0.9 * matched_error(noisy, clean)
    # ... and just as loud: the voice isn't left quieter by the clean-up
    loudest = lambda samples: float(np.max(np.abs(samples)))  # noqa: E731
    assert loudest(result) > 0.8 * loudest(noisy)


def test_noise_not_audio():
    assert post("/noise", b"not sound at all", "a.mp3").status_code == 422


# ---------- Speech (Whisper) ----------

ENGLISH = "Today we will learn about usability testing with real users."
URDU = "آج ہم پاکستان کے بارے میں بات کریں گے"


@needs_whisper
def test_speech_to_text_english():
    body = post("/transcribe", spoken(ENGLISH, "en-female"), "talk.mp3", language="english", times="false").json()
    words = set(re.findall(r"[a-z]+", body["text"].lower()))
    assert {"usability", "testing", "users"} <= words and not body["text"].startswith("[")


@needs_whisper
def test_speech_to_text_urdu_finds_the_language():
    body = post("/transcribe", spoken(URDU, "ur-female"), "talk.mp3", language="auto").json()
    assert body["language"] == "ur" and "پاکستان" in body["text"] and body["text"].startswith("[00:")


@needs_whisper
def test_subtitles_srt():
    response = post("/subtitles", spoken(ENGLISH, "en-female"), "talk.mp3", language="english", length="short")
    text = response.content.decode()
    assert response.status_code == 200 and int(response.headers["X-Cues"]) >= 2
    assert re.match(r"1\n00:00:\d\d,\d{3} --> 00:00:\d\d,\d{3}\n", text)
    assert all(len(line) <= 32 for line in text.splitlines() if line and not re.match(r"^\d+$|-->", line))


# ---------- Translate Subtitles ----------

SUBTITLES = "1\n00:00:01,000 --> 00:00:03,500\nGood morning, class.\n\n2\n00:00:04,000 --> 00:00:06,000\nToday we will learn about computers.\n"


@needs_translation
def test_translate_english_to_urdu_keeps_timing():
    response = post("/translate-subtitles", SUBTITLES.encode(), "class.srt", target="urdu")
    text = response.content.decode()
    assert response.status_code == 200 and response.headers["X-From"] == "en"
    assert "00:00:01,000 --> 00:00:03,500" in text and "00:00:04,000 --> 00:00:06,000" in text
    assert re.search(r"[\u0600-\u06FF]", text)


def test_translate_same_language():
    if not translation_ready():
        pytest.skip("translation models are not installed")
    assert post("/translate-subtitles", SUBTITLES.encode(), "class.srt", target="english").status_code == 422


def test_reading_vtt_and_loose_srt_times():
    from app.speech import read_subtitles

    vtt = b"WEBVTT\n\n00:05.120 --> 00:07.900 align:start\nHello\nclass\n\n1:02:03.004 --> 1:02:04.000\nBye\n"
    assert read_subtitles(vtt) == [("00:00:05,120", "00:00:07,900", "Hello class"), ("01:02:03,004", "01:02:04,000", "Bye")]
    assert read_subtitles(b"1\r\n0:00:01,000 --> 0:00:03,000\r\nHi\r\n")[0][:2] == ("00:00:01,000", "00:00:03,000")


def test_translate_not_subtitles():
    assert post("/translate-subtitles", b"just some words", "a.srt", target="urdu").status_code == 422


# ---------- Text to Speech ----------


def test_speak_makes_mp3():
    audio = spoken("Assalam o Alaikum, welcome to Toolbox.", "en-male")
    assert audio[:3] == b"ID3" or audio[0] == 0xFF


def test_speak_limits():
    assert client.post("/speak", data={"text": "  ", "voice": "ur-female"}).status_code == 422
    assert client.post("/speak", data={"text": "x" * 5001, "voice": "ur-female"}).status_code == 422
    assert client.post("/speak", data={"text": "hello", "voice": "ur-female", "speed": "3"}).status_code == 422

