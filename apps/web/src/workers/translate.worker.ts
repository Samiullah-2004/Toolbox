// The translation Web Worker: translates sentences with the OPUS-MT models, entirely on this device.
// Each model downloads once, then the browser keeps it.

import { AutoModelForSeq2SeqLM, AutoTokenizer, type Tensor } from "@huggingface/transformers"
import type { TranslateRequest, TranslateResponse } from "@/lib/speech/engine"
import { withoutLoops } from "@/lib/speech/subtitles"
import { setUpModels } from "@/workers/model-setup"

const post = (message: TranslateResponse) => (self as unknown as Worker).postMessage(message)

self.onmessage = async (event: MessageEvent<TranslateRequest>) => {
  const { route, sentences } = event.data
  try {
    setUpModels(route, (loaded, total) => post({ stage: "download", loaded, total }))
    let texts = sentences
    for (const [step, { id, revision }] of route.entries()) {
      const [model, tokenizer] = await Promise.all([
        AutoModelForSeq2SeqLM.from_pretrained(id, { revision, device: "wasm", dtype: "q8" }),
        AutoTokenizer.from_pretrained(id, { revision }),
      ])
      if (step === 0) post({ stage: "work", fraction: 0 })
      // the same line often comes back ("Yes.", "Thank you."): it is translated once
      const known = new Map<string, string>()
      const translated: string[] = []
      for (const [i, text] of texts.entries()) {
        let result = known.get(text)
        if (result === undefined) {
          const output = (await model.generate({ ...tokenizer(text, { truncation: true }), max_new_tokens: 256 } as never)) as Tensor
          result = withoutLoops(tokenizer.batch_decode(output, { skip_special_tokens: true })[0].trim()) || text
          known.set(text, result)
        }
        translated.push(result)
        post({ stage: "work", fraction: (step + (i + 1) / texts.length) / route.length })
      }
      texts = translated
      // one model at a time in memory
      await model.dispose()
    }
    post({ ok: true, sentences: texts })
  } catch (error) {
    post({ ok: false, message: error instanceof Error ? `${error.name}: ${error.message}` : String(error) })
  }
}
