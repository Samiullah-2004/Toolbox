# Toolbox v5: new tools, and control over every result

## What the research said
- People choose a converter for: a before/after view, the file size shown live, many files at once, no upload, and HEIC / SVG / ICO support.
- The big PDF sites all have these; Toolbox does not: pictures to PDF, PDF to pictures, crop and rotate, watermark and page numbers.
- PNG to SVG: VTracer (MIT, 0.9 MB) keeps colours and see-through parts. Tested: a logo became 4 clean shapes in 0.1 s. A full-size photo took 42 s, so photos are made smaller before tracing.
- AVIF: no browser can be trusted to save it, so we use the Squoosh encoder (Apache-2.0), loaded only when AVIF is chosen.

## Plan
### New tools (35 -> 40, all on the device)
| Tool | What the person controls |
|---|---|
| Convert Image | To PNG, JPG, WebP, AVIF, SVG, ICO or BMP. From JPG, PNG, WebP, HEIC, SVG, GIF, BMP, AVIF, ICO. Quality, size, background; SVG style, colours, detail. Live before/after and live file size. |
| Crop & Rotate Image | Free or fixed shapes, circle, turn, flip, straighten, exact pixels |
| Images to PDF | Order, page size, direction, margin, quality |
| PDF to Images | Pages, PNG / JPG / WebP, sharpness |
| Watermark & Page Numbers | Text, place, size, colour, strength, angle; number style and first page; live page preview |

### Control over every result (all 40 tools)
1. **Change settings**: back to the tool with the file and every choice kept; the last result is kept too.
2. **Rename** the file before downloading or sending.
3. **Edit text** and **edit subtitles** (words, times, remove a line) on the result.
4. **Before / after** slider for pictures.
5. **ZIP results** list what is inside; each file can be saved alone.

### Better code
- Merge, Split, Reorder and Sign move onto the shared frame, so settings survive Cancel and Change settings there too (today they are lost).
- One set of form fields (number, colour, quick sizes) in the v4 style, instead of each tool drawing its own.

## Order of work
1. Shared result controls, then the four PDF tools onto the shared frame
2. Picture engine (open, convert, trace), then Convert Image
3. Crop & Rotate
4. Images to PDF, PDF to Images, Watermark
5. Lists, counts, help texts, docs
6. Tests: unit, types, lint, build, every tool with real files, 16 screen sizes, accessibility, cancel and bad files
7. Show it locally, then push only after a yes
