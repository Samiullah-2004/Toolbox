# Toolbox: HCI Design and Evaluation Report

Course: HCI & Computer Graphics (Lectures 01–07, and the Lecture 14 integrated project).
This report shows how Toolbox applies each part of the course: users and requirements, design
principles, interaction design, evaluation and accessibility. It sits next to the
[interaction and motion plan](hci-interaction-plan.md), which covers animation and feedback in detail.

Toolbox is a free website with 40 tools for everyday files (PDF, video, audio, images and speech),
made for students and ordinary users in Pakistan. There is no sign-up and no login. 30 tools run
inside the browser, so the file never leaves the device; 10 need the Toolbox server.

---

## 1. Problem and target users (Lecture 03)

**Problem.** Students and job seekers in Pakistan meet the same file problems again and again:
an admission portal refuses a PDF over 2 MB, a CNIC photo must be a certain size, an iPhone photo
(HEIC) will not open on a university computer, a lecture recording is too big for WhatsApp, and
scanned forms are in Urdu. Existing tool sites are in English only, full of adverts, ask people to
sign up, and upload every file to unknown servers.

**Users and stakeholders**

| Person / group | Role | Main goal |
| --- | --- | --- |
| University student | Primary user | Get a file accepted by a portal (size, format, page count) |
| Job applicant | Primary user | Prepare a CNIC copy, passport photo and CV correctly |
| Small shop owner, office clerk | Primary user | Scan, redact and share documents quickly |
| Teacher | Secondary user | Turn lectures into notes, subtitles or voice notes |
| People receiving a shared link | Secondary user | Download a file someone sent them |
| Developer (the student team) | Stakeholder | Keep the site fast, safe and cheap to run |
| Hosting services (Vercel, Render, Supabase, Upstash) | Stakeholders | Fair use within free limits |

## 2. Requirements (Lecture 03)

**Functional requirements**

1. The user can choose, drop or paste a file, and the site checks its type and size at once.
2. The user can merge, split, reorder, rotate, sign and compress PDFs, and read text from scans (OCR, Urdu and English).
3. The user can convert, compress, trim and mute videos, and turn them into MP3, GIF or still pictures.
4. The user can trim, merge and adjust audio, remove background noise, and make a WhatsApp voice note.
5. The user can resize and compress pictures, convert HEIC, remove backgrounds and make passport/CNIC photos.
6. The user can turn speech into text and subtitles, translate subtitles, and turn text into speech.
7. The user can hide CNIC numbers, phone numbers, IBANs and emails in a document (Auto-Redact).
8. The user can share a file with a link that stops working after a chosen time or one download.
9. The user can send a result straight into the next tool without downloading it (Chains; called "Jugaad Mode" before v4).
10. The user can find any tool by searching, from every page.

**Non-functional requirements**

| Quality | Requirement | How Toolbox meets it |
| --- | --- | --- |
| Privacy | Files stay private | 30 tools never upload; server tools keep nothing (Share Link keeps a file only until its link expires) |
| Usability | A first-time user finishes a task without help | One drop zone, one main button, "How to use" steps on every tool |
| Accessibility | Usable with a keyboard and a screen reader; WCAG 2.2 AA | See section 9 |
| Performance | Pages appear quickly on cheap phones | Static pages, heavy engines loaded only on their own tool page |
| Reliability | Failures never lose the user's file or settings | Settings stay after Cancel or an error; "Try again" repeats the job |
| Security | Safe against common attacks | See section 11 |
| Availability | Free and fair for everyone | 30 server jobs and 5 share links per person per day |
| Responsiveness | Works from 360 px phones to large screens | Tested at 7 screen sizes |

## 3. Personas (Lecture 03)

Personas are fictional profiles that stand for the main kinds of users.

| | **Ali** | **Ayesha** | **Tariq** |
| --- | --- | --- | --- |
| Role | First-year BS student, Lahore | Graduate applying for jobs | Owns a small print and photocopy shop |
| Goal | Submit assignments and admission documents | Send a complete, correct application | Help customers with documents quickly |
| Needs | Simple, mobile-friendly, free | CNIC copy, passport photo, CV PDF under the size limit | Scanning, Urdu OCR, hiding private details |
| Pain points | Portals reject big PDFs; does not know technical terms | Photo size rules; worried about where her CNIC goes | Many customers, little time; English-only tools |
| Device | Mostly an Android phone on mobile data | Laptop and phone | Old desktop computer |
| Experience | Basic | Comfortable | Basic, prefers simple words and big buttons |

