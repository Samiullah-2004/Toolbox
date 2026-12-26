"use client"

import { useEffect, useRef, useState, useSyncExternalStore } from "react"
import { useRouter } from "next/navigation"
import { AnimatePresence, animate, m, useAnimate, useMotionValue, type AnimationPlaybackControls } from "motion/react"
import { Dialog as DialogPrimitive } from "radix-ui"
import { Search, SearchX } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"
import { PrivacyDot } from "@/components/tools/privacy-badge"
import { ToolIcon } from "@/components/tools/tool-icon"
import { prefersReducedMotion } from "@/lib/motion"
import { categories, commandFilter, searchKeywords, tools, toolsInCategory, type Tool } from "@/lib/tools"

const noop = () => () => {}

/** Fired by any "Search tools" button to open the search dialog */
export const OPEN_SEARCH_EVENT = "toolbox:open-search"
export const openSearch = () => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))

const EASE_OUT = [0.23, 1, 0.32, 1] as const
const SUGGESTIONS = ["pdf", "mp3", "photo"]

function useModifierKey() {
  return useSyncExternalStore(
    noop,
    () => (/Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘" : "Ctrl"),
    () => "Ctrl"
  )
}

/**
 * One soft highlight behind the selected result that glides to the next one (arrow keys or mouse).
 * It only watches cmdk's own `data-selected` mark, so cmdk keeps full control of the keyboard,
 * selection and scrolling. Positions come from offsetTop (layout, not transforms), so the dialog's
 * opening spring does not throw them off. Calm mode: it jumps instead of gliding.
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
      if (!shown || prefersReducedMotion()) {
        glide?.stop()
        y.jump(top)
      } else {
        glide?.stop()
        glide = animate(y, top, { type: "spring", stiffness: 700, damping: 48, mass: 0.6 })
      }
      if (!shown) {
        fade?.stop()
        fade = animate(opacity, 1, { duration: 0.15 })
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
      className="pointer-events-none absolute top-0 left-0 rounded-lg bg-muted"
      style={{ y, height, opacity }}
    />
  )
}

/** Nothing matched: a small shrug from the search icon, and three searches that do work */
function EmptyResults({ onPick }: { onPick: (word: string) => void }) {
  return (
    <m.div
      className="flex flex-col items-center gap-3 px-4"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: EASE_OUT }}
    >
      <m.span
        aria-hidden="true"
        className="grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground"
        initial={{ rotate: 0 }}
        animate={{ rotate: [0, -14, 10, -6, 3, 0] }}
        transition={{ duration: 0.9, ease: "easeInOut", delay: 0.12 }}
      >
        <SearchX className="size-6" />
      </m.span>
      <p className="font-medium text-foreground">No tool found.</p>
      <p className="-mt-2 text-muted-foreground">Try one of these:</p>
      <div className="flex flex-wrap justify-center gap-2">
        {SUGGESTIONS.map((word, i) => (
          <m.button
            key={word}
            type="button"
            onClick={() => onPick(word)}
            // cmdk handles Enter on the whole list; keep it for this button
            onKeyDown={(event) => {
              if (event.key === "Enter") event.stopPropagation()
            }}
            className="pressable min-h-11 rounded-full border bg-background px-4 text-sm font-medium text-foreground hover:border-primary/50 hover:text-primary"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: EASE_OUT, delay: 0.2 + i * 0.06 }}
          >
            {word}
          </m.button>
        ))}
      </div>
    </m.div>
  )
}

