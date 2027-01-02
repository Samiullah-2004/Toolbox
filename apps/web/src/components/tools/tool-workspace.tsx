"use client"

import dynamic from "next/dynamic"
import { Skeleton } from "@/components/tools/tool-skeleton"
import { getTool, type Tool } from "@/lib/tools"

/**
 * While the tool's code loads: the shape of the tray (the drop zone), with a band of light sweeping
 * across it (calm mode: it gently pulses). The same height as the real tray, so nothing jumps.
 */
function WorkspaceLoading() {
  return (
    <div className="rounded-2xl border bg-card p-4 sm:p-6" role="status" aria-busy="true" aria-label="Loading tool">
      <Skeleton className="flex min-h-60 flex-col items-center justify-center gap-5 rounded-xl px-6 py-10 sm:min-h-[280px]">
        <span aria-hidden="true" className="tm-skeleton-part relative block h-[72px] w-[120px] rounded-xs" />
        <span aria-hidden="true" className="flex w-full flex-col items-center gap-2.5">
          <span className="tm-skeleton-part block h-5 w-56 max-w-[70%] rounded-xs" />
          <span className="tm-skeleton-part block h-3.5 w-48 max-w-[60%] rounded-xs" />
        </span>
        <span aria-hidden="true" className="tm-skeleton-part block h-12 w-44 rounded-sm" />
      </Skeleton>
    </div>
  )
}

