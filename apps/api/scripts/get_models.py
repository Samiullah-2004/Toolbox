"""Gets the speech and translation models into apps/api/models (not kept in git).

- Whisper "small" (multilingual, MIT licence) for Speech to Text and Subtitles, from Systran's
  faster-whisper conversion on Hugging Face (about 480 MB). Downloaded by this script.
- Argos Translate models (CC BY 4.0) for Translate Subtitles: Urdu <-> English and Arabic <-> English.
  Their host (argos-net.com) refuses scripted downloads, so download the four .argosmodel files in a
  browser (the script prints the links) and put them in apps/api/models/downloads; the script installs
  them from there.

Run:  .venv/Scripts/python scripts/get_models.py
"""

import json
import shutil
import urllib.request
import zipfile
from pathlib import Path

MODELS = Path(__file__).resolve().parent.parent / "models"
DOWNLOADS = MODELS / "downloads"
ARGOS_INDEX = "https://raw.githubusercontent.com/argosopentech/argospm-index/main/index.json"
PAIRS = ["en_ur", "ur_en", "en_ar", "ar_en"]


def whisper():
    target = MODELS / "whisper-small"
    if (target / "model.bin").exists():
        print("Whisper small is already here")
        return
    from faster_whisper import download_model

    print("Downloading Whisper small (about 480 MB) ...")
    download_model("small", output_dir=str(target))
    print("  done")


def install_argos(pair: str, archive_path: Path):
    target = MODELS / "argos" / pair
    with zipfile.ZipFile(archive_path) as archive:
        # an .argosmodel is a zip with one folder holding model/ and sentencepiece.model
        root = archive.namelist()[0].split("/")[0]
        temporary = MODELS / "argos" / f"{pair}.tmp"
        shutil.rmtree(temporary, ignore_errors=True)
        archive.extractall(temporary)
    shutil.rmtree(target, ignore_errors=True)
    (temporary / root).rename(target)
    shutil.rmtree(temporary, ignore_errors=True)
    print(f"Installed translation model {pair}")


def argos():
    missing = []
    for pair in PAIRS:
        if (MODELS / "argos" / pair / "model").exists():
            print(f"Translation model {pair} is already here")
            continue
        downloaded = list(DOWNLOADS.glob(f"translate-{pair}-*.argosmodel"))
        if downloaded:
            install_argos(pair, downloaded[0])
        else:
            missing.append(pair)
    if missing:
        index = json.load(urllib.request.urlopen(ARGOS_INDEX, timeout=60))
        print(f"\nTo set up Translate Subtitles, download these in your browser into {DOWNLOADS}:")
        for pair in missing:
            source, dest = pair.split("_")
            package = next(p for p in index if p["from_code"] == source and p["to_code"] == dest)
            print(f"  {package['links'][0]}")
        print("then run this script again.")


if __name__ == "__main__":
    DOWNLOADS.mkdir(parents=True, exist_ok=True)
    whisper()
    argos()
