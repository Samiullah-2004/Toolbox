/// <reference types="vite/client" />
// The stage harness page. URL parameters:
//   tab=pdf|video|audio|image|speech|utility   composition=wide|narrow   mode=poster|live|static
//   tier=full|lite   motion=full|calm   w,h (stage CSS px)   ss (supersample, poster)   bg=1 (studio band)
//   og=1 (the 1200×630 OG composition)   icon=/icons/icon.svg (icon PNGs)   overlay=1 (CSS stack on top)
//   dots=1 (draw the anchors)   intro=1
// It publishes window.__harness (the engine and its info) and, for posters, window.__toolboxPoster,
// then sets <html data-scene="ready">.

import { categoryStacks } from "@/components/stack/specs"
import type { Anchor, StackEngine } from "@/components/three/stack-engine"
import { tools, type CategoryId } from "@/lib/tools"
import archivo from "@/app/fonts/Archivo-Display.woff2?url"
import atkinson from "@/app/fonts/AtkinsonHyperlegibleNext-Variable.woff2?url"
import atkinsonMono from "@/app/fonts/AtkinsonHyperlegibleMono-Variable.woff2?url"

declare global {
  interface Window {
    __harness?: { engine: StackEngine | null; anchors: readonly Anchor[]; fallback?: string; error?: string; frames: number[] }
    __toolboxPoster?: { blobBase64: string; anchors: Anchor[]; width: number; height: number; bytes: number }
    __icons?: Record<string, string>
  }
}

const q = new URLSearchParams(location.search)
if (q.get("tune")) (globalThis as unknown as { __tune?: object }).__tune = JSON.parse(q.get("tune")!)
const tab = (q.get("tab") ?? "pdf") as CategoryId
const composition = (q.get("composition") ?? "wide") as "wide" | "narrow"
const mode = (q.get("mode") ?? "poster") as "poster" | "live" | "static"
const tier = (q.get("tier") ?? "full") as "full" | "lite"
const motion = (q.get("motion") ?? "full") as "full" | "calm"
const TINT: Record<CategoryId, string> = { pdf: "#261d1a", video: "#1c2023", audio: "#1c231c", image: "#252219", speech: "#251d20", utility: "#1c2221" }

async function loadFonts() {
  const faces = [
    new FontFace("Archivo", `url(${archivo})`, { weight: "500 800", stretch: "100% 125%" }),
    new FontFace("Atkinson Hyperlegible Next", `url(${atkinson})`, { weight: "200 800" }),
    new FontFace("Atkinson Hyperlegible Mono", `url(${atkinsonMono})`, { weight: "200 800" }),
  ]
  for (const f of faces) document.fonts.add(await f.load())
  document.documentElement.style.setProperty("--ff-display", "Archivo")
  document.documentElement.style.setProperty("--ff-text", '"Atkinson Hyperlegible Next"')
  await document.fonts.ready
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "")
    r.onerror = reject
    r.readAsDataURL(blob)
  })
}

async function renderIcons(src: string) {
  const svg = await (await fetch(src)).text()
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }))
  const img = new Image()
  img.src = url
  await img.decode()
  const out: Record<string, string> = {}
  for (const size of [192, 512, 180]) {
    // draw at 4× and step down twice, so hairlines stay crisp and edges are not ringed
    let c = document.createElement("canvas")
    c.width = c.height = size * 4
    c.getContext("2d")!.drawImage(img, 0, 0, size * 4, size * 4)
    for (const s of [size * 2, size]) {
      const d = document.createElement("canvas")
      d.width = d.height = s
      const ctx = d.getContext("2d")!
      ctx.imageSmoothingQuality = "high"
      ctx.drawImage(c, 0, 0, s, s)
      c = d
    }
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"))
    out[String(size)] = blob ? await blobToBase64(blob) : ""
  }
  URL.revokeObjectURL(url)
  window.__icons = out
  document.documentElement.dataset.scene = "ready"
}

function drawDots(anchors: readonly Anchor[], overlay: HTMLElement) {
  overlay.querySelectorAll(".dot").forEach((d) => d.remove())
  for (const a of anchors) {
    const d = document.createElement("i")
    d.className = "dot"
    d.style.left = `${a.x * 100}%`
    d.style.top = `${a.y * 100}%`
    overlay.appendChild(d)
  }
}

