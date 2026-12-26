import { Fragment } from "react"

/**
 * A headline whose words rise one by one out of their own slots on first paint (CSS only, so it
 * works without JavaScript and in a server component). The words stay real text separated by real
 * spaces, so the heading reads exactly the same to screen readers and search. Calm mode: they fade
 * in one by one instead. Styles: styles/motion-chrome.css (.chrome-word-slot, .chrome-word-rise).
 */
export function RisingWords({ text, delay = 0, gap = 80 }: { text: string; delay?: number; gap?: number }) {
  const words = text.split(" ")
  return (
    <>
      {words.map((word, index) => (
        <Fragment key={index}>
          <span className="chrome-word-slot">
            <span className="chrome-word-rise" style={{ "--delay": `${delay + index * gap}ms` } as React.CSSProperties}>
              {word}
            </span>
          </span>
          {index < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </>
  )
}
