"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { useRouter } from "next/navigation"
import { AnimatePresence, animate, m, useAnimate, useMotionValue, type AnimationPlaybackControls } from "motion/react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { Search } from "lucide-react"
import { cn } from "cn"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { ToolIcon } from "@/components/tools/tool-icon"
import { prefersReducedMotion } from "@/lib/motion"
import { categories, commandFilter, getCategory, searchKeywords, tools, toolsInCategory, type Tool } from "@/lib/tools"

const noop = () => () => {}

/** Fired by any "Search tools" button to open the search dialog */
export const OPEN_SEARCH_EVENT = "toolbox:open-search"
export const openSearch = () => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))

const EASE_ENTER = [0.16, 1, 0.3, 1] as const
const SUGGESTIONS = ["pdf", "mp3", "photo"]
const TOOL_COUNT = tools.length

function useModifierKey() {
  return useSyncExternalStore(
    noop,
    () => (/Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘" : "Ctrl"),
    () => "Ctrl"
  )
}

/**
 * How the dialog was opened, which decides how it appears:
 * - "keyboard" (Ctrl K, "/", or Enter on a button): at once, because a person who asked from the
 *   keyboard is already waiting to type;
 * - a point on screen (a click on a search button): it grows from that point, 160ms.
 */
type Opening = { instant: true } | { instant: false; x: number; y: number }

/** Where a pointer-opened dialog grows from, in the dialog's own box (it sits top-1/3, centred, max 36rem wide) */
function originFrom(trigger: Element | null): Opening {
  const vw = window.innerWidth
  const width = Math.min(576, vw - 32)
  const left = (vw - width) / 2
  const top = window.innerHeight / 3
  if (!trigger) return { instant: false, x: width / 2, y: 0 }
  const rect = trigger.getBoundingClientRect()
  const x = Math.min(width, Math.max(0, rect.left + rect.width / 2 - left))
  return { instant: false, x, y: rect.top + rect.height / 2 - top }
}

const dialogVariants = {
  hidden: (instant: boolean) => (instant ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: 0.98 }),
  shown: { opacity: 1, scale: 1 },
}

/**
 * One highlight behind the selected result that glides to the next one (arrow keys or mouse).
 * It only watches cmdk's own `data-selected` mark, so cmdk keeps full control of the keyboard,
 * selection and scrolling. Positions come from offsetTop (layout, not transforms), so the dialog's
 * opening scale does not throw them off. Calm mode: it jumps instead of gliding.
 */
function SelectionHighlight() {
  const ref = useRef<HTMLDivElement>(null)
  const y = useMotionValue(0)
  const height = useMotionValue(0)
  const opacity = useMotionValue(0)

  useEffect(() => {
    const el = ref.current
    const sizer = el?.parentElement
    if (!el || !sizer) return
    let shown = false
    let glide: AnimationPlaybackControls | undefined
    let fade: AnimationPlaybackControls | undefined

    const update = () => {
      const item = sizer.querySelector<HTMLElement>('[cmdk-item][data-selected="true"]')
      if (!item) {
        if (shown) {
          fade?.stop()
          fade = animate(opacity, 0, { duration: 0.12 })
        }
        shown = false
        return
      }
      let top = 0
      for (let node: HTMLElement | null = item; node && node !== sizer; node = node.offsetParent as HTMLElement | null) {
        top += node.offsetTop
      }
      el.style.left = `${item.offsetLeft}px`
      el.style.width = `${item.offsetWidth}px`
      height.jump(item.offsetHeight)
      glide?.stop()
      if (!shown || prefersReducedMotion()) {
        y.jump(top)
      } else {
        // critically damped: it reaches the row and stops, no overshoot
        glide = animate(y, top, { type: "spring", visualDuration: 0.18, bounce: 0 })
      }
      if (!shown) {
        fade?.stop()
        fade = animate(opacity, 1, { duration: 0.12 })
      }
      shown = true
    }

    update()
    const observer = new MutationObserver(update)
    observer.observe(sizer, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-selected"] })
    return () => {
      observer.disconnect()
      glide?.stop()
      fade?.stop()
    }
  }, [y, height, opacity])

  return (
    <m.div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 rounded-sm bg-highlight"
      style={{ y, height, opacity }}
    />
  )
}

/** Nothing matched: say so plainly and offer three searches that do work */
function EmptyResults({ onPick }: { onPick: (word: string) => void }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4">
      <p className="font-semibold text-foreground">No tool matches that.</p>
      <p className="-mt-2 text-muted-foreground">Try one of these:</p>
      <div className="flex flex-wrap justify-center gap-2">
        {SUGGESTIONS.map((word) => (
          <Button
            key={word}
            variant="outline"
            size="sm"
            onClick={() => onPick(word)}
            // cmdk handles Enter on the whole list; keep it for this button
            onKeyDown={(event) => {
              if (event.key === "Enter") event.stopPropagation()
            }}
            className="font-figures font-normal"
          >
            {word}
          </Button>
        ))}
      </div>
    </div>
  )
}

