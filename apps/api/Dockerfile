# The Toolbox server, ready for Render, Fly.io or any host that runs containers.
#   docker build -t toolbox-api apps/api
#   docker run -p 8000:8000 --env-file apps/api/.env toolbox-api
# Speech to Text and Subtitles need the Whisper model (about 480 MB, and about 1 GB of memory to run):
#   docker build --build-arg WITH_SPEECH=1 -t toolbox-api apps/api
FROM python:3.13.5-slim-bookworm

# Tesseract for OCR; the Urdu and English models are fetched below, as on a computer
RUN apt-get update \
    && apt-get install -y --no-install-recommends tesseract-ocr \
    && rm -rf /var/lib/apt/lists/*

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    OPENBLAS_NUM_THREADS=1 \
    TESSERACT_CMD=/usr/bin/tesseract

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY scripts ./scripts
RUN python scripts/get_tessdata.py

ARG WITH_SPEECH=0
RUN if [ "$WITH_SPEECH" = "1" ]; then python scripts/get_models.py; fi

COPY app ./app

# runs as an ordinary user, not root; shared files (when Supabase isn't set up) go in /app/shared
RUN useradd --create-home toolbox && mkdir -p /app/shared && chown -R toolbox /app/shared
USER toolbox

EXPOSE 8000
# hosts like Render say which port to use in $PORT. --no-proxy-headers: Uvicorn must not rewrite the
# visitor's address from X-Forwarded-For; app/main.py's address() decides that, using TOOLBOX_PROXY_HOPS
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --no-proxy-headers"]