## 4. Scenarios and user stories (Lecture 03)

**Scenario 1 (Ali).** The admission portal says "PDF must be under 2 MB". Ali's scanned form is 7 MB.
On his phone he searches "compress", drops the PDF, chooses "2 MB, most online forms", and downloads
a 1.6 MB file. The portal accepts it.

**Scenario 2 (Ayesha).** Ayesha has an iPhone selfie and needs a passport photo with a white
background. She starts the "iPhone selfie to passport photo" chain: HEIC to JPG, then Remove
Background, then Passport Photo. She uploads once and downloads a print sheet.

**Scenario 3 (Tariq).** A customer wants to email a bank statement but not show the account number.
Tariq drops it into Auto-Redact, sees "IBAN (1 found)" with the number partly hidden, keeps it ticked
and downloads a PDF where the number is removed for good.

**User stories**

1. As a student, I want to make a PDF smaller than a portal's limit, so that my application is accepted.
2. As a student, I want my file to stay on my phone, so that my documents stay private.
3. As a job applicant, I want a passport-size photo with a plain background, so that I don't pay a photo shop.
4. As a shop owner, I want to read Urdu text from a scan, so that I can edit it instead of typing it again.
5. As a shop owner, I want CNIC and phone numbers hidden automatically, so that customer details are safe.
6. As a teacher, I want subtitles for my lecture video, so that students can follow without sound.
7. As any user, I want to be told clearly when something fails and what to do, so that I am not stuck.
8. As any user, I want to cancel a long job, so that I am never trapped waiting.
9. As a keyboard or screen-reader user, I want every tool to work without a mouse, so that I can use it too.
10. As someone sending a file, I want a link that stops working by itself, so that it doesn't stay online forever.

## 5. Use case and task analysis (Lecture 03)

**Use case: Compress a PDF for a portal**

| Part | Content |
| --- | --- |
| Actor | Student |
| Goal | A PDF under the portal's size limit |
| Precondition | The student has the PDF (up to 10 MB, 20 pages) |
| Main steps | 1. Open Compress PDF (Start now → PDF & Documents → Compress PDF, or search). 2. Choose or drop the PDF. 3. Choose the size (1, 2, 5 or 10 MB). 4. Press "Compress PDF". 5. See progress, with Cancel. 6. Download the result. |
| Alternative steps | The PDF is already small enough: the button explains "Choose a size smaller than the PDF". The result can go straight to Sign PDF or Merge PDF. |
| Error steps | Wrong file type, empty file, over 10 MB, over 20 pages, password-protected, damaged, server offline or daily limit reached: each gives its own message saying what to do (section 10). The file and settings stay. |
| Expected result | A smaller PDF with every page and sharp text, and a message saying how much it shrank. |

**Task analysis: passport photo from an iPhone selfie (with Chains)**

Open the chain → HEIC to JPG (drop photo, convert) → Next step → Remove Background (choose white,
start) → Next step → Passport Photo (choose size, single photo or print sheet) → Download.
Without the chain the same work needs three uploads and two downloads; the chain removes four steps.

## 6. User journey and pain points (Lecture 03)

| Stage | Action | Feeling | Pain point elsewhere | What Toolbox does |
| --- | --- | --- | --- | --- |
| Find a tool | Press Start now, pick "PDF & Documents", or search "compress pdf" | Hopeful | Adverts, look-alike buttons, 30 tools on one screen | 6 big categories first, then only that category's tools; search on every page (`/` or `Ctrl+K`) |
| Choose a file | Drop the file | Unsure it will work | Error only after uploading | Type and size checked at once, with a size bar against the limit |
| Settings | Pick a size | Unsure what to pick | Technical terms (DPI, bitrate) | Choices in plain words: "2 MB, most online forms" |
| Wait | Press the button | Impatient | No sign of progress | Progress bar with a percentage, a scan line over the layer being changed, Cancel |
| Result | Download | Relieved | Unclear if download started | "Saved as ... Look in your Downloads folder", result preview |
| Next | Need another tool | Tired of re-uploading | Download and upload again | "Keep going with this file" sends it on directly |

## 7. Design principles applied (Lectures 02 and 04)

