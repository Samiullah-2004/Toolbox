import { ViewTransition } from "react"

const slide = { "nav-forward": "nav-forward", "nav-back": "nav-back", default: "none" }

/**
 * Wraps a page's content so moving deeper (landing → categories → a category → a tool) slides the
 * page in from the right, and going back slides it in from the left. Browser back/forward and other
 * transitions without a type don't slide. Goes in each page.tsx, not a layout (layouts persist).
 */
export function PageTransition({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition enter={slide} exit={slide} default="none">
      {children}
    </ViewTransition>
  )
}
