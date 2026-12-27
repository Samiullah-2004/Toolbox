// The poster harness (amendment A1): a tiny Vite page that mounts the WebGL stack engine with no Next
// server, for rendering the posters, the OG image and the icons, and for visual and frame-time checks.
// Started by scripts/render-posters.mjs (createServer, port 5199) or by hand:
//   npx vite --config scripts/poster-harness/vite.config.mjs
import path from "node:path"
import { fileURLToPath } from "node:url"
import { defineConfig } from "vite"

const here = path.dirname(fileURLToPath(import.meta.url))
const web = path.resolve(here, "../..")

export default defineConfig({
  root: here,
  publicDir: path.join(web, "public"),
  resolve: { alias: { "@": path.join(web, "src") } },
  server: { host: "127.0.0.1", port: 5199, strictPort: true, fs: { allow: [path.resolve(web, "../..")] } },
  clearScreen: false,
  logLevel: "warn",
})
