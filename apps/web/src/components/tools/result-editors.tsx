"use client"

// What a person can do with a result before saving it: correct the words, pick another format, give the
// file another name, or take one file out of a ZIP.

import { memo, useCallback, useEffect, useRef, useState } from "react"
import { AnimatePresence, m } from "motion/react"
import { Check, Copy, Download, Pause, PencilLine, Play, Trash2, Undo2 } from "lucide-react"
import { toast } from "sonner"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { fieldClass } from "@/components/tools/fields"
import { ChoiceCards } from "@/components/tools/media/media-parts"
import { FileThumb } from "@/components/upload/file-thumb"
import { useObjectUrlRef } from "@/hooks/use-object-url-ref"
import { downloadBytes } from "@/lib/download"
import { formatBytes } from "@/lib/format"
import {
  listZip,
  mimeFromName,
  readClock,
  renamed,
  splitName,
  takeFromZip,
  undone,
  withCues,
  withFormat,
  withText,
  wordsFormats,
  writeWords,
  type ToolResult,
  type WordsFormat,
  type ZipItem,
} from "@/lib/results"
import { readingClock, srtClock, type Segment } from "@/lib/speech/subtitles"

const box = "mt-4 w-full max-w-xl rounded-md border bg-background text-left"

/** Copies text, and says so for a moment */
export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
        } catch {
          toast.error("Couldn't copy", { description: "Your browser didn't allow copying. Select the text and copy it yourself." })
          return
        }
        setCopied(true)
        setTimeout(() => setCopied(false), 1600)
      }}
    >
      {/* the icons swap: the tick grows in on the default spring (calm mode: they cross-fade) */}
      <span className="relative inline-flex size-3.5" aria-hidden="true">
        <AnimatePresence initial={false}>
          <m.span
            key={copied ? "copied" : "copy"}
            className="absolute inset-0 inline-flex"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.12 } }}
            transition={{ opacity: { duration: 0.14 } }}
          >
            {copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
          </m.span>
        </AnimatePresence>
      </span>
      {copied ? "Copied" : label}
    </Button>
  )
}

interface Editing {
  result: ToolResult
  onChange: (result: ToolResult) => void
}

/** The bar above the words: what they are, then Edit, Undo and Copy */
function WordsBar({ title, editing, setEditing, copy, result, onChange }: Editing & { title: string; editing: boolean; setEditing: (on: boolean) => void; copy: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
      <p className="type-label text-muted-foreground">{title}</p>
      <div className="flex flex-wrap gap-2">
        {result.original && (
          <Button variant="ghost" size="sm" onClick={() => onChange(undone(result))}>
            <Undo2 />
            Undo my changes
          </Button>
        )}
        <Button variant={editing ? "default" : "outline"} size="sm" aria-pressed={editing} onClick={() => setEditing(!editing)}>
          {editing ? <Check /> : <PencilLine />}
          {editing ? "Done" : "Edit"}
        </Button>
        <CopyButton text={copy} label="Copy text" />
      </div>
    </div>
  )
}

/** Plain text (from OCR, for example), which can be corrected right here */
export function TextResult({ text, result, onChange }: Editing & { text: string }) {
  const [editing, setEditing] = useState(false)
  return (
    <div className={box}>
      <WordsBar title="Text" {...{ editing, setEditing, result, onChange }} copy={text} />
      {editing ? (
        <textarea
          dir="auto"
          autoFocus
          aria-label="The text. Every change is saved in your file."
          value={text}
          onChange={(event) => onChange(withText(result, event.target.value))}
          className="block h-72 w-full resize-y rounded-b-md bg-card px-3 py-2.5 text-base leading-relaxed outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
        />
      ) : (
        <pre dir="auto" tabIndex={0} aria-label="The text" className="max-h-72 overflow-auto px-3 py-2.5 font-sans text-[0.9375rem] leading-relaxed whitespace-pre-wrap">
          {text}
        </pre>
      )}
    </div>
  )
}

