// The CSS stack gallery (P2A): every CSS 3D drawing from src/components/stack in light, dark and the
// studio band, with a full/calm motion switch. No Next server, no Tailwind.
//   npx vite --config scripts/stage-harness/vite.config.mjs --port 5198
// The design tokens are read from src/app/globals.css when the page loads (virtual:tokens.css), so
// the gallery always shows the real values.
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { defineConfig } from "vite"

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, "../..")
const globals = path.join(web, "src/app/globals.css")

/** Top-level rule blocks whose selector is :root, .dark or ":root, .dark", copied verbatim. */
function tokenBlocks(css) {
  const out = []
  let i = 0
  while (i < css.length) {
    const open = css.indexOf("{", i)
    if (open < 0) break
    const selector = css.slice(i, open).replace(/\/\*[\s\S]*?\*\//g, "").trim()
    let depth = 1
    let j = open + 1
    while (j < css.length && depth > 0) {
      if (css[j] === "{") depth++
      else if (css[j] === "}") depth--
      j++
    }
    if (/^(:root|\.dark)(\s*,\s*(:root|\.dark))*$/.test(selector)) out.push(`${selector} ${css.slice(open, j)}`)
    i = j
  }
  return out.join("\n")
}

function tokens() {
  const id = "virtual:tokens.css"
  return {
    name: "toolbox-tokens",
    resolveId: (s) => (s === id ? "\0" + id : null),
    load(s) {
      if (s !== "\0" + id) return null
      this.addWatchFile(globals)
      return tokenBlocks(fs.readFileSync(globals, "utf8"))
    },
  }
}

export default defineConfig({
  root: here,
  plugins: [tokens()],
  resolve: {
    alias: [
      { find: "next/link", replacement: path.join(here, "shims/next-link.tsx") },
      { find: "@", replacement: path.join(web, "src") },
    ],
  },
  oxc: { jsx: { runtime: "automatic", importSource: "react" } },
  server: { host: "127.0.0.1", port: 5198, strictPort: true, fs: { allow: [path.resolve(web, "../..")] } },
  clearScreen: false,
  logLevel: "warn",
})
