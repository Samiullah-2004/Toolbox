# Toolbox design system, v4: "Exploded view"

This file records what the site looks like, why, and the rules that keep it that way. It is the
short version of the build spec ([redesign-v4-plan.md](redesign-v4-plan.md)), written for anyone
who changes the site and for the HCI marker. Every value below is the one in the code:
`apps/web/src/app/globals.css` for colours, type and motion, and `src/components/stack/*` and
`src/components/three/*` for the 3D.

---

## 1. Concept

Every file is a stack of parts. A PDF is pages, and one scanned page is usually most of its weight.
A video is pictures, a sound track, subtitles and a facts label. A photo is a person in front of a
background.

Every one of the 35 tools does one of five things to those parts: **takes one apart, lifts one
out, squeezes it, puts parts together, or re-makes one**. Toolbox shows this in the visual language
engineers invented for things made of parts: the **exploded-view drawing**. That gives the site its
whole vocabulary:

- layers pulled apart along one axis (the file, drawn in 3D);
- ISO 128 leader lines with a dot at the end, which name each layer;
- dimension lines, which give sizes;
- the dash-double-dot "phantom" line, which in a drawing means a possible position, and here means
  what the file can become;
- the ISO 7200 title block, which is the footer.

The aim is that a first-time visitor understands what a tool does before reading about it: the
picture of the file shows the part that will change.

## 2. The five rules

1. **Thickness is size.** A slab's thickness is `t = 0.015 + 0.25 × byteShare` (scene units), where
   `byteShare` is that part's share of the file's bytes. Compressing a file makes it visibly thinner.
2. **Colour means "the layer being changed".** Everything else is graphite, ink and paper. At most one
   layer in a drawing carries its category colour.
3. **Only measured numbers.** Example files are captioned "Example file". The user's own file shows
   only facts actually read from it. Counts on the site (35 tools, 22 on your device, 13 on our server,
   the tools per file type) are computed from `src/lib/tools.ts`, never typed in.
4. **Phantom = possible.** Dash-double-dot outlines (`stroke-dasharray: 12 3 1.5 3 1.5 3`, 1.5px) mean
   "what this file can become", and each one is a link to the tool that makes it.
5. **Calm is a finished drawing, not a frozen animation.** Exploded views are a print genre, so the
   still picture is the original form of the idea. With animations off, every page shows the finished
   state, never a half-played one.

## 3. Tokens

### 3.1 Colour