/**
 * A transcript or subtitles, line by line. Each line can be played from the original recording, so a
 * doubtful word is checked by ear in one press; in edit mode the words and the times can be changed.
 */
export function CuesResult({ cues, format, formats, recording, result, onChange }: Editing & { cues: Segment[]; format: WordsFormat; formats: WordsFormat[]; recording?: File }) {
  const [editing, setEditing] = useState(false)
  const [playing, setPlaying] = useState<number | null>(null)
  const player = useRef<HTMLAudioElement>(null)
  const isSubtitle = formats.includes("srt")

  // the row callbacks stay the same while typing, so only the line being edited draws again
  const latest = useRef({ result, cues, onChange })
  useEffect(() => {
    latest.current = { result, cues, onChange }
  })
  const [actions] = useState(() => ({
    change(index: number, next: Partial<Segment>) {
      const { result, cues, onChange } = latest.current
      onChange(withCues(result, cues.map((cue, i) => (i === index ? { ...cue, ...next } : cue))))
    },
    remove(index: number) {
      const { result, cues, onChange } = latest.current
      onChange(withCues(result, cues.filter((_, i) => i !== index)))
      toast("Line removed", { action: { label: "Undo", onClick: () => latest.current.onChange(withCues(latest.current.result, cues)) } })
    },
    async play(index: number) {
      const element = player.current
      const cue = latest.current.cues[index]
      if (!element || !cue) return
      if (!element.paused && element.dataset.line === String(index)) return element.pause()
      element.dataset.line = String(index)
      element.dataset.until = String(cue.end + 0.15)
      element.currentTime = cue.start
      try {
        await element.play()
        setPlaying(index)
      } catch {
        toast.error("Couldn't play this line", { description: "Your browser can't play this kind of file, but your text is fine." })
      }
    },
  }))

  return (
    <>
      {formats.length > 1 && (
        <div className="mt-5 w-full max-w-xl text-left">
          <ChoiceCards
            name="save-as"
            label="Save as"
            value={format}
            onChange={(next) => onChange(withFormat(result, next))}
            className={formats.length > 2 ? "grid-cols-3" : "grid-cols-2"}
            choices={formats.map((id) => ({ value: id, title: wordsFormats[id].title }))}
          />
        </div>
      )}
      <div className={box}>
        <WordsBar title={`${cues.length} ${cues.length === 1 ? "line" : "lines"}`} {...{ editing, setEditing, result, onChange }} copy={writeWords(cues, isSubtitle && format !== "plain" ? "plain" : format)} />
        {recording && (
          <RecordingPlayer
            file={recording}
            playerRef={player}
            onStop={() => setPlaying(null)}
          />
        )}
        {cues.length === 0 ? (
          <p className="px-3 py-6 text-center text-muted-foreground">Every line is removed. Press &ldquo;Undo my changes&rdquo; to bring them back.</p>
        ) : (
          <ol className="max-h-96 divide-y overflow-y-auto" tabIndex={editing ? undefined : 0} aria-label="Lines">
            {cues.map((cue, i) => (
              <CueRow
                key={i}
                index={i}
                cue={cue}
                editing={editing}
                playing={playing === i}
                canPlay={!!recording}
                times={isSubtitle}
                change={actions.change}
                remove={actions.remove}
                play={actions.play}
              />
            ))}
          </ol>
        )}
      </div>
    </>
  )
}

/** Plays one line of the recording, then stops */
function RecordingPlayer({ file, playerRef, onStop }: { file: File; playerRef: React.RefObject<HTMLAudioElement | null>; onStop: () => void }) {
  const srcRef = useObjectUrlRef<HTMLAudioElement>(file)
  // the same function on every render: a new one would load the recording again each time
  const attach = useCallback(
    (element: HTMLAudioElement | null) => {
      playerRef.current = element
      return srcRef(element)
    },
    [srcRef, playerRef]
  )
  return (
    <audio
      ref={attach}
      preload="metadata"
      className="hidden"
      onTimeUpdate={(event) => event.currentTarget.currentTime >= Number(event.currentTarget.dataset.until) && event.currentTarget.pause()}
      onPause={onStop}
    />
  )
}

