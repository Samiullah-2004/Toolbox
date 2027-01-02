// The five things every Toolbox tool does to a file's parts (the "Five moves" section of the
// landing page). Learning five verbs is easier than remembering 40 names (recognition over recall):
// once you know "squeeze", you can guess where a tool that makes files smaller lives.
// Every tool belongs to exactly one move, except the two that leave the file as it is.

import type { MoveId } from "@/components/stack/specs"

export interface Move {
  id: MoveId
  /** The verb, shown as the row's heading */
  verb: string
  /** One plain sentence with an everyday example */
  sentence: string
  /** The computer-graphics or media idea behind it (the "How it works" line) */
  how: string
  /** Tool slugs, in the order the chips are shown */
  tools: string[]
}

export const moves: Move[] = [
  {
    id: "take-apart",
    verb: "Take apart",
    sentence: "Split a 40-page PDF into the three pages you need, or cut one clip out of a long video.",
    how: "A video is many still pictures shown every second (its frame rate), so cutting a video means choosing which frames to keep.",
    tools: ["split-pdf", "organize-pdf", "trim-video", "trim-audio", "extract-frames", "pdf-to-images"],
  },
  {
    id: "lift-out",
    verb: "Lift out",
    sentence: "Keep one part on its own: the sound from a video, the person from a photo, the words from a recording.",
    how: "Every pixel stores red, green, blue and how see-through it is (alpha). Removing a background sets alpha to zero around the person.",
    tools: ["video-to-mp3", "mute-video", "remove-background", "speech-to-text", "subtitles", "ocr", "pdf-to-excel", "noise-removal", "redact", "crop-image"],
  },
  {
    id: "squeeze",
    verb: "Squeeze",
    sentence: "Make a file small enough for WhatsApp, email or a university portal.",
    how: "A 4000 × 3000 photo has 12 million pixels. Halving each side keeps a quarter of them, and the file shrinks with it.",
    tools: ["compress-pdf", "compress-video", "compress-image", "resize-image", "whatsapp-voice-note", "passport-photo"],
  },
  {
    id: "put-together",
    verb: "Put together",
    sentence: "Join files, or add a layer: pages into one PDF, recordings into one track, your signature onto a page.",
    how: "Your signature is kept as a vector path, a list of points and curves, so it stays sharp at any size on the page.",
    tools: ["merge-pdf", "merge-audio", "sign-pdf", "document-scanner", "images-to-pdf", "watermark-pdf", "screen-recorder"],
  },
  {
    id: "re-make",
    verb: "Re-make",
    sentence: "Keep the content, change the format.",
    how: "The same pictures and sound can be stored in different encodings, like H.264, HEVC or MP3. Converting re-encodes them so another device can play them.",
    tools: ["convert-video", "convert-image", "video-to-gif", "heic-to-jpg", "pdf-to-word", "text-to-speech", "translate-subtitles", "audio-effects", "qr-code"],
  },
]

/** The two tools that leave the file as it is: one sends it, one tells you what it is */
export const untouchedTools = ["share-link", "detect-document"]
