# Toolbox redesign, round 2: "Lorry at night"

> Round 3 (27 December 2026) removed all the Urdu decoration described below (the Nastaliq lines, the
> Roman taglines and the Urdu category names) and added the site Animations switch. See
> [motion-plan-v3.md](motion-plan-v3.md).

26 December 2026. The first redesign fixed the flow (landing → 6 categories → tools → tool), but the
owner's verdict was right: it looked like a template and barely moved. A research pass (three agents:
motion-design sources, what this codebase can do, a critique against SmokeScreen) found why:

- The landing page copied SmokeScreen's parts one for one (pill badge with a pulsing dot, two-line
  uppercase headline with a gradient line, 4 counting stats, trust pills, mono marquee, a small caps
  label above every heading, boxed closing call to action). Each part is a well-known template default.
- Almost all motion was one 18 px fade on scroll. Nothing reacted to the pointer, to dragging or to
  scrolling, and pages swapped with no transition. On phones, almost nothing moved at all.
- The palette was the most common generated one (cream paper with burnt orange; or navy-black with a
  gold gradient).
- The three things only Toolbox has (truck-art colours, the Mistri mascot, Urdu) were tiny.

Sources: Emil Kowalski's animation standards, Rauno Freiberg's "Invisible details of interaction design",
the Next.js view transitions guide, motion.dev docs, WebKit and Chrome guides to scroll-driven
animations, 21st.dev on what makes a site look generated, Awwwards physics-based interactions.

## 1. Identity

**Pakistani truck art at night.** Lorries on the GT Road at night: a dark road, and bold, saturated,
hand-painted colour blocks with reflective chamak-patti tape catching the light. Toolbox is a box of
tools for everyday files, made in Pakistan, with a toolbox mascot (Mistri). That is the one thing no
template has.

### Colour

| Name | Hex | Role |
| --- | --- | --- |
| Road (night) | `#0A0B1A` | dark page; ink on light colour blocks |
| Tarmac | `#12142B` | dark surfaces (cards, panels) |
| Marigold | `#FFC727` | the one action colour: buttons, focus, the chamak-patti glint |
| Paper | `#F7F7FB` | light page (cool white, not cream) |
| Ink | `#0A0B1A` | light-mode text |

Each category has one **truck-paint colour**, used as a solid block, the same in both themes, always
with Road-coloured text on it (every pair is at least 6.3:1; on the light page the tiles also get a
thin ink edge, because a pale colour block alone is hard to see on white):

| Category | Colour | Hex |
| --- | --- | --- |
| PDF & Documents | lorry red | `#FF5A4E` |
| Video | ultramarine | `#8B97FF` |
| Audio | peacock | `#2DD4BF` |
| Image | parrot green | `#8BE04E` |
| Speech & Subtitles | rani pink | `#FF77C0` |
| Utilities | chrome | `#C9D1E0` |

For coloured *text* on the page background, each colour also has a text-safe version per theme (the
existing `--cat-*` tokens, so all 35 tool workspaces keep working).

### Type

- **Bricolage Grotesque** (already in the site) for display. Uppercase poster size only for the hero
  and the closing line; every other heading in sentence case, so the hero stands apart.
- **Geist** for body text, Geist Mono only for real numbers (file sizes, pixels, times).
- **Urdu in Nastaliq** as a second voice: the tagline "ہر کام کا ٹول، ایک ہی باکس میں" and each
  category's local name (کاغذ Kaagaz, فلمی Filmy, آواز Awaaz, تصویر Tasveer, بول Bol, اوزار Auzaar). It
  uses the phone's own Urdu font (no download), always next to the English, so nothing depends on it.

### What goes

The pill badge, the counting stats row, the masked grid and radial glow, the caps label above every
heading, middle-dot meta strings, the gold gradient text, the identical rounded cards, the boxed
closing card.

## 2. The signature: "the Box" (landing hero)

The hero's right half (under the headline on phones) is a machine you can play with. A file card
sits on the left of a glowing slot in Mistri's toolbox. **Drag the card through the slot**: the part
that has crossed comes out converted, live, under your finger (clip-path split exactly at the slot),
and the size counts down as it goes. Let go early and it springs back; let go past halfway (or flick
it) and it snaps through, Mistri's eyes follow it, a small truck-paint burst marks the moment, and the
next file slides in. Six examples, one per category:

| Card goes in | Comes out | Tool |
| --- | --- | --- |
| IMG_2041.HEIC, 3.1 MB | IMG_2041.jpg, 1.2 MB | HEIC to JPG |
| notes.pdf, 8.4 MB | notes.pdf, 1.1 MB | Compress PDF |
| lecture.mp4, 96 MB | lecture.mp3, 7 MB | Video to MP3 |
| scan.jpg (Urdu notice) | scan.txt (typed text) | Urdu OCR |
| voice-note.ogg | voice-note.txt | Speech to text |
| link to a file | QR code | QR code |