const CueRow = memo(function CueRow({
  index,
  cue,
  editing,
  playing,
  canPlay,
  times,
  change,
  remove,
  play,
}: {
  index: number
  cue: Segment
  editing: boolean
  playing: boolean
  canPlay: boolean
  times: boolean
  change: (index: number, next: Partial<Segment>) => void
  remove: (index: number) => void
  play: (index: number) => void
}) {
  return (
    <li className={cn("flex gap-2 px-2 py-1.5 text-[0.9375rem] transition-colors", playing && "bg-hover")}>
      {canPlay ? (
        <Button variant="ghost" size="icon" className="shrink-0" aria-label={playing ? `Stop line ${index + 1}` : `Play line ${index + 1}`} onClick={() => play(index)}>
          {playing ? <Pause /> : <Play />}
        </Button>
      ) : (
        <span className="type-figures w-7 shrink-0 pt-3 text-right text-muted-foreground">{index + 1}</span>
      )}
      <div className="min-w-0 flex-1 py-1">
        {editing && times ? (
          <div className="mb-1.5 flex items-center gap-1.5">
            <TimeBox label={`Line ${index + 1} starts`} value={cue.start} onChange={(start) => change(index, { start, end: Math.max(cue.end, start + 0.2) })} />
            <span className="text-muted-foreground">to</span>
            <TimeBox label={`Line ${index + 1} ends`} value={cue.end} onChange={(end) => change(index, { end: Math.max(end, cue.start + 0.2) })} />
          </div>
        ) : (
          <p className="type-figures text-muted-foreground">
            {readingClock(cue.start)}
            {times && <> &ndash; {readingClock(cue.end)}</>}
          </p>
        )}
        {editing ? (
          <textarea
            dir="auto"
            rows={1}
            aria-label={`Words of line ${index + 1}`}
            value={cue.text}
            onChange={(event) => change(index, { text: event.target.value.replace(/\s*\n\s*/g, " ") })}
            className={cn(fieldClass, "field-sizing-content block h-auto min-h-11 resize-none py-2.5 leading-snug")}
          />
        ) : (
          <p dir="auto" className="leading-snug">
            {cue.text}
          </p>
        )}
      </div>
      {editing && (
        <Button variant="ghost" size="icon" className="shrink-0 hover:bg-destructive/10 hover:text-destructive" aria-label={`Remove line ${index + 1}`} onClick={() => remove(index)}>
          <Trash2 />
        </Button>
      )}
    </li>
  )
})

