// Talks to the Toolbox server (apps/api) for the tools that need more power than a browser has.
// Files are sent over HTTPS, used for that one job, and never stored.

import { useSyncExternalStore } from "react"
import { FriendlyError } from "@/lib/errors"

export const SERVER_URL = process.env.NEXT_PUBLIC_TOOLBOX_API ?? "http://localhost:8000"

/** An error whose message is safe to show to the user as it is */
export class ServerError extends FriendlyError {
  constructor(message: string) {
    super(message)
    this.name = "ServerError"
  }
}

const OFFLINE = "The Toolbox server can't be reached right now. Check your internet, or try again in a minute."

export interface ServerReply {
  bytes: Uint8Array
  type: string
  header: (name: string) => string | null
}

/**
 * Sends a file and settings to one server tool. Reports real upload progress (the first 40%),
 * then creeps forward while the server works, so the bar never looks stuck.
 */
export function callServer(
  path: string,
  fields: Record<string, string | Blob | Blob[]>,
  signal: AbortSignal,
  onProgress: (fraction: number) => void
): Promise<ServerReply> {
  // cancelled before it started: a rejected promise like any other cancel, never a thrown error
  if (signal.aborted) return Promise.reject(new DOMException("Cancelled", "AbortError"))
  const form = new FormData()
  // a list (several photos) is sent as the same field repeated
  for (const [name, value] of Object.entries(fields)) for (const item of Array.isArray(value) ? value : [value]) form.append(name, item)

  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    let waiting: ReturnType<typeof setInterval> | undefined
    const stopWaiting = () => clearInterval(waiting)

    request.open("POST", `${SERVER_URL}${path}`)
    request.responseType = "arraybuffer"
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress((event.loaded / event.total) * 0.4)
    }
    request.upload.onload = () => {
      // uploaded: now the server works; move slowly towards 95% until it answers
      let shown = 0.4
      onProgress(shown)
      waiting = setInterval(() => {
        shown += (0.95 - shown) * 0.06
        onProgress(shown)
      }, 400)
    }
    request.onload = () => {
      stopWaiting()
      const bytes = new Uint8Array(request.response as ArrayBuffer)
      if (request.status >= 200 && request.status < 300) {
        onProgress(1)
        resolve({ bytes, type: request.getResponseHeader("Content-Type") ?? "", header: (name) => request.getResponseHeader(name) })
        return
      }
      // the server explains problems in words ({"detail": "..."}); validation errors come as a list
      let message = "Something went wrong on the server. Please try again."
      try {
        const detail = JSON.parse(new TextDecoder().decode(bytes)).detail
        if (typeof detail === "string") message = detail
        else if (request.status === 422) message = "One of the settings isn't valid. Please check them and try again."
      } catch {
        // not JSON: keep the general message
      }
      reject(new ServerError(message))
    }
    request.onerror = () => {
      stopWaiting()
      reject(new ServerError(OFFLINE))
    }
    signal.addEventListener(
      "abort",
      () => {
        stopWaiting()
        request.abort()
        reject(new DOMException("Cancelled", "AbortError"))
      },
      { once: true }
    )
    request.send(form)
  })
}

/** A quick question to the server (no file progress needed), answered in JSON */
export async function askServer<T>(path: string, fields: Record<string, string | Blob>, signal?: AbortSignal): Promise<T> {
  const form = new FormData()
  for (const [name, value] of Object.entries(fields)) form.append(name, value)
  let response: Response
  try {
    response = await fetch(`${SERVER_URL}${path}`, { method: "POST", body: form, signal })
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error
    throw new ServerError(OFFLINE)
  }
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new ServerError(typeof body.detail === "string" ? body.detail : "Something went wrong on the server. Please try again.")
  }
  return body as T
}

/* ---------- Is the server up? (checked once, shared by every tool page) ---------- */

type Status = "checking" | "online" | "offline"
let status: Status = "checking"
let started = false
const listeners = new Set<() => void>()

function check() {
  if (started) return
  started = true
  fetch(`${SERVER_URL}/health`, { signal: AbortSignal.timeout(5000) })
    .then((response) => (status = response.ok ? "online" : "offline"))
    .catch(() => (status = "offline"))
    .finally(() => listeners.forEach((listener) => listener()))
}

/** "checking", then "online" or "offline". A tool page uses it to warn before anyone uploads. */
export function useServerStatus(): Status {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      check()
      return () => listeners.delete(listener)
    },
    () => status,
    () => "checking"
  )
}

/** Try again later: the next page that asks checks afresh */
export function recheckServer() {
  started = false
  status = "checking"
  listeners.forEach((listener) => listener())
  check()
}