Two neutral themes (warm paper by day, graphite by night) plus six category hues. The main action is
ink, not a colour, so a colour on screen always means a file type or a state.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--background` | #EFEFEB | #111110 | page |
| `--card` / `--popover` | #FAFAF7 / #FAFAF7 | #1A1A18 / #201F1C | panels, menus, dialogs |
| `--foreground` | #141413 | #EEECE6 | text (ink 1) |
| `--muted-foreground` | #4A4943 | #ABA89F | secondary text (ink 2) |
| `--ink-3` | #5F5D57 | #8F8C84 | captions, labels |
| `--muted` / `--hover` / `--stage` | #E4E4DE / #E9E9E4 / #E2E2DC | #24241F / #21211E / #161614 | surface steps |
| `--border` / `--input` | #D2D1CA / #7A7870 | #33322E / #706E67 | hairlines / control outlines |
| `--primary` / `--primary-hover` | #141413 / #2C2C2A | #EEECE6 / #D9D7D0 | the main action |
| `--leader` | #71716D | #747470 | leader and dimension lines |
| `--destructive` / `--success` / `--warning` | #B42318 / #1E6B3A / #8A5A00 | #FF8A7A / #7FD69A / #F2C46B | states, always with an icon and words |

Category colours come in three strengths, each with one job:

| File type | `--cat-*` (marks and text, light) | `--fill-*` (slab edges, chips) | Text on a fill |
|---|---|---|---|
| PDF | #B6322B | #F47C6E | `--on-fill` #141413 |
| Video | #2462B1 | #71A7EF | `--on-fill` |
| Audio | #186F3B | #6BC987 | `--on-fill` |
| Image | #785C00 | #EEC55E | `--on-fill` |
| Speech | #A63584 | #E67FC2 | `--on-fill` |
| Utility | #086A73 | #6BC8D3 | `--on-fill` |

In the dark theme `--cat-*` uses the fill values, which are light enough to read on graphite.
`--tint-*` are low-chroma versions used as backgrounds (for example the hero band behind the active
example).

**Measured contrast (WCAG 2), computed from the values above:**
- Body text on the page: 15.99:1 in both themes. Secondary text: 7.83 (light) and 7.95 (dark).
  Captions (`--ink-3`): at least 5.06 light and 4.64 dark on every surface.
- Control outlines (`--input`): at least 3.40 light and 3.05 dark (WCAG 1.4.11 needs 3:1).
- Category colours as text: at least 4.73 on every light surface, 5.90 on dark surfaces.
- Text on a category fill (`--on-fill`): 6.98 to 11.22.
- Main button text: 17.63 on `--primary` and **13.38 on `--primary-hover`** in light; 15.99 and
  **13.12** in dark. (The first draft of the spec said "at least 14" for the hover state; the measured
  values are lower but still pass AAA, 7:1, by a wide margin.)

Rules: a category colour never carries text on a tint or a fill; text on a fill is always
`--on-fill`; colour is never the only signal (each category colour sits next to its name and its slab
shape).

**Solid colour stages.** Colour is also used at full strength, as the ground a drawing stands on. This
does not break rule 2: on a colour stage the whole ground names the file type (or the move), and the
drawing on it is only paper and ink.

- `/tools`: each file type stands on its own `--fill-*` stage, and its category page opens with a header
  band in the same colour.
- "Every tool does one of five things": the sticky panel changes ground with each move (coral, blue,
  yellow, green, pink), so the page changes colour as you read.
- "Where your file goes" is a dark band (`dark studio`), and the closing question is a full-width
  coral band. With the dark hero they give the long page a clear beginning, middle and end.

A stage uses the class `stk-on-fill` and sets `--ground` to its colour, which switches slab edges,
leaders and captions to ink so they stay readable.

### 3.2 Shape, light and space

- **Radius by material:** paper and slabs 0 (square, as in a drawing); buttons, inputs and chips 4px;
  panels, cells and menus 6px; dialogs, sheets and toasts 10px. `rounded-full` only for status dots,
  slider thumbs, the Back-to-top ring and the circles in the step bar.
- **One light, from the top left,** shared by the WebGL scene and every CSS shadow, so shadows fall
  down and to the right. Three elevations: `shadow-print` (thumbnails and slabs), `shadow-float`
  (menus, popovers, toasts), `shadow-lift` (dialogs, sheets, dragged rows). Panels and cards get no
  shadow: a hairline and a step in surface colour are enough.
- **Space:** Tailwind's 4px scale; sections use `section-y` (`clamp(4rem, 2.5rem + 5vw, 8rem)`);
  pages use `grid-page` (4 columns on phones, 8 from 640px, 12 from 1024px).
- **The header is 69px** (a 4px reading-progress band, a 64px bar, a 1px border). The sticky offsets
  and `scroll-margin-top` depend on it.

## 4. Type

Three faces, all self-hosted (SIL Open Font License) so the site builds and works offline:

| Face | Role | Why |
|---|---|---|
| **Archivo** (variable, width 100–125%, weight 500–800) | headings | a grotesque with a real wide axis: headings widen on big screens instead of only growing, which reads as engineered rather than shouted |
| **Atkinson Hyperlegible Next** | text | drawn by the Braille Institute for low-vision readers: distinct I/l/1 and 0/O, open shapes |
| **Atkinson Hyperlegible Mono** | sizes, counts, file facts | tabular figures, so numbers line up and do not jump while they change |

**Measured file sizes** (`npm run fonts`, scripts/build-fonts.mjs):
- Archivo, subset to 208 characters: 43,940 bytes. Atkinson Hyperlegible Next: 33,260 bytes.
  Atkinson Hyperlegible Mono: 17,100 bytes.
- The two faces preloaded on every page total 77,200 bytes; all three total 94,300 bytes, inside the
  100 KB budget. (With the default subsetting options Archivo was 52,596 bytes and the total went over
  budget. Subsetting without layout closure dropped 74 glyphs that only ligature and figure-style
  features reach. Nothing visible is lost: display text is always letter-spaced, which turns
  optional ligatures off, and figures use the mono face.)

**Scale** (fluid from 320 to 1440px; sentence case everywhere, no capitals-only labels, nothing below
13px):

| Utility | Face, weight | Size |
|---|---|---|
| `type-display` (landing H1 only) | Archivo 760, −0.035em, width 100/106/112% | clamp(2.75rem, 1.6rem + 5.75vw, 6.75rem) |
| `type-h1` | Archivo 740, −0.03em | clamp(2.25rem, 1.5rem + 3.75vw, 4.5rem) |
| `type-tool-h1` | Archivo 720 | clamp(1.875rem, 1.45rem + 2.1vw, 3.25rem) |
| `type-h2` | Archivo 700 | clamp(1.75rem, 1.3rem + 2.25vw, 2.75rem) |
| `type-h3` / `type-title` | Archivo 650 / 640 | 1.25–1.5rem / 1.125–1.25rem |
| `type-lead` / `type-prose` | Atkinson 400 | 1.1875–1.375rem / 1.0625rem |
| `type-small` / `type-label` | Atkinson 400 / 600 | 0.9375rem (15px) |
| `type-figures` / `type-figures-lg` | Atkinson Mono 460, tabular | 0.8125rem / 0.9375rem |

**Measured line widths of the hero headline** ("Take any / file apart.", with the real font at weight
760 and −0.035em): 178 / 186px at 320px wide, 187 / 195px at 360, 194 / 202px at 390, 270 / 280px at
640, 388 / 403px at 1024 and 496 / 515px at 1440. Every phone line is under the 288px the narrowest
screen allows, and the desktop lines fit their 468px and 596px columns.

**The header fits the narrowest phones** (logo measured with the real font: 111px). At 320px: logo
111 + 24px of spacing + three 44px buttons with 4px gaps = 275px of the 288px available. At 360px
the Motion switch joins: 323px of 328px. Below 360px the Motion switch moves into the menu.

## 5. Motion

Motion explains a change of state; it is never decoration. The site's own switch
(`<html data-motion="full|calm">`, set from the header, the phone menu or the footer) decides, not
the operating system alone: by default it follows the device, and the person can override it either
way.

**Tokens:** 80ms (press), 140ms (hover colour, exits), 240ms (menus, chips), 420ms (morphs, page
enter), 560ms (a stack layer opening), 900ms (the whole job-done sequence, upper bound). Four
curves: `--ease-ui` (productive UI), `--ease-enter` (things arriving), `--ease-move` (things moving
on screen), `--ease-exit` (things leaving).

**Springs:** every Motion animation defaults to a critically damped spring
(`visualDuration 0.35, bounce 0`), so nothing overshoots. The one exception is releasing a dragged
stack, which settles with about 3% overshoot, because a physical object let go of does that.

**Loops:** none, except while a task is running (progress stripes, the scan line, the recording dot,
the loading shimmer). Each stops when the task ends.

**Keyboard actions are instant.** Search opened with Ctrl K or `/`, or a menu opened with Enter, has
no animation: the person is already waiting to type. Opened with a click, menus and dialogs scale in
from their trigger over 160ms. (MotionProvider records the last input type on
`<html data-input="keyboard|pointer">`.)

**Calm mode** keeps fades and colour changes and removes movement. Every animated element has a calm
version that ends in the same finished state:

| Element | Full | Calm |
|---|---|---|
| Hero | live 3D stack: one intro per visit, pointer-lit, drag to pull it apart | the rendered still picture (poster); tabs crossfade |
| Section headings | each line rises out of a mask as it scrolls in (CSS scroll timeline) | static |
| Stacks on pages | open once when 35% visible | already open |
| Menus and dialogs | scale 0.98 to 1 and fade, 160ms | 150–200ms fade |
| Page changes | slide plus shared-element morph | 200ms crossfade |
| Buttons | press to 98% (80ms) plus colour (140ms) | colour only |
| Job done | the result layer lifts out of the stack | final state with a 200ms fade |

**Never:** bounce, wobble, confetti, tilt on hover, parallax that runs on its own, smooth-scroll
libraries, animating `box-shadow`, `width`, `height` or blur on large areas. Content is never hidden
while it waits for JavaScript or for scrolling: the server HTML is the finished page, and motion only
adds to it.

## 6. The 3D

There is one WebGL scene on the whole site (the landing hero, three.js). Everything else that looks
3D is plain CSS 3D transforms on HTML.

**WebGL hero.** A perspective camera (20° field of view on wide screens, 22° on narrow ones, 12°
above the stack) looks at the file's layers as thin boxes. A warm key light from the top left, a soft
hemisphere fill and a small studio environment (bright panels baked into an environment map) light
them. Neutral tone mapping keeps the rendered colours equal to the CSS tokens, so the 3D and the flat
page read as one material. The pointer moves the key light, not just the object; the stack can be
dragged apart and closed; nothing ever rotates on its own.

**Tiers.** The scene is downloaded only when it can run well:

| Tier | When | What it gets |
|---|---|---|
| none | no WebGL2, data saver on, a 2G connection, 2 GB of memory or less, or 3D was switched off after a failure | the still poster; three.js is never downloaded |
| lite | a touch screen, 4 GB of memory or less, or a window under 1024px | pixel ratio capped at 1.25, 512px textures, no pointer light |
| full | everything else | pixel ratio up to 2, 1024px textures, pointer light and a slight paper flex |

**Gate and governor.** The scene loads only after the page is idle and the hero is on screen. While it
runs, a governor measures frame times; if the slowest 10% of frames stay above budget it lowers the
resolution, then the material quality, and finally swaps to the poster for the rest of the visit. It
renders only when something changes, pauses when the tab is hidden or the hero is off screen, and
releases the GPU context when the page is left.

**Posters.** The calm-mode and weak-device picture is not a diagram but a frame rendered from the same
scene (`npm run posters`, 2× supersampled, WebP). Budgets: 90 KB for the wide composition, 45 KB for
the narrow one. The Open Graph image and the app icons come from the same pipeline.

**CSS 3D stacks** (category headers, the five-moves story, the tools grid, the about and 404 pages)
use the same pose, the same thickness rule and the same 20° perspective, so they look like the same
object at a smaller size. In calm mode they are drawn in their resting state.

## 7. The slop audit

Each redesign before this one was rejected by the owner: one as dry and plain, one for its Urdu
decoration, one as childish. This version was checked against lists of the habits that make a site
look machine-made ("AI slop") and kept none of them:

- **Removed or never added:** gradient text, glass and blur panels, glows, aurora backgrounds, bento
  grids, marquees, eyebrow labels in small capitals, uppercase headings, "01 / 02 / 03" step numbers,
  pill-shaped call-to-action buttons, "Get started", and the words seamless, robust, unlock, empower,
  leverage and "not just".
- **Removed from v3:** the Box, the mascot, the truck-paint colours and borders, confetti, the
  bouncing 404 digits, the footer wordmark, the Sparkles icon, and every Roman-Urdu phrase in the
  interface ("Mistri", "Chai", "Jugaad"; the chain feature is now called **Chains**).
- **Checked by search over the code:** no hard-coded old ink colour, no `transition-all`, no
  `backdrop-blur`, no bounce above 0.12 and only on drag release, no number typed in that should be
  counted.

## 8. Why each surviving element exists

| Element | Reason |
|---|---|
| Exploded file stacks | show what a tool changes before the visitor reads anything (recognition over recall) |
| One category colour per drawing | the eye goes to the one part that changes (pre-attentive attention) |
| Leader lines and labels | name the parts in place, like a manual, instead of in a legend |
| Phantom outlines | show what the file can become, and are links to that tool (affordance) |
| Thickness by size | makes "smaller file" visible as a thinner slab (mapping) |
| Ink main button | one strong action per screen; colour stays free for meaning (Hick-Hyman law) |
| Field-styled search in the header | looks like a place to type, with its shortcut shown (discoverability) |
| Three header links | Tools, About, Privacy: the categories live on the Tools page (Hick-Hyman law) |
| Reading-progress band | a quiet sign of how much page is left, in the band the header needs anyway |
| Motion switch with a visible "Motion" label | animations can be turned off, or on, from every page (user control) |
| Title-block footer | the facts (counts, where files go, who made it) in one ruled table, all computed |
| Mono figures | numbers that change (sizes, percentages) do not jitter |
| Hairline grids instead of shadows | structure without visual noise; shadows are kept for things that float |
| Posters for calm mode | the calm version is a finished picture, not a broken animation |

## 9. Where things live

- Tokens, type utilities, page transitions: `apps/web/src/app/globals.css`.
- Chrome motion (menus, dialogs, toasts, search): `apps/web/src/styles/motion-chrome.css`.
- CSS 3D stacks: `apps/web/src/components/stack/*` and `src/styles/stack.css`.
- WebGL hero: `apps/web/src/components/three/*`.
- Header, footer, menus: `apps/web/src/components/layout/*`; logo: `src/components/brand/logo.tsx`.
