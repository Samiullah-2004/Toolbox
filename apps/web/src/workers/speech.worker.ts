// The speech Web Worker: writes down what is said in a recording with OpenAI's Whisper model,
// entirely on this device. The model downloads once, then the browser keeps it.

import {
  AutomaticSpeechRecognitionPipeline,
  AutoProcessor,
  AutoTokenizer,
  Tensor,
  WhisperForConditionalGeneration,
  WhisperTextStreamer,
  type PreTrainedModel,
  type Processor,
} from "@huggingface/transformers"
import type { SpeechRequest, SpeechResponse } from "@/lib/speech/engine"
import { doubtfulParts, pieceSeconds, pieceSound, recordingTime, SPEECH_RATE } from "@/lib/speech/sound"
import { onlyNoise, type Segment } from "@/lib/speech/subtitles"
import { setUpModels } from "@/workers/model-setup"

const post = (message: SpeechResponse) => (self as unknown as Worker).postMessage(message)

/** Which language is spoken: the model's own first guess, one step before it starts writing */
async function findLanguage(model: PreTrainedModel, processor: Processor, sound: Float32Array): Promise<string> {
  const { input_features } = await processor(sound)
  const settings = model.generation_config as unknown as { decoder_start_token_id: number; lang_to_id: Record<string, number> }
  const start = new Tensor("int64", BigInt64Array.from([BigInt(settings.decoder_start_token_id)]), [1, 1])
  const { logits } = await model({ input_features, decoder_input_ids: start })
  const scores = logits.data as Float32Array
  const row = scores.length - logits.dims.at(-1)
  let best = ""
  let bestScore = -Infinity
  for (const [token, id] of Object.entries(settings.lang_to_id)) {
    if (scores[row + id] > bestScore) {
      bestScore = scores[row + id]
      best = token.replace(/[<|>]/g, "")
    }
  }
  // Spoken Urdu sounds like Hindi (and Punjabi), and would be written in the Hindi alphabet; Toolbox is for Urdu
  return best === "hi" || best === "pa" ? "ur" : best
}

self.onmessage = async (event: MessageEvent<SpeechRequest>) => {
  const { model: source, samples, pieces, language: chosen } = event.data
  try {
    setUpModels([source], (loaded, total) => post({ stage: "download", loaded, total }))
    const { id, revision } = source
    const [model, tokenizer, processor] = await Promise.all([
      WhisperForConditionalGeneration.from_pretrained(id, {
        revision,
        device: "wasm",
        dtype: { encoder_model: "q8", decoder_model_merged: "q8" },
      }),
      AutoTokenizer.from_pretrained(id, { revision }),
      AutoProcessor.from_pretrained(id, { revision }),
    ])
    const listen = new AutomaticSpeechRecognitionPipeline({ task: "automatic-speech-recognition", model, tokenizer, processor } as never)
    post({ stage: "work", fraction: 0 })

    const language = chosen ?? (await findLanguage(model, processor, pieceSound(samples, pieces[0])))
    /** Writes down up to 30 seconds of sound; times are in seconds from its start */
    const write = async (sound: Float32Array, onTime?: (seconds: number) => void): Promise<Segment[]> => {
      const length = sound.length / SPEECH_RATE
      // the model says how far it has listened after every sentence
      const streamer = new WhisperTextStreamer(tokenizer as never, { callback_function: () => {}, on_chunk_end: onTime })
      const { chunks = [] } = (await listen(sound, { language, task: "transcribe", return_timestamps: true, streamer } as never)) as {
        chunks?: { text: string; timestamp: [number, number | null] }[]
      }
      return chunks.map(({ text, timestamp }) => {
        const start = Math.min(timestamp[0] ?? 0, length)
        return { text, start, end: Math.min(length, Math.max(start, timestamp[1] ?? length)) }
      })
    }

    const segments: Segment[] = []
    let reached = 0
    for (const [i, piece] of pieces.entries()) {
      const sound = pieceSound(samples, piece)
      const written = await write(sound, (time) => {
        // it goes back to listen to the last words again, and times start over: the bar must not
        reached = Math.max(reached, (i + Math.min(0.97, time / pieceSeconds(piece))) / pieces.length)
        post({ stage: "work", fraction: reached })
      })
      // where it seems to have skipped a sentence, that stretch is listened to again, on its own
      const better: Segment[] = []
      const replaced = new Set<number>()
      for (const { start, end, line } of doubtfulParts(sound, written).slice(0, 3)) {
        const again = await write(sound.slice(Math.floor(start * SPEECH_RATE), Math.ceil(end * SPEECH_RATE)))
        const letters = again.reduce((sum, s) => sum + s.text.trim().length, 0)
        // the second try counts only when it heard more than the first
        if (onlyNoise(again, end - start) || (line !== undefined && letters <= written[line].text.trim().length + 3)) continue
        if (line !== undefined) replaced.add(line)
        better.push(...again.map((s) => ({ ...s, start: s.start + start, end: s.end + start })))
      }
      const lines = [...written.filter((_, n) => !replaced.has(n)), ...better].sort((a, b) => a.start - b.start)
      for (const { text, start, end } of lines) {
        segments.push({ text, start: recordingTime(piece, start, "start"), end: recordingTime(piece, end, "end") })
      }
      post({ stage: "work", fraction: (i + 1) / pieces.length })
    }
    post({ ok: true, segments, language })
  } catch (error) {
    post({ ok: false, message: error instanceof Error ? `${error.name}: ${error.message}` : String(error) })
  }
}
