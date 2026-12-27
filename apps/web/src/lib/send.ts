// Sending a result to WhatsApp.
//
// No website can put a file into a WhatsApp chat by itself. What a browser can do:
// - phones: open the phone's own share list with the file attached; the person picks WhatsApp there;
// - computers: save the file and open WhatsApp Web, where it is dragged into a chat;
// - a share link is only text, so WhatsApp itself can open with the message already written.

export const WHATSAPP_WEB = "https://web.whatsapp.com/"

/** Opens WhatsApp (the app on a phone, the website on a computer) with this message ready to send */
export function whatsappMessageUrl(message: string) {
  return `https://wa.me/?text=${encodeURIComponent(message)}`
}

/** Can this browser hand this exact file to another app? Each browser only allows some file types. */
export function canShareFile(file: File) {
  try {
    return typeof navigator.share === "function" && !!navigator.canShare?.({ files: [file] })
  } catch {
    return false
  }
}

/** Phones and tablets, where the share list has WhatsApp in it */
export function isTouchDevice() {
  return window.matchMedia("(pointer: coarse)").matches
}

export type ShareOutcome = "shared" | "cancelled" | "failed"

/** Opens the device's share list. Must be called straight from a tap or click. */
export async function openShareList(data: ShareData): Promise<ShareOutcome> {
  try {
    await navigator.share(data)
    return "shared"
  } catch (error) {
    // closing the list is a choice, not a problem
    return error instanceof DOMException && error.name === "AbortError" ? "cancelled" : "failed"
  }
}
