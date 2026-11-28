// Small pieces of wording and reading, kept here (not inside components) so they can be unit tested.

export interface Cue {
  start: string
  end: string
  text: string
}

/** "1\n00:00:01,000 --> 00:00:03,000\nHello" into cues for the result preview ("00:00:01" to "00:00:03") */
export function readSrt(text: string): Cue[] {
  const clean = text.replace(/\r\n?/g, "\n")
  return [...clean.matchAll(/(\d{2}:\d{2}:\d{2},\d{3}) --> (\d{2}:\d{2}:\d{2},\d{3})\n([\s\S]*?)(?=\n\n|\n*$)/g)].map((m) => ({
    start: m[1].slice(0, 8),
    end: m[2].slice(0, 8),
    text: m[3].trim(),
  }))
}

/** "Invoice" -> "an invoice", "CNIC" -> "a CNIC" (short forms keep their capitals) */
export function documentPhrase(label: string) {
  if (!label) return "a document"
  const acronym = /^[A-Z]{2}/.test(label)
  const word = acronym ? label : label[0].toLowerCase() + label.slice(1)
  return `${!acronym && /^[aeiou]/.test(word) ? "an" : "a"} ${word}`
}

/** "notes.txt" -> "TXT file" (a server's file type, like text/plain, means little to people) */
export function fileKindLabel(name: string) {
  const extension = /\.([a-z0-9]{1,5})$/i.exec(name)?.[1]
  return extension ? `${extension.toUpperCase()} file` : "File"
}
