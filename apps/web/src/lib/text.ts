// Small pieces of wording and reading, kept here (not inside components) so they can be unit tested.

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