async function main() {
  await loadFonts()
  const icon = q.get("icon")
  if (icon) return renderIcons(icon)

  const og = q.get("og") === "1"
  const stage = document.getElementById("stage")!
  const canvas = stage.querySelector("canvas")!
  const overlay = document.getElementById("overlay")!
  document.body.style.setProperty("--hero-tint", TINT[tab])
  if (q.get("bg") === "1" || og) document.body.classList.add("studio")

  let w = Number(q.get("w") ?? (composition === "wide" ? 750 : 360))
  let h = Number(q.get("h") ?? (composition === "wide" ? 500 : 324))
  if (og) {
    // OG: a 3:2 stage whose stack region (its left 62%) sits in the right half of the 1200×630 card
    h = 630
    w = 945
    stage.style.left = `${1200 - 0.62 * w - 36}px`
    const title = document.createElement("div")
    title.className = "og-title"
    const onDevice = tools.filter((t) => t.runsOn === "browser").length
    title.innerHTML = `<div class="mark">Toolbox</div><h1>Take any<br>file apart.</h1><p>${tools.length} free tools for PDFs, video, audio, images and speech. ${onDevice} of them never upload your file.</p>`
    document.body.appendChild(title)
  }
  stage.style.width = `${w}px`
  stage.style.height = `${h}px`

  const frames: number[] = []
  window.__harness = { engine: null, anchors: [], frames }
  const ss = Number(q.get("ss") ?? (mode === "poster" ? 4 : 1))
  // imported here, after ?tune= is applied (the engine reads it when its module loads)
  const { mountStackEngine } = await import("@/components/three/stack-engine")
  const engine = await mountStackEngine({
    canvas,
    stage,
    pointerTarget: document.body,
    spec: categoryStacks[tab],
    mode: og ? "poster" : mode,
    tier,
    composition: og ? "wide" : composition,
    motion,
    intro: q.get("intro") === "1",
    supersample: ss,
    allowSoftware: true,
    onAnchors: (a) => {
      window.__harness!.anchors = a.map((p) => ({ x: p.x, y: p.y }))
      if (q.get("dots") === "1") drawDots(a, overlay)
    },
    onFallback: (reason) => {
      window.__harness!.fallback = reason
    },
  })
  window.__harness.engine = engine
  if (!engine) {
    document.documentElement.dataset.scene = "failed"
    return
  }

  if (q.get("overlay") === "1") {
    // The CSS stack on top at half opacity, for the ±4 px pose check
    const [{ createRoot }, { createElement }, mod] = await Promise.all([import("react-dom/client"), import("react"), import("@/components/stack/layer-stack")])
    await import("@/styles/stack.css")
    const host = document.createElement("div")
    host.style.cssText = `position:absolute;left:0;top:0;width:${w}px;height:${h}px;opacity:.5;pointer-events:none`
    document.body.appendChild(host)
    createRoot(host).render(createElement(mod.LayerStack, { spec: categoryStacks[tab], size: "hero", labels: "none" }))
    await new Promise((r) => setTimeout(r, 400))
  }

  if (mode === "poster" || og) {
    const anchors = engine.capture()
    if (og) {
      document.documentElement.dataset.scene = "ready"
      return
    }
    // downsample the supersampled frame to 2× the stage (the poster's pixel size)
    const outW = Math.round(w * 2)
    const outH = Math.round(h * 2)
    const out = document.createElement("canvas")
    out.width = outW
    out.height = outH
    const ctx = out.getContext("2d")!
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = "high"
    ctx.drawImage(canvas, 0, 0, outW, outH)
    const quality = Number(q.get("q") ?? 0.86)
    const blob = await new Promise<Blob | null>((r) => out.toBlob(r, "image/webp", quality))
    if (!blob) throw new Error("webp encode failed")
    window.__toolboxPoster = { blobBase64: await blobToBase64(blob), anchors, width: outW, height: outH, bytes: blob.size }
    if (q.get("show") === "1") {
      // replace the canvas by the encoded poster, to look at exactly what ships
      const img = new Image()
      img.src = URL.createObjectURL(blob)
      img.style.cssText = "position:absolute;inset:0;width:100%;height:100%"
      await img.decode()
      stage.appendChild(img)
      canvas.style.visibility = "hidden"
    }
    document.documentElement.dataset.scene = "ready"
    return
  }

  // live: record frame durations for the measurement script
  let last = 0
  const tick = (now: number) => {
    if (last) frames.push(now - last)
    last = now
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  document.documentElement.dataset.scene = "ready"
}

main().catch((e: unknown) => {
  window.__harness = { engine: null, anchors: [], frames: [], error: String(e instanceof Error ? (e.stack ?? e.message) : e) }
  document.documentElement.dataset.scene = "failed"
})
