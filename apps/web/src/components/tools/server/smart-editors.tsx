"use client"

// Week 7 tools on the Toolbox server: Document Scanner, Auto-Redact, Document Type Detection,
// Noise Removal, Speech to Text, Subtitles, Translate Subtitles and Text to Speech.

import { useEffect, useRef, useState } from "react"
import { Loader2, Move } from "lucide-react"
import { Textarea } from "@/components/ui/textarea"
import { asJob, EditorWorkspace, type EditorProps } from "@/components/tools/editor-workspace"
import { ChoiceCards, Notice, SliderField } from "@/components/tools/media/media-parts"
import { Files, Shell } from "@/components/tools/server/parts"
import { ServerStatus } from "@/components/tools/server/server-editors"
import { ScanSkeleton } from "@/components/tools/tool-skeleton"
import { useToolSession } from "@/components/tools/tool-session"
import { ActionButton, fileKey } from "@/components/tools/workspace-parts"
import { useObjectUrlRef } from "@/hooks/use-object-url-ref"
import { outputName } from "@/lib/download"
import { formatBytes } from "@/lib/format"
import { askServer, callServer, ServerError } from "@/lib/server"
import { documentPhrase, readSrt } from "@/lib/text"
import type { Tool } from "@/lib/tools"

type Point = [number, number]
const SRT = "application/x-subrip"

/* ---------- Document Scanner ---------- */

/** One photo with the paper's four corners, which can be dragged (or moved with the keyboard) */
function CornerEditor({ file, corners, onChange, label }: { file: File; corners: Point[]; onChange: (corners: Point[]) => void; label: string }) {
  const box = useRef<HTMLDivElement>(null)
  const imageRef = useObjectUrlRef<HTMLImageElement>(file)
  const [dragging, setDragging] = useState<number | null>(null)
  const names = ["top left", "top right", "bottom right", "bottom left"]

  const move = (index: number, point: Point) => {
    const next = corners.map((c) => [...c] as Point)
    next[index] = [Math.min(1, Math.max(0, point[0])), Math.min(1, Math.max(0, point[1]))]
    onChange(next)
  }

  return (
    <div ref={box} className="relative mx-auto w-full max-w-sm touch-none select-none" aria-label={label} role="group">
      {/* eslint-disable-next-line @next/next/no-img-element -- a local photo */}
      <img ref={imageRef} alt="" draggable={false} className="block w-full rounded-lg" />
      <svg className="pointer-events-none absolute inset-0 size-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polygon
          points={corners.map(([x, y]) => `${x * 100},${y * 100}`).join(" ")}
          fill="rgb(255 140 50 / 0.15)"
          stroke="rgb(255 140 50)"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {corners.map(([x, y], index) => (
        <button
          key={index}
          type="button"
          aria-label={`${names[index]} corner. Drag it, or use the arrow keys.`}
          className="absolute size-7 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-2 border-white bg-primary shadow-md outline-none focus-visible:ring-4 focus-visible:ring-ring/60 active:cursor-grabbing"
          style={{ left: `${x * 100}%`, top: `${y * 100}%` }}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId)
            setDragging(index)
          }}
          onPointerMove={(event) => {
            if (dragging !== index || !box.current) return
            const rect = box.current.getBoundingClientRect()
            move(index, [(event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height])
          }}
          onPointerUp={() => setDragging(null)}
          onKeyDown={(event) => {
            const step = event.shiftKey ? 0.05 : 0.01
            const keys: Record<string, Point> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }
            if (!keys[event.key]) return
            event.preventDefault()
            move(index, [x + keys[event.key][0], y + keys[event.key][1]])
          }}
        />
      ))}
    </div>
  )
}

function ScannerEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const [look, setLook] = useState<"bw" | "grey" | "colour">("bw")
  const [corners, setCorners] = useState(() => new Map<File, { corners: Point[]; found: boolean } | "error">())

  // find the paper in each new photo: one request per photo, cancelled only when that photo is removed
  const asking = useRef(new Map<File, AbortController>())
  useEffect(() => {
    for (const [file, controller] of asking.current) {
      if (!files.includes(file)) {
        controller.abort()
        asking.current.delete(file)
      }
    }
    for (const file of files) {
      if (asking.current.has(file)) continue
      const controller = new AbortController()
      asking.current.set(file, controller)
      askServer<{ found: boolean; corners: Point[] }>("/scan/corners", { file }, controller.signal)
        // keep corners the person already has (after the page was hidden and shown again)
        .then((answer) => setCorners((map) => (typeof map.get(file) === "object" ? map : new Map(map).set(file, answer))))
        .catch(() => {
          if (!controller.signal.aborted) setCorners((map) => new Map(map).set(file, "error"))
        })
    }
  }, [files])
  useEffect(() => {
    const requests = asking.current
    return () => {
      for (const controller of requests.values()) controller.abort()
      requests.clear()
    }
  }, [])

  const ready = files.length > 0 && files.every((file) => corners.get(file) && corners.get(file) !== "error")

  const run = () =>
    onRun({
      working: files.length === 1 ? "Straightening your photo" : `Straightening ${files.length} photos`,
      run: async (signal, onProgress) => {
        const reply = await callServer(
          "/scan",
          { files, look, corners: JSON.stringify(files.map((file) => (corners.get(file) as { corners: Point[] }).corners)) },
          signal,
          onProgress
        )
        return {
          bytes: reply.bytes,
          fileName: outputName(files[0].name, "scan"),
          type: "application/pdf",
          summary: `${files.length} ${files.length === 1 ? "page" : "pages"}, straightened and cleaned, in one PDF (${formatBytes(reply.bytes.length)}).`,
        }
      },
    })

  return (
    <Shell tool={tool} action={<ActionButton
          ready={ready}
          onClick={run}
          hint={files.some((file) => corners.get(file) === "error") ? "Remove the photo that couldn't be read" : "Finding the paper in your photos..."}
        >
          {tool.actionLabel}
        </ActionButton>}>
      <ServerStatus />
      <Files {...props} />
      <ul className="grid gap-4 sm:grid-cols-2">
        {files.map((file, i) => {
          const found = corners.get(file)
          return (
            <li key={fileKey(file)} className="space-y-2">
              {found === undefined ? (
                // a placeholder the size of the photo, with a scan line sweeping over it (calm mode: it
                // gently pulses). The words sit on top, so they never fade with it
                <div role="status" className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg text-sm text-muted-foreground">
                  <ScanSkeleton aria-hidden="true" className="absolute inset-0" />
                  <span className="relative flex items-center">
                    <Loader2 className="mr-2 size-4 animate-spin" aria-hidden="true" />
                    Finding the paper...
                  </span>
                </div>
              ) : found === "error" ? (
                <Notice tone="error">This photo can&apos;t be read. Remove it, or try another one.</Notice>
              ) : (
                <>
                  <CornerEditor
                    file={file}
                    label={`Corners of photo ${i + 1}`}
                    corners={found.corners}
                    onChange={(next) => setCorners((map) => new Map(map).set(file, { ...found, corners: next }))}
                  />
                  <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                    <Move className="size-3.5" aria-hidden="true" />
                    {found.found ? "Paper found. Drag a corner if it is off." : "No clear edge found: drag the corners onto the paper."}
                  </p>
                </>
              )}
            </li>
          )
        })}
      </ul>
      <ChoiceCards
        name="scan-look"
        label="Look"
        value={look}
        onChange={setLook}
        className="grid-cols-3"
        choices={[
          { value: "bw", title: "Black and white", text: "Sharpest text" },
          { value: "grey", title: "Grey", text: "Soft and clear" },
          { value: "colour", title: "Colour", text: "Stamps and photos" },
        ]}
      />
    </Shell>
  )
}

/* ---------- Auto-Redact ---------- */

const KINDS = [
  { id: "cnic", label: "CNIC numbers" },
  { id: "phone", label: "Phone numbers" },
  { id: "iban", label: "Bank accounts (IBAN)" },
  { id: "email", label: "Email addresses" },
]

interface FoundItem {
  kind: string
  label: string
  text: string
  page: number
}

function RedactEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const file = files[0]
  // both belong to one file, so a replaced file never shows (or uses) the last file's findings
  const [answer, setAnswer] = useState<{ file: File; found: FoundItem[] | "error" } | null>(null)
  const [choice, setChoice] = useState<{ file: File; hide: Set<string> } | null>(null)
  const found = answer?.file === file ? answer.found : null
  const hide = choice?.file === file ? choice.hide : null
  const setHide = (next: Set<string>) => setChoice({ file, hide: next })

  // look for private details as soon as the file is chosen, so the person can review them
  useEffect(() => {
    const controller = new AbortController()
    askServer<{ items: FoundItem[] }>("/redact/find", { file, kinds: KINDS.map((k) => k.id).join(",") }, controller.signal)
      .then((reply) => setAnswer({ file, found: reply.items }))
      .catch(() => {
        if (!controller.signal.aborted) setAnswer({ file, found: "error" })
      })
    return () => controller.abort()
  }, [file])

  const items = Array.isArray(found) ? found : []
  const kindsFound = new Set(items.map((item) => item.kind))
  // everything found is ticked until the person changes it
  const chosen = hide ?? kindsFound
  const toggle = (id: string) => {
    const next = new Set(chosen)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    setHide(next)
  }
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name)

  const run = () =>
    onRun({
      working: "Blacking out the details",
      run: async (signal, onProgress) => {
        const reply = await callServer("/redact", { file, kinds: [...chosen].join(",") }, signal, onProgress)
        const hidden = Number(reply.header("X-Hidden") ?? 0)
        return {
          bytes: reply.bytes,
          fileName: outputName(file.name, "redacted", isPdf ? "pdf" : "png"),
          type: isPdf ? "application/pdf" : "image/png",
          summary: `${hidden} ${hidden === 1 ? "detail" : "details"} blacked out for good. ${isPdf ? "The text underneath is removed, so it can't be copied back out." : ""}`,
        }
      },
    })

  return (
    <Shell tool={tool} action={<ActionButton
          ready={chosen.size > 0 && Array.isArray(found)}
          onClick={run}
          hint={found === null ? "Looking for private details..." : found === "error" ? "Choose another file" : items.length === 0 ? "Nothing private was found to hide" : "Choose at least one kind of detail to hide"}
        >
          {tool.actionLabel}
        </ActionButton>}>
      <ServerStatus />
      <Files {...props} />
      {found === null ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          Looking for private details...
        </p>
      ) : found === "error" ? (
        <Notice tone="error">This file can&apos;t be read. Try a PDF, or a clearer photo.</Notice>
      ) : (
        <>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">What to hide</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {KINDS.map((kind) => {
                const mine = items.filter((item) => item.kind === kind.id)
                return (
                  <label
                    key={kind.id}
                    className="flex cursor-pointer items-start gap-3 rounded-2xl border p-3 text-sm transition-colors hover:border-foreground/25 has-[:checked]:border-primary has-[:checked]:bg-primary/[0.06]"
                  >
                    <input type="checkbox" checked={chosen.has(kind.id)} onChange={() => toggle(kind.id)} className="mt-0.5 size-4 accent-primary" />
                    <span>
                      <span className="block font-semibold">
                        {kind.label} <span className="font-normal text-muted-foreground">({mine.length} found)</span>
                      </span>
                      {mine.slice(0, 3).map((item, i) => (
                        <span key={i} className="block font-mono text-xs text-muted-foreground">
                          {item.text}
                          {item.page > 1 || isPdf ? ` · page ${item.page}` : ""}
                        </span>
                      ))}
                    </span>
                  </label>
                )
              })}
            </div>
          </fieldset>
          {items.length === 0 ? (
            <Notice>No CNIC numbers, phone numbers, IBANs or emails were found. Tick a kind to look again when you save.</Notice>
          ) : (
            <Notice>Details are shown partly hidden here. Untick anything you want to keep.</Notice>
          )}
        </>
      )}
    </Shell>
  )
}

/* ---------- Document Type Detection ---------- */

interface Detection {
  type: string
  label: string
  confidence: "high" | "medium" | "low"
  reasons: string[]
  next: string[]
}

function DetectEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const file = files[0]

  const run = () =>
    onRun({
      working: "Reading your document",
      run: async (signal, onProgress) => {
        const reply = await callServer("/detect", { file }, signal, onProgress)
        const found = JSON.parse(new TextDecoder().decode(reply.bytes)) as Detection
        const sure = { high: "Very sure", medium: "Fairly sure", low: "Not sure" }[found.confidence]
        const report = `Document type: ${found.label}\nHow sure: ${sure}\nSigns: ${found.reasons.join(", ") || "none"}\n`
        return {
          bytes: new TextEncoder().encode(report),
          fileName: outputName(file.name, "type", "txt"),
          type: "text/plain",
          summary: found.type === "unknown" ? "This doesn't look like a document type Toolbox knows yet." : `This looks like ${documentPhrase(found.label)}. Good next steps are below.`,
          view: {
            kind: "facts",
            title: found.label,
            items: [
              { label: "How sure", value: sure },
              ...(found.reasons.length ? [{ label: "Signs found", value: found.reasons.join(", ") }] : []),
            ],
          },
          // the next tools get the document itself, not this report
          handOff: file,
          next: found.next,
        }
      },
    })

  return (
    <Shell tool={tool} action={<ActionButton ready onClick={run}>{tool.actionLabel}</ActionButton>}>
      <ServerStatus />
      <Files {...props} />
      <Notice>It recognises CNICs, passports, degrees, transcripts, invoices, fee challans, bank statements and CVs.</Notice>
    </Shell>
  )
}

/* ---------- Noise Removal ---------- */

function NoiseEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const file = files[0]
  const [strength, setStrength] = useState<"light" | "medium" | "strong">("medium")
  const playerRef = useObjectUrlRef<HTMLAudioElement>(file)

  const run = () =>
    onRun({
      working: "Cleaning the sound",
      run: async (signal, onProgress) => {
        const reply = await callServer("/noise", { file, strength }, signal, onProgress)
        const mp3 = reply.type.includes("mpeg")
        return {
          bytes: reply.bytes,
          fileName: outputName(file.name, "clean", mp3 ? "mp3" : "wav"),
          type: mp3 ? "audio/mpeg" : "audio/wav",
          summary: `A ${strength} clean-up: steady noise like fans, traffic and hum is reduced. Play it to compare.`,
        }
      },
    })

  return (
    <Shell tool={tool} action={<ActionButton ready onClick={run}>{tool.actionLabel}</ActionButton>}>
      <ServerStatus />
      <Files {...props} />
      <audio ref={playerRef} controls preload="metadata" className="w-full" />
      <ChoiceCards
        name="noise-strength"
        label="How strong"
        value={strength}
        onChange={setStrength}
        className="grid-cols-3"
        choices={[
          { value: "light", title: "Light", text: "Keeps the room sound" },
          { value: "medium", title: "Medium", text: "Best for most voices" },
          { value: "strong", title: "Strong", text: "Very noisy places" },
        ]}
      />
    </Shell>
  )
}

/* ---------- Speech to Text and Subtitles ---------- */

const languageChoices = [
  { value: "auto" as const, title: "Find it for me", text: "Also mixed Urdu and English" },
  { value: "urdu" as const, title: "Urdu" },
  { value: "english" as const, title: "English" },
]

function SpeechToTextEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const file = files[0]
  const [language, setLanguage] = useState<"auto" | "urdu" | "english">("auto")
  const [times, setTimes] = useState(true)

  const run = () =>
    onRun({
      working: "Listening and writing",
      run: async (signal, onProgress) => {
        const reply = await callServer("/transcribe", { file, language, times: String(times) }, signal, onProgress)
        const { text, language: heard, seconds } = JSON.parse(new TextDecoder().decode(reply.bytes)) as { text: string; language: string; seconds: number }
        const languageName = { ur: "Urdu", en: "English" }[heard] ?? "speech"
        return {
          bytes: new TextEncoder().encode(text),
          fileName: outputName(file.name, "transcript", "txt"),
          type: "text/plain",
          summary: `${Math.round(seconds / 60) || "Under 1"} ${seconds >= 90 ? "minutes" : "minute"} of ${languageName} written down. Check names before you use them.`,
          view: { kind: "text", text },
        }
      },
    })

  return (
    <Shell tool={tool} action={<ActionButton ready onClick={run}>{tool.actionLabel}</ActionButton>}>
      <ServerStatus />
      <Files {...props} />
      <ChoiceCards name="stt-language" label="Spoken language" value={language} onChange={setLanguage} className="grid-cols-3" choices={languageChoices} />
      <ChoiceCards
        name="stt-times"
        label="Times"
        value={times ? "yes" : "no"}
        onChange={(value) => setTimes(value === "yes")}
        className="sm:grid-cols-2"
        choices={[
          { value: "yes", title: "With times", text: "[00:03] at the start of each line" },
          { value: "no", title: "Just the words", text: "Easy to copy into notes" },
        ]}
      />
      <Notice>A 10-minute recording takes a few minutes to write down. Recordings up to 15 minutes are accepted.</Notice>
    </Shell>
  )
}

function SubtitlesEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const file = files[0]
  const [language, setLanguage] = useState<"auto" | "urdu" | "english">("auto")
  const [length, setLength] = useState<"short" | "normal">("short")

  const run = () =>
    onRun({
      working: "Writing the subtitles",
      run: async (signal, onProgress) => {
        const reply = await callServer("/subtitles", { file, language, length }, signal, onProgress)
        const text = new TextDecoder().decode(reply.bytes)
        return {
          bytes: reply.bytes,
          fileName: outputName(file.name, "subtitles", "srt"),
          type: SRT,
          summary: `${reply.header("X-Cues")} subtitles with their timing, as an SRT file for YouTube, VLC and most video apps.`,
          view: { kind: "cues", cues: readSrt(text) },
        }
      },
    })

  return (
    <Shell tool={tool} action={<ActionButton ready onClick={run}>{tool.actionLabel}</ActionButton>}>
      <ServerStatus />
      <Files {...props} />
      <ChoiceCards name="subtitle-language" label="Spoken language" value={language} onChange={setLanguage} className="grid-cols-3" choices={languageChoices} />
      <ChoiceCards
        name="subtitle-length"
        label="Line length"
        value={length}
        onChange={setLength}
        className="sm:grid-cols-2"
        choices={[
          { value: "short", title: "Short lines", text: "Easy to read on phones" },
          { value: "normal", title: "Normal lines", text: "For laptops and TVs" },
        ]}
      />
    </Shell>
  )
}

/* ---------- Translate Subtitles ---------- */

function TranslateEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const file = files[0]
  const [target, setTarget] = useState<"urdu" | "english" | "arabic">("urdu")

  const run = () =>
    onRun({
      working: "Translating",
      run: async (signal, onProgress) => {
        const reply = await callServer("/translate-subtitles", { file, target }, signal, onProgress)
        const text = new TextDecoder().decode(reply.bytes)
        const from = { ur: "Urdu", en: "English", ar: "Arabic" }[reply.header("X-From") ?? ""] ?? "the original language"
        return {
          bytes: reply.bytes,
          fileName: outputName(file.name, target, "srt"),
          type: SRT,
          summary: `${reply.header("X-Cues")} lines translated from ${from}, with the same timing. Machine translation: read it through before sharing.`,
          view: { kind: "cues", cues: readSrt(text) },
        }
      },
    })

  return (
    <Shell tool={tool} action={<ActionButton ready onClick={run}>{tool.actionLabel}</ActionButton>}>
      <ServerStatus />
      <Files {...props} />
      <ChoiceCards
        name="translate-to"
        label="Translate into"
        value={target}
        onChange={setTarget}
        className="grid-cols-3"
        choices={[
          { value: "urdu", title: "Urdu" },
          { value: "english", title: "English" },
          { value: "arabic", title: "Arabic" },
        ]}
      />
      <Notice>The language of your file is found on its own. Translation runs on Toolbox&apos;s own server.</Notice>
    </Shell>
  )
}

/* ---------- Text to Speech ---------- */

