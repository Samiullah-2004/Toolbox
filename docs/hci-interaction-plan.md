# Toolbox: Interaction and Motion Plan (HCI)

> **v4 note (27 December 2026).** The v4 redesign ("Exploded view", see [DESIGN.md](DESIGN.md)) keeps the
> principles, the Motion switch, the page transitions and the testing checklist of this plan, and
> changes three things: section 3 now uses 3D (three.js for the hero, CSS 3D elsewhere); the mascot
> (Mistri), the Box, truck-art colours and confetti are gone, so the parts of sections 1 and 5 that
> describe them are history; and nothing bounces except a dragged stack being let go. Where this plan
> and DESIGN.md disagree, DESIGN.md is current.


This plan explains how Toolbox gives users feedback, guidance and a feeling of control through interaction and animation. Every animation has a job. If it does not help the user understand what is happening, it is not added.

## 1. Goals

1. **Visibility of system status.** The user always sees what the site is doing: which file is selected, how big it is compared to the limit, which step comes next.
2. **Direct feedback.** Every hover, press, drag and drop gets an instant visual response (under 100 ms to start).
3. **Continuity.** When things change (filtering a list, adding a file, switching theme), they move to their new place instead of jumping, so the eye can follow.
4. **Delight with a purpose.** The mascot, Mistri, reacts to the user. This makes the site feel friendly and personal, and it looks hand-made rather than generic.
5. **Respect for the user.** No animation blocks a task, nothing loops forever in the way, and everything turns off for people who ask their device for reduced motion.

## 2. HCI principles we apply

