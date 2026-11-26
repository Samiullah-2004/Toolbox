"""Downloads the OCR language files (Urdu and English) into apps/api/tessdata.

They come from Tesseract's official "tessdata_best" set, pinned to release 4.1.0, and are not kept in git.
Run once after installing:  .venv/Scripts/python scripts/get_tessdata.py
"""

import urllib.request
from pathlib import Path

RELEASE = "https://github.com/tesseract-ocr/tessdata_best/raw/4.1.0"
LANGUAGES = ["urd", "eng"]

folder = Path(__file__).resolve().parent.parent / "tessdata"
folder.mkdir(exist_ok=True)

for language in LANGUAGES:
    target = folder / f"{language}.traineddata"
    if target.exists() and target.stat().st_size > 1_000_000:
        print(f"{target.name} is already here")
        continue
    print(f"Downloading {target.name} ...")
    with urllib.request.urlopen(f"{RELEASE}/{language}.traineddata", timeout=120) as response:
        target.write_bytes(response.read())
    print(f"  {target.stat().st_size // 1024} KB")
