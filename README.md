# Toolbox

**Free PDF, Video, Audio and Image Tools**
_Every file tool, in one box_

Toolbox is a free, privacy-friendly website with 40 tools for fixing everyday files: merge and compress PDFs, turn any picture into PNG, JPG, SVG or PDF, convert iPhone videos, turn a lecture into a WhatsApp voice note, copy text from scans, and more. It is built for students and everyday users in Pakistan.

Everything is free, with no sign-up or login. Most tools run inside the browser, so files never leave the user's device. Heavier jobs like OCR run on a small Python server, and uploaded files are deleted after 1 hour.

Toolbox can be installed as an app, for free: the **Install app** button (in the header on laptops, in the menu on phones) adds it to the desktop or home screen, where it opens in its own window. On iPhone the button shows the three Add to Home Screen steps. Pages already opened, and the tools that run on the device, also work offline.

> University semester project by Sami.

**Live:** https://toolbox-eta-weld.vercel.app (website, Vercel) · https://toolbox-api-urbt.onrender.com/health (server, Render, Frankfurt)

## Status

Built in 8 weekly steps, then improved. All 40 tools work.

| Week | Focus | Status |
| --- | --- | --- |
| 1 | Website, design system, tool pages, search, drag and drop | Done |
| 2 | PDF tools: merge, split, reorder and rotate, sign (Rust + WebAssembly) | Done |
| 3 | Audio and video tools (ffmpeg.wasm) | Done |
| 4 | Image tools, QR codes, screen and voice recorder, Jugaad Mode, preview screens for server tools | Done |
| 5 | Temporary Share Link, daily limits, usage numbers (Supabase Storage, Upstash Redis, with local fallbacks) | Done |
| 6 | Python server: Compress PDF, OCR (Urdu and English), PDF to Word, PDF to Excel | Done |
| 7 | Python server: Document Scanner, Auto-Redact, Document Type Detection, Noise Removal, Text to Speech. In the browser: Speech to Text, Subtitles, Translate Subtitles | Done |
| 8 | Deploy and launch (Vercel, Render, Docker) | Done: see [docs/DEPLOY.md](docs/DEPLOY.md) |
| 9 | Convert Image, Crop & Rotate Image, Images to PDF, PDF to Images, Watermark & Page Numbers; results can be renamed, compared, edited and changed | Done |

## Tech stack

- **Frontend:** Next.js 16, TypeScript, Tailwind CSS, shadcn/ui
- **Browser tools:** Rust/WebAssembly (lopdf), ffmpeg.wasm (@ffmpeg/core), pdf.js, pdf-lib, dnd-kit, signature_pad,
  transformers.js + ONNX Runtime (background removal, Whisper speech to text, OPUS-MT translation), heic-to, VTracer (pictures to SVG), libavif (AVIF), qrcode, MediaRecorder, Web Workers
- **Backend:** Python, FastAPI, Tesseract (Urdu and English), PyMuPDF, pdf2docx, pdfplumber, openpyxl, OpenCV,
  noisereduce, edge-tts
- **Data and hosting:** Supabase Storage (shared files), Upstash Redis (daily limits), Vercel (website),
  Render with Docker (server)

## Project structure

```
apps/
  web/          Next.js website
  api/          Python server (FastAPI) for the heavier tools; see apps/api/README.md
packages/
  pdf-wasm/     Rust PDF engine, compiled to WebAssembly
docs/           HCI report, interaction plan, DEPLOY.md (putting it online)
```

The server tools need the Python server running too: see [apps/api/README.md](apps/api/README.md).

## How the PDF tools work

Merge, Split and Reorder & Rotate run on a small Rust engine (`packages/pdf-wasm`) compiled to
WebAssembly. It runs in a Web Worker inside the browser, so files are never uploaded and the page
stays smooth. pdf.js draws the page previews and the pictures of PDF to Images. pdf-lib stamps signatures,
watermarks and page numbers, and builds the PDF for Images to PDF, where a normal JPG or PNG goes in
without being squeezed a second time.

```
Browser tab ──> Web Worker ──> pdf_wasm.wasm (Rust + lopdf)
   ▲   pdf.js previews             merge / split / reorder / rotate
   └── download the result, or send it to the next tool (Jugaad Mode)
```

## How the image tools work

