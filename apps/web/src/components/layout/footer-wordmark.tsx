"use client"

import { useEffect, useId, useRef, useState } from "react"
import { prefersReducedMotion } from "@/lib/motion"

const WORD = "TOOLBOX"

/** The same <text> every time, so each copy lines up exactly with the original */
function Word({ className, style, ref }: { className?: string; style?: React.CSSProperties; ref?: React.Ref<SVGTextElement> }) {
  return (
    <text
      ref={ref}
      x="0"
      y="172"
      textLength="1000"
      lengthAdjust="spacingAndGlyphs"
      fill="currentColor"
      className={className ? `font-heading ${className}` : "font-heading"}
      style={{ fontSize: 236, fontWeight: 800, letterSpacing: "-0.035em", ...style }}
    >
      {WORD}
    </text>
  )
}

type Column = { left: number; right: number }

/**
 * Splits the word into one column per letter (from the browser's own glyph positions), so each
 * letter can rise on its own while the columns, side by side, still draw exactly the original word.
 */
function measureColumns(text: SVGTextElement): Column[] | null {
  try {
    const extents = Array.from({ length: WORD.length }, (_, i) => text.getExtentOfChar(i))
    const cuts = extents.slice(0, -1).map((box, i) => (box.x + box.width + extents[i + 1].x) / 2)
    if (cuts.some((cut) => !Number.isFinite(cut))) return null
    return extents.map((_, i) => ({ left: i === 0 ? -200 : cuts[i - 1], right: i === extents.length - 1 ? 1200 : cuts[i] }))
  } catch {
    return null
  }
}

/**
 * The name, as big as the page is wide, drawn as SVG: it is decoration, not text to read, so it
 * may be faint. The first time the footer scrolls into view the letters rise from below the edge
 * one by one (calm mode: the word fades in). It is hidden only once JavaScript runs
 * (`motion-ready`), so without JavaScript the word is simply there. Styles: styles/motion-chrome.css.
 */
export function FooterWordmark() {
  const ref = useRef<HTMLDivElement>(null)
  const textRef = useRef<SVGTextElement>(null)
  // useId may hold characters that are awkward inside url(#...), so keep only the safe ones
  const id = `wordmark${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`
  const [visible, setVisible] = useState(false)
  const [columns, setColumns] = useState<Column[] | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    let cancelled = false
    const reveal = async () => {
      // glyph positions change when the heading font arrives, so measure after it has
      if (!prefersReducedMotion()) await document.fonts?.ready.catch(() => undefined)
      if (cancelled) return
      const measured = !prefersReducedMotion() && textRef.current ? measureColumns(textRef.current) : null
      setColumns(measured)
      setVisible(true)
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        void reveal()
      },
      // everything above the screen counts as seen, so jumping past the footer never leaves it hidden
      { rootMargin: "100000px 0px -24px 0px" }
    )
    observer.observe(el)
    return () => {
      cancelled = true
      observer.disconnect()
    }
  }, [])

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-visible={visible || undefined}
      data-letters={columns ? "" : undefined}
      className="chrome-wordmark container-page overflow-hidden"
    >
      <svg viewBox="0 0 1000 150" className="block w-full text-foreground/[0.07] select-none">
        {columns ? (
          <>
            <defs>
              {columns.map((column, i) => (
                <clipPath key={i} id={`${id}-${i}`} clipPathUnits="userSpaceOnUse">
                  <rect x={column.left} y={-200} width={column.right - column.left} height={550} />
                </clipPath>
              ))}
            </defs>
            {columns.map((_, i) => (
              <g key={i} clipPath={`url(#${id}-${i})`}>
                <Word className="chrome-letter" style={{ "--delay": `${i * 75}ms` } as React.CSSProperties} />
              </g>
            ))}
          </>
        ) : (
          // the whole word: shown in calm mode (or if measuring fails), and measured for the letters
          <Word ref={textRef} className="chrome-word" />
        )}
      </svg>
    </div>
  )
}
