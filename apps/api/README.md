# Toolbox server

The Python server for the tools that need more power than a browser has:
**Compress PDF**, **OCR (Urdu and English)**, **PDF to Word** and **PDF to Excel** (Week 6), and
**Document Scanner**, **Auto-Redact**, **Document Type Detection**, **Noise Removal**, **Speech to Text**,
**Subtitles**, **Translate Subtitles** and **Text to Speech** (Week 7).

Files are handled in memory, or in a temporary folder that is removed straight away. Nothing is stored.
Limits: 10 MB, 20 pages and 15 minutes of sound per file; 5,000 characters for Text to Speech.

## Set up (once)

1. Install [Tesseract OCR](https://github.com/UB-Mannheim/tesseract/wiki) (on Windows:
   `winget install UB-Mannheim.TesseractOCR`). The server also finds it through `TESSERACT_CMD` or the PATH.
2. Create the Python environment and get the Urdu and English OCR models:

```bash
cd apps/api
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements-dev.txt   # macOS/Linux: .venv/bin/python
.venv/Scripts/python scripts/get_tessdata.py
.venv/Scripts/python scripts/get_models.py     # Whisper (about 480 MB); prints the translation model links
```

Translate Subtitles needs four Argos translation models. Their site refuses scripted downloads, so
open the links that `get_models.py` prints in a browser, save the files into `apps/api/models/downloads`,
and run `get_models.py` again to install them.

## Run

```bash
.venv/Scripts/python -m uvicorn app.main:app --port 8000
```

The website talks to `http://localhost:8000` (set `NEXT_PUBLIC_TOOLBOX_API` to change it). Interactive API
docs are at http://localhost:8000/docs. If the server is off, the tools say so before anyone uploads.

## Test

```bash
.venv/Scripts/python -m pytest
```

## How the tools work

| Tool | How |
| --- | --- |
| Compress PDF | PyMuPDF makes the pictures inside smaller in steps, from gentle to strong, and keeps the first result that fits the size you chose. Text and pages are untouched. |
| OCR | Tesseract with the `tessdata_best` Urdu and English models. Urdu is read page by page, and any line the page mode skips is read again on its own, which Tesseract handles much better for right-to-left text. |
| PDF to Word | pdf2docx rebuilds the layout; "Just the text" writes clean paragraphs with python-docx. |
| PDF to Excel | pdfplumber finds the tables; openpyxl writes them, with numbers stored as real numbers. |
| Document Scanner | OpenCV finds the paper's edges (the website lets you drag the corners), straightens it, evens out shadows, and saves colour, grey or black-and-white pages as one PDF. |
| Auto-Redact | Finds CNIC numbers, phone numbers, IBANs and emails (OCR for photos and scans). In text PDFs the text underneath is removed with true redaction, not just covered. |
| Document Type Detection | Reads the text (OCR if needed) and scores clear signs of a CNIC, passport, degree, transcript, invoice, fee challan, bank statement or CV. |
| Noise Removal | noisereduce lowers steady noise like fans and hum; PyAV reads any audio or video file. |
| Speech to Text, Subtitles | Whisper "small" (faster-whisper, int8 on the CPU) writes down Urdu and English, with timings for SRT subtitles. |
| Translate Subtitles | Argos models run with CTranslate2: Urdu and Arabic to and from English, other pairs through English. Timing is kept. |
| Text to Speech | Microsoft's neural voices through edge-tts (Urdu: Uzma and Asad). This sends the text to Microsoft and needs the internet. |

PyMuPDF is AGPL-licensed, which is fine for this open university project; a closed commercial version
would need a commercial PyMuPDF licence.
