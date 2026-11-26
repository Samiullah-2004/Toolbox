# Toolbox server

The Python server for the tools that need more power than a browser has:
**Compress PDF**, **OCR (Urdu and English)**, **PDF to Word** and **PDF to Excel** (Week 6).

Files are handled in memory, or in a temporary folder that is removed straight away. Nothing is stored.
Limits: 10 MB and 20 pages per file.

## Set up (once)

1. Install [Tesseract OCR](https://github.com/UB-Mannheim/tesseract/wiki) (on Windows:
   `winget install UB-Mannheim.TesseractOCR`). The server also finds it through `TESSERACT_CMD` or the PATH.
2. Create the Python environment and get the Urdu and English OCR models:

```bash
cd apps/api
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements-dev.txt   # macOS/Linux: .venv/bin/python
.venv/Scripts/python scripts/get_tessdata.py
```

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

PyMuPDF is AGPL-licensed, which is fine for this open university project; a closed commercial version
would need a commercial PyMuPDF licence.
