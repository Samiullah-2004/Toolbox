"""The Toolbox server: the tools that need more power than a browser has.

Files are handled in memory (or a temporary folder that is removed at once) and are never stored,
except a Temporary Share Link's file, which is kept until the time the person chose (store.py).
Run it with:  .venv/Scripts/uvicorn app.main:app --port 8000 --no-proxy-headers
"""

import asyncio
import os
import time
from urllib.parse import quote

# numpy (used by pdf2docx) reserves memory for every CPU thread, which can fail on small servers;
# its work here is light, so one thread is plenty. Must be set before numpy loads.
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")

from typing import Literal  # noqa: E402

from fastapi import Depends, FastAPI, File, Form, Request, UploadFile  # noqa: E402
from fastapi.concurrency import run_in_threadpool  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from fastapi.responses import JSONResponse, Response  # noqa: E402

from app.files import MAX_BYTES, MAX_PAGES, ToolError, read_upload  # noqa: E402
from app import documents, speech, store, tools  # noqa: E402
from app.guard import SecurityHeaders, UploadLimit  # noqa: E402

app = FastAPI(title="Toolbox server", version="0.8.0", docs_url="/docs")

# Added before CORS so they sit inside it: their answers still carry CORS headers, so the website can
# read the message ("That upload is too big") instead of seeing a blocked request.
FORM_ROOM = 1024 * 1024  # the form's own text and settings, around the file


def _upload_limit(path: str) -> tuple[int, str]:
    mb = MAX_BYTES // (1024 * 1024)
    if path == "/scan":
        return documents.MAX_PHOTOS * MAX_BYTES + FORM_ROOM, f"Scan up to {documents.MAX_PHOTOS} photos at a time, each under {mb} MB."
    return MAX_BYTES + FORM_ROOM, f"Files for server tools must be under {mb} MB. Try Compress PDF or Compress Image first."


app.add_middleware(UploadLimit, limit_for=_upload_limit)
app.add_middleware(SecurityHeaders)

# The website may run on these addresses; more can be added with TOOLBOX_ORIGINS="https://a,https://b"
origins = ["http://localhost:3000", "http://localhost:3100", "http://127.0.0.1:3000", "http://127.0.0.1:3100"]
origins += [o for o in os.environ.get("TOOLBOX_ORIGINS", "").split(",") if o]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
    # the website reads these to say what happened ("12 pages", "3 tables")
    expose_headers=["X-Pages", "X-Tables", "X-Fits", "X-Hidden", "X-Cues", "X-From"],
)


@app.exception_handler(ToolError)
async def tool_error(_: Request, error: ToolError):
    return JSONResponse({"detail": error.message}, status_code=error.status)


@app.exception_handler(Exception)
async def unexpected_error(_: Request, error: Exception):
    # never show a stack trace to a person; the log has the details
    print(f"Unexpected error: {error!r}")
    return JSONResponse({"detail": "Something went wrong on the server. Please try again."}, status_code=500)


def address(request: Request) -> str:
    """Who is asking, for the daily limit. Behind a host's proxies the connection comes from the proxy,
    so the real address must be read from a header, and only from one the host itself sets:
    - TOOLBOX_CLIENT_IP_HEADER: a header the host's proxy writes, like cf-connecting-ip or true-client-ip
    - TOOLBOX_PROXY_HOPS: how many proxies add themselves to X-Forwarded-For; the address that many places
      from the end is the visitor's (earlier entries can be made up by anyone)
    /health shows the address the server sees, to check this after deploying."""
    header = os.environ.get("TOOLBOX_CLIENT_IP_HEADER", "").strip().lower()
    if header and (value := request.headers.get(header, "").strip()):
        return value
    hops = _proxy_hops()
    forwarded = [part.strip() for part in request.headers.get("x-forwarded-for", "").split(",") if part.strip()]
    if hops > 0 and forwarded:
        return forwarded[-min(hops, len(forwarded))]
    return request.client.host if request.client else "unknown"


def _proxy_hops() -> int:
    """TOOLBOX_PROXY_HOPS as a number. A typo must not break every tool: it counts as 0 and the log says so."""
    raw = (os.environ.get("TOOLBOX_PROXY_HOPS") or os.environ.get("TOOLBOX_BEHIND_PROXY") or "0").strip()
    try:
        return max(0, int(raw))
    except ValueError:
        if raw not in _warned:
            _warned.add(raw)
            print(f"TOOLBOX_PROXY_HOPS should be a whole number, not {raw!r}; using 0")
        return 0


