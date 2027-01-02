/**
 * The drawings' data: every example file as a stack of layers, front to back (build spec §6.3).
 * The details and notes are final copy. The example files' sizes are captioned "Example file"; every
 * count of tools is computed from lib/tools.ts when this module loads, never typed.
 */
import { tools, type CategoryId } from "@/lib/tools"
import type { SlabShape } from "./pose"

export type { SlabShape } from "./pose"

export type FaceId =
  | "letter"
  | "cv"
  | "table"
  | "scan"
  | "signature"
  | "video-frame"
  | "waveform"
  | "captions"
  | "facts"
  | "channel"
  | "noise"
  | "tags"
  | "person"
  | "background"
  | "exif"
  | "voice"
  | "transcript"
  | "timings"
  | "link"
  | "qr"
  | "quiet-zone"
  | "browser"
  | "server"
  | "page-generic"
  | "file-type"

export interface StackLayer {
  id: string
  name: string
  detail?: string
  note?: string
  /** the tool named in the note (it becomes a link) */
  noteTool?: string
  face: FaceId
  shape: SlabShape
  /** this layer's share of the file's bytes (0–1): it sets the slab's thickness */
  share: number
  /** a dash-double-dot outline: what the file can become */
  phantom?: boolean
  /** tools that change this layer */
  tools: string[]
}

export interface StackSpec {
  id: string
  caption: string
  totalLabel: string
  /** the layer pulled up and drawn in the category colour */
  active: number
  layers: StackLayer[]
  /** tools that change the whole file rather than one layer */
  allTools?: string[]
}

export type MoveId = "take-apart" | "lift-out" | "squeeze" | "put-together" | "re-make"

const onDevice = tools.filter((t) => t.runsOn === "browser").length
const onServer = tools.filter((t) => t.runsOn === "server").length

