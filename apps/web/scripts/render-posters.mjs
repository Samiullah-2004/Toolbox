// Renders everything that is drawn from the 3D scene ahead of time (npm run posters):
//   public/stage/<tab>-<wide|narrow>.webp + src/components/three/posters.ts   the hero's still pictures
//   src/app/opengraph-image.png                                               the link preview card
//   public/icons/*.png + src/app/apple-icon.png                               the app icons, from the SVGs
// Usage: node scripts/render-posters.mjs [--only posters|og|icons]
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { createServer } from "vite"
import { connectChrome, openPage } from "./lib/cdp.mjs"

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : null
const wants = (job) => !only || only === job
const TABS = ["pdf", "video", "audio", "image", "speech", "utility"]
// stage size in CSS px (posters are saved at 2×) and the largest file we accept
const SIZES = { wide: { w: 750, h: 500, budget: 90 * 1024 }, narrow: { w: 360, h: 324, budget: 45 * 1024 } }

const vite = await createServer({ configFile: path.join(web, "scripts/poster-harness/vite.config.mjs") })
await vite.listen()
const base = "http://127.0.0.1:5199"
const chrome = await connectChrome()

async function scene(query, options) {
  const page = await openPage(chrome.browser, options)
  await page.goto(`${base}/?${query}`)
  const state = await page.waitFor("document.documentElement.dataset.scene", 90000)
  if (state !== "ready") throw new Error(`${query}: ${await page.evaluate("JSON.stringify(window.__harness)")}\n${page.console.join("\n")}`)
  return page
}

try {
  if (wants("posters")) {
    const outDir = path.join(web, "public/stage")
    fs.mkdirSync(outDir, { recursive: true })
    const manifest = {}
    for (const tab of TABS) {
      manifest[tab] = {}
      for (const [composition, size] of Object.entries(SIZES)) {
        let poster = null
        for (const quality of [0.86, 0.8]) {
          const page = await scene(`tab=${tab}&composition=${composition}&mode=poster&tier=full&w=${size.w}&h=${size.h}&q=${quality}`, { width: size.w, height: size.h, transparent: true })
          poster = await page.evaluate("window.__toolboxPoster")
          await page.close()
          if (poster.bytes <= size.budget) break
        }
        if (poster.bytes > size.budget) throw new Error(`${tab}-${composition} is ${poster.bytes} bytes, over the ${size.budget} budget`)
        fs.writeFileSync(path.join(outDir, `${tab}-${composition}.webp`), Buffer.from(poster.blobBase64, "base64"))
        const round = (n) => Math.round(n * 1e4) / 1e4
        manifest[tab][composition] = {
          src: `/stage/${tab}-${composition}.webp`,
          width: poster.width,
          height: poster.height,
          anchors: poster.anchors.map((a) => ({ x: round(a.x), y: round(a.y) })),
        }
        console.log(`${tab}-${composition}.webp ${(poster.bytes / 1024).toFixed(1)} KB`)
      }
    }
    const file = path.join(web, "src/components/three/posters.ts")
    const source = fs.readFileSync(file, "utf8")
    const marker = "export const posters"
    fs.writeFileSync(
      file,
      source.slice(0, source.indexOf(marker)).replace(/^\/\/ Until the posters.*\r?\n/m, "") +
        `export const posters: Record<CategoryId, { wide: PosterEntry; narrow: PosterEntry }> | null = ${JSON.stringify(manifest, null, 2)}\n`
    )
  }

  if (wants("og")) {
    const page = await scene("og=1&tab=pdf&ss=2", { width: 1200, height: 630 })
    await page.screenshot(path.join(web, "src/app/opengraph-image.png"))
    await page.close()
    fs.writeFileSync(path.join(web, "src/app/opengraph-image.alt.txt"), "Toolbox: a PDF drawn as an exploded view, its five pages pulled apart.")
    console.log("opengraph-image.png")
  }

  if (wants("icons")) {
    for (const [svg, name] of [["icon", "icon"], ["maskable", "maskable"]]) {
      const page = await scene(`icon=/icons/${svg}.svg`, { width: 400, height: 400 })
      const icons = await page.evaluate("window.__icons")
      await page.close()
      for (const size of [192, 512]) fs.writeFileSync(path.join(web, `public/icons/${name}-${size}.png`), Buffer.from(icons[size], "base64"))
      if (svg === "maskable") fs.writeFileSync(path.join(web, "src/app/apple-icon.png"), Buffer.from(icons[180], "base64"))
      console.log(`${name} icons`)
    }
  }
} finally {
  await chrome.close()
  await vite.close()
}
process.exit(0)
