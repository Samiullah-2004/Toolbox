"use client"

// Speech to Text, Subtitles and Translate Subtitles. All three run on the device: the AI models
// download once, then the browser keeps them (see lib/speech).

import { useEffect, useState } from "react"
import { asJob, EditorWorkspace, type EditorProps } from "@/components/tools/editor-workspace"
import { ChoiceCards, Notice } from "@/components/tools/media/media-parts"
import { Files, Shell } from "@/components/tools/server/parts"
import { ActionButton } from "@/components/tools/workspace-parts"
import { outputName } from "@/lib/download"
import { friendlyError } from "@/lib/errors"
import { hearSpeech, MAX_SPEECH_MINUTES, translateSubtitles } from "@/lib/speech/engine"
import { wordsResult } from "@/lib/results"
import { downloadSize, speechModels, translationRoute, type SpeechQuality } from "@/lib/speech/models"
import {
  decodeSubtitles,
  intoSentences,
  readSubtitles,
  splitForScreen,
  subtitleLanguage,
  type Segment,
  type SubtitleLanguage,
} from "@/lib/speech/subtitles"
import type { Tool } from "@/lib/tools"

const languageNames: Record<string, string> = { ur: "Urdu", en: "English", ar: "Arabic" }

type Spoken = "auto" | "ur" | "en"

/** The two choices both listening tools share: the language, and speed or accuracy */
function useListening(name: string) {
  const [language, setLanguage] = useState<Spoken>("auto")
  const [quality, setQuality] = useState<SpeechQuality>("quick")
  const fields = (
    <>
      <ChoiceCards
        name={`${name}-language`}
        label="Spoken language"
        value={language}
        onChange={setLanguage}
        className="grid-cols-3"
        choices={[
          { value: "auto", title: "Find it for me" },
          { value: "ur", title: "Urdu" },
          { value: "en", title: "English" },
        ]}
      />
      <ChoiceCards
        name={`${name}-quality`}
        label="Speed or accuracy"
        value={quality}
        onChange={setQuality}
        className="sm:grid-cols-2"
        choices={[
          { value: "quick", title: "Quick", text: `Good for clear English. ${downloadSize([speechModels.quick])} download, once.` },
          { value: "accurate", title: "Accurate", text: `Best for Urdu, but slower. ${downloadSize([speechModels.accurate])} download, once.` },
        ]}
      />
      {language === "ur" && quality === "quick" && (
        <Notice>Quick gets about one Urdu word in four wrong. Accurate makes far fewer mistakes.</Notice>
      )}
    </>
  )
  return { language: language === "auto" ? null : language, quality, fields }
}

function SpeechToTextEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const file = files[0]
  const { language, quality, fields } = useListening("stt")

  const run = () =>
    onRun({
      working: "Reading the sound",
      run: async (signal, onProgress) => {
        const heard = await hearSpeech(file, { language, quality, signal, onProgress })
        const minutes = Math.round(heard.seconds / 60)
        return wordsResult(
          {
            fileName: outputName(file.name, "transcript", "txt"),
            summary: `${minutes < 1 ? "Under 1 minute" : minutes === 1 ? "1 minute" : `${minutes} minutes`} of ${languageNames[heard.language] ?? "speech"} written down. Play a line to check it, and press Edit to correct it.`,
          },
          intoSentences(heard.segments),
          "timed",
          ["timed", "plain"]
        )
      },
    })

  return (
    <Shell tool={tool} action={<ActionButton ready onClick={run}>{tool.actionLabel}</ActionButton>}>
      <Files {...props} />
      {fields}
      <Notice>Your own device does the listening, so a long recording takes a while. Up to {MAX_SPEECH_MINUTES} minutes at a time.</Notice>
    </Shell>
  )
}

function SubtitlesEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const file = files[0]
  const { language, quality, fields } = useListening("subtitle")
  const [length, setLength] = useState<"short" | "normal">("short")

  const run = () =>
    onRun({
      working: "Reading the sound",
      run: async (signal, onProgress) => {
        const heard = await hearSpeech(file, { language, quality, signal, onProgress })
        const cues = splitForScreen(heard.segments, length === "short" ? 32 : 42)
        return srtResult(cues, outputName(file.name, "subtitles", "srt"), `${count(cues.length, "subtitle")} with timing. SRT works on YouTube, VLC and most video apps.`)
      },
    })

  return (
    <Shell tool={tool} action={<ActionButton ready onClick={run}>{tool.actionLabel}</ActionButton>}>
      <Files {...props} />
      {fields}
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
      <Notice>Your own device does the listening, so a long video takes a while. Up to {MAX_SPEECH_MINUTES} minutes at a time.</Notice>
    </Shell>
  )
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`

const srtResult = (cues: Segment[], fileName: string, summary: string) => wordsResult({ fileName, summary }, cues, "srt", ["srt", "vtt", "plain"])

/** What is in the chosen subtitle file: its lines and language, or why it can't be read */
type Contents = { cues: Segment[]; from: SubtitleLanguage } | { problem: string }

function TranslateEditor(props: EditorProps) {
  const { tool, files, onRun } = props
  const file = files[0]
  const [contents, setContents] = useState<Contents | null>(null)
  const [picked, setPicked] = useState<SubtitleLanguage | null>(null)

  // read as soon as it is chosen, so the language is known before anything is downloaded
  useEffect(() => {
    let current = true
    file
      .arrayBuffer()
      .then((bytes) => {
        const cues = readSubtitles(decodeSubtitles(new Uint8Array(bytes)))
        if (current) setContents({ cues, from: subtitleLanguage(cues.map((cue) => cue.text)) })
      })
      .catch((error) => current && setContents({ problem: friendlyError(error) }))
    return () => {
      current = false
    }
  }, [file])

  const read = contents && "cues" in contents ? contents : null
  const target = picked ?? (read?.from === "en" || !read ? "ur" : "en")
  const same = read?.from === target
  const route = read && !same ? translationRoute(read.from, target) : []

  const run = () => {
    if (!read) return
    onRun({
      working: "Getting the translation model ready",
      run: async (signal, onProgress) => {
        const cues = await translateSubtitles(read.cues, read.from, target, { signal, onProgress })
        return srtResult(
          cues,
          outputName(file.name, languageNames[target].toLowerCase(), "srt"),
          `${count(cues.length, "line")} translated from ${languageNames[read.from]} to ${languageNames[target]}, with the same timing. A computer did this: read it through before sharing.`
        )
      },
    })
  }

  return (
    <Shell
      tool={tool}
      action={
        <ActionButton
          ready={route.length > 0}
          onClick={run}
          hint={same ? `This file is already in ${languageNames[target]}` : contents && !read ? "Choose another subtitle file" : undefined}
        >
          {tool.actionLabel}
        </ActionButton>
      }
    >
      <Files {...props} />
      {contents && "problem" in contents && <Notice tone="error">{contents.problem}</Notice>}
      <ChoiceCards
        name="translate-to"
        label="Translate into"
        value={target}
        onChange={setPicked}
        className="grid-cols-3"
        choices={[
          { value: "ur", title: "Urdu" },
          { value: "en", title: "English" },
          { value: "ar", title: "Arabic" },
        ]}
      />
      {read && (
        <Notice>
          {count(read.cues.length, "line")} in {languageNames[read.from]}.{" "}
          {route.length > 0 && `The translation model (${downloadSize(route)}) downloads the first time, then your browser keeps it.`}
        </Notice>
      )}
    </Shell>
  )
}

export const SpeechToTextWorkspace = ({ tool }: { tool: Tool }) => <EditorWorkspace tool={tool} Editor={SpeechToTextEditor} toJob={asJob} />
export const SubtitlesWorkspace = ({ tool }: { tool: Tool }) => (
  <EditorWorkspace tool={tool} Editor={SubtitlesEditor} toJob={asJob} next={["translate-subtitles"]} />
)
export const TranslateWorkspace = ({ tool }: { tool: Tool }) => <EditorWorkspace tool={tool} Editor={TranslateEditor} toJob={asJob} />
