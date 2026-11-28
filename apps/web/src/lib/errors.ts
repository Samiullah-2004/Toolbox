// Turning any failure into a message a person can act on (Lecture 1, error recovery: say what went
// wrong and how to fix it, never "Error 105"). Toolbox's own errors are already written that way;
// everything else (the browser, WebAssembly engines, the network) is translated here.

/** An error whose message is written for the person using the site, safe to show as it is */
export class FriendlyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "FriendlyError"
  }
}

export const OFFLINE_MESSAGE = "Toolbox can't reach the internet right now. Check your connection, then try again."
export const GENERAL_MESSAGE = "Something went wrong while working on your file. Your file is still here: try again, or try another file."

/** What went wrong, in plain words, with what to do next */
export function friendlyError(error: unknown): string {
  if (error instanceof FriendlyError) return error.message

  const name = error instanceof Error || error instanceof DOMException ? error.name : ""
  const message = error instanceof Error || error instanceof DOMException ? error.message : String(error ?? "")

  switch (name) {
    case "NotAllowedError":
    case "SecurityError":
      return "Toolbox wasn't allowed to do that. Check the permissions in your browser's address bar, then try again."
    case "NotFoundError":
      return "The file or device Toolbox needs wasn't found. Choose the file again, or check that your microphone is connected."
    case "NotReadableError":
      return "The file couldn't be read. It may have been moved, renamed or changed after you chose it. Choose it again."
    case "QuotaExceededError":
      return "Your device is out of storage space. Free up some space, then try again."
    case "TimeoutError":
      return "This took too long and was stopped. Check your connection, then try again."
  }
  if (name === "TypeError" && /fetch|network|load failed/i.test(message)) return OFFLINE_MESSAGE
  if (name === "RangeError" || /out of memory|allocation failed|array buffer allocation/i.test(message)) {
    return "This file is too big for your device's memory. Close other tabs or apps and try again, or use a smaller file."
  }
  return GENERAL_MESSAGE
}
