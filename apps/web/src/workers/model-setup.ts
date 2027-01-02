// What the speech and translation workers share: where the engine comes from, and download progress.

import { env } from "@huggingface/transformers"
import type { Model } from "@/lib/speech/models"
import { modelFetch } from "@/workers/model-fetch"

/** Points transformers.js at this site's own engine files, and reports how much of the models has arrived */
export function setUpModels(models: Model[], onDownload: (loaded: number, total: number) => void) {
  env.allowLocalModels = false
  // the runtime that runs the models is served by this site (see scripts/copy-engines.mjs)
  env.backends.onnx.wasm!.wasmPaths = `${self.location.origin}/ort/`
  const total = models.reduce((sum, model) => sum + model.bytes, 0)
  let loaded = 0
  let told = 0
  env.fetch = modelFetch((count) => {
    loaded += count
    // several hundred small parts arrive every second; the screen needs only a few updates
    if (loaded < total && performance.now() - told < 120) return
    told = performance.now()
    onDownload(Math.min(loaded, total), total)
  })
}