| Principle | Where you see it |
| --- | --- |
| Visibility of system status (Nielsen #1) | A step bar that ticks off as you go, a size bar on every file, progress with a percentage |
| Recognition over recall (Nielsen #6) | Recently used tools, icons, colours and examples for every category |
| Feedback and affordance (Norman) | Hover lift on cards, press-down on buttons, arrows that slide to say "this goes somewhere" |
| Fitts's law | Large drop zones, 56 px main buttons, a sticky main button on phones, big touch targets (at least 40 px for main controls, never under 24 px) |
| Doherty threshold (< 400 ms) | All UI motion is 150 to 400 ms, so the site feels fast |
| Continuity / object constancy | Sliding highlight in the navbar and the demo tabs, the resized photo in the demo growing smoothly to its new shape |
| Error prevention (Nielsen #5) | File type and size are checked the moment a file is dropped, with a clear message |
| Accessibility (WCAG 2.2: 2.3.3, 2.4.7) | `prefers-reduced-motion` respected everywhere, visible focus rings, full keyboard use, no motion needed to understand anything |

## 3. Libraries

| Library | Why |
| --- | --- |
| **Motion** (`motion`, the new name of Framer Motion) | Spring physics for hover and press, shared-layout animations (sliding highlights), enter and exit animations for lists, scroll reveals. Loaded with `LazyMotion` so only the needed features ship. |
| **CSS animations** (Tailwind + `tw-animate-css`) | First-paint animations (hero headline, page headers) run before JavaScript loads, so content never waits for code to appear. |
| **View Transitions API** (built into browsers, used through React's `<ViewTransition>`) | Page changes: going deeper slides the new page in from the right, going back slides it in from the left, a category tile grows into its page header, and a tool's icon flies into its tool page. Also the circular reveal when switching dark and light mode. Older browsers simply switch pages instantly. |

| **three.js** (v4, December 2026; one scene, the landing hero only) | Draws the example file as a real 3D exploded view: its layers as thin lit slabs that the visitor can pull apart and close. See "3D in v4" below. |
| **CSS 3D transforms** (v4) | Every other stack on the site (category headers, the five-moves story, the tools grid, About, 404) is HTML turned in 3D with `perspective` and `transform-style: preserve-3d`, so it costs no extra download. |

Deliberately **not** used:

- **Smooth-scroll libraries** (like Lenis): they take over the scroll wheel, which breaks expected behavior and hurts accessibility.
- **Particle effects, auto-rotating models and orbit controls**: they move without being asked and slow down weak phones, which many of our users have.

### 3D in v4: why, how it is gated, and the calm fallback

Earlier versions of this plan ruled 3D out. Version 4 uses it, for one reason: **the 3D picture is the
explanation**. Each tool changes one part of a file (a page, the sound track, the background), and a
file drawn as an exploded stack of its parts shows which part a tool changes before the visitor reads
anything (recognition over recall). Thickness shows size, so compressing visibly thins a slab.

How it is kept from hurting people on weak devices:

- **One WebGL scene in the whole site**, loaded only after the page is idle and the hero is on screen
  (a dynamic import, so three.js is not in the first download at all).
- **Device tiers**: no WebGL2, data saver, a 2G connection or 2 GB of memory or less means three.js is
  never downloaded. Touch screens, 4 GB of memory and small windows get a lighter version (lower pixel
  ratio, smaller textures, no pointer light).
- **A frame governor** measures frame times while the scene runs. If the slowest frames stay too slow it
  lowers the resolution, then the material quality, and finally swaps to the still picture for the rest
  of the visit.
- **It renders only when something changes**, pauses when the tab is hidden or the hero is scrolled
  away, and frees the GPU when the page is left.

**Calm fallback.** With animations in calm mode (chosen by the person, or following a device that asks
for less motion), the hero shows a still picture rendered from the same scene, so it looks finished
rather than broken, and three.js is not downloaded. Tabs crossfade between stills. CSS 3D stacks are
drawn in their resting state with no movement. Every 3D element has text next to it that says the same
thing, so nothing depends on seeing the picture.

## 4. Motion rules

- **Durations:** press feedback 160 ms, small moves 200 to 250 ms, bigger entrances 300 to 400 ms, page changes 420 to 480 ms (the tile-to-header morph is the longest, so the eye can follow it).
- **Rare moments only:** the confetti burst plays once when a file comes through the Box or a tool finishes, never on a timer.
- **Easing:** springs for things the user touches (they feel physical); ease-out for things that appear.
- **Only `transform` and `opacity` are animated**, so the browser never has to recalculate layout. This keeps it smooth at 60 fps.
- **Entrances happen once.** Sections reveal the first time they scroll into view, not every time.
- **Reduced motion:** with the system setting on, movement is removed and only quick fades remain.

## 5. What moves, page by page

The site follows one path: **landing → choose a category → choose a tool → use it**. Each screen has
one job. The second redesign (December 2026, "Lorry at night", see `redesign-v2-plan.md`) gave it its
own look, taken from Pakistani truck art: a night-road background, marigold yellow, and one bright
truck paint per kind of file (red for PDF, violet for video, teal for audio, green for images, pink
for speech, grey for utilities). The same paint follows a category from its tile, to its page
header, to every tool inside it, so colour tells people where they are (recognition over recall).

### Everywhere

- Header with three links (Tools, How it works, About); a highlight follows the mouse and the current section has a marker. The header stays still while pages change, so the eye has a fixed point.
- **Page transitions:** moving deeper slides the new page in from the right; the back links slide it in from the left (direction = where you are in the path). The tile you pressed grows into the next page's header, and a tool's icon flies into its tool page (object constancy: the user sees one object move, not two swap).
- Theme switch: the sun and moon icons morph, and the new theme spreads out in a circle from the button.
- Buttons and cards sink slightly when pressed (`scale 0.97`, 160 ms) and big buttons get a quick shine on hover and keyboard focus.
- A "back to top" button appears on long pages. Search: press `/` or `Ctrl+K` from anywhere.

### Landing page

- **The Box** (the first thing on the page): the user drags a file card through a machine and watches it come out changed — a PDF shrinks from 8.4 MB to 1.1 MB, a photo loses its background, a video becomes an MP3, an Urdu photo becomes text, and more. The size counts down as it passes, the card leans with the drag speed, Mistri's eyes follow it, and a small burst of paint marks the moment it comes through. It is a slider for the keyboard (arrow keys, Home, End, Enter) and screen readers, and it shows itself once with a short nudge if nobody touches it.
- **How it works** is pinned while you scroll: one file falls into the drop box, a quality slider moves, a bar fills while the size counts down, and the Download button ticks. The three steps on the left light up in turn. With reduced motion it is a still picture of the finished state.
- **Six category tiles** in a bento grid, each with a small moving scene of what its tools do (pages fanning out, a film strip running, sound bars, a crop frame, a voice turning into words, a QR code drawing). The scene plays once when the tile comes into view and again on hover or focus; on a desktop the tile leans toward the mouse.
- A band of tool names runs past and speeds up (or reverses) with your scrolling; it has a Pause button and stops off screen and with reduced motion.
- Live demo of four tools; Jugaad Mode band; drop-a-file section; a bento of reasons; FAQ answers that open smoothly; and a closing question, "What's your file?", that grows to full size as it scrolls in.
- Section titles rise out of a mask the first time they come into view (once only).

### Categories page ("What's your file?")

- The six painted tiles again, the PDF tile biggest because most people come for PDFs.
- "Recently used on this device" chips appear once you have opened a tool (stored only in this browser, with a Clear button).

### Category page

- A poster in the category's paint with its name and its scene, which plays when the page opens.
- Filter chips: **All / On your device / Uses our server**, with counts. The highlight slides to the chosen chip and the cards move to their new places instead of jumping; a screen reader hears "Showing 4 tools that work on your device".
- Tool cards: a paint-coloured icon that tilts on hover, the arrow turns, and labels say in words where the file goes, whether the tool is popular, and whether it is still coming.
- "Something else?" blocks for the other five categories at the bottom, so there is no dead end.

### Tool page

- The same paint as its category, with the tool's icon on a road-black tile and a back button to the category.
- A step bar: ① Choose file → ② Adjust → ③ Download. The current step is highlighted and finished steps get a tick.
- **Drop zone:** a small stack of paper; on hover the back sheets fan out and the front one lifts. While a file is being dragged over the page, the whole screen becomes the drop target and **says what is being dragged before you let go** ("2 PDFs"). If the tool can't open it, Mistri looks worried, the frame turns red, gives a small shake and says "Compress PDF can't open this. It takes PDF." (error prevention, Nielsen #5).
- **Success:** Mistri pops up, a green tick draws itself, paint confetti bursts once, and when the file got smaller the old size is struck through while the new size counts down to it, with "87% smaller".
- On phones the main button sticks to the bottom of the screen. Help is folded into three panels: How to use, Where your file goes, Real-life example.

### 404 page

- A giant "404" and Mistri looking around with eyes that follow the mouse.

## 6. Testing checklist

Tested again on 26 December 2026, after the redesign, with a script that drives headless Chrome
through the DevTools Protocol: 20 pages × 7 screen sizes × light and dark = 280 combinations, the
same 140 again with reduced motion, 80 accessibility scans, keyboard checks, and 26 checks of the
fixes from the code review (marquee Play, every resize shape at 390, 1024 and 1280 px, demo bar,
Back-to-top above the phone bar, focus returning after search and Clear, light-mode gradient).

- [x] Screens: 360 px (small Android), 390 px (iPhone), 768 px (tablet), 1024 px (small laptop), 1280 px, 1440 px, 1920 px
- [x] No sideways scrolling on any page, at any size
- [x] No control smaller than 24 × 24 px, no cut-off text
- [x] No JavaScript errors on any page (including mistyped tool addresses)
- [x] Keyboard: demo tabs with arrow keys, Home and End; Pause buttons; FAQ; `/` search; Enter opens the top result; Escape closes search and focus goes back to where it was
- [x] Interactions: live demo sliders and tabs, recently used tools (also across two tabs), step bar, sticky phone button (Back to top stays clear of it), theme switch
- [x] Reduced-motion mode: nothing moves, and no content is left invisible
- [x] Light and dark mode (axe: 0 violations after one contrast fix)
- [x] Type check, lint, unit tests and production build pass

Bugs found and fixed during this round are listed in the HCI report (section 13, "Second heuristic pass").
