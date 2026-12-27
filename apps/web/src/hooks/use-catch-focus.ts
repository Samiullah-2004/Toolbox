import { useEffect, type RefObject } from "react"

/** The control that had the focus was removed or hidden (a browser may report a hidden one for a moment) */
function focusIsLost() {
  const at = document.activeElement
  return !at || at === document.body || !at.checkVisibility()
}

/** The workspace's current panel (progress, result, failure), or the editor's main button */
function catchFocus() {
  if (!focusIsLost()) return
  const visible = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].filter((el) => el.checkVisibility()).pop()
  const target = visible("[data-focus-panel]") ?? visible("[data-sticky-actions] button:not(:disabled)")
  target?.focus({ preventScroll: true })
}

/**
 * Keeps the keyboard where the person is working when the workspace swaps panels (settings, progress,
 * result, failure). Pressing "Merge PDF" removes that button; without this the next Tab would start
 * again from the top of the page. It never takes focus away from something that still has it.
 * The panel that should take over carries `data-focus-panel` and `tabIndex={-1}`.
 */
export function useCatchFocus() {
  useEffect(() => {
    const page = location.pathname
    const timer = setTimeout(catchFocus, 60)
    return () => {
      clearTimeout(timer)
      // the panel is leaving: hand over once the next one is there (not when the person left the page)
      setTimeout(() => {
        if (location.pathname === page) catchFocus()
      }, 60)
    }
  }, [])
}

/** Focus a control that appears with the next paint */
export function focusSoon(ref: RefObject<HTMLElement | null>) {
  requestAnimationFrame(() => ref.current?.focus({ preventScroll: true }))
}