export const categoryStacks: Record<CategoryId, StackSpec> = {
  pdf: {
    id: "pdf",
    caption: "Example file: internship-application.pdf · 5 pages · 3.6 MB",
    totalLabel: "3.6 MB",
    active: 3,
    layers: [
      { id: "cover-letter", name: "Cover letter", detail: "0.1 MB", face: "letter", shape: "page", share: 0.028, tools: ["pdf-to-word", "ocr"] },
      { id: "cv", name: "CV", detail: "0.2 MB", face: "cv", shape: "page", share: 0.056, tools: ["redact", "detect-document", "watermark-pdf"] },
      { id: "transcript", name: "Transcript", detail: "0.3 MB", face: "table", shape: "page", share: 0.083, tools: ["pdf-to-excel", "organize-pdf", "pdf-to-images"] },
      {
        id: "scanned-certificate",
        name: "Scanned certificate",
        detail: "2.4 MB of 3.6 MB",
        note: "Most of the size is here. Compress PDF shrinks it.",
        noteTool: "compress-pdf",
        face: "scan",
        shape: "page",
        share: 0.667,
        tools: ["compress-pdf", "document-scanner", "images-to-pdf"],
      },
      { id: "signature-page", name: "Signature page", detail: "0.6 MB", face: "signature", shape: "page", share: 0.167, tools: ["sign-pdf"] },
    ],
    allTools: ["merge-pdf", "split-pdf"],
  },
  video: {
    id: "video",
    caption: "Example file: lecture-recording.mp4 · 48:12 · 412 MB",
    totalLabel: "412 MB",
    active: 1,
    layers: [
      {
        id: "pictures",
        name: "Pictures",
        detail: "1920 × 1080 · 367 MB",
        face: "video-frame",
        shape: "frame",
        share: 0.891,
        tools: ["compress-video", "trim-video", "video-to-gif", "extract-frames"],
      },
      {
        id: "sound-track",
        name: "Sound track",
        detail: "44 MB",
        note: "Video to MP3 keeps only this.",
        noteTool: "video-to-mp3",
        face: "waveform",
        shape: "strip",
        share: 0.107,
        tools: ["mute-video"],
      },
      { id: "subtitles", name: "Subtitles", detail: "none yet", face: "captions", shape: "strip", share: 0, phantom: true, tools: [] },
      { id: "facts", name: "Facts", detail: "H.264 · 30 fps · AAC", face: "facts", shape: "strip", share: 0.002, tools: ["convert-video"] },
    ],
  },
  audio: {
    id: "audio",
    caption: "Example file: interview.m4a · 12:40 · 11.6 MB",
    totalLabel: "11.6 MB",
    active: 2,
    layers: [
      { id: "left-channel", name: "Left channel", detail: "5.6 MB", face: "channel", shape: "strip", share: 0.483, tools: ["trim-audio", "audio-effects"] },
      { id: "right-channel", name: "Right channel", detail: "5.6 MB", face: "channel", shape: "strip", share: 0.483, tools: ["merge-audio", "whatsapp-voice-note"] },
      {
        id: "background-noise",
        name: "Background noise",
        detail: "in both channels",
        note: "Noise Removal takes this out.",
        noteTool: "noise-removal",
        face: "noise",
        shape: "strip",
        share: 0,
        tools: ["noise-removal"],
      },
      { id: "tags", name: "Tags", detail: "title, date and cover", face: "tags", shape: "strip", share: 0.034, tools: [] },
    ],
    allTools: ["video-to-mp3"],
  },
  image: {
    id: "image",
    caption: "Example file: portrait.jpg · 4032 × 3024 · 3.1 MB",
    totalLabel: "3.1 MB",
    active: 0,
    layers: [
      {
        id: "person",
        name: "Person",
        note: "Remove Background keeps only this.",
        noteTool: "remove-background",
        face: "person",
        shape: "photo",
        share: 0.42,
        tools: ["remove-background", "passport-photo"],
      },
      { id: "background", name: "Background", face: "background", shape: "photo", share: 0.56, tools: ["remove-background", "crop-image"] },
      { id: "camera-data", name: "Camera data", detail: "phone model, date and place", face: "exif", shape: "strip", share: 0.02, tools: [] },
    ],
    allTools: ["convert-image", "compress-image", "resize-image", "heic-to-jpg"],
  },
  speech: {
    id: "speech",
    caption: "Example file: seminar.mp3 · 31:05 · 28.4 MB",
    totalLabel: "28.4 MB",
    active: 1,
    layers: [
      { id: "voice", name: "Voice", detail: "28.4 MB", face: "voice", shape: "strip", share: 1, tools: ["text-to-speech"] },
      {
        id: "words",
        name: "Words",
        detail: "not written down yet",
        note: "Speech to Text writes them out.",
        noteTool: "speech-to-text",
        face: "transcript",
        shape: "page",
        share: 0,
        phantom: true,
        tools: ["speech-to-text"],
      },
      {
        id: "timings",
        name: "Timings",
        detail: "00:00:04,200 --> 00:00:07,900",
        face: "timings",
        shape: "strip",
        share: 0,
        phantom: true,
        tools: ["subtitles", "translate-subtitles"],
      },
    ],
  },
  utility: {
    id: "utility",
    caption: "Example: a link turned into a QR code",
    totalLabel: "",
    active: 1,
    layers: [
      { id: "link", name: "Link", detail: "your-portfolio.com", face: "link", shape: "strip", share: 0.04, tools: ["share-link"] },
      {
        id: "qr-pattern",
        name: "QR pattern",
        detail: "25 × 25 squares",
        note: "QR Code Maker draws this from the link.",
        noteTool: "qr-code",
        face: "qr",
        shape: "square",
        share: 0,
        phantom: true,
        tools: ["qr-code"],
      },
      { id: "quiet-zone", name: "Quiet zone", detail: "the white border scanners need", face: "quiet-zone", shape: "square", share: 0, phantom: true, tools: ["qr-code"] },
    ],
    allTools: ["screen-recorder"],
  },
}

export const aboutStack: StackSpec = {
  id: "about",
  caption: "How Toolbox is put together",
  totalLabel: "",
  active: 1,
  layers: [
    { id: "this-page", name: "This page", face: "browser", shape: "frame", share: 0.05, tools: [] },
    {
      id: "your-browser",
      name: "Your browser",
      detail: `${onDevice} tools run here, using ffmpeg.wasm, pdf.js and small AI models`,
      face: "browser",
      shape: "frame",
      share: 0.3,
      tools: [],
    },
    { id: "our-server", name: "Our server", detail: `${onServer} heavier tools. Files are deleted on their own.`, face: "server", shape: "page", share: 0.2, tools: [] },
    { id: "accounts", name: "Accounts", detail: "there are none", face: "page-generic", shape: "page", share: 0, phantom: true, tools: [] },
  ],
}

export const notFoundStack: StackSpec = {
  id: "not-found",
  caption: "The pages of Toolbox",
  totalLabel: "",
  active: 2,
  layers: [
    { id: "home", name: "Home", face: "page-generic", shape: "page", share: 0.04, tools: [] },
    { id: "tools", name: "Tools", face: "page-generic", shape: "page", share: 0.04, tools: [] },
    { id: "missing", name: "The page you asked for", detail: "Not in this stack", face: "page-generic", shape: "page", share: 0, phantom: true, tools: [] },
    { id: "about", name: "About", face: "page-generic", shape: "page", share: 0.04, tools: [] },
  ],
}

