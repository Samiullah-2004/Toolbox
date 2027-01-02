// Everyday greetings the small translation models get wrong ("Good morning everyone"). A sentence
// that is exactly one of these gets the translation written here; everything else goes to the model.

import type { SubtitleLanguage } from "@/lib/speech/subtitles"

/** The first wording of a language is the one written; the others are also recognised */
const phrases: Record<SubtitleLanguage, string[]>[] = [
  { en: ["Peace be upon you", "Assalam o alaikum", "Assalamu alaikum"], ur: ["السلام علیکم"], ar: ["السلام عليكم"] },
  { en: ["And peace be upon you", "Walaikum assalam"], ur: ["وعلیکم السلام"], ar: ["وعليكم السلام"] },
  { en: ["Hello", "Hi", "Hey"], ur: ["ہیلو"], ar: ["مرحبا"] },
  { en: ["Hello everyone", "Hi everyone", "Hello everybody", "Hello all"], ur: ["سب کو سلام"], ar: ["مرحبا جميعا"] },
  { en: ["Good morning"], ur: ["صبح بخیر"], ar: ["صباح الخير"] },
  { en: ["Good morning everyone", "Good morning everybody", "Good morning all"], ur: ["سب کو صبح بخیر"], ar: ["صباح الخير جميعا"] },
  { en: ["Good evening", "Good afternoon"], ur: ["شام بخیر"], ar: ["مساء الخير"] },
  { en: ["Good evening everyone", "Good afternoon everyone"], ur: ["سب کو شام بخیر"], ar: ["مساء الخير جميعا"] },
  { en: ["Good night"], ur: ["شب بخیر"], ar: ["تصبح على خير"] },
  { en: ["Goodbye", "Bye", "Bye bye"], ur: ["خدا حافظ", "اللہ حافظ"], ar: ["مع السلامة"] },
  { en: ["Welcome"], ur: ["خوش آمدید"], ar: ["أهلا وسهلا", "أهلا"] },
]

/** Letters only: no case, marks, vowel signs or extra spaces */
const plain = (text: string) =>
  text
    .normalize("NFC")
    .toLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()

const known = { en: new Map(), ur: new Map(), ar: new Map() } as Record<SubtitleLanguage, Map<string, (typeof phrases)[number]>>
for (const phrase of phrases) for (const language of ["en", "ur", "ar"] as const) for (const text of phrase[language]) known[language].set(plain(text), phrase)

/** The translation of an everyday greeting, with the sentence's own end mark, or null when it isn't one */
export function knownPhrase(sentence: string, from: SubtitleLanguage, to: SubtitleLanguage): string | null {
  const phrase = known[from].get(plain(sentence))
  if (!phrase) return null
  const mark = /([.!?\u06D4\u061F])["'\u201D\u2019)]*$/.exec(sentence.trim())?.[1] ?? ""
  return phrase[to][0] + (mark === "\u06D4" ? "." : mark === "\u061F" ? "?" : mark)
}
