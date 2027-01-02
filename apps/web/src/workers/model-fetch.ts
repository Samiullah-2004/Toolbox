// Downloads for the AI models, made to survive a weak connection. The models are 77 to 250 MB, and on
// mobile internet a connection often drops half-way: this carries on from the last byte instead of
// starting again. Given to transformers.js as its `fetch`.

const STALLED_MS = 30_000
const TRIES = 7 // in a row, once a download is on its way
const FIRST_TRIES = 5 // about 10 seconds: nothing has been downloaded yet, so say it sooner

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
const pause = (attempt: number) => wait(Math.min(8000, 700 * 2 ** attempt))
const worthRetrying = (status: number) => status === 429 || status === 408 || status >= 500

/** Fetches, trying again when the connection fails or the server is busy. A stalled answer counts as failed. */
async function open(url: RequestInfo | URL, init: RequestInit | undefined, tries: number) {
  for (let attempt = 0; ; attempt++) {
    const control = new AbortController()
    const timer = setTimeout(() => control.abort(), STALLED_MS)
    try {
      const response = await fetch(url, { ...init, signal: control.signal })
      if (!worthRetrying(response.status) || attempt >= tries - 1) return { response, control }
      control.abort()
    } catch (error) {
      // with no internet at all, two quick tries are enough: say so instead of keeping the person waiting
      const offline = typeof navigator !== "undefined" && navigator.onLine === false
      if (attempt >= tries - 1 || (offline && attempt >= 1)) throw error instanceof TypeError ? error : new TypeError("network: the download stalled")
    } finally {
      clearTimeout(timer)
    }
    await pause(attempt)
  }
}

/** Reads one part, or fails if nothing arrives for a while */
async function read(reader: ReadableStreamDefaultReader<Uint8Array>) {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      reader.read(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new TypeError("network: the download stalled")), STALLED_MS)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

/** `onBytes` hears how many bytes of the big model files have arrived (never called for files the browser already keeps) */
export function modelFetch(onBytes: (count: number) => void) {
  return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input)
    const headers = new Headers(init?.headers)

    // Before loading a word list, transformers.js asks the internet whether its settings file exists, every
    // time, even when the browser already keeps the whole model (loadTokenizer in tokenization_utils.js).
    // Every model Toolbox uses has one, so the answer is given here: no waiting, and it works offline.
    if (headers.has("Range") && /\/tokenizer_config\.json$/.test(url)) {
      return new Response("{", { status: 206, headers: { "Content-Range": "bytes 0-0/1", "Content-Type": "application/json" } })
    }

    const isModel = /\.onnx(\?|$)/.test(url) && !headers.has("Range")

    if (!isModel) {
      // small files (settings, word lists): read whole, and simply asked for again if they are cut off
      for (let attempt = 0; ; attempt++) {
        const { response } = await open(input, init, FIRST_TRIES)
        if (headers.has("Range") || !response.ok) return response
        try {
          const body = await response.arrayBuffer()
          return new Response(body, { status: 200, headers: { "Content-Type": response.headers.get("Content-Type") ?? "", "Content-Length": String(body.byteLength) } })
        } catch (error) {
          if (attempt >= TRIES - 1) throw error
          await pause(attempt)
        }
      }
    }

    const first = await open(input, init, FIRST_TRIES)
    if (!first.response.ok || !first.response.body) return first.response
    const size = Number(first.response.headers.get("Content-Length")) || 0
    let control = first.control
    let reader = first.response.body.getReader()
    let received = 0
    let skip = 0 // bytes to pass over, when a server starts from the beginning again
    let failures = 0

    const carryOn = async (reason: unknown) => {
      control.abort()
      if (++failures > TRIES || !size) throw reason
      await pause(failures - 1)
      const partly = new Headers(init?.headers)
      partly.set("Range", `bytes=${received}-`)
      const next = await open(input, { ...init, headers: partly }, 1)
      if (!next.response.ok || !next.response.body) throw new TypeError(`network: the server answered ${next.response.status}`)
      control = next.control
      skip = next.response.status === 206 ? 0 : received
      reader = next.response.body.getReader()
    }

    const body = new ReadableStream<Uint8Array>({
      async pull(stream) {
        for (;;) {
          let problem: unknown
          try {
            const { done, value } = await read(reader)
            if (!done) {
              const fresh = skip ? value.subarray(Math.min(skip, value.length)) : value
              skip -= value.length - fresh.length
              if (!fresh.length) continue
              failures = 0
              received += fresh.length
              onBytes(fresh.length)
              stream.enqueue(fresh)
              return
            }
            if (!size || received >= size) {
              stream.close()
              return
            }
            problem = new TypeError("network: the download ended early")
          } catch (error) {
            problem = error
          }
          // try to carry on until it works, or until it has failed too many times in a row
          for (;;) {
            try {
              await carryOn(problem)
              break
            } catch (error) {
              if (failures > TRIES || !size) {
                stream.error(error)
                return
              }
              problem = error
            }
          }
        }
      },
      cancel() {
        control.abort()
      },
    })
    return new Response(body, {
      status: 200,
      headers: { "Content-Type": "application/octet-stream", ...(size ? { "Content-Length": String(size) } : {}) },
    })
  }
}
