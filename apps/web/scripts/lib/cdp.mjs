// A small raw Chrome DevTools Protocol client (Node 24: global WebSocket and fetch), for the poster
// renderer and the harness checks. It attaches to a running Chrome (CDP_URL, default the headless
// SwiftShader Chrome on :9333) or launches its own with a temp profile, opens its own tabs, and
// only ever closes what it opened.

import { spawn } from "node:child_process"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const CHROME = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe"

async function version(base) {
  try {
    const res = await fetch(`${base}/json/version`, { signal: AbortSignal.timeout(1500) })
    return res.ok ? await res.json() : null
  } catch {
    return null
  }
}

/** Connects to Chrome. Returns { browser, close } where close() never kills a Chrome it did not start. */
export async function connectChrome({ url = process.env.CDP_URL || "http://127.0.0.1:9333", launchPort = 9334, flags = [] } = {}) {
  let info = await version(url)
  let child = null
  let profile = null
  if (!info) {
    profile = fs.mkdtempSync(path.join(os.tmpdir(), "toolbox-posters-"))
    child = spawn(
      CHROME,
      [
        "--headless=new",
        `--remote-debugging-port=${launchPort}`,
        `--user-data-dir=${profile}`,
        "--enable-unsafe-swiftshader",
        "--use-angle=swiftshader",
        "--ignore-gpu-blocklist",
        "--no-first-run",
        "--hide-scrollbars",
        ...flags,
        "about:blank",
      ],
      { stdio: "ignore" }
    )
    url = `http://127.0.0.1:${launchPort}`
    for (let i = 0; i < 60 && !info; i++) {
      await sleep(250)
      info = await version(url)
    }
    if (!info) throw new Error(`Chrome did not start at ${CHROME}`)
  }
  const browser = await openSocket(info.webSocketDebuggerUrl)
  return {
    browser,
    launched: !!child,
    async close() {
      browser.socket.close()
      if (child) {
        child.kill()
        await sleep(400)
        try {
          fs.rmSync(profile, { recursive: true, force: true })
        } catch {
          // the profile folder is in the temp dir; a locked file can stay behind
        }
      }
    },
  }
}

async function openSocket(wsUrl) {
  const socket = new WebSocket(wsUrl)
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true })
    socket.addEventListener("error", reject, { once: true })
  })
  let nextId = 1
  const pending = new Map()
  const listeners = new Set()
  socket.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data)
    if (msg.id && pending.has(msg.id)) {
      const p = pending.get(msg.id)
      pending.delete(msg.id)
      if (msg.error) p.reject(new Error(`${p.method}: ${msg.error.message}`))
      else p.resolve(msg.result)
    } else if (msg.method) {
      for (const l of listeners) l(msg)
    }
  })
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = nextId++
      pending.set(id, { resolve, reject, method })
      socket.send(JSON.stringify({ id, method, params, sessionId }))
    })
  return { socket, send, on: (fn) => (listeners.add(fn), () => listeners.delete(fn)) }
}

/** Opens a new tab of its own and returns a page handle bound to its session */
export async function openPage(browser, { width = 1280, height = 800, dpr = 1, transparent = false } = {}) {
  const { targetId } = await browser.send("Target.createTarget", { url: "about:blank" })
  const { sessionId } = await browser.send("Target.attachToTarget", { targetId, flatten: true })
  const send = (method, params = {}) => browser.send(method, params, sessionId)
  const console = []
  browser.on((msg) => {
    if (msg.sessionId !== sessionId) return
    if (msg.method === "Runtime.consoleAPICalled") console.push(`${msg.params.type}: ${msg.params.args.map((a) => a.value ?? a.description).join(" ")}`)
    if (msg.method === "Runtime.exceptionThrown") console.push(`exception: ${msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text}`)
  })
  await send("Page.enable")
  await send("Runtime.enable")
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: dpr, mobile: false })
  if (transparent) await send("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } })

  const page = {
    targetId,
    sessionId,
    send,
    console,
    async goto(url) {
      await send("Page.navigate", { url })
    },
    async evaluate(expression, { awaitPromise = true } = {}) {
      const res = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise })
      if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description ?? res.exceptionDetails.text)
      return res.result?.value
    },
    async waitFor(expression, timeout = 60000) {
      const start = Date.now()
      while (Date.now() - start < timeout) {
        try {
          const v = await page.evaluate(expression)
          if (v) return v
        } catch {
          // page still loading
        }
        await sleep(150)
      }
      throw new Error(`timed out waiting for ${expression}\n${console.join("\n")}`)
    },
    async screenshot(file, { format = "png", clip } = {}) {
      const res = await send("Page.captureScreenshot", { format, clip, captureBeyondViewport: false })
      fs.writeFileSync(file, Buffer.from(res.data, "base64"))
      return file
    },
    async setViewport(w, h, scale = 1) {
      await send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: scale, mobile: false })
    },
    async close() {
      try {
        await browser.send("Target.closeTarget", { targetId })
      } catch {
        // already gone
      }
    },
  }
  return page
}