| Principle | Where it is applied in Toolbox |
| --- | --- |
| Perception and attention | One main button per tool, in ink (near-black in light mode, near-white in dark mode), so colour is free to mean something; each kind of file has one colour, and in every drawing only the layer being changed carries it (pre-attentive pop-out); warnings in amber with an icon; errors in red with an icon and text |
| Memory, recognition over recall | Choices shown as cards; categories with icons and examples ("Merge, compress, sign"); "Recently used on this device" chips on the categories page |
| Cognitive load | One screen, one job: landing → category → tool. On a tool, a numbered step bar (① Choose file ② Adjust ③ Download) shows where you are; help is folded away until asked for |
| Mental and conceptual models | A familiar "pick, drop, download" flow, taught once on the landing page ("Three steps. Every tool.") and repeated by the step bar on every tool |
| Affordance and signifiers | Drop zones drawn as a paper slab that lifts when a file is dragged over it; dash-double-dot "phantom" outlines that show what a file can become, each one a link to that tool; drag handles on lists; arrow on the main button |
| Mapping | Reorder by dragging pages where they should go; scanner corners dragged onto the paper's corners |
| Constraints | File types filtered in the picker; disabled buttons until ready, with the reason shown under them |
| Feedback | Toasts for quick checks, a progress bar with percentage, a result panel, a lasting error panel |
| Fitts's law | Large drop zones; 56 px main buttons; on phones the main action button sticks to the bottom of the screen, under the thumb; whole category and tool cards are one big link; small text links get an invisible 24 px+ tap area; all controls at least 24 px (checked automatically) |
| Hick-Hyman law | 3 links in the header (Tools, About, Privacy); the Tools page shows 6 file types, not 40 tools; a category shows 3–14 tools; each tool page has one main action |
| Gestalt (proximity, similarity, figure-ground) | Labels next to fields; one style per kind of button; dialogs and panels stand out from the page |
| Consistency | Every tool uses the same frame, footer, buttons and wording |
| Visibility and discoverability | Search everywhere (a field-like button in the header that shows its shortcut, Ctrl K); the landing page draws an example file of each type as an exploded 3D stack of its parts, so a visitor sees which part each tool changes before uploading anything; "How to use" on every tool; next tools offered after each result |
| User control and freedom | Cancel during work; Replace and Remove for files; Start over asks first if the result wasn't saved |
| Error prevention and recovery | Checks before uploading; plain error messages with what to do; "Try again" keeps all settings |
| Flexibility and efficiency | Keyboard shortcuts for search; Chains (until v4 called "Jugaad Mode") for frequent multi-step jobs |
| Typography, color, white space, hierarchy | Clear heading levels; color never the only signal; generous spacing; light and dark themes |
| Progressive disclosure | Help on tool pages ("How to use", "Where your file goes", "Real-life example") and the FAQ are closed `<details>` panels; extra settings sit behind "More options" |
| Motion with a purpose | Animations explain: a stack opens to show a file's layers, the layer a tool changes is the one that moves, and a finished file lifts out of the stack. Nothing loops except while a task runs, so nothing needs a Pause button (WCAG 2.2.2). A Motion switch in the header, the phone menu and the footer (On / Calm / Device) lets each person choose; by default it follows the device, and calm mode shows every drawing in its finished state with fades and colour changes only |
| Responsive design | One column on phones, two on tablets, three on laptops; no sideways scrolling on 20 pages at 7 sizes in both themes (checked automatically) |

## 8. Interaction design (Lecture 05)

| Interaction style | In Toolbox |
| --- | --- |
| Command-like | Search palette (`Ctrl+K` or `/`): type a tool's name and press Enter |
| Menu-based | Three links in the header (the current page underlined); on phones a side menu with the 6 file types and their tool counts, the pages, and the theme and Motion settings; a Tools page of 6 file types |
| Form-based | Settings as labeled cards, checkboxes, sliders and text boxes |
| Direct manipulation | Drag to reorder PDFs and pages; drag the scanner's corners; draw a signature; on the landing page, drag the 3D example file apart and back together (or use the "Layers" slider from the keyboard) |
| Touch | Large targets; drag works with fingers; "Tap to choose your file" wording on phones; the main button stays in reach at the bottom of the screen |
| Voice | Voice Recorder, Speech to Text and Text to Speech tools |

**Dialogs and confirmations.** Destructive actions ask first only where something would be lost:
"Start over without downloading? Your result isn't saved anywhere else" with *Download first*,
*Yes, start over* and *Keep it*. Closing the browser tab during a job asks for confirmation too.

