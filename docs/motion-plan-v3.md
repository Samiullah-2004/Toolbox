# Motion plan, round 3

The owner saw a "dry" site. The cause: Windows "Animation effects" was off, so the browser reported
`prefers-reduced-motion: reduce` and the site switched off nearly all of its motion. Round 3 fixes
that with a site Motion switch, then adds motion across every page. All the Urdu decoration
(Nastaliq lines, the Roman taglines, the Urdu category names and the Urdu font) is removed.

## 1. The Motion switch (done first)

- `<html data-motion="full | calm">` is set before first paint by the inline theme script
  (`lib/motion-pref.ts`). Saved choice in `localStorage["toolbox-motion"]`; with no choice, it follows
  the device.
- Header button (sparkles icon, `aria-pressed`) and a mobile-menu control: On / Calm / Device.
- A one-time toast when the device asks for less motion: "Turn on" or "Keep calm".
- `MotionConfig reducedMotion` is `"always"` in calm and `"never"` in full. In calm, Motion still
  animates opacity and colour and skips transforms, so every `{opacity, y}` variant becomes a fade.
- Tailwind `motion-safe:` and `motion-reduce:` follow `data-motion`, not the media query.
- `useReducedMotionSafe()` is true in calm mode. It is hydration safe ("full" on the server).

Why it is acceptable (HCI, WCAG): WCAG 2.3.3 lists a site setting as a way to let people turn
motion off, and the default still follows the device. WCAG 2.2.2 requires a way to pause loops that
run over 5 s; the switch provides it, and the marquee also has its own pause button.

## 2. What calm mode keeps

Fades, cross-fades, colour and background changes, progress bars and short opacity pulses on
loading states. It drops movement: slides, scale, rotate, parallax, scrubbed scroll, tilt, magnetic
pull, shakes, confetti and auto-playing loops.

## 3. What full mode adds

Landing
- Hero: a rotating verb line (Merge PDFs, Shrink videos, Cut out photos, Copy text from scans), a
  slow aurora behind the headline, and a scroll exit (the hero drifts up, shrinks a little and fades).
- Section titles draw a marigold brush stroke under the heading when they come into view.
- Category tiles spring in with a stagger. On hover they lift; on touch they get a ripple.
- Benefits: the big numbers count up; "Rs 0" counts down from a price.
- Closing: the six paint blocks stagger in and lean on hover.
- Marquee items react to hover.

Site chrome
- The truck stripe under the header fills as a reading-progress bar.
- The mobile menu slides fully in; the menu icon morphs into a cross.
- Search opens with a spring; the selected result has a sliding highlight.
- Footer columns stagger in; the giant wordmark letters rise one by one.
- Dialogs, sheets, menus and tooltips use 200–300 ms eased entrances. Toasts slide even when the
  device asks for less motion, as long as the site switch is on.
- About, Privacy and 404 get page transitions and staggered content. The 404 digits drop in.

Tools
- The step bar's active ring slides between steps, and the check mark draws itself.
- File lists (merge PDF, images, audio, server tools) animate rows in, out and when reordered.
- The progress bar fills with `scaleX` and moving stripes. The result panel staggers its contents,
  the "% smaller" pill pops in, and the copy button's tick springs in.
- The action button gets a light sweep when it becomes ready.
- Tool cards lift on hover with a spotlight. Related tools stagger in.
- Help sections open smoothly, like the FAQ.

## 4. Performance rules

> **Superseded in part by v4 (27 December 2026).** "No new libraries" no longer holds: v4 adds three.js
> for one scene (the landing hero), lazy and gated by device tier, with a frame governor and a rendered
> still picture as the fallback and the calm-mode version (see [DESIGN.md](DESIGN.md), section 6). It
> also adds self-hosted fonts and the poster images, which are downloaded files. The rest of this
> section (animate only transform, opacity, clip-path and colour; pause loops off screen; hover effects
> only with a mouse) still applies.

Animate only `transform`, `opacity`, `clip-path` and colour. Do not animate `box-shadow`, `width`,
`height` or blur on large areas. Loops pause when off screen. Hover-only effects need
`(hover: hover) and (pointer: fine)`. There are no new libraries and no downloaded files.

## 5. Checks

`tsc`, `eslint`, `vitest`, `next build`. Layout checks on every page at phone, tablet and desktop
width in light and dark, in both full and calm mode. axe on every page. The interaction script.
Then a code review, a commit, a push and a check of the live site.
