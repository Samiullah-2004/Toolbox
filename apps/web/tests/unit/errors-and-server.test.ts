import { afterEach, describe, expect, it, vi } from "vitest"
import { FriendlyError, friendlyError, GENERAL_MESSAGE, OFFLINE_MESSAGE } from "@/lib/errors"
import { ImageError } from "@/lib/image/image"
import { MediaError } from "@/lib/media/ffmpeg"
import { PdfEngineError } from "@/lib/pdf/engine"
import { askServer, callServer, ServerError } from "@/lib/server"

describe("friendlyError: every failure in plain words", () => {
  it("shows Toolbox's own messages as they are", () => {
    expect(friendlyError(new FriendlyError("Choose a smaller size."))).toBe("Choose a smaller size.")
    for (const error of [new ServerError("a"), new MediaError("b"), new ImageError("c"), new PdfEngineError("d")]) {
      expect(error).toBeInstanceOf(FriendlyError)
      expect(friendlyError(error)).toBe(error.message)
    }
  })

  it.each([
    [new DOMException("x", "NotAllowedError"), /permissions/],
    [new DOMException("x", "NotReadableError"), /moved, renamed or changed/],
    [new DOMException("x", "NotFoundError"), /wasn't found/],
    [new DOMException("x", "QuotaExceededError"), /storage space/],
    [new DOMException("x", "TimeoutError"), /took too long/],
    [new TypeError("Failed to fetch"), /internet/],
    [new RangeError("Array buffer allocation failed"), /memory/],
    [new Error("wasm: out of memory"), /memory/],
  ])("translates %s", (error, expected) => {
    expect(friendlyError(error)).toMatch(expected)
  })

  it("never shows technical messages to people", () => {
    for (const error of [new Error("RuntimeError: unreachable"), new TypeError("Cannot read properties of undefined"), "weird", null, undefined]) {
      expect(friendlyError(error)).toBe(GENERAL_MESSAGE)
    }
    expect(OFFLINE_MESSAGE).not.toMatch(/fetch|TypeError/)
  })
})

describe("askServer: quick questions to the Toolbox server", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("returns the answer", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ found: true }), { status: 200 })))
    await expect(askServer<{ found: boolean }>("/scan/corners", { file: new Blob(["x"]) })).resolves.toEqual({ found: true })
  })

  it("passes on the server's own explanation", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ detail: "This PDF is protected with a password." }), { status: 422 })))
    await expect(askServer("/redact/find", {})).rejects.toThrow("This PDF is protected with a password.")
  })

  it("says the server can't be reached when the network fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))))
    const error: unknown = await askServer("/detect", {}).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ServerError)
    expect((error as ServerError).message).toMatch(/can't be reached/)
  })

  it("uses a general message when the server's answer isn't readable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>502 Bad Gateway</html>", { status: 502 })))
    await expect(askServer("/detect", {})).rejects.toThrow(/Something went wrong on the server/)
  })

  it("lets Cancel through as a cancel, not an error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new DOMException("aborted", "AbortError"))))
    await expect(askServer("/detect", {})).rejects.toMatchObject({ name: "AbortError" })
  })
})

/** A stand-in for the browser's XMLHttpRequest, so callServer can be tested without a server */
class FakeRequest {
  static last: FakeRequest
  static answer: { status: number; body: string; headers?: Record<string, string> } | "network-error" = { status: 200, body: "ok" }
  upload: { onprogress?: (e: { lengthComputable: boolean; loaded: number; total: number }) => void; onload?: () => void } = {}
  onload?: () => void
  onerror?: () => void
  status = 0
  response: ArrayBuffer = new ArrayBuffer(0)
  responseType = ""
  sent: FormData | null = null
  aborted = false
  url = ""
  private headers: Record<string, string> = {}
  constructor() {
    FakeRequest.last = this
  }
  open(_method: string, url: string) {
    this.url = url
  }
  abort() {
    this.aborted = true
  }
  getResponseHeader(name: string) {
    return this.headers[name] ?? null
  }
  send(form: FormData) {
    this.sent = form
    queueMicrotask(() => {
      this.upload.onprogress?.({ lengthComputable: true, loaded: 50, total: 100 })
      this.upload.onload?.()
      const answer = FakeRequest.answer
      if (answer === "network-error") return this.onerror?.()
      this.status = answer.status
      this.headers = answer.headers ?? {}
      this.response = new TextEncoder().encode(answer.body).buffer as ArrayBuffer
      this.onload?.()
    })
  }
}

describe("callServer: sending a file to a server tool", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("sends every field, reports progress and returns the result", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeRequest)
    FakeRequest.answer = { status: 200, body: "PDF", headers: { "X-Pages": "3", "Content-Type": "application/pdf" } }
    const progress: number[] = []
    const photos = [new Blob(["a"]), new Blob(["b"])]
    const reply = await callServer("/scan", { files: photos, look: "bw" }, new AbortController().signal, (p) => progress.push(p))
    expect(new TextDecoder().decode(reply.bytes)).toBe("PDF")
    expect(reply.header("X-Pages")).toBe("3")
    expect(FakeRequest.last.url).toMatch(/\/scan$/)
    expect(FakeRequest.last.sent!.getAll("files")).toHaveLength(2) // a list goes as the same field, repeated
    expect(FakeRequest.last.sent!.get("look")).toBe("bw")
    expect(progress[0]).toBeCloseTo(0.2) // half uploaded = 20%: uploading is the first 40%
    expect(progress.at(-1)).toBe(1)
  })

  it("shows the server's explanation, or a general one for setting problems", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeRequest)
    FakeRequest.answer = { status: 413, body: JSON.stringify({ detail: "Files for server tools must be under 10 MB." }) }
    await expect(callServer("/ocr", {}, new AbortController().signal, () => {})).rejects.toThrow("under 10 MB")
    FakeRequest.answer = { status: 422, body: JSON.stringify({ detail: [{ loc: ["body", "language"], msg: "bad" }] }) }
    await expect(callServer("/ocr", {}, new AbortController().signal, () => {})).rejects.toThrow(/settings isn't valid/)
  })

  it("says the server can't be reached when the connection fails", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeRequest)
    FakeRequest.answer = "network-error"
    await expect(callServer("/ocr", {}, new AbortController().signal, () => {})).rejects.toThrow(/can't be reached/)
  })

  it("stops the upload when the person presses Cancel", async () => {
    vi.stubGlobal("XMLHttpRequest", FakeRequest)
    const controller = new AbortController()
    controller.abort()
    await expect(callServer("/ocr", {}, controller.signal, () => {})).rejects.toMatchObject({ name: "AbortError" })
  })
})