HCI: direct manipulation (the user does the thing the site does), immediate feedback, and the
caption under the box names the real tool with a link to it. Keyboard: the card is a slider (arrow
keys move it, Enter sends it through); a "Next example" button works without dragging. On touch, if
nobody touches it for 3 s while it is on screen, it plays one pass by itself as a hint, then stops
(never loops: WCAG 2.2.2). Reduced motion: before and after shown side by side, changed with a fade.

## 3. Motion system

> **Superseded in v4 (27 December 2026).** The budget line below ("no WebGL") no longer holds. v4 adds
> one three.js scene, the landing hero, loaded lazily with a dynamic import only after the page is idle
> and the hero is on screen, and only on devices that pass a capability check (WebGL2, no data saver,
> more than 2 GB of memory, not on 2G). A frame governor falls back to a rendered still picture if the
> device is too slow, and calm mode always gets the still picture without downloading three.js. The
> 97% press became 98%, and springs no longer overshoot. See [DESIGN.md](DESIGN.md), sections 5 and 6.

- **Tokens:** ease-out `cubic-bezier(0.23,1,0.32,1)`, in-out `cubic-bezier(0.77,0,0.175,1)`; 160 ms
  press, 200 ms small, 350 ms large; springs for anything the user drags.
- **Press feedback everywhere:** buttons, cards, rows and chips sink to 97 % when pressed. On phones
  this is most of what makes a site feel alive.
- **Page transitions** (React `<ViewTransition>`, built into Next 16.4): a category tile grows into
  the category page header (shared colour block, icon and title); a tool row's icon grows into the tool
  page header. Forward slides left, back slides right; the header stays still.
- **Scroll-linked, not time-linked:** the header turns solid as you scroll; a pinned "how it works"
  story moves one file through choose → adjust → download as you scroll; a band of tool names moves
  with your scroll speed and direction.
- **Rare moments get delight:** dropping a file (the drop zone wakes while the file is still being
  dragged, and says what it sees), and finishing (a tick draws itself, the size saving counts, a small
  burst in the category colour).
- **Frequent and keyboard actions stay instant:** `/` search opens with no animation.
- **Budget:** only transform, opacity and clip-path move; nothing animates while off screen; no WebGL,
  no smooth-scroll library, no custom cursor. Reduced motion keeps fades and colour, removes movement,
  and switches off scroll-linked effects and page slides (they are not covered by the old rule).

## 4. Page by page

```
LANDING                                   CATEGORIES (/tools)
+--------------------------------------+  +--------------------------------------+
| FIX ANY          |  [card]|▌|[ out ] |  | What's your file?          اوزار ... |
| FILE.            |   Mistri's box    |  | +--------------+ +-------+ +-------+ |
| ہر کام کا ٹول... |  "Compress PDF"   |  | | PDF (red)    | | Video | | Audio | |
| [Choose a file type]  drop anywhere  |  | |  pages fan   | +-------+ +-------+ |
+--------------------------------------+  | +--------------+ +-------+ +-------+ |
| pinned story: one file, 3 steps      |  | | Image        | Speech  | Utils   | |
| live demo, full width stage          |  | +--------------+ +-------+ +-------+ |
| 6 colour tiles (same as /tools)      |  | recently used · search all 35        |
| tool-name band (scroll speed)        |  +--------------------------------------+
| chain tools: full-bleed paint band   |
| why: bento, 2 illustrated tiles      |  CATEGORY            TOOL
| questions (animated open)            |  +----------------+  +--------------------+
| WHAT'S YOUR FILE? + 6 colour blocks  |  | RED BAND: PDF  |  | colour edge, icon, |
| footer: huge TOOLBOX wordmark        |  | کاغذ  scene     |  | name, step bar     |
+--------------------------------------+  | [all][device]  |  | drop zone (alive)  |
                                          | rows w/ glide  |  | sticky button      |
                                          +----------------+  +--------------------+
```

- **Landing:** left-aligned poster hero with the Box; then sections that change form (pinned story,
  full-width demo stage, colour tiles, full-bleed band, bento, list, poster close) instead of the same
  centred title + grid seven times.
- **Categories:** six solid truck-paint tiles of different sizes (PDF and Video bigger), each with a
  small scene of its own (PDF pages fan, a film strip rolls, a waveform plays, a photo crops, speech
  turns into words, a QR code builds) that plays once when it comes into view and again on hover or
  press. Tilt toward the pointer on desktop. Pressing one grows it into the category page.
- **Category:** the header is a full-width band in the category colour with the giant name and the
  Urdu word; a filter (All / On your device / Uses our server) re-flows the list with layout animation;
  one highlight glides between tool rows under the pointer or keyboard focus.
- **Tool:** the header carries the category colour from the page before; the drop zone wakes while
  a file is dragged anywhere on the page, names the file type before the drop, and shakes gently on a
  wrong type; finishing draws a tick, counts the saving and bursts once.

## 5. Order of work

1. Tokens, motion tokens, press feedback, header and footer.
2. The Box hero.
3. Category tiles with scenes (used on /tools and the landing page).
4. The rest of the landing page.
5. Category page.
6. Tool page and page transitions.
7. Checks: 20 pages × 7 widths × light, dark and reduced motion; axe; keyboard; a code review; then
   update the HCI report.