export function CommandSearch() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  // The dialog has no Radix trigger (several buttons and shortcuts open it), so it remembers what
  // had focus when it opened and gives focus back there when it closes (WCAG 2.4.3 focus order).
  const opener = useRef<HTMLElement | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const router = useRouter()
  const modifier = useModifierKey()
  const [results, animateResults] = useAnimate<HTMLDivElement>()
  const searching = query.trim() !== ""

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // key can be missing on autofill and some IME events
      if (typeof e.key !== "string") return
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((o) => !o)
        return
      }
      // "/" opens search too, unless the user is typing somewhere
      const target = e.target as HTMLElement
      const typing = target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
      if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault()
        setOpen(true)
      }
    }
    // buttons elsewhere on the page ("Or search all tools") open the same search
    const onOpenRequest = () => setOpen(true)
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
    const controls = animateResults(results.current, { opacity: [0.55, 1] }, { duration: 0.24, ease: EASE_OUT })
    return () => controls.stop()
  }, [query, results, animateResults])

  const go = (slug: string) => {
    opener.current = null // a new page opens; Next.js handles focus there
    setOpen(false)
    setQuery("")
    router.push(`/tools/${slug}`)
  }

  const pick = (word: string) => {
    setQuery(word)
    input.current?.focus()
  }

  const renderItem = (tool: Tool) => (
    <CommandItem
      key={tool.slug}
      value={tool.name}
      keywords={searchKeywords(tool)}
      onSelect={() => go(tool.slug)}
      className="gap-3 py-2"
    >
      <ToolIcon icon={tool.icon} category={tool.category} size="sm" />
      <span className="flex-1 truncate font-medium">{tool.name}</span>
      <PrivacyDot runsOn={tool.runsOn} />
    </CommandItem>
  )

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        // full button on tablets and wide screens; an icon on laptops, where the category links need the room
        className="hidden w-52 justify-start font-normal text-muted-foreground md:inline-flex lg:hidden xl:inline-flex xl:w-56"
      >
        <Search />
        Search tools...
        <kbd className="ml-auto rounded border bg-muted px-1.5 py-0.5 font-mono text-[0.7rem] font-medium">
          {modifier} K
        </kbd>
      </Button>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen(true)}
        className="md:hidden lg:inline-flex xl:hidden"
        aria-label="Search tools"
      >
        <Search />
      </Button>

      <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
        {/* Motion runs the open and close (a spring in, a quick fade out); Radix keeps focus, Escape and scroll lock */}
        <AnimatePresence>
          {open && (
            <DialogPrimitive.Portal forceMount>
              <DialogPrimitive.Overlay forceMount asChild>
                <m.div
                  className="fixed inset-0 isolate z-50 bg-black/10 supports-backdrop-filter:backdrop-blur-xs"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0, transition: { duration: 0.15 } }}
                  transition={{ duration: 0.22, ease: EASE_OUT }}
                />
              </DialogPrimitive.Overlay>
              <DialogPrimitive.Content
                forceMount
                asChild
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
                  className="fixed top-1/3 left-1/2 z-50 grid w-full max-w-[calc(100%-2rem)] -translate-x-1/2 overflow-hidden rounded-xl bg-popover text-sm text-popover-foreground ring-1 ring-foreground/10 outline-none sm:max-w-xl"
                  initial={{ opacity: 0, y: -12, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.98, transition: { duration: 0.15, ease: [0.4, 0, 1, 1] } }}
                  transition={{ type: "spring", stiffness: 460, damping: 30, mass: 0.9, opacity: { duration: 0.2, ease: EASE_OUT } }}
                >
                  <DialogPrimitive.Title className="sr-only">Search tools</DialogPrimitive.Title>
                  <DialogPrimitive.Description className="sr-only">
                    Find a tool by its name or by what you want to do
                  </DialogPrimitive.Description>
                  <Command filter={commandFilter}>
                    <CommandInput
                      ref={input}
                      placeholder="What do you want to do? e.g. compress PDF"
                      value={query}
                      onValueChange={setQuery}
                    />
                    <CommandList className="chrome-search-list max-h-[min(60vh,28rem)]">
                      <SelectionHighlight />
                      <CommandEmpty className="py-8">
                        <EmptyResults onPick={pick} />
                      </CommandEmpty>
                      <div ref={results}>
                        {/* a fresh fade when switching between browsing by category and search results */}
                        <m.div
                          key={searching ? "results" : "browse"}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.2, ease: EASE_OUT }}
                        >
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
                        </m.div>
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
