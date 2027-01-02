"use client"

import { useCallback, useState } from "react"
import { Captions, Clapperboard, File, FileImage, FileMusic, FileText } from "lucide-react"
import { cn } from "cn"
import { detectKind, type FileKind } from "@/lib/tools"

const kindIcons: Record<FileKind, typeof File> = {
  pdf: FileText,
  image: FileImage,
  heic: FileImage,
  picture: FileImage,
  video: Clapperboard,
  audio: FileMusic,
  subtitle: Captions,
  any: File,
}

/**
 * A small preview, drawn as a print: the real picture for images, an icon on paper for everything
 * else. `tag` adds a mono corner tag ("PDF", "12 pp").
 */
export function FileThumb({ file, className, tag }: { file: File; className?: string; tag?: React.ReactNode }) {
  const kind = detectKind(file)
  // a picture this browser can't show (HEIC, or a damaged file) gets the icon instead
  const [broken, setBroken] = useState<File | null>(null)

  // React 19 ref cleanup releases the object URL when the file changes or leaves the page
  const attachPreview = useCallback(
    (img: HTMLImageElement | null) => {
      if (!img) return
      const url = URL.createObjectURL(file)
      img.src = url
      return () => URL.revokeObjectURL(url)
    },
    [file]
  )

  const Icon = kindIcons[kind ?? "any"]
  return (
    <span className={cn("relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xs bg-paper text-muted-foreground shadow-print", className)}>
      {(kind === "image" || kind === "picture") && broken !== file ? (
        // eslint-disable-next-line @next/next/no-img-element -- local blob preview, not an optimizable asset
        <img ref={attachPreview} onError={() => setBroken(file)} alt="" className="size-full object-cover" />
      ) : (
        <Icon className="size-5" aria-hidden="true" />
      )}
      {tag && (
        <span aria-hidden="true" className="type-figures absolute right-0.5 bottom-0.5 rounded-xs bg-card px-1 leading-4 text-muted-foreground">
          {tag}
        </span>
      )}
    </span>
  )
}