// Every tool has its own workspace, loaded only on its own page.
const workspaces: Record<string, React.ComponentType<{ tool: Tool }>> = {
  "merge-pdf": dynamic(() => import("@/components/tools/pdf/merge-workspace").then((mod) => mod.MergeWorkspace), {
    loading: WorkspaceLoading,
  }),
  "split-pdf": dynamic(() => import("@/components/tools/pdf/split-workspace").then((mod) => mod.SplitWorkspace), {
    loading: WorkspaceLoading,
  }),
  "organize-pdf": dynamic(() => import("@/components/tools/pdf/organize-workspace").then((mod) => mod.OrganizeWorkspace), {
    loading: WorkspaceLoading,
  }),
  "sign-pdf": dynamic(() => import("@/components/tools/pdf/sign-workspace").then((mod) => mod.SignWorkspace), {
    loading: WorkspaceLoading,
  }),
  "images-to-pdf": dynamic(() => import("@/components/tools/pdf/images-to-pdf").then((mod) => mod.ImagesToPdfWorkspace), {
    loading: WorkspaceLoading,
  }),
  "pdf-to-images": dynamic(() => import("@/components/tools/pdf/pdf-to-images").then((mod) => mod.PdfToImagesWorkspace), {
    loading: WorkspaceLoading,
  }),
  "watermark-pdf": dynamic(() => import("@/components/tools/pdf/watermark-workspace").then((mod) => mod.WatermarkWorkspace), {
    loading: WorkspaceLoading,
  }),
  "convert-image": dynamic(() => import("@/components/tools/image/convert-editor").then((mod) => mod.ConvertImageWorkspace), {
    loading: WorkspaceLoading,
  }),
  "crop-image": dynamic(() => import("@/components/tools/image/crop-editor").then((mod) => mod.CropImageWorkspace), {
    loading: WorkspaceLoading,
  }),
  "convert-video": dynamic(() => import("@/components/tools/media/video-editors").then((mod) => mod.ConvertVideoWorkspace), {
    loading: WorkspaceLoading,
  }),
  "compress-video": dynamic(() => import("@/components/tools/media/video-editors").then((mod) => mod.CompressVideoWorkspace), {
    loading: WorkspaceLoading,
  }),
  "trim-video": dynamic(() => import("@/components/tools/media/video-editors").then((mod) => mod.TrimVideoWorkspace), {
    loading: WorkspaceLoading,
  }),
  "video-to-gif": dynamic(() => import("@/components/tools/media/video-editors").then((mod) => mod.VideoToGifWorkspace), {
    loading: WorkspaceLoading,
  }),
  "extract-frames": dynamic(() => import("@/components/tools/media/video-editors").then((mod) => mod.ExtractFramesWorkspace), {
    loading: WorkspaceLoading,
  }),
  "mute-video": dynamic(() => import("@/components/tools/media/video-editors").then((mod) => mod.MuteVideoWorkspace), {
    loading: WorkspaceLoading,
  }),
  "video-to-mp3": dynamic(() => import("@/components/tools/media/audio-editors").then((mod) => mod.VideoToMp3Workspace), {
    loading: WorkspaceLoading,
  }),
  "trim-audio": dynamic(() => import("@/components/tools/media/audio-editors").then((mod) => mod.TrimAudioWorkspace), {
    loading: WorkspaceLoading,
  }),
  "merge-audio": dynamic(() => import("@/components/tools/media/audio-editors").then((mod) => mod.MergeAudioWorkspace), {
    loading: WorkspaceLoading,
  }),
  "whatsapp-voice-note": dynamic(() => import("@/components/tools/media/audio-editors").then((mod) => mod.VoiceNoteWorkspace), {
    loading: WorkspaceLoading,
  }),
  "audio-effects": dynamic(() => import("@/components/tools/media/audio-editors").then((mod) => mod.AudioEffectsWorkspace), {
    loading: WorkspaceLoading,
  }),
  "heic-to-jpg": dynamic(() => import("@/components/tools/image/image-editors").then((mod) => mod.HeicToJpgWorkspace), {
    loading: WorkspaceLoading,
  }),
  "compress-image": dynamic(() => import("@/components/tools/image/image-editors").then((mod) => mod.CompressImageWorkspace), {
    loading: WorkspaceLoading,
  }),
  "resize-image": dynamic(() => import("@/components/tools/image/image-editors").then((mod) => mod.ResizeImageWorkspace), {
    loading: WorkspaceLoading,
  }),
  "remove-background": dynamic(() => import("@/components/tools/image/image-editors").then((mod) => mod.RemoveBackgroundWorkspace), {
    loading: WorkspaceLoading,
  }),
  "passport-photo": dynamic(() => import("@/components/tools/image/passport-editor").then((mod) => mod.PassportPhotoWorkspace), {
    loading: WorkspaceLoading,
  }),
  "screen-recorder": dynamic(() => import("@/components/tools/utility/recorder-editor").then((mod) => mod.RecorderWorkspace), {
    loading: WorkspaceLoading,
  }),
  "qr-code": dynamic(() => import("@/components/tools/utility/qr-editor").then((mod) => mod.QrCodeWorkspace), {
    loading: WorkspaceLoading,
  }),
  "compress-pdf": dynamic(() => import("@/components/tools/server/server-editors").then((mod) => mod.CompressPdfWorkspace), {
    loading: WorkspaceLoading,
  }),
  "ocr": dynamic(() => import("@/components/tools/server/server-editors").then((mod) => mod.OcrWorkspace), {
    loading: WorkspaceLoading,
  }),
  "pdf-to-word": dynamic(() => import("@/components/tools/server/server-editors").then((mod) => mod.PdfToWordWorkspace), {
    loading: WorkspaceLoading,
  }),
  "pdf-to-excel": dynamic(() => import("@/components/tools/server/server-editors").then((mod) => mod.PdfToExcelWorkspace), {
    loading: WorkspaceLoading,
  }),
  "document-scanner": dynamic(() => import("@/components/tools/server/smart-editors").then((mod) => mod.ScannerWorkspace), {
    loading: WorkspaceLoading,
  }),
  "redact": dynamic(() => import("@/components/tools/server/smart-editors").then((mod) => mod.RedactWorkspace), {
    loading: WorkspaceLoading,
  }),
  "detect-document": dynamic(() => import("@/components/tools/server/smart-editors").then((mod) => mod.DetectWorkspace), {
    loading: WorkspaceLoading,
  }),
  "noise-removal": dynamic(() => import("@/components/tools/server/smart-editors").then((mod) => mod.NoiseWorkspace), {
    loading: WorkspaceLoading,
  }),
  "speech-to-text": dynamic(() => import("@/components/tools/speech/speech-editors").then((mod) => mod.SpeechToTextWorkspace), {
    loading: WorkspaceLoading,
  }),
  "subtitles": dynamic(() => import("@/components/tools/speech/speech-editors").then((mod) => mod.SubtitlesWorkspace), {
    loading: WorkspaceLoading,
  }),
  "translate-subtitles": dynamic(() => import("@/components/tools/speech/speech-editors").then((mod) => mod.TranslateWorkspace), {
    loading: WorkspaceLoading,
  }),
  "text-to-speech": dynamic(() => import("@/components/tools/server/smart-editors").then((mod) => mod.TextToSpeechWorkspace), {
    loading: WorkspaceLoading,
  }),
  "share-link": dynamic(() => import("@/components/tools/server/share-editor").then((mod) => mod.ShareLinkWorkspace), {
    loading: WorkspaceLoading,
  }),
}

export function ToolWorkspace({ slug }: { slug: string }) {
  const tool = getTool(slug)!
  const Workspace = workspaces[slug]
  return <Workspace tool={tool} />
}
