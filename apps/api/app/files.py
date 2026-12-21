"""Reading uploads safely: size limits, page limits, and clear messages when a file can't be used."""

import io

import pymupdf
from fastapi import UploadFile
from PIL import Image, ImageOps

MAX_BYTES = 10 * 1024 * 1024
MAX_PAGES = 20
# A small file can still describe a gigantic picture or page ("decompression bomb"); opening it would need
# gigabytes of memory. 60 megapixels is more than any phone camera takes.
MAX_PIXELS = 60_000_000
Image.MAX_IMAGE_PIXELS = MAX_PIXELS
# Pages are drawn at up to 300 dpi (OCR), so a page may only be as big as MAX_PIXELS at that resolution:
# about 3.46 million square points, a little bigger than A2 (2 million) and smaller than A1 (4 million)
HIGHEST_DPI = 300
MAX_PAGE_AREA = MAX_PIXELS / (HIGHEST_DPI / 72) ** 2


class ToolError(Exception):
    """A problem with the person's file, with a message they can act on"""

    def __init__(self, message: str, status: int = 422):
        super().__init__(message)
        self.message = message
        self.status = status


async def read_upload(upload: UploadFile) -> bytes:
    """Reads the file, stopping as soon as it goes over the limit (so a huge upload can't fill memory)"""
    data = bytearray()
    while chunk := await upload.read(1024 * 1024):
        data.extend(chunk)
        if len(data) > MAX_BYTES:
            raise ToolError("Files for server tools must be under 10 MB. Try Compress PDF or Compress Image first.", 413)
    if not data:
        raise ToolError("The file is empty.")
    return bytes(data)


def open_pdf(data: bytes) -> pymupdf.Document:
    """Opens a PDF, checking that it can be read, isn't locked and isn't too long"""
    if not data.startswith(b"%PDF"):
        raise ToolError("This isn't a PDF file.")
    try:
        doc = pymupdf.open(stream=data, filetype="pdf")
    except Exception as error:
        raise ToolError("This PDF can't be read. It may be damaged.") from error
    if doc.needs_pass:
        raise ToolError("This PDF is protected with a password. Remove the password, then try again.")
    if doc.page_count == 0:
        raise ToolError("This PDF has no pages.")
    if doc.page_count > MAX_PAGES:
        raise ToolError(f"This PDF has {doc.page_count} pages. Server tools take up to {MAX_PAGES} pages; use Split PDF first.")
    for number in range(1, doc.page_count + 1):
        try:
            rect = doc[number - 1].rect
        except Exception as error:  # a page that can't even be opened
            raise ToolError("This PDF can't be read. It may be damaged.") from error
        if rect.width * rect.height > MAX_PAGE_AREA:
            raise ToolError(f"Page {number} of this PDF is too big for server tools. They take pages up to A2 size.")
    return doc


def open_image(data: bytes) -> Image.Image:
    """Opens a photo the right way up (phones store some photos sideways)"""
    try:
        image = Image.open(io.BytesIO(data))  # reads only the header, so the size is known before decoding
    except Exception as error:
        raise ToolError("This picture can't be read. Use a JPG, PNG or WebP image.") from error
    width, height = image.size
    if width * height > MAX_PIXELS:
        raise ToolError(f"This picture is {width} x {height} pixels, too big for server tools. Make it smaller with Resize Image first.", 413)
    try:
        image.load()
    except Exception as error:
        raise ToolError("This picture can't be read. Use a JPG, PNG or WebP image.") from error
    return ImageOps.exif_transpose(image)


def is_pdf(data: bytes) -> bool:
    return data.startswith(b"%PDF")