/** A time like 00:01:02,500. A mistyped one goes back to what it was. */
function TimeBox({ label, value, onChange }: { label: string; value: number; onChange: (seconds: number) => void }) {
  const [typed, setTyped] = useState<string | null>(null)
  const commit = () => {
    const seconds = typed === null ? null : readClock(typed)
    if (seconds !== null) onChange(seconds)
    setTyped(null)
  }
  return (
    <input
      aria-label={label}
      value={typed ?? srtClock(value)}
      inputMode="decimal"
      onChange={(event) => setTyped(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => event.key === "Enter" && commit()}
      aria-invalid={(typed !== null && readClock(typed) === null) || undefined}
      className={cn(fieldClass, "type-figures w-[7.75rem] px-2")}
    />
  )
}

/** The file's name, with Rename beside it. The ending (.pdf) is shown but can't be changed by accident. */
export function FileName({ result, onChange }: Editing) {
  const [draft, setDraft] = useState<string | null>(null)
  const button = useRef<HTMLButtonElement>(null)
  const [name, extension] = splitName(result.fileName)

  const close = (save: boolean) => {
    if (save && draft !== null) onChange(renamed(result, draft))
    setDraft(null)
    requestAnimationFrame(() => button.current?.focus({ preventScroll: true }))
  }

  if (draft !== null) {
    return (
      <form
        className="flex min-w-0 flex-1 items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          close(true)
        }}
      >
        <span className="relative min-w-0 flex-1">
          <input
            autoFocus
            aria-label="File name"
            value={draft}
            maxLength={120}
            onFocus={(event) => event.target.select()}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => event.key === "Escape" && close(false)}
            className={fieldClass}
            style={{ paddingRight: `calc(${extension.length}ch + 1.25rem)` }}
          />
          <span className="type-figures pointer-events-none absolute inset-y-0 right-3 flex items-center text-muted-foreground">{extension}</span>
        </span>
        <Button type="submit" size="icon" aria-label="Save the name">
          <Check />
        </Button>
      </form>
    )
  }
  return (
    <>
      <div className="min-w-0 flex-1">
        <p className="type-label truncate" title={result.fileName}>
          {result.fileName}
        </p>
        <p className="type-figures text-muted-foreground">{formatBytes(result.bytes.length)}</p>
      </div>
      <Button ref={button} variant="ghost" size="sm" onClick={() => setDraft(name)}>
        <PencilLine />
        Rename
      </Button>
    </>
  )
}

/** How many rows a long ZIP shows before "Show all" */
const FIRST_ROWS = 12

/** What is inside a ZIP result, each file with its own Save button: no need to unpack it just for one page */
export function ZipContents({ bytes }: { bytes: Uint8Array }) {
  const [items, setItems] = useState<ZipItem[] | null>(null)
  const [all, setAll] = useState(false)
  useEffect(() => {
    let current = true
    listZip(bytes)
      .then((list) => current && setItems(list))
      .catch(() => {}) // the ZIP itself can still be downloaded
    return () => {
      current = false
    }
  }, [bytes])

  if (!items?.length) return null
  return (
    <div className={box}>
      <p className="type-label border-b px-3 py-2.5 text-muted-foreground">
        {items.length} {items.length === 1 ? "file" : "files"} inside. Save all of them, or just one.
      </p>
      <ul className="max-h-80 divide-y overflow-y-auto">
        {(all ? items : items.slice(0, FIRST_ROWS)).map((item) => (
          <ZipRow key={item.name} bytes={bytes} item={item} />
        ))}
      </ul>
      {!all && items.length > FIRST_ROWS && (
        <div className="border-t p-2">
          <Button variant="ghost" size="sm" className="w-full" onClick={() => setAll(true)}>
            Show all {items.length}
          </Button>
        </div>
      )}
    </div>
  )
}

function ZipRow({ bytes, item }: { bytes: Uint8Array; item: ZipItem }) {
  const [file, setFile] = useState<File | null>(null)
  const [saved, setSaved] = useState(false)
  useEffect(() => {
    let current = true
    takeFromZip(bytes, item.name)
      .then((content) => current && setFile(new File([content as BlobPart], item.name, { type: mimeFromName(item.name) })))
      .catch(() => {})
    return () => {
      current = false
    }
  }, [bytes, item.name])

  return (
    <li className="flex items-center gap-3 px-3 py-2">
      {file ? <FileThumb file={file} /> : <span className="size-11 shrink-0 rounded-xs bg-muted" />}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[0.9375rem] font-medium">{item.name}</p>
        <p className="type-figures text-muted-foreground">{formatBytes(item.size)}</p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        disabled={!file}
        aria-label={saved ? `Save ${item.name} again` : `Save ${item.name}`}
        onClick={async () => {
          if (!file) return
          downloadBytes(new Uint8Array(await file.arrayBuffer()), item.name, file.type)
          setSaved(true)
        }}
      >
        {saved ? <Check className="text-success" /> : <Download />}
      </Button>
    </li>
  )
}
