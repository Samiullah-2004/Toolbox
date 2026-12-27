"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"
import { useTheme } from "@/lib/theme"

// Toasts are popover paper: 10px corners, a hairline and the "float" shadow. The rest of their look
// (type, buttons at a 44px hit size, the calm-mode fade) is in styles/motion-chrome.css.
const Toaster = ({ ...props }: ToasterProps) => {
  const { resolvedTheme } = useTheme()

  return (
    <Sonner
      theme={resolvedTheme}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-[1.125rem] text-success" />,
        info: <InfoIcon className="size-[1.125rem]" />,
        warning: <TriangleAlertIcon className="size-[1.125rem] text-warning" />,
        error: <OctagonXIcon className="size-[1.125rem] text-destructive" />,
        loading: <Loader2Icon className="size-[1.125rem] animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius-2xl)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "chrome-toast",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
