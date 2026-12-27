// Builds the site's three font files into src/app/fonts (run once with `npm run fonts`, then commit
// the outputs). The fonts come from the @fontsource-variable packages (SIL Open Font License 1.1);
// only their woff2 files and licence texts are used, so nothing loads from a font service.
//  - Archivo (display): subset to the wdth 100-125 and wght 500-800 ranges and the Latin characters
//    the site uses, which takes it from about 100 KB to about 40 KB
//  - Atkinson Hyperlegible Next (text) and Atkinson Hyperlegible Mono (figures): copied as they are
// It also removes the fonts of the previous design once nothing in src refers to them.

import { copyFile, readdir, readFile, rm, stat, writeFile } from "node:fs/promises"
import { createRequire } from "node:module"
import { dirname, join, relative } from "node:path"
import { fileURLToPath } from "node:url"

const require = createRequire(import.meta.url)
const subsetFont = require("subset-font")

const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const out = join(root, "src", "app", "fonts")
const pkg = (name) => dirname(require.resolve(`@fontsource-variable/${name}/package.json`))

/** Every code point in the given inclusive ranges, as one string */
function charactersIn(ranges) {
  let text = ""
  for (const [from, to = from] of ranges) for (let c = from; c <= to; c++) text += String.fromCodePoint(c)
  return text
}

// Basic Latin, Latin-1 (accents, ×, ·, nbsp), dashes, quotes, bullets and the ellipsis, per mille and
// angle quotes, the euro sign, the trade mark and the true minus sign. There is no arrow (U+2192) on
// purpose: arrows in the UI are icons.
const DISPLAY_TEXT = charactersIn([
  [0x20, 0x7e],
  [0xa0, 0xff],
  [0x2010, 0x2027],
  [0x2030, 0x203a],
  [0x20ac],
  [0x2122],
  [0x2212],
])

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB (${bytes.toLocaleString("en")} B)`
const sizes = {}

async function record(file) {
  sizes[file] = (await stat(join(out, file))).size
}

// 1. Archivo, subset
const archivoSource = join(pkg("archivo"), "files", "archivo-latin-wdth-normal.woff2")
let archivoSubset = true
try {
  const font = await subsetFont(await readFile(archivoSource), DISPLAY_TEXT, {
    targetFormat: "woff2",
    variationAxes: { wdth: { min: 100, max: 125 }, wght: { min: 500, max: 800 } },
    // Keep only the glyphs of the characters above, not the 74 extra glyphs that substitution
    // features can reach (fi/fl/ff ligatures, fraction, old-style, tabular and proportional figures).
    // The display face never shows them: every heading style has non-zero tracking, and browsers
    // turn optional ligatures off whenever letter-spacing is not zero; figures use the mono face.
    // Kerning is positioning (GPOS), so it stays. This saves about 8.7 KB (52.6 KB to 43.9 KB).
    noLayoutClosure: true,
  })
  await writeFile(join(out, "Archivo-Display.woff2"), font)
} catch (error) {
  // Fallback from the build spec: ship the full file under the same name
  archivoSubset = false
  await copyFile(archivoSource, join(out, "Archivo-Display.woff2"))
  console.warn(`! Archivo could not be subset (${error.message}); copied the full font instead.`)
  console.warn('! In src/app/layout.tsx set the display font to weight "100 900" and font-stretch "62% 125%".')
}
await record("Archivo-Display.woff2")

// 2-3. Atkinson Hyperlegible Next and Mono, copied unchanged
const copies = [
  ["atkinson-hyperlegible-next", "atkinson-hyperlegible-next-latin-wght-normal.woff2", "AtkinsonHyperlegibleNext-Variable.woff2"],
  ["atkinson-hyperlegible-mono", "atkinson-hyperlegible-mono-latin-wght-normal.woff2", "AtkinsonHyperlegibleMono-Variable.woff2"],
]
for (const [name, file, target] of copies) {
  await copyFile(join(pkg(name), "files", file), join(out, target))
  await record(target)
}

// 4. The licences travel with the fonts
const licences = [
  ["archivo", "Archivo-OFL.txt"],
  ["atkinson-hyperlegible-next", "AtkinsonHyperlegibleNext-OFL.txt"],
  ["atkinson-hyperlegible-mono", "AtkinsonHyperlegibleMono-OFL.txt"],
]
for (const [name, target] of licences) await copyFile(join(pkg(name), "LICENSE"), join(out, target))

// 5. Remove the previous design's fonts, but only once no source file refers to them
const retired = [
  "Geist-Variable.woff2",
  "GeistMono-Variable.woff2",
  "Geist-OFL.txt",
  "BricolageGrotesque-Variable.woff2",
  "BricolageGrotesque-OFL.txt",
]

async function sourceFiles(dir) {
  const found = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) found.push(...(await sourceFiles(path)))
    else if (/\.(tsx?|jsx?|mjs|css)$/.test(entry.name)) found.push(path)
  }
  return found
}

const stillUsed = []
for (const file of await sourceFiles(join(root, "src"))) {
  const text = await readFile(file, "utf8")
  if (/Geist-Variable|GeistMono-Variable|BricolageGrotesque-Variable/.test(text)) stillUsed.push(relative(root, file))
}
if (stillUsed.length) {
  console.warn(`! Kept the old fonts: still referenced by ${stillUsed.join(", ")}`)
} else {
  for (const file of retired) await rm(join(out, file), { force: true })
}

// Report
const firstView = sizes["Archivo-Display.woff2"] + sizes["AtkinsonHyperlegibleNext-Variable.woff2"]
const all = firstView + sizes["AtkinsonHyperlegibleMono-Variable.woff2"]
console.log(`Fonts written to ${relative(root, out)}`)
for (const [file, bytes] of Object.entries(sizes)) console.log(`  ${file.padEnd(42)} ${kb(bytes)}`)
console.log(`  Preloaded (display + text):                ${kb(firstView)}`)
console.log(`  All three (the figures face is not preloaded): ${kb(all)}`)
if (!archivoSubset) process.exitCode = 1
if (all > 100 * 1024) {
  console.warn("! The three fonts together are over the 100 KB first-view budget.")
  process.exitCode = 1
}
