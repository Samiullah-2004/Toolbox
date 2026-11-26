"""The Toolbox server: the tools that need more power than a browser has.

Files are handled in memory (or a temporary folder that is removed at once) and are never stored.
Run it with:  .venv/Scripts/uvicorn app.main:app --port 8000
"""

import os

# numpy (used by pdf2docx) reserves memory for every CPU thread, which can fail on small servers;
# its work here is light, so one thread is plenty. Must be set before numpy loads.
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")

from typing import Literal  # noqa: E402

from fastapi import FastAPI, File, Form, Request, UploadFile  # noqa: E402
from fastapi.concurrency import run_in_threadpool  # noqa: E402
from fastapi.middleware.cors import CORSMiddleware  # noqa: E402
from fastapi.responses import JSONResponse, Response  # noqa: E402

from app.files import MAX_BYTES, MAX_PAGES, ToolError, read_upload  # noqa: E402
from app import tools  # noqa: E402

app = FastAPI(title="Toolbox server", version="0.6.0", docs_url="/docs")

# The website may run on these addresses; more can be added with TOOLBOX_ORIGINS="https://a,https://b"
origins = ["http://localhost:3000", "http://localhost:3100", "http://127.0.0.1:3000", "http://127.0.0.1:3100"]
origins += [o for o in os.environ.get("TOOLBOX_ORIGINS", "").split(",") if o]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
    # the website reads these to say what happened ("12 pages", "3 tables")
    expose_headers=["X-Pages", "X-Tables", "X-Fits"],
)


@app.exception_handler(ToolError)
async def tool_error(_: Request, error: ToolError):
    return JSONResponse({"detail": error.message}, status_code=error.status)


@app.exception_handler(Exception)
async def unexpected_error(_: Request, error: Exception):
    # never show a stack trace to a person; the log has the details
    print(f"Unexpected error: {error!r}")
    return JSONResponse({"detail": "Something went wrong on the server. Please try again."}, status_code=500)


@app.get("/health")
def health():
    return {"ok": True, "ocr": tools.ocr_ready(), "max_mb": MAX_BYTES // (1024 * 1024), "max_pages": MAX_PAGES}


PDF = "application/pdf"
DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


@app.post("/compress-pdf")
async def compress_pdf(file: UploadFile = File(...), target_mb: float = Form(...)):
    if not 0.1 <= target_mb <= 100:
        raise ToolError("Choose a size between 0.1 MB and 100 MB.")
    data = await read_upload(file)
    result = await run_in_threadpool(tools.compress_pdf, data, int(target_mb * 1024 * 1024))
    return Response(result.data, media_type=PDF, headers={"X-Pages": str(result.pages), "X-Fits": "1" if result.fits else "0"})


@app.post("/ocr")
async def ocr(file: UploadFile = File(...), language: Literal["urdu", "english", "both"] = Form("both")):
    data = await read_upload(file)
    result = await run_in_threadpool(tools.ocr, data, language)
    return {"text": result.text, "pages": result.pages}


@app.post("/pdf-to-word")
async def pdf_to_word(file: UploadFile = File(...), layout: Literal["keep", "text"] = Form("keep")):
    data = await read_upload(file)
    result = await run_in_threadpool(tools.pdf_to_word, data, layout == "keep")
    return Response(result, media_type=DOCX)


@app.post("/pdf-to-excel")
async def pdf_to_excel(file: UploadFile = File(...), sheets: Literal["one", "each"] = Form("one")):
    data = await read_upload(file)
    result = await run_in_threadpool(tools.pdf_to_excel, data, sheets == "one")
    return Response(result.data, media_type=XLSX, headers={"X-Tables": str(result.count)})