_warned: set[str] = set()


def job(request: Request):
    """Every server job counts towards the free daily limit, but only when it works. A plain (not async)
    function, so FastAPI runs it in a worker thread and a slow Upstash answer never holds up other requests."""
    taken = store.take_job(address(request))  # refuses with the friendly "come back tomorrow" message
    try:
        yield
    except Exception:
        store.give_back(taken)  # the job failed: it doesn't count
        raise
    store.job_done(request.url.path.strip("/").replace("/", "-"))


counted = [Depends(job)]


@app.get("/health")
def health(request: Request):
    return {
        "ok": True,
        "jobs_left": store.jobs_left(address(request)),
        # your own address as the server sees it (shown only to you), to check the proxy settings after deploying
        "your_address": address(request),
        "daily_jobs": store.DAILY_JOBS,
        "storage": type(store.shares).__name__,
        "counting": type(store.counter).__name__,
        "ocr": tools.ocr_ready(),
        "speech": speech.speech_ready(),
        "translation": speech.translation_ready(),
        "max_mb": MAX_BYTES // (1024 * 1024),
        "max_pages": MAX_PAGES,
    }


PDF = "application/pdf"
DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


@app.post("/compress-pdf", dependencies=counted)
async def compress_pdf(file: UploadFile = File(...), target_mb: float = Form(...)):
    if not 0.1 <= target_mb <= 100:
        raise ToolError("Choose a size between 0.1 MB and 100 MB.")
    data = await read_upload(file)
    result = await run_in_threadpool(tools.compress_pdf, data, int(target_mb * 1024 * 1024))
    return Response(result.data, media_type=PDF, headers={"X-Pages": str(result.pages), "X-Fits": "1" if result.fits else "0"})


@app.post("/ocr", dependencies=counted)
async def ocr(file: UploadFile = File(...), language: Literal["urdu", "english", "both"] = Form("both")):
    data = await read_upload(file)
    result = await run_in_threadpool(tools.ocr, data, language)
    return {"text": result.text, "pages": result.pages}


@app.post("/pdf-to-word", dependencies=counted)
async def pdf_to_word(file: UploadFile = File(...), layout: Literal["keep", "text"] = Form("keep")):
    data = await read_upload(file)
    result = await run_in_threadpool(tools.pdf_to_word, data, layout == "keep")
    return Response(result, media_type=DOCX)


@app.post("/pdf-to-excel", dependencies=counted)
async def pdf_to_excel(file: UploadFile = File(...), sheets: Literal["one", "each"] = Form("one")):
    data = await read_upload(file)
    result = await run_in_threadpool(tools.pdf_to_excel, data, sheets == "one")
    return Response(result.data, media_type=XLSX, headers={"X-Tables": str(result.count)})


# ---------- Week 7: documents ----------


@app.post("/scan/corners")
async def scan_corners(file: UploadFile = File(...)):
    data = await read_upload(file)
    return await run_in_threadpool(documents.find_corners, data)


@app.post("/scan", dependencies=counted)
async def scan(files: list[UploadFile] = File(...), corners: str | None = Form(None), look: Literal["colour", "grey", "bw"] = Form("bw")):
    documents.check_photo_count(len(files))  # before reading 20+ photos into memory
    datas = [await read_upload(file) for file in files]
    result = await run_in_threadpool(documents.scan, datas, documents.parse_corners(corners, len(datas)), look)
    return Response(result, media_type=PDF, headers={"X-Pages": str(len(datas))})


KINDS = "cnic,phone,iban,email"


def _kinds(raw: str) -> set[str]:
    return {kind.strip() for kind in raw.split(",") if kind.strip()}


@app.post("/redact/find")
async def redact_find(file: UploadFile = File(...), kinds: str = Form(KINDS)):
    data = await read_upload(file)
    found = await run_in_threadpool(documents.find_private, data, _kinds(kinds) & set(documents.PATTERNS))
    # the details are shown partly hidden, so the list itself doesn't repeat them in full
    return {"items": [{"kind": item.kind, "label": documents.LABELS[item.kind], "text": documents.mask(item.text), "page": item.page} for item in found]}


@app.post("/redact", dependencies=counted)
async def redact(file: UploadFile = File(...), kinds: str = Form(...)):
    # required: hiding nothing by mistake, or everything by default, would both be wrong
    data = await read_upload(file)
    result, media_type, hidden = await run_in_threadpool(documents.redact, data, _kinds(kinds))
    return Response(result, media_type=media_type, headers={"X-Hidden": str(hidden)})


