"use client"

import { Check } from "lucide-react"
import { cn } from "cn"
import { useToolSession } from "@/components/tools/tool-session"
import type { InputMode } from "@/lib/tools"

const labels: Record<InputMode, [string, string, string]> = {
  files: ["Choose file", "Adjust", "Download"],
  text: ["Type text", "Adjust", "Download"],
  record: ["Choose", "Record", "Download"],
}

/**
 * Where the person is in the task: ① choose ② adjust ③ download. The same three steps on every
 * tool (consistency), the current one highlighted and finished ones ticked (visibility of status).
 */
export function StepBar({ input }: { input: InputMode }) {
  const { files, text, finished } = useToolSession()
  const started = input === "files" ? files.length > 0 : input === "text" ? text.trim().length > 0 : false
  const current = finished ? 2 : started ? 1 : 0

  return (
    <ol aria-label="Your progress" className="flex items-center gap-2 sm:gap-3">
      {labels[input].map((label, i) => {
        const done = i < current || (finished && i === 2)
        const active = i === current && !(finished && i === 2)
        return (
          <li key={label} aria-current={active ? "step" : undefined} className={cn("flex items-center gap-2 sm:gap-3", active ? "flex-auto" : "min-w-0 flex-1")}>
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors duration-300",
                done ? "bg-success text-white" : active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              )}
            >
              {done ? <Check className="size-4" strokeWidth={3} aria-hidden="true" /> : i + 1}
              {done && <span className="sr-only">Done:</span>}
            </span>
            {/* on narrow phones only the current step shows its name; screen readers hear all three */}
            <span className={cn("text-sm font-medium", active ? "shrink-0 whitespace-nowrap text-foreground" : "truncate text-muted-foreground max-sm:sr-only")}>{label}</span>
            {i < 2 && <span aria-hidden="true" className={cn("h-px min-w-3 flex-1 transition-colors duration-500", i < current ? "bg-success" : "bg-border")} />}
          </li>
        )
      })}
    </ol>
  )
}