function TextToSpeechEditor({ tool, onRun }: EditorProps) {
  const { text, setText } = useToolSession()
  const [voice, setVoice] = useState<"ur-female" | "ur-male" | "en-female" | "en-male">("ur-female")
  const [speed, setSpeed] = useState(1)
  const [problem, setProblem] = useState<string | null>(null)

  const run = () =>
    onRun({
      working: "Recording the voice",
      run: async (signal, onProgress) => {
        try {
          const reply = await callServer("/speak", { text, voice, speed: String(speed) }, signal, onProgress)
          setProblem(null)
          return {
            bytes: reply.bytes,
            fileName: `Toolbox voice (${voice}).mp3`,
            type: "audio/mpeg",
            summary: `${text.trim().split(/\s+/).length} words read aloud by a natural ${voice.startsWith("ur") ? "Urdu" : "English"} voice.`,
          }
        } catch (error) {
          if (error instanceof ServerError) setProblem(error.message)
          throw error
        }
      },
    })

  return (
    <Shell
      tool={tool}
      action={
        <ActionButton ready={text.trim().length > 0} onClick={run} hint="Type or paste some text first">
          {tool.actionLabel}
        </ActionButton>
      }
    >
      <ServerStatus />
      <div>
        <label htmlFor="tts-text" className="text-sm font-medium">
          {tool.textLabel}
        </label>
        <Textarea
          id="tts-text"
          dir="auto"
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={tool.textPlaceholder}
          className="mt-1 min-h-32 resize-y rounded-xl text-base"
        />
        <p className="mt-1 text-right text-xs text-muted-foreground tabular-nums">{text.length} of 5000 characters</p>
      </div>
      <ChoiceCards
        name="tts-voice"
        label="Voice"
        value={voice}
        onChange={setVoice}
        className="grid-cols-2 sm:grid-cols-4"
        choices={[
          { value: "ur-female", title: "Urdu, female", text: "Uzma" },
          { value: "ur-male", title: "Urdu, male", text: "Asad" },
          { value: "en-female", title: "English, female", text: "Sonia" },
          { value: "en-male", title: "English, male", text: "Ryan" },
        ]}
      />
      <SliderField id="tts-speed" label="Speed" value={speed} min={0.5} max={1.5} step={0.1} display={`${speed.toFixed(1)}×`} onChange={setSpeed} />
      {problem && <Notice tone="error">{problem}</Notice>}
      <Notice>The voices are Microsoft&apos;s: to make the audio, your text is sent to Microsoft&apos;s speech service. Don&apos;t use it for private text.</Notice>
    </Shell>
  )
}

/* ---------- Exports, one per tool page ---------- */

export const ScannerWorkspace = ({ tool }: { tool: Tool }) => (
  <EditorWorkspace tool={tool} Editor={ScannerEditor} toJob={asJob} next={["compress-pdf", "merge-pdf", "ocr"]} />
)
export const RedactWorkspace = ({ tool }: { tool: Tool }) => <EditorWorkspace tool={tool} Editor={RedactEditor} toJob={asJob} next={["compress-pdf", "sign-pdf"]} />
export const DetectWorkspace = ({ tool }: { tool: Tool }) => (
  <EditorWorkspace tool={tool} Editor={DetectEditor} toJob={asJob} next={(result) => result.next ?? []} />
)
export const NoiseWorkspace = ({ tool }: { tool: Tool }) => (
  <EditorWorkspace tool={tool} Editor={NoiseEditor} toJob={asJob} next={["trim-audio", "whatsapp-voice-note", "speech-to-text"]} />
)
export const SpeechToTextWorkspace = ({ tool }: { tool: Tool }) => <EditorWorkspace tool={tool} Editor={SpeechToTextEditor} toJob={asJob} />
export const SubtitlesWorkspace = ({ tool }: { tool: Tool }) => (
  <EditorWorkspace tool={tool} Editor={SubtitlesEditor} toJob={asJob} next={["translate-subtitles"]} />
)
export const TranslateWorkspace = ({ tool }: { tool: Tool }) => <EditorWorkspace tool={tool} Editor={TranslateEditor} toJob={asJob} />
export const TextToSpeechWorkspace = ({ tool }: { tool: Tool }) => (
  <EditorWorkspace tool={tool} Editor={TextToSpeechEditor} toJob={asJob} next={["whatsapp-voice-note", "trim-audio", "audio-effects"]} />
)