export const deviceStack: StackSpec = {
  id: "device",
  caption: "Nothing is uploaded.",
  totalLabel: "",
  active: 0,
  layers: [
    { id: "your-file", name: "Your file", face: "page-generic", shape: "page", share: 0.12, tools: [] },
    { id: "browser-tab", name: "This browser tab", detail: "the work happens here", face: "browser", shape: "frame", share: 0.06, tools: [] },
  ],
}

export const serverStack: StackSpec = {
  id: "server",
  caption: "Deleted after 1 hour.",
  totalLabel: "",
  active: 1,
  layers: [
    { id: "your-file", name: "Your file", face: "page-generic", shape: "page", share: 0.12, tools: [] },
    { id: "our-server", name: "Our server", detail: "the job runs here", face: "server", shape: "page", share: 0.2, tools: [] },
    { id: "deleted", name: "Deleted after 1 hour", face: "page-generic", shape: "page", share: 0, phantom: true, tools: [] },
  ],
}

/** What each tool makes of your file: the phantom labels in the hero's your-file mode. */
export const toolOutcome: Partial<Record<string, string>> = {
  "merge-pdf": "One PDF with your other files",
  "split-pdf": "Only the pages you need",
  "organize-pdf": "Pages in a new order",
  "compress-pdf": "A smaller copy",
  "sign-pdf": "A signed copy",
  ocr: "The words as text",
  "pdf-to-word": "A Word document",
  "pdf-to-excel": "The tables as a spreadsheet",
  "document-scanner": "A clean scan",
  redact: "A copy with private details hidden",
  "detect-document": "What kind of document it is",
  "images-to-pdf": "One PDF with your pictures",
  "pdf-to-images": "Each page as a picture",
  "watermark-pdf": "Your words or numbers on every page",
  "convert-image": "A PNG, JPG, SVG or another format",
  "crop-image": "Only the part you want",
  "convert-video": "An MP4 that plays anywhere",
  "compress-video": "A smaller copy",
  "trim-video": "A shorter clip",
  "video-to-gif": "A GIF",
  "extract-frames": "Still pictures",
  "mute-video": "The video without its sound",
  "video-to-mp3": "Just the sound",
  "trim-audio": "A shorter recording",
  "merge-audio": "One track with your other recordings",
  "whatsapp-voice-note": "A WhatsApp voice note",
  "audio-effects": "Louder, faster or faded",
  "noise-removal": "The voice without the noise",
  "speech-to-text": "The words as text",
  subtitles: "Subtitles (SRT)",
  "translate-subtitles": "Subtitles in another language",
  "heic-to-jpg": "A JPG that opens anywhere",
  "compress-image": "A smaller copy",
  "resize-image": "A new size",
  "remove-background": "Just the person or object",
  "passport-photo": "A passport or CNIC photo",
  "share-link": "A link to send",
}

/**
 * The layer of its own category's drawing that a tool changes ("all" when it changes the whole file),
 * for the category header's hover. Null for a slug that is not a tool.
 */
export function layerForTool(slug: string): { category: CategoryId; index: number | "all" } | null {
  const tool = tools.find((t) => t.slug === slug)
  if (!tool) return null
  const spec = categoryStacks[tool.category]
  // a layer the tool changes, else the layer whose note names it (Video to MP3 keeps the sound track)
  let index = spec.layers.findIndex((l) => l.tools.includes(slug))
  if (index < 0) index = spec.layers.findIndex((l) => l.noteTool === slug)
  if (index >= 0) return { category: tool.category, index }
  if (spec.allTools?.includes(slug)) return { category: tool.category, index: "all" }
  return null
}

/**
 * The QR code for "https://your-portfolio.com" (version 2, error correction M): 25 rows of 25 modules,
 * "1" = dark, row by row. Computed once with the qrcode package and pasted here, so nothing runs at runtime.
 */
export const QR_MATRIX =
  "1111111001111000101111111" +
  "1000001000010111001000001" +
  "1011101010001001101011101" +
  "1011101011001111101011101" +
  "1011101010100100101011101" +
  "1000001010000111001000001" +
  "1111111010101010101111111" +
  "0000000010010010000000000" +
  "1011111001100111101111100" +
  "0100100100100100100100010" +
  "0100011001011011110101011" +
  "1111010010011000110010001" +
  "1001011000111110011110111" +
  "1001010011101100110101010" +
  "1011111001100001011111011" +
  "1000010010100011011110001" +
  "1001011101111111111110100" +
  "0000000010110100100011000" +
  "1111111000100110101010111" +
  "1000001010010010100011000" +
  "1011101010011101111110100" +
  "1011101010010100011011111" +
  "1011101010000110110001101" +
  "1000001001111001101111001" +
  "1111111011001111000111111"

export const QR_SIZE = 25