export function CommandSearch() {
  const [open, setOpen] = useState(false)
  const [opening, setOpening] = useState<Opening>({ instant: true })
  // closing from the keyboard (Escape, or Ctrl K again) is instant too; AnimatePresence's `custom`
  // hands the latest value to the dialog that is leaving
  const [closeInstant, setCloseInstant] = useState(false)
  const [query, setQuery] = useState("")
  // The dialog has no Radix trigger (several buttons and shortcuts open it), so it remembers what
  // had focus when it opened and gives focus back there when it closes (WCAG 2.4.3 focus order).
  const opener = useRef<HTMLElement | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const modifier = useModifierKey()
  const [results, animateResults] = useAnimate<HTMLDivElement>()
  const searching = query.trim() !== ""

  const show = (how: Opening) => {
    setOpening(how)
    setCloseInstant(false)
    setOpen(true)
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // key can be missing on autofill and some IME events
      if (typeof e.key !== "string") return
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpening({ instant: true })
        setCloseInstant(true)
        setOpen((o) => !o)
        return
      }
      // "/" opens search too, unless the user is typing somewhere
      const target = e.target as HTMLElement
      const typing = target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
      if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault()
        setOpening({ instant: true })
        setCloseInstant(false)
        setOpen(true)
      }
    }
    // buttons elsewhere on the page ("Or search all tools") open the same search, from where focus is
    const onOpenRequest = () => {
      setOpening(originFrom(document.activeElement))
      setCloseInstant(false)
      setOpen(true)
    }
    window.addEventListener("keydown", onKeyDown)
    window.addEventListener(OPEN_SEARCH_EVENT, onOpenRequest)
    return () => {
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpenRequest)
    }
  }, [])

  // The results soften and come back each time the words change, so the eye sees the list update.
  // Opacity only, so it stays in calm mode too.
  useEffect(() => {
    if (!results.current) return
    const controls = animateResults(results.current, { opacity: [0.6, 1] }, { duration: 0.2, ease: EASE_ENTER })
    return () => controls.stop()
  }, [query, results, animateResults])

  const go = (slug: string) => {
    opener.current = null // a new page opens; Next.js handles focus there
    setCloseInstant(true)
    setOpen(false)
    setQuery("")
    router.push(`/tools/${slug}`)
  }

  const pick = (word: string) => {
    setQuery(word)
    input.current?.focus()
  }

  // Enter or Space on a button reports no click position (detail 0): that is a keyboard open
  const openFromButton = (event: React.MouseEvent<HTMLButtonElement>) =>
    show(event.detail === 0 ? { instant: true } : originFrom(event.currentTarget))

  const renderItem = (tool: Tool) => (
    <CommandItem key={tool.slug} value={tool.name} keywords={searchKeywords(tool)} onSelect={() => go(tool.slug)}>
      <ToolIcon icon={tool.icon} category={tool.category} size="sm" />
      <span className="flex-1 truncate font-semibold">{tool.name}</span>
      {/* while browsing, the group heading already names the file type */}
      {searching && <span className="shrink-0 text-[0.8125rem] text-ink-3">{getCategory(tool.category).name}</span>}
    </CommandItem>
  )

  return (
    <>
      {/* Laptops and wider: a field-like button, so it reads as "type here" at a glance */}
      <button
        type="button"
        onClick={openFromButton}
        className={cn(
          "hidden h-11 w-60 items-center gap-2.5 rounded-sm border border-input bg-card pr-2 pl-3 text-left text-[0.9375rem] text-muted-foreground lg:flex",
          "transition-[border-color,color] duration-[var(--dur-2)] ease-[var(--ease-ui)] hover:border-foreground hover:text-foreground"
        )}
      >
        <Search aria-hidden="true" className="size-[1.125rem] shrink-0" />
        <span className="flex-1 truncate">Search {TOOL_COUNT} tools</span>
        <kbd className="kbd">{modifier} K</kbd>
      </button>
      <Button variant="ghost" size="icon" onClick={openFromButton} className="lg:hidden" aria-label="Search tools">
        <Search />
      </Button>

      <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
        {/* Motion runs the open and close; Radix keeps focus, Escape and scroll lock */}
        <AnimatePresence custom={closeInstant}>
          {open && (
            <DialogPrimitive.Portal forceMount>
              <DialogPrimitive.Overlay forceMount asChild>
                <m.div
                  className="fixed inset-0 isolate z-50 bg-scrim"
                  custom={opening.instant}
                  variants={{ hidden: (instant: boolean) => ({ opacity: 0, transition: { duration: instant ? 0 : 0.14 } }), shown: { opacity: 1 } }}
                  initial={opening.instant ? false : "hidden"}
                  animate="shown"
                  exit="hidden"
                  transition={{ duration: 0.16, ease: EASE_ENTER }}
                />
              </DialogPrimitive.Overlay>
              <DialogPrimitive.Content
                forceMount
                asChild
                onEscapeKeyDown={() => setCloseInstant(true)}
                onPointerDownOutside={() => setCloseInstant(false)}
                onOpenAutoFocus={() => {
                  // focus has not moved into the dialog yet, so this is still the button or field that opened it
                  opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
                }}
                onCloseAutoFocus={(event) => {
                  event.preventDefault()
                  if (opener.current?.isConnected) opener.current.focus()
                  opener.current = null
                }}
              >
                <m.div
                  data-slot="dialog-content"
                  // Motion runs this dialog's animation, so the calm-mode CSS fade leaves it alone
                  data-own-motion=""
                  className="fixed top-1/3 left-1/2 z-50 grid w-full max-w-[calc(100%-2rem)] -translate-x-1/2 overflow-hidden rounded-2xl border bg-popover text-[0.9375rem] text-popover-foreground shadow-lift outline-none sm:max-w-xl"
                  style={opening.instant ? undefined : { transformOrigin: `${opening.x}px ${opening.y}px` }}
                  custom={closeInstant}
                  variants={dialogVariants}
                  initial={opening.instant ? false : "hidden"}
                  animate="shown"
                  exit="hidden"
                  transition={{ duration: 0.16, ease: EASE_ENTER }}
                >
                  <DialogPrimitive.Title className="sr-only">Search tools</DialogPrimitive.Title>
                  <DialogPrimitive.Description className="sr-only">
                    Find a tool by its name or by what you want to do
                  </DialogPrimitive.Description>
                  <Command filter={commandFilter}>
                    <CommandInput ref={input} placeholder="What do you want to do? For example, compress a PDF" value={query} onValueChange={setQuery} />
                    <CommandList className="chrome-search-list max-h-[min(60vh,30rem)]">
                      <SelectionHighlight />
                      <CommandEmpty className="py-8">
                        <EmptyResults onPick={pick} />
                      </CommandEmpty>
                      <div ref={results}>
                        {searching ? (
                          // While searching, one list ranked by best match across all categories
                          <CommandGroup heading="Results">{tools.map(renderItem)}</CommandGroup>
                        ) : (
                          categories.map((category) => (
                            <CommandGroup key={category.id} heading={category.name}>
                              {toolsInCategory(category.id).map(renderItem)}
                            </CommandGroup>
                          ))
                        )}
                      </div>
                    </CommandList>
                  </Command>
                </m.div>
              </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
          )}
        </AnimatePresence>
      </DialogPrimitive.Root>
    </>
  )
}
