"use client"

// What the picture tools share: reading sizes, keeping one picture open for a live preview, and
// putting a batch of results into one file.

import { useEffect, useRef, useState } from "react"
import { friendlyError } from "@/lib/errors"
import { ImageError, readImageInfo, zipFiles, type ImageInfo } from "@/lib/image/image"
import { openPicture, type OpenedPicture } from "@/lib/image/open"
import type { ToolResult } from "@/lib/results"

export const baseName = (name: string) => name.replace(/\.[^.]+$/, "") || "picture"

/** "4 pictures", "1 picture" */
export const pictureCount = (count: number) => `${count} ${count === 1 ? "picture" : "pictures"}`

/** Width and height of each picture, read once */
export function useImageInfo(files: File[]) {
  const [infos, setInfos] = useState(() => new Map<File, ImageInfo | "error">())
  // pictures already being read, so each one is read only once
  const started = useRef(new WeakSet<File>())
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    for (const file of files) {
      if (started.current.has(file)) continue
      started.current.add(file)
      readImageInfo(file)
        .then((info) => mounted.current && setInfos((map) => new Map(map).set(file, info)))
        .catch(() => mounted.current && setInfos((map) => new Map(map).set(file, "error")))
    }
  }, [files])
  return (file: File) => infos.get(file) ?? null
}

/** "1200 × 800", or why there is nothing to say yet */
export function sizeText(info: ImageInfo | "error" | null) {
  return info === "error" ? "can't be read" : info ? `${info.width} × ${info.height}` : null
}

type Opened = { file: File; picture: OpenedPicture; view: Blob } | { file: File; problem: string }

/**
 * Opens one picture and keeps it open while it is the one on screen. `view` is a copy every browser can
 * show (an iPhone HEIC photo is shown as JPG).
 */
export function useOpenPicture(file: File | undefined) {
  const [opened, setOpened] = useState<Opened | null>(null)
  useEffect(() => {
    if (!file) return
    let current = true
    let picture: OpenedPicture | null = null
    openPicture(file)
      .then(async (result) => {
        picture = result
        const shows = await readImageInfo(file).then(
          () => true,
          () => false
        )
        const view = shows ? file : await asJpeg(result)
        if (current) setOpened({ file, picture: result, view })
        else result.close()
      })
      .catch((error) => current && setOpened({ file, problem: friendlyError(error) }))
    return () => {
      current = false
      picture?.close()
      setOpened(null)
    }
  }, [file])
  // a result for the file before this one is never used for this one
  return opened?.file === file ? opened : null
}

async function asJpeg(picture: OpenedPicture) {
  const scale = Math.min(1, 1600 / Math.max(picture.width, picture.height))
  const bitmap = await picture.pixels(Math.max(1, Math.round(picture.width * scale)), Math.max(1, Math.round(picture.height * scale)))
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0)
  bitmap.close()
  return canvas.convertToBlob({ type: "image/jpeg", quality: 0.95 })
}

/**
 * Runs the same work on every picture. One that can't be opened is skipped and named in the summary, so a
 * single bad file never stops the rest. Several results are packed in one ZIP.
 */
export async function convertAll(
  files: File[],
  each: (file: File) => Promise<{ bytes: Uint8Array; name: string; type: string; summary: string }>,
  zip: { fileName: string; summary: (count: number, bytes: number) => string },
  signal: AbortSignal,
  onProgress: (fraction: number) => void
): Promise<ToolResult> {
  const done: Awaited<ReturnType<typeof each>>[] = []
  const failed: string[] = []
  let reason: unknown
  for (const [i, file] of files.entries()) {
    signal.throwIfAborted()
    try {
      done.push(await each(file))
    } catch (error) {
      if (signal.aborted) throw error
      reason = error
      failed.push(file.name)
    }
    onProgress((i + 1) / files.length)
  }
  if (!done.length) throw files.length === 1 ? reason : new ImageError("None of these pictures could be used. They may be damaged, or not really pictures.")
  const note = failed.length ? ` Skipped, because ${failed.length === 1 ? "it" : "they"} couldn't be used: ${failed.join(", ")}.` : ""
  if (done.length === 1) {
    const [{ bytes, name, type, summary }] = done
    return { bytes, fileName: name, type, summary: summary + note }
  }
  const bytes = await zipFiles(done)
  return { bytes, fileName: zip.fileName, type: "application/zip", summary: zip.summary(done.length, bytes.length) + note }
}