**Prototyping and iteration.** Week 4 shipped working screens for all 13 server tools with sample
results before the server existed (an interactive prototype). These were tested and then replaced
by the real tools in Weeks 5–7. Each week ended with a review, and the problems found were fixed and
retested (see the git history: "review fixes" commits).

## 9. Accessibility review (Lecture 06)

**After the redesign (26 December 2026).** The new landing, categories, category and tool pages
were scanned again with axe-core 4.14 through Chrome: 20 pages (landing, categories, all 6
categories, 8 tools of every kind, About, Privacy and two 404 pages) × light and dark × phone
(390 px) and desktop (1280 px) = 80 scans. One problem was found: the small "11 free tools" label
on the PDF category page had a contrast of 4.39:1 in light mode (4.5:1 needed). **Fixed** by
darkening the PDF colour slightly; the scan after the fix shows 0 violations. The new parts were
also checked by keyboard: the demo tabs move with the arrow keys, Home and End (the ARIA tabs
pattern); the Pause buttons on the demo and the moving tool list work with Enter and Space; the
FAQ opens with Enter; `/` opens search from any page.

The first review, before the redesign: checked on 28 November 2026 with the axe-core 4.14 accessibility engine in Chrome, by keyboard,
and by inspecting the code.

| Check | Result |
| --- | --- |
| Automated scan, 20 pages (all page types and every kind of tool) | 1 problem found: 7 loading placeholders used `aria-label` without a role. **Fixed** (they are now `role="status"`) |
| Final scan after all fixes, light and dark mode, including color contrast: home, all tools, about, privacy, a category, 404, a share link page, QR code, recorder, plus a tool with a file loaded, a result, the Start over question and an error panel | 0 violations |
| Keyboard | "Skip to content" is the first stop; every control works with Tab, Enter and Space; scanner corners move with arrow keys; no keyboard traps |
| Focus visible | Was a soft ring at 40% opacity (below 3:1 contrast). **Fixed**: a solid 2 px outline in the theme's ring color (about 4.5:1 on white, 7.8:1 on dark) |
| Names for controls | All 82 controls on the home page have an accessible name; icon-only buttons have labels ("Close this message", "Remove file.pdf") |
| Screen readers | Progress is a real progress bar with a value; errors use `role="alert"`; status messages are announced politely; images have text alternatives |
| Color | Never the only signal: every status has an icon and words |
| Touch targets | No control smaller than 24 × 24 px (after the redesign: checked on 20 pages at 7 sizes; footer and breadcrumb links were 20 px tall and now have a larger invisible tap area). Since v4 every control in the header, menus, dialogs and footer is at least 44 × 44 px, and the breadcrumbs are gone |
| Motion | The Animations switch (header, and in the phone menu) turns movement off for the whole site, and starts in calm mode when the device asks for reduced motion (WCAG 2.3.3: a site setting and the device setting both count). Calm mode keeps fades and colour changes, nothing is hidden waiting for a scroll, and looping animations (demo, tool list) have a Pause button |
| Language | Page language set; Urdu text shown right-to-left automatically (`dir="auto"`) |
| Without JavaScript | A message explains that the tools need JavaScript |

## 10. Errors and edge cases (Lectures 01, 04 and 06)

Every message says what happened and what to do, in plain words, without blaming the user.
Technical errors from the browser or the engines are never shown; they are translated
(`src/lib/errors.ts`), and the details go to the browser console for developers.

| Situation | What the user sees |
| --- | --- |
| Wrong kind of file | "photo.jpg" can't be used here. "Merge PDF accepts: PDF." |
| Empty file | "empty.pdf is empty. There is nothing inside to work with. Check that the file saved or downloaded properly..." |
| File too big | "big.pdf" is too large. "Files for Compress PDF must be under 10 MB." (before uploading) |
| Too many files | "Document Scanner takes up to 20 files at a time. The first 20 were kept." |
| Damaged or locked PDF | Marked on that file in the list: "This file doesn't look like a valid PDF, or it is damaged." / "This PDF is protected with a password. Remove the password first." |
| Picture or page too large for the server | "This picture is 9000 x 9000 pixels, too big for server tools. Make it smaller with Resize Image first." |
| Server offline | A banner before uploading: "The Toolbox server isn't answering right now... Your file is still here." with *Try again* |
| No internet | "Toolbox can't reach the internet right now. Check your connection, then try again." |
| Daily limit reached | "You've used today's 30 free server jobs. They start again at midnight (Pakistan time). Tools marked 'Stays on your device' have no limit." |
| Device out of memory | "This file is too big for your device's memory. Close other tabs or apps and try again, or use a smaller file." |
| File moved after choosing it | "The file couldn't be read. It may have been moved, renamed or changed after you chose it. Choose it again." |
| Microphone or screen permission refused | "Toolbox wasn't allowed to do that. Check the permissions in your browser's address bar, then try again." |
| Copying blocked by the browser | "Couldn't copy. Select the text and copy it yourself." |
| Share link expired or used | A page saying "This link has stopped working. Ask for a new one." |
| Cancel pressed | "Stopped. Nothing was changed. Your files are still here." |

