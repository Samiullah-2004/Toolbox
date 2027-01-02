// The AI models behind Speech to Text, Subtitles and Translate Subtitles. The browser downloads them
// from Hugging Face the first time and keeps them; the recording or subtitle file never leaves the device.
// Every model is pinned to one exact version, so what was tested is what people get.

import type { SubtitleLanguage } from "@/lib/speech/subtitles"

export interface Model {
  id: string
  revision: string
  /** bytes of its big (.onnx) files, for the download progress */
  bytes: number
}

export type SpeechQuality = "quick" | "accurate"

/** OpenAI's Whisper (Apache 2.0): "base" for speed, "small" for fewer mistakes */
export const speechModels: Record<SpeechQuality, Model> = {
  quick: { id: "onnx-community/whisper-base", revision: "27a07b4b52b3a4c5886134bb4320e93e1a4bbc7c", bytes: 76_894_629 },
  accurate: { id: "onnx-community/whisper-small", revision: "36050c46d777d46dc4b5f43f6d90574fc38f8732", bytes: 249_077_005 },
}

/** Helsinki-NLP's OPUS-MT translation models (Apache 2.0) */
const translationModels = {
  "en-ur": { id: "fintutto/opus-mt-en-ur", revision: "726038860037b4ec07542fba491fa85af8be4324", bytes: 142_121_553 },
  "ur-en": { id: "fintutto/opus-mt-ur-en", revision: "034699e40224e00356cbacc7497472ed6c1082eb", bytes: 142_121_555 },
  "en-ar": { id: "Xenova/opus-mt-en-ar", revision: "034a684356c19021a187cda4d7f823298b913921", bytes: 110_851_974 },
  "ar-en": { id: "Xenova/opus-mt-ar-en", revision: "09c7556866400dcc53562ba8d7035119e7d9a2c1", bytes: 110_884_870 },
} satisfies Record<string, Model>

/** The models that take one language to another: there are models to and from English, so Urdu to Arabic goes through it */
export function translationRoute(from: SubtitleLanguage, to: SubtitleLanguage): Model[] {
  if (from === to) return []
  if (from === "en" || to === "en") return [translationModels[`${from}-${to}` as keyof typeof translationModels]]
  return [...translationRoute(from, "en"), ...translationRoute("en", to)]
}

/** "77 MB", as people see it before downloading */
export const downloadSize = (models: Model[]) => `${Math.round(models.reduce((sum, m) => sum + m.bytes, 0) / 1_000_000)} MB`
