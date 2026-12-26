import type { CategoryId } from "@/lib/tools"

// Full class names so Tailwind can see them at build time.
export const categoryStyles: Record<
  CategoryId,
  { text: string; tile: string; hoverBorder: string; bar: string; soft: string; glow: string }
> = {
  pdf: {
    text: "text-cat-pdf",
    tile: "bg-fill-pdf text-[#0a0b1a]",
    hoverBorder: "hover:border-fill-pdf",
    bar: "bg-cat-pdf",
    soft: "bg-cat-pdf/6",
    glow: "hover:shadow-fill-pdf/25",
  },
  video: {
    text: "text-cat-video",
    tile: "bg-fill-video text-[#0a0b1a]",
    hoverBorder: "hover:border-fill-video",
    bar: "bg-cat-video",
    soft: "bg-cat-video/6",
    glow: "hover:shadow-fill-video/25",
  },
  audio: {
    text: "text-cat-audio",
    tile: "bg-fill-audio text-[#0a0b1a]",
    hoverBorder: "hover:border-fill-audio",
    bar: "bg-cat-audio",
    soft: "bg-cat-audio/6",
    glow: "hover:shadow-fill-audio/25",
  },
  image: {
    text: "text-cat-image",
    tile: "bg-fill-image text-[#0a0b1a]",
    hoverBorder: "hover:border-fill-image",
    bar: "bg-cat-image",
    soft: "bg-cat-image/6",
    glow: "hover:shadow-fill-image/25",
  },
  speech: {
    text: "text-cat-speech",
    tile: "bg-fill-speech text-[#0a0b1a]",
    hoverBorder: "hover:border-fill-speech",
    bar: "bg-cat-speech",
    soft: "bg-cat-speech/6",
    glow: "hover:shadow-fill-speech/25",
  },
  utility: {
    text: "text-cat-utility",
    tile: "bg-fill-utility text-[#0a0b1a]",
    hoverBorder: "hover:border-fill-utility",
    bar: "bg-cat-utility",
    soft: "bg-cat-utility/6",
    glow: "hover:shadow-fill-utility/25",
  },
}

/** Three things you can do in each category, in plain words (shown on the category tiles) */
export const categoryExamples: Record<CategoryId, string> = {
  pdf: "Merge, compress, sign, copy text from scans",
  video: "Convert, shrink for WhatsApp, trim, make GIFs",
  audio: "Video to MP3, cut, voice notes, remove noise",
  image: "HEIC to JPG, compress, resize, passport photos",
  speech: "Speech to text, subtitles, text to speech",
  utility: "Record your screen, share links, QR codes",
}