@app.post("/detect", dependencies=counted)
async def detect(file: UploadFile = File(...)):
    data = await read_upload(file)
    return await run_in_threadpool(documents.detect, data)


# ---------- Week 7: speech and sound ----------


@app.post("/noise", dependencies=counted)
async def noise(file: UploadFile = File(...), strength: Literal["light", "medium", "strong"] = Form("medium")):
    data = await read_upload(file)
    result, media_type = await run_in_threadpool(speech.remove_noise, data, strength)
    return Response(result, media_type=media_type)


@app.post("/transcribe", dependencies=counted)
async def transcribe(file: UploadFile = File(...), language: Literal["auto", "urdu", "english"] = Form("auto"), times: bool = Form(True)):
    data = await read_upload(file)
    segments, found = await run_in_threadpool(speech.transcribe, data, language)
    return {"text": speech.transcript_text(segments, times), "language": found, "seconds": round(segments[-1].end)}


@app.post("/subtitles", dependencies=counted)
async def subtitles(file: UploadFile = File(...), language: Literal["auto", "urdu", "english"] = Form("auto"), length: Literal["short", "normal"] = Form("short")):
    data = await read_upload(file)
    segments, _ = await run_in_threadpool(speech.transcribe, data, language)
    cues = speech.split_for_screen(segments, 32 if length == "short" else 42)
    return Response(speech.srt(cues).encode("utf-8"), media_type="application/x-subrip", headers={"X-Cues": str(len(cues))})


@app.post("/translate-subtitles", dependencies=counted)
async def translate_subtitles(file: UploadFile = File(...), target: Literal["urdu", "english", "arabic"] = Form("urdu")):
    data = await read_upload(file)
    cues = speech.read_subtitles(data)
    source = speech.source_language([text for _, _, text in cues])
    code = {"urdu": "ur", "english": "en", "arabic": "ar"}[target]
    texts = await run_in_threadpool(speech.translate_texts, [text for _, _, text in cues], source, code)
    body = "\n".join(f"{i}\n{start} --> {end}\n{text}\n" for i, ((start, end, _), text) in enumerate(zip(cues, texts), start=1))
    return Response(body.encode("utf-8"), media_type="application/x-subrip", headers={"X-Cues": str(len(cues)), "X-From": source})


@app.post("/speak", dependencies=counted)
async def speak(text: str = Form(...), voice: Literal["ur-female", "ur-male", "en-female", "en-male"] = Form("ur-female"), speed: float = Form(1.0)):
    result = await run_in_threadpool(speech.speak, text, voice, speed)
    return Response(result, media_type="audio/mpeg")


# ---------- Week 5: Temporary Share Link and usage numbers ----------

_last_sweep = 0.0
_sweeping: set[asyncio.Future] = set()  # keeps the running sweep alive until it finishes


def _sweep_now_and_then():
    """Expired shared files are deleted at least every 10 minutes while the server is in use. The sweep
    runs in the background: with Supabase it makes one request per link, and nobody should wait for that."""
    global _last_sweep
    if time.time() - _last_sweep > 600 and not _sweeping:
        _last_sweep = time.time()
        future = asyncio.get_running_loop().run_in_executor(None, store.sweep_safely)
        _sweeping.add(future)
        future.add_done_callback(_sweeping.discard)


@app.post("/share", dependencies=counted)
async def share(request: Request, file: UploadFile = File(...), expiry: Literal["1h", "1d", "7d"] = Form("1d"), once: bool = Form(False)):
    _sweep_now_and_then()
    data = await read_upload(file)
    return await run_in_threadpool(store.create_share, data, file.filename or "file", file.content_type or "", expiry, once, address(request))


@app.get("/share/{key}")
async def share_info(key: str):
    _sweep_now_and_then()
    return await run_in_threadpool(store.share_info, key)


@app.get("/share/{key}/file")
async def share_file(key: str):
    data, info = await run_in_threadpool(store.share_download, key)

    return Response(
        data,
        media_type=info["type"],
        headers={
            "Content-Disposition": f"attachment; filename=\"file\"; filename*=UTF-8''{quote(info['name'])}",
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )


@app.get("/usage")
def usage(day: str | None = None):
    """How many jobs ran each day, per tool: no files, names or addresses"""
    return store.usage(day)

