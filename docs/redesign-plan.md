# Toolbox redesign plan (December 2026)

Why: the first design showed everything at once. The home page listed all 35 tools, the menu had 9 links,
and every tool page repeated the same privacy message three times. People had to read before they could act.
The new design gives every screen **one job and one main button**, in the style of the SmokeScreen landing
page: a dark, bold, calm page with one clear message and a few strong animations.

Sources: a review of iLovePDF, Smallpdf, PDF24, TinyWow, CloudConvert and Adobe Acrobat online; Nielsen
Norman Group on home pages, category pages, progressive disclosure, wizards and touch targets; Laws of UX
(Hick's law); WCAG 2.2; and the HCI & Computer Graphics course (Lectures 1–7, and 14 for the project).

## 1. The flow: four screens, one decision each

```
Landing page (/)            "What is Toolbox?"      → one main button: Start
   ↓
Categories (/tools)         "What are you working on?" → 6 big choices only
   ↓
Category (/category/pdf)    "Which tool?"           → that category's tools, nothing else
   ↓
Tool (/tools/merge-pdf)     "Do it"                 → 1 Choose file  2 Adjust  3 Download
```

Shortcuts for people who know what they want: search on every page (`/` or `Ctrl+K`), "Recently used"
tools on the categories page, the full tool list in the footer, and "Not sure which tool? Drop a file".
Ways back on every page: the logo, a breadcrumb, and a "Back to …" link (Nielsen #3 user control).

| Screen | Choices shown | Hick-Hyman |
| --- | --- | --- |
| Landing | 2 buttons in the hero (Start, Watch it work) | 2 |
| Categories | 6 category cards | 6 |
| Category | 3–11 tools of one kind | ≤ 11, grouped by one kind |
| Tool | 1 main button | 1 |

## 2. Look and feel

- **Style:** SmokeScreen-like. Huge uppercase headlines in a heavy font (Bricolage Grotesque 800, already
  part of the site, so no font service is needed), short sentences, lots of empty space, small uppercase labels
  above headings, an amber/orange accent used only for main actions.
- **Themes:** dark and light both kept. Dark becomes near-black ink, like SmokeScreen; light stays warm paper.
  The theme follows the device unless changed with the toggle.
- **Colour meaning:** each category keeps its colour on its card, page and tools (Gestalt similarity).
  Green = done, amber = warning, red = error, always with an icon and words (never colour alone).
- **Fewer decorations:** no dot-grid on every page, no rotating and tilting icons, no doodles, no
  permanent pulsing. One motion story per page.

## 3. The landing page (/)

Top to bottom (each section short):

1. **Hero**: small label "Free · No sign-up · Made in Pakistan", headline **FIX ANY FILE. / IN ONE BOX.**,
   one sentence, the main button **Start now** (gently follows the pointer on desktop), a quieter
   **Watch it work**, a row of counters (35 tools, 22 that never upload, 0 sign-ups, 6 categories) and
   trust pills.
2. **Live demo** ("Watch it work"): tabs for Compress PDF, Remove background, Resize photo and Video to MP3.
   Each tab is a small animated scene built from shapes (no video, so it is light): a PDF shrinking from
   4.2 MB to 1.1 MB, a cut-out you can compare by dragging a slider, a photo with live W × H, aspect ratio
   and megapixel readouts, a film strip turning into a sound wave. Pause/Play button; with reduced motion
   it shows still before-and-after pictures. Each scene has a text description for screen readers.
   It also shows the course's graphics ideas (raster pixels, resolution, aspect ratio, scaling,
   frames → keyframes → interpolation).
3. **Marquee** of tool names (pauses on hover, focus or the Pause button; still and wrapped with reduced motion).
4. **How it works**: 3 steps, Pick → Drop → Download, joined by a line that draws itself.
5. **Not sure which tool?**: the existing "drop any file and get suggestions".
6. **Why Toolbox**: 6 short benefit cards (stays on your device, Urdu OCR, WhatsApp-ready, Jugaad chains,
   works on any phone, free forever) with a soft spotlight that follows the pointer on desktop.
7. **Jugaad Mode**: the ready-made chains of tools (it was hidden on /about before).
8. **FAQ**: an accordion that opens one answer at a time (native `<details>`, works without JavaScript).
9. **Last call**: "Ready? Pick what you're working on" with the same Start button.

## 4. Categories (/tools)

- Heading "What are you working on?" and one line.
- **Only the 6 categories**, as large cards: icon, name, three example tools in plain words
  ("Merge, compress, sign…") and the number of tools. 3 × 2 on desktop, 2 × 3 on tablets, 1 column on phones.
- **Recently used** (if any): up to 4 chips for tools this device used before (kept only on the device).
- A quiet "Or search all 35 tools" button.
- The old filter bar (search + 7 chips + a 3-way switch) is removed: it was an expert feature.

## 5. Category page (/category/pdf)

- Breadcrumb Home › Tools › PDF & Documents, and "← All categories".
- The category icon, name and one line. Nothing above the tools.
- The tools as big cards: icon, name, one-line description, an always-visible arrow (touch screens have no
  hover), and one small line saying "On your device" or "Uses our server".
- At the bottom: the other 5 categories as small links.

## 6. Tool page (/tools/merge-pdf)

- A compact header: breadcrumb (shortened to "← PDF & Documents" on phones), the tool name, one line,
  and one privacy line. The work area is visible without scrolling on a phone.
- **A step bar**: ① Choose file → ② Adjust → ③ Download. The current step is highlighted and finished
  steps get a tick (Nielsen #1, conceptual model).
- **The work area** gets the full width. On phones the main button sticks to the bottom of the screen,
  in the thumb zone (Fitts's law).
- Below it, folded away: How to use, privacy and limits, a real-life example (progressive disclosure,
  one level only).
- **Next tools**: 3 suggestions.
- Unchanged: Cancel, Try again, the Start-over question, file checks, Jugaad chain bar, hand-off between tools.

## 7. Site-wide

- **Header**: logo, **Tools**, **How it works**, **About**, search, theme, menu. The 6 category links move
  to the categories page and the phone menu (from 9 links to 3).
- **Footer**: every category and popular tool (a full map, for people who scroll to the bottom).
- **Page changes**: a short fade between pages. Browsers without support just change page.
- **Accessibility**: skip link, one H1 per page, headings in order, visible focus, keyboard everywhere,
  touch targets ≥ 44 px for main actions, reduced motion respected, the marquee and demo can be paused,
  0 axe-core violations in both themes.

## 8. New features

1. **Live demo** on the landing page (above).
2. **Recently used tools**, on the device only (no account).
3. **Step bar** on every tool page.
4. **Sticky main button** on phones.
5. **Pause controls** for anything that moves for more than 5 seconds (WCAG 2.2.2).

## 9. How it will be checked

- Type check, lint, unit tests (website and server), production build.
- axe-core on every page type in light and dark mode, plus the states of a tool (file chosen, working,
  result, error, the Start-over question).
- Screens at 360, 390, 768, 1024, 1280, 1440 and 1920 px: no sideways scrolling, nothing cut off.
- Keyboard-only run through the flow; reduced-motion run; every engine still works under the CSP.
- Update `docs/hci-report.md` (heuristic table, cognitive walkthrough, accessibility) to match.