When a job fails, the message stays in a panel above the tool (not a toast that disappears),
with *Try again*, which repeats the job with the same settings, and a close button.

## 11. Security (Lecture 03 non-functional requirement)

| Threat | Protection |
| --- | --- |
| Clickjacking (the site inside another site's frame) | `X-Frame-Options: DENY` and `frame-ancestors 'none'` on the website and the server |
| Loading or sending data to unknown sites | Content Security Policy: scripts only from Toolbox; connections only to Toolbox's server and Hugging Face (the AI models for cut-outs, speech and translation) |
| A shared file that is a web page with a script | Always downloaded, never shown; the server's pages run no scripts (`sandbox`) |
| Huge uploads filling the server | Size checked before reading (413); uploads that hide their size refused (411) |
| "Decompression bombs" (a tiny file that becomes a gigantic picture or page) | Pictures over 60 megapixels and pages bigger than about A2 refused before decoding |
| Guessing share links | 16-character random names (2^96 possibilities); checked before any file is touched |
| Path tricks (`../`) in names or links | Names cleaned; link names may contain only letters, digits, `-` and `_` |
| Abuse of the free server | 30 jobs and 5 links per person per day, counted atomically; addresses never stored (a daily scrambled code) |
| Faked visitor addresses | Only the proxy hops the host adds are trusted; Uvicorn runs with `--no-proxy-headers` |
| Leaking details in errors | The server never returns stack traces or library names; only a plain message |
| Secrets | Supabase and Upstash keys live only on the server, never in the website or in git |
| Known library flaws | Next.js upgraded to 16.4.6 (fixes four advisories) |

## 12. Heuristic evaluation (Lecture 06)

An expert review against Nielsen's 10 heuristics, done on 28 November 2026. Problems found were
rated with the course's scale and fixed the same day.

| # | Heuristic | Evidence in Toolbox | Problem found | Priority | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | Visibility of system status | Live "How to use" steps, size bars, progress with Cancel | Progress bar had no number, so a slow model download (minutes) looked stuck; downloads gave no confirmation | Medium | Fixed: percentage shown; "Saved as ... Look in your Downloads folder" |
| 2 | Match with the real world | "2 MB, most online forms", "CNIC", "WhatsApp voice note" | None | – | – |
| 3 | User control and freedom | Cancel, Replace, Remove, Start over | Start over threw away an unsaved result without asking | Medium | Fixed: asks first, offers *Download first* |
| 4 | Consistency and standards | One shared frame for all 40 tools | Share Link's footer said "deleted after 1 hour" (it keeps the file until the link expires) | Low | Fixed |
| 5 | Error prevention | Type and size checked before any upload | Empty (0-byte) files were accepted and failed later; disabled buttons didn't say why | Medium | Fixed: empty files refused with advice; the reason shown under the button |
| 6 | Recognition rather than recall | Cards, icons, example searches | None | – | – |
| 7 | Flexibility and efficiency | Search shortcuts, Chains, keyboard-movable controls | None | – | – |
| 8 | Aesthetic and minimalist design | One main action per screen, no adverts | None | – | – |
| 9 | Recognize, diagnose, recover from errors | Plain messages from Toolbox's own code | Errors from the browser or engines were shown raw (e.g. "Failed to fetch"), and only in a toast that vanished after a few seconds | High | Fixed: every error translated; a lasting panel with *Try again* |
| 10 | Help and documentation | "How to use" steps on every tool, FAQ, Privacy page | None | – | – |

## 13. Cognitive walkthrough (Lecture 06)

Task: a first-time user on a phone makes a PDF smaller than 2 MB. For each step: will the user know
what to do, notice the control, understand it, and see progress toward the goal?

| Step | Knows what to do? | Notices the control? | Understands the result? | Notes |
| --- | --- | --- | --- | --- |
| 1. Open the site and find the tool | Yes: the first screen says "Take any file apart.", shows an example PDF drawn as a stack of its pages with the heaviest page measured, and one large "Choose your file type" button; then "What's your file?" with the 6 file types | Yes: the button is the strongest thing on the screen; the "PDF & Documents" cell comes first and shows its tool count | Yes: the tile grows into the next page, which lists only the 11 PDF tools (with a filter for tools that keep the file on the device) | Search (`/`) is a shortcut: "compress" finds Compress PDF first |
| 2. Choose the PDF | Yes: step ① "Choose file" is highlighted; "Tap to choose your file" | Yes: the whole area is a button | Yes: file name, pages and a size bar appear, and the step bar moves to ② | Wrong files are refused with the accepted types |
| 3. Choose the size | Yes: question "Make it smaller than" | Yes: four cards | Yes: each card says where that size is used | If already smaller, a note and the button explain it |
| 4. Start | Yes: one big button "Compress PDF" | Yes: on phones it stays at the bottom of the screen | Yes: "Working on your file…", progress with % | Cancel always visible |
| 5. Download | Yes: "Your file is ready" | Yes: large Download button | Yes: "Saved as ... Look in your Downloads folder" | Next tools offered for the same file |

Result: no step needs knowledge the user doesn't have.

**Second heuristic pass, after the redesign (26 December 2026).** The new screens were checked at
7 screen sizes, from 360 px phones to 1920 px monitors, in both themes. Problems found and fixed:

| Problem | Heuristic | Priority | Fix |
| --- | --- | --- | --- |
| On 360 px phones the current step was cut to "Choose…" | 1 Visibility of status | Medium | The current step's name always shows in full; the other two show only their numbers on phones |
| On phones the demo tabs were cut off ("Remove ba…") | 6 Recognition | Medium | Tabs form a 2 × 2 grid on phones |
| On tablets the "You might need next" cards were squeezed into three narrow columns | 8 Minimalist design | Low | One column until laptop width |
| Footer and breadcrumb links were only 20 px tall | Fitts's law | Low | An invisible tap area makes them at least 30 px |
| On a mistyped tool address (`/tools/nope`) the page showed an error in the console (the header and the 404 page disagreed about the address) | 9 Errors | Medium | The header only highlights "Tools" for real tool and category addresses |
| The "22 never upload your file" number sat higher than its neighbours on phones | Gestalt (alignment) | Low | Numbers line up at the top |
| Low contrast on one small label in light mode | Accessibility | Medium | See section 9 |

A code review of the new screens (three reviewers, each finding checked again by a second reviewer)
found more, all fixed and re-tested in the browser:

| Problem | Heuristic | Priority | Fix |
| --- | --- | --- | --- |
| After Pause, the moving tool list's Play button did not restart it (hovering or focusing the button itself kept it paused) | 3 User control | Medium | Only the pointer on the names, or the Pause button, stops the list |
| On phones the Back-to-top circle covered the end of the main action button in the sticky bar | Fitts's law | Medium | On tool pages the circle sits above the bar |
| The sticky bar could hide the control that has keyboard focus | WCAG 2.4.11 Focus not obscured | Medium | The page keeps room for the bar when it scrolls to a focused control |
| On laptops the "Passport" shape in the resize demo showed nothing | 1 Visibility of status | Medium | The preview area has a fixed size, so every shape shows |
| The Compress PDF demo bar never filled | 1 Visibility of status | Medium | The animation and the starting size now use the same CSS property |
| The resize demo read out all three numbers on every slider step | Screen readers | Medium | The slider says its own value ("1280 by 720 pixels"); the numbers below are not announced |
| Closing search left keyboard focus nowhere | WCAG 2.4.3 Focus order | Low | Focus goes back to the button or field that opened it |
| "Clear" on the recently used list dropped focus | WCAG 2.4.3 Focus order | Low | Focus moves to the first category |
| Using tools in two tabs could lose one tab's "recently used" tool | Consistency | Low | Each tab reads the saved list again before changing it, and listens for the other tab |
| The green "live" dot pulsed for 7 seconds, or without end | WCAG 2.2.2 Pause, stop, hide | Low | Two pulses, under 5 seconds |
| In light mode the start of the orange gradient words was pale yellow (1.6:1) | Accessibility | Medium | Light mode uses deeper colours, every part at least 3.6:1 |
| "See how it works" in the hero went to the demo, while "How it works" in the menu went to the steps | 4 Consistency | Low | The hero button now says "Watch it work", like the demo's title |

**Third pass, after the second redesign (27 December 2026).** The second redesign ("Lorry at
night": truck-art colours, the Box, the pinned story, painted category tiles, page transitions; see
[the interaction plan](hci-interaction-plan.md)) was reviewed by two reviewers: one for logic, one for
accessibility and motion. A second reviewer checked each finding again. Twenty were confirmed (about
sixteen different problems), all fixed and re-tested in the browser:

| Problem | Heuristic | Priority | Fix |
| --- | --- | --- | --- |
| With "reduce motion" on, the landing page was drawn one way on the server and another way in the browser, so React rebuilt the page (an error in the console) and the closing question could stay shrunk | WCAG 2.3.3 / robustness | High | A reduced-motion check that agrees with the server on the first draw; the moving parts are also stopped by CSS from the very first paint |
| In the Box, keyboard focus was lost each time the next file came in | WCAG 2.4.3 Focus order | High | One card is reused for every file, so focus stays on it |
| Pressing Enter on the Box during its one-time hint was undone by the hint | 3 User control | Medium | The hint stops for good the moment the visitor touches, drags or presses a key |
| Pressing "Next" while a file was going through finished the old file on top of the new one, and the old card flashed back to "before" while leaving | 1 Visibility of status | Medium | Every running push is tracked and cancelled; the card leaves, changes while hidden, and comes back |
| The Box's screen-reader label could name the previous file | Screen readers | Low | The label is worked out from the current file every time |
| The card still tilted with "reduce motion" on | WCAG 2.3.3 | Low | No tilt with reduced motion |
| Each category tile had an extra, empty Tab stop in front of its link | WCAG 2.4.3, 4.1.2 | Medium | The press effect moved onto the link itself |
| Waiting steps in "How it works" were faded to 2:1 contrast, and on phones their sentences were hidden from screen readers too | WCAG 1.4.3, 1.3.1 | Medium | Waiting steps use the muted text colour (over 4.5:1); on phones the hidden sentences stay readable by screen readers |
| Faded text in the "How it works" picture, the filter counts, the "On your device" label in light mode (4.3:1) and the red "wrong file" label in dark mode (2.8:1) were below 4.5:1 | WCAG 1.4.3 | Medium | Solid colours instead of see-through text, a deeper green in light mode, and dark text on the red label in dark mode |
| The "wrong file" shake never played | 9 Help users recognise errors | Low | The panel shakes when the dragged file can't be used |
| The FAQ answers still slid open with reduced motion | WCAG 2.3.3 | Low | They open at once with reduced motion |
| With reduced motion the tool-name band was one long line with half the names off screen | WCAG 2.3.3, 1.4.10 | Medium | It becomes a still list that wraps |
| The band's Pause button changed its name and said "pressed" at the same time ("Play, pressed") | Screen readers | Low | One fixed name, "Pause the moving list", with pressed on or off |

**Fourth design, v4 "Exploded view" (27 December 2026).** The owner found round 3 childish, so v4
replaced the look again (see [DESIGN.md](DESIGN.md)). The Box, the mascot (Mistri), the truck-paint
colours and borders, the confetti burst, the breadcrumbs and every Roman-Urdu phrase are gone; the
findings above about the Box are kept as a record of the earlier evaluation. "Jugaad Mode" is now
called **Chains** in the interface (the code keeps its old file names). What replaced them: files drawn
as exploded 3D stacks of their parts, an ink main button, one category colour per drawing, a
field-like search button in the header, and a footer laid out as an engineering title block. The
behaviour (the flow, the tools, the keyboard and screen-reader support, the Motion switch) did not
change.

## 14. Testing (Lecture 14)

| Kind | What | Result |
| --- | --- | --- |
| Website unit tests (Vitest) | Page ranges, sizes and times, file recognition, search, tool list consistency, chain hand-off, error translation, server calls (progress, errors, offline, cancel) | 103 tests pass (`npm test` in `apps/web`), including the "recently used" list (order, limit of 4, broken or blocked storage, two tabs) and which header link is active (also on mistyped addresses) |
| Server tests (pytest) | Every server tool, share links, daily limits, Supabase and Upstash requests, security headers, upload limits, memory bombs | 99 pass, 5 skip until the speech models are installed (`pytest` in `apps/api`) |
| Rust engine tests | Merge, split, reorder, rotate | `cargo test` in `packages/pdf-wasm` (could not run on this computer: Windows App Control blocks the test program; the same code is checked through the browser tests) |
| Browser checks | Every engine under the security policy (PDF engine, video/audio engine, image worker, pdf.js, AI cut-out, server tools); failure panel; Start over confirmation; hints | Pass, no policy violations |
| Accessibility | axe-core scans, keyboard walk, focus contrast | See section 9 |
| Responsive (after the redesign) | 20 pages × 7 screen sizes (360, 390, 768, 1024, 1280, 1440, 1920 px) × light and dark = 280 checks with headless Chrome, plus 140 more with reduced motion: sideways scrolling, controls under 24 px, cut-off text, console errors. 26 more browser checks cover each fix from the code review | All pass after the fixes in section 13; see [the interaction plan](hci-interaction-plan.md) |

## 15. Usability test plan (Lecture 06)

The review above is by an expert. A usability test with real users is the next step; this is the
plan, with blank sheets to fill in during the test.

**Participants.** 5 students who have not used Toolbox, at least 2 on phones, at least 1 who
prefers Urdu.

**Tasks** (read as scenarios, without saying which buttons to press):

1. "Your admission portal only accepts PDFs under 2 MB. Make this 6 MB form small enough."
2. "You need a passport photo with a white background from this iPhone photo."
3. "Send this file to a friend so that the link stops working after one download."
4. "Read the Urdu text from this scanned notice so you can copy it."
5. "Hide the CNIC number in this document before you share it."

**Measures.** Completed or not, time on task, number of errors, number of times help was needed,
and satisfaction from 1 (very hard) to 5 (very easy).

| Participant | Task | Completed? | Time | Errors | Help needed | Satisfaction (1–5) | Observations |
| --- | --- | --- | --- | --- | --- | --- | --- |
| P1 | 1 | | | | | | |
| P1 | 2 | | | | | | |
| ... | | | | | | | |

**Reporting.** Completion rate per task (e.g. 4 of 5 = 80%), average time, problems found with
their priority (High, Medium, Low), and a recommendation for each. Fix, then test again.

## 16. Computer graphics in Toolbox (Lecture 07, toward the Lecture 14 project)

| Concept | Where Toolbox uses it |
| --- | --- |
| Raster vs vector | Photos and scans are raster (pixels); QR codes can be saved as SVG (vector) to print at any size |
| Pixels, resolution, aspect ratio | Resize Image keeps or changes the aspect ratio; passport sizes are exact pixel and print dimensions |
| Color depth and RGB | Black-and-white, grey and colour scan modes; transparent (RGBA) backgrounds |
| 2D coordinates and transformations | Rotate pages by 90°; the scanner maps four dragged corners to a flat page with a perspective transform |
| Rendering | PDF pages are drawn (rasterized) with pdf.js for previews, and at 200–300 dpi on the server for OCR |
| Frames and frame rate | Extract Frames, Video to GIF and the screen recorder work with frames per second |
| CPU and GPU | Video and AI models run in background workers so the page stays responsive |
| Perspective projection | The landing hero is a three.js scene seen through a perspective camera (20° field of view on wide screens, 22° on phones, 12° above the object): far layers of the file are drawn smaller, like a photograph. The CSS 3D stacks elsewhere use `perspective` set to the same 20° so both kinds of stack look like one object |
| 3D transforms | Each layer of a file is a thin box moved along one axis (translation) to pull the stack apart; the whole stack is turned (rotation about the vertical axis) and tilted towards the viewer; the pointer adds a small extra turn. In CSS the same pose is `rotateX(-12deg) rotateY(-34deg)` with `translate3d` per layer, inside `transform-style: preserve-3d` |
| Lighting and shading | One warm key light from the top left (a directional light) plus a soft sky-and-ground fill (a hemisphere light) and a small studio environment map for reflections; layers use physically based (Standard) materials, so their faces and edges get different brightness. Every CSS shadow on the site falls the same way, down and to the right, so the flat page and the 3D share one light |
| Tone mapping and colour space | Lit colours can be brighter than a screen can show. Neutral tone mapping compresses them back while keeping hues, and the output is in sRGB, so the rendered paper and category colours match the CSS colour tokens exactly |
| Real-time rendering on weak devices | The scene renders only when something changes, lowers its pixel ratio and then its material quality when frames are slow (a frame-time governor), and falls back to a pre-rendered still picture; calm mode uses that still picture and never downloads three.js |