Convert Image opens PNG, JPG, WebP, AVIF, SVG, GIF, BMP, ICO and iPhone HEIC pictures and saves PNG, JPG, SVG,
WebP, AVIF, ICO or BMP, with the result shown next to the original before it is saved. SVG is real shapes, traced
by [VTracer](https://github.com/visioncortex/vtracer) (Rust, MIT or Apache-2.0). AVIF is written by
[libavif](https://github.com/AOMediaCodec/libavif), packaged by [jSquash](https://github.com/jamsinclair/jSquash) (Apache-2.0).
Both run as WebAssembly in a Web Worker and are copied to `public/codecs/` at build time.

Pictures are resized and re-encoded in a Web Worker with `OffscreenCanvas`. "Under 100 KB" finds the
best quality that fits, and makes the picture a little smaller only when it has to. Re-encoding also
drops hidden photo details such as the GPS location.

Remove Background and Passport & CNIC Photo find the subject with the
[RMBG-1.4](https://huggingface.co/briaai/RMBG-1.4) model, run on the device by transformers.js. The
model (about 42 MB) downloads once from Hugging Face and the browser keeps it. Photos are never uploaded.
RMBG-1.4 is free for non-commercial use, which suits this university project; a commercial version of
Toolbox would need a licence from BRIA or a different model.

## How the speech and subtitle tools work

Speech to Text, Subtitles and Translate Subtitles run on the device, with models that download once from
Hugging Face and stay in the browser. Recordings and subtitle files are never uploaded, and there is no
daily limit.

```
Recording ──> ffmpeg.wasm (16 kHz sound) ──> cut at the pauses ──> Whisper in a Web Worker ──> text or SRT
SRT or VTT ──> whole sentences ──> OPUS-MT in a Web Worker ──> shared back over the same lines and times
```

| Model | Used for | Download |
| --- | --- | --- |
| [whisper-base](https://huggingface.co/onnx-community/whisper-base) | Quick listening | 77 MB |
| [whisper-small](https://huggingface.co/onnx-community/whisper-small) | Accurate listening, best for Urdu | 249 MB |
| OPUS-MT, one for each direction (Urdu and Arabic to and from English) | Translation | 111 to 142 MB each |

Each model is pinned to one exact version in `apps/web/src/lib/speech/models.ts`. A download that drops
carries on from the last byte (`src/workers/model-fetch.ts`).

## Share links and daily limits

**Temporary Share Link** keeps a file on the server for 1 hour, 1 day or 7 days (or one download), and
gives a link that opens a download page. Server tools are free up to 30 jobs per person per day, counted
with a scrambled code that changes daily, so no addresses are stored. Shared files go to Supabase Storage
and counts to Upstash Redis when their keys are set; without them the server uses a local folder and
memory, so everything also works offline on one computer.

## HCI design and evaluation

[docs/hci-report.md](docs/hci-report.md) applies the HCI course to Toolbox: users and requirements,
personas, user stories, design principles, a heuristic evaluation (Nielsen's 10), a cognitive
walkthrough, an accessibility review, how every error is explained, security, and a usability test
plan. [docs/hci-interaction-plan.md](docs/hci-interaction-plan.md) covers feedback and motion.

## Jugaad Mode

Ready-made chains of tools, like *iPhone selfie → background removed → passport photo*. Press
**Start** on the About page and a bar on each tool shows the step you are on. When a step is done,
**Next step** carries the file straight into the next tool, without downloading and uploading it again.

## Run it locally

Requires Node.js 20 or newer.

```bash
cd apps/web
npm install
npm run dev
```

Then open http://localhost:3000.

`npm run dev` and `npm run build` first copy the big WebAssembly engines (ffmpeg, ONNX Runtime, VTracer and the AVIF encoder)
from `node_modules` into `public/` (see `scripts/copy-engines.mjs`). They are not stored in git.

The compiled engine (`apps/web/public/wasm/pdf_wasm.wasm`) is committed, so Rust is not needed to
run the website. To change the Rust code, install [Rust](https://rustup.rs) with the
`wasm32-unknown-unknown` target, then:

```bash
cd packages/pdf-wasm && cargo test      # Rust tests
cd apps/web && npm run build:wasm       # rebuild and copy the .wasm into the website
```

## Tests

```bash
cd apps/web && npm test                      # website logic (Vitest)
cd apps/api && .venv/Scripts/python -m pytest  # server tools, limits and security
cd packages/pdf-wasm && cargo test           # the Rust PDF engine
```
