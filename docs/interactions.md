# Interaction spec

Every interaction on the mobile landing, one entry each. Each entry has the same parts:

- **Figma:** the node to compare against.
- **Trigger:** what starts it.
- **What happens:** what moves, in order.
- **Values:** the keys in [`src/spec/motion.ts`](../src/spec/motion.ts). The numbers here are copied from that file; if the two ever differ, the file wins.
- **Reduced motion:** what it does under `prefers-reduced-motion: reduce`.
- **Accessibility**, where it matters.
- **Code:** where the prototype does it.
- **Guarded by:** the tests that check it. `e2e/` tests are quoted by title, so you can find them with a search.

Units: px are at the 360 design width (the page's zoom grows them on wider phones, see the README's Layout section). Times in `Ms` names are ms; times inside a `Transition` and the intro are seconds. A spring written `spring(0.3, 0.2)` is Motion's `{ type: 'spring', visualDuration: 0.3, bounce: 0.2 }`.

To watch any of these slowly, add `?slow=4` to a link. To see their values move, open the [inspect link](https://mmtblack-mobile-handoff.vercel.app/inspect/).

| # | Interaction | When |
| --- | --- | --- |
| 1 | [Loading: the skeleton](#1-loading-the-skeleton) | Page load |
| 2 | [The intro: brand and sections](#2-the-intro-brand-and-sections) | Load done |
| 3 | [Numbers roll up](#3-numbers-roll-up) | Load done |
| 4 | [The Liquid sheen backdrop](#4-the-liquid-sheen-backdrop) | Always |
| 5 | [The light beam logo](#5-the-light-beam-logo) | Always |
| 6 | [App bar on scroll](#6-app-bar-on-scroll) | Scroll |
| 7 | [Press and hover](#7-press-and-hover) | Touch, mouse |
| 8 | [View more benefits](#8-view-more-benefits) | Tap |
| 9 | [Benefit card: open](#9-benefit-card-open) | Tap a benefit row |
| 10 | [Benefit carousel: swipe](#10-benefit-carousel-swipe) | Swipe, arrow keys, tap a side card |
| 11 | [Benefit card: close](#11-benefit-card-close) | Okay, Got It, scrim, Escape, pull down |
| 12 | [Floating button: entrance](#12-floating-button-entrance) | Load done |
| 13 | [Floating button: scroll away and back](#13-floating-button-scroll-away-and-back) | Scroll |
| 14 | [Floating button: tap](#14-floating-button-tap) | Tap |
| 15 | [Floating button: the arrow loop](#15-floating-button-the-arrow-loop) | While open |
| 16 | [Compare: pinned rows](#16-compare-pinned-rows) | Scroll |
| 17 | [The "new" tag](#17-the-new-tag) | Load done |

---

## 1. Loading: the skeleton

**Figma:** the bones follow the landing's own boxes (3003:34009). The skeleton is drawn from the page's layout, so it always matches it.

**Trigger:** the page starts loading.

**What happens:**
1. The backdrop fades in (intro clip `Backdrop · Fade in`: 0 → 0.8 s, opacity 0 → 1, ease out).
2. Grey bones appear over pale cards, in reading order. Each bone fades in a little after the one before.
3. Between passes, every bone fades out together, then the cascade starts again. One pass takes 2.5 s.
4. Once the page has loaded, the skeleton finishes its current pass twice as fast. Then each bone fades out exactly as its own content fades in (the intro, entry 2).

Loading rules:
- A load quicker than 300 ms never shows the skeleton; the page enters straight away.
- Once shown, the skeleton stays at least 900 ms, so it never flashes.
- **The live design holds the skeleton for at least 4.9 s on every visit**, even on a fast load (`LOADING.hold`). This is a design choice; see the README's "Deliberate" list.

**Values:**

| Key | Value |
| --- | --- |
| `INTRO.Skeleton.Loop` | 0 → 2.5 s, `loop` 0 → 1, linear |
| `INTRO.Skeleton['Fade out']` | 2.51 → 2.56 s, ease out |
| `SKELETON.stagger` | 0.05 s between bones |
| `SKELETON.fadeIn` | 0.6 s, ease out |
| `SKELETON.between` | 0.3 s fade out between passes |
| `SKELETON.loop` | true (repeats while loading) |
| `SKELETON.panel` | 60 (card colour at 60% behind the bones) |
| `SKELETON.handoff` | `'section'` (each bone goes as its content comes) |
| `SKELETON.entry`, `wait` | `'gone'`, 0 ms |
| `LOADING.load`, `hold` | 4900 ms, true |
| `LOADING.showAfter` | 300 ms |
| `LOADING.minShown` | 900 ms |
| `LOADING.finishRate` | 2 |

**Reduced motion:** no skeleton and no intro. The settled page shows at once.

**Accessibility:** the skeleton is decoration (`aria-hidden`). The page content is in the DOM underneath from the start.

**Code:** `src/components/Skeleton.tsx`, `src/motion/skeleton.ts` (bone timing), `src/motion/Boot.tsx` (when it shows and hands over). In production, replace the simulated load (`?load=`) with your real data load.

**Guarded by:** "shows the skeleton over the backdrop while loading, bones cascading in, the page not yet in"; "brings the gem in with the brand and the skeleton goes as the page comes in"; "shows the settled page at once, with the Liquid sheen still"; unit tests `src/motion/skeleton.test.ts`, `src/motion/loader.test.ts`.

---

## 2. The intro: brand and sections

**Figma:** 3003:34009 is the end state.

**Trigger:** the skeleton hands over (entry 1).

**What happens:**
1. **Brand:** the logo, the member's name, the tier and the validity rise in one after another. Each fades in, rises 16 px and sharpens from a 4 px blur.
2. **Sections:** Spend details, Earnings and Savings, Your Membership Benefits, About MMTBLACK and Compare Tier Benefits rise in one after another. Each section moves as one piece, with nothing inside it moving. Sections below the first screen enter too, so the page is complete before any scroll.
3. The blur is removed when each entrance ends, so text stays crisp.

**Values:**

| Key | Value |
| --- | --- |
| `INTRO.Brand['Gem, name, tier, validity']` | at 2.56 s, 0.4 s; opacity 0 → 1, y 16 → 0, blur 4 → 0; ease out |
| `STAGGER.brand` | 90 ms between items |
| `INTRO.Sections['Spend → Compare']` | at 3.01 s, 0.5 s; opacity 0 → 1, y 50 → 0, blur 4 → 0; ease out |
| `STAGGER.sections` | 200 ms between sections |

Times are from when the skeleton appeared. If loading takes longer, everything after the skeleton moves later by the same amount.

**Reduced motion:** no intro; the page is simply there.

**Code:** `src/motion/intro.ts` turns the clips into Motion values (`clipStyle`); `src/motion/timeline.ts` plays them. The components read them, with no re-render per frame.

**Guarded by:** "ends with everything in place: no element left faded, raised or blurred"; "sections below the first screen have entered with the cascade, before any scroll"; unit test `src/motion/intro.test.ts` (every clip's timing, snapshotted).

---

## 3. Numbers roll up

**Figma:** the progress card in 3003:34009 (Completed Spends ₹93,696 / ₹2,00,000, Completed Bookings 3 of 4).

**Trigger:** the intro, at the same time as the sections.

**What happens:** Completed Spends, then Completed Bookings, roll each digit up to its value while its bar fills, so the number and the bar land together. The headline amount stays still.

**Values:**

| Key | Value |
| --- | --- |
| `INTRO.Numbers['Spends, bookings']` | at 3.01 s, 1 s; count 0 → 1; ease out |
| `STAGGER.numbers` | 60 ms (Bookings after Spends) |
| `NUMBERS` | `'roll'` (each digit rolls; `'count'` counts up instead) |
| `NUMBERS_ON` | true |

**Reduced motion:** the numbers and bars are there at their values.

**Accessibility:** the number's accessible text is its final value. The rolling digits are `aria-hidden`.

**Code:** `src/components/RollingNumber.tsx`, `src/components/ProgressCard.tsx`.

**Guarded by:** "Completed Spends and Completed Bookings roll up as their bars fill; the headline amount stays still".

---

## 4. The Liquid sheen backdrop

**Figma:** replaces the still satin picture behind the top of 3003:34009. The animation is deliberate; see the README's "Deliberate" list.

**Trigger:** always on.

**What happens:** a soft champagne sheen drifts slowly behind the top of the page and fades into the page colour further down.

**Values:** `BACKDROP.sheen`:

| Key | Value |
| --- | --- |
| `speed` | 0.75 |
| `scaleX`, `scaleY` | 2.8, 4.2 |
| `warp` | 1.8 |
| `highlight` | 0.7 |
| `shadow`, `shadowStrength` | 0.55, 0.85 |
| `blur` | 9 |
| `fade` | 0.55 of its height |
| `base`, `low`, `high` | `#FBF5E9`, `#f7e8ca`, `#FFFDF7` |

`BACKDROP.sheenMoving` is true.

**Reduced motion:** it holds still.

**Performance:** the sheen is a 64 × 92 field drawn on a canvas each frame and scaled up. It pauses when off screen and while a benefit card is open. Don't put `backdrop-filter` or a large blur over it.

**Code:** `src/backdrop/sheen.ts` (the field maths, no DOM), `src/backdrop/SheenBackdrop.tsx` (the canvas and pausing).

**Guarded by:** "the Liquid sheen moves"; "shows the settled page at once, with the Liquid sheen still"; "the sheen holds still under the open card and moves again once it has closed"; unit test `src/backdrop/sheen.test.ts`.

---

## 5. The light beam logo

**Figma:** the 56 px logo tile in the brand block of 3003:34009.

**Trigger:** always on, once loaded.

**What happens:** a short video loop of light crossing the logo plays over its still image. The still is the loop's first frame, so nothing jumps when the video starts. The tile's corners are 14 px.

**Values:** none to tune: the loop is the video.
- Safari plays `public/assets/logo/logo-beam.mov` (HEVC with transparency).
- Other browsers play `logo-beam.webm`.
- The still is `logo-beam@4x.webp`.

**Reduced motion:** only the still shows; no video is loaded.

**Accessibility:** the tile is `role="img"` with the label "MMTBLACK". The video is `aria-hidden`.

**Code:** `BeamLogo` in `src/components/Brand.tsx`.

**Guarded by:** "the logo is the light beam, its loop playing over its still"; "the light beam logo stays on its still, with no loop".

---

## 6. App bar on scroll

**Figma:** 3003:34009 (clear at the top) → 3003:34451 (scrolled, filled white with the title).

**Trigger:** the page scrolls.

**What happens:**
1. The status bar and the top app bar are clear over the backdrop at the top.
2. As the page scrolls from 8 to 56 px, they fill white.
3. Once the brand's tier line (MMTBLACK PLATINUM under the name) has passed under the bar, the small logo and MMTBLACK PLATINUM fade into the bar's middle. They rise 8 px and sharpen from a 2 px blur, following the scroll over 24 px. Scrolling back up reverses it.
4. Pulling past the top (Safari's pull to refresh) leaves the bar clear.

**Values:**

| Key | Value |
| --- | --- |
| `APP_BAR.fillFrom`, `fillTo` | 8, 56 px of scroll |
| `APP_BAR.title` | `'scroll'` (follows the scroll; `'point'` plays on its own once past) |
| `APP_BAR.point` | 0 |
| `APP_BAR.distance` | 24 px |
| `APP_BAR.rise`, `blur` | 8 px, 2 px |
| `APP_BAR.motion` | ease out, 0.3 s (only with `title: 'point'`) |

**Reduced motion:** the title fades only, with no rise or blur.

**Layout:** the bar sits under the status bar (`env(safe-area-inset-top)`). Nothing `fixed` or `sticky` may sit at the very top edge, because iOS 26 tints the status bar with that element's colour.

**Code:** `src/components/AppBar.tsx`.

**Guarded by:** "the app bar is clear at the top and turns white with the title once the page scrolls under it"; "pulling past the top (Safari pull to refresh) leaves the app bar clear"; "nothing fixed or sticky sits under the status bar at the top of the page"; screenshot "scrolled: app bar filled with the title (Figma 3003:34451)".

---

## 7. Press and hover

**Figma:** not drawn; follows the platform's touch feedback.

**Trigger:** a finger down on a card, a benefit row or a link. With a mouse, hover.

**What happens:**
- Cards and benefit rows scale to 97% while pressed.
- Links dim to 60% while pressed.
- The earnings tiles also tint to `#fff3de` while pressed.
- With a mouse, chevrons nudge 3 px right on hover and cards change colour. Hover styles apply only on devices that really hover (`@media (hover: hover) and (pointer: fine)`), so a tap never leaves them stuck on.

**Values:**

| Key | Value |
| --- | --- |
| `PRESS.scale` | 0.97 |
| `PRESS.ms` | 160 ms |
| `PRESS.rowOpacity` | 0.6 |
| `PRESS.earnPress` | `#fff3de` |
| `PRESS.nudge`, `nudgeMs` | 3 px, 160 ms |
| `PRESS.colourMs` | 150 ms |

**Reduced motion:** unchanged. These are small, direct responses to a touch.

**Code:** CSS variables set by `TuningScope` in `src/motion/tuning.tsx`, used in each component's CSS module.

---

## 8. View more benefits

**Figma:** closed 3282:32933 (list 243 tall), open 3282:32502 (list 572 tall).

**Trigger:** a tap on View more benefits.

**What happens:**

Opening:
1. The list grows from 3 rows to 8 on one spring. The sections below glide down with it.
2. Starting 60 ms later, the five new rows fade and rise 8 px into place, 40 ms apart.
3. The chevron turns to point up.

Closing:
1. The extra rows fade out together in 120 ms.
2. The list shrinks back on a quicker spring.
3. The chevron turns back.

The list's height is laid out once. The change is shown through a clip-path window, so nothing re-lays out per frame.

**Values:**

| Key | Value |
| --- | --- |
| `MORE_BENEFITS.open` | spring(0.4, 0) |
| `MORE_BENEFITS.close` | spring(0.3, 0) |
| `MORE_BENEFITS.rows.motion` | ease out, 0.35 s |
| `MORE_BENEFITS.rows.delay`, `step` | 60 ms, 40 ms |
| `MORE_BENEFITS.rows.rise`, `blur` | 8 px, 0 px |
| `MORE_BENEFITS.outMs` | 120 ms |
| `MORE_BENEFITS.fadeMs` | 200 ms (reduced motion) |

**Reduced motion:** the list opens and closes at once, and the rows only fade (200 ms).

**Accessibility:** a `<button>` with `aria-expanded` and `aria-controls`. The hidden rows are `inert` while closed, so they can't be focused or read.

**Code:** `src/components/Benefits.tsx`.

**Guarded by:** "closed, the list shows three rows and View more benefits with its chevron down"; "a tap opens it to all eight rows, where Figma puts them, with the chevron up"; "a second tap closes it again"; "each new row grows into its own card, in its place in the carousel, and goes back into its row"; "opens and closes at once, the rows only fading".

---

## 9. Benefit card: open

**Figma:** the cards' copy and pictures 3064:5900; the interaction 3282:33359. Scrim 3282:30412 (white 50%, 4 px background blur).

**Trigger:** a tap on any benefit row.

**What happens:** the row grows into its card. This is a container transform: one box travels from the row's place to the card's place.
1. One progress, 0 → 1, drives the box's position, size and corners, the cross-fade and the scrim, on one spring.
2. The row's icon, title and chevron are gone by 30% of the way.
3. The card's picture, text and button fade in between 32% and 50%. The picture starts 6% larger and settles.
4. The card lands at 294 × 572 at y 114. The first card sits against the 16 px left margin, the last against the right margin, and the rest are centred.
5. The cards beside it slide in 16 px from further out, starting 150 ms in, each further card 50 ms later. They are 472 tall (50 in at the top and bottom) and 16 apart.
6. Once the card has landed, the scrim's 4 px blur fades in over 200 ms. A live blur while the card grows would cost frames.
7. The backdrop pauses under the open card.

**Values:**

| Key | Value |
| --- | --- |
| `BENEFIT_DETAILS.open` | spring(0.3, 0.2) |
| `BENEFIT_DETAILS.rowOut` | 0.3 |
| `BENEFIT_DETAILS.cardFrom`, `cardTo` | 0.32, 0.5 |
| `BENEFIT_DETAILS.zoom` | 1.06 |
| `BENEFIT_DETAILS.scrimBlur` | 4 px |
| `BENEFIT_DETAILS.blur` | `'landed'` |
| `BENEFIT_DETAILS.blurMs` | 200 ms |
| `BENEFIT_DETAILS.sides.delay`, `step` | 150 ms, 50 ms |
| `BENEFIT_DETAILS.sides.motion` | ease out, 0.4 s |
| `BENEFIT_DETAILS.sides.slide` | 16 px |
| `BENEFIT_DETAILS.fadeMs` | 200 ms (reduced motion) |

**Reduced motion:** the card fades in where it rests (200 ms); the row stays in place.

**Accessibility:**
- The carousel is a modal dialog (`role="dialog"`, `aria-modal="true"`).
- Focus moves into the card in focus and is trapped inside the dialog.
- The page behind is `inert`.

**Performance:**
- Pictures are fetched and decoded before the tap (`src/components/cardPictures.ts`): the first three rows' once the list is on screen, the rest as it opens and when a row is pressed.
- The spring is sampled into keyframes and run with `element.animate`, so a busy main thread can't stall it.

**Code:**
- `src/components/BenefitDetails.tsx`
- `src/motion/containerTransform.ts` (the in-between box, corners, cross-fade, keyframes)
- `src/components/benefitDetailsStore.ts` (which card is open and where it came from)

**Guarded by:** "a tap grows the ${c.id} row into its card, in its place in the row, where Figma puts it" (run for all eight); "grows out of the row: the window starts on the row and comes in to the card"; "Figma’s white scrim and its 4 px blur come up once the card has landed (Vineel, 2026-12-04), and go as it closes"; "grows with the page (122%), the card in focus centred"; "fades in where it rests, with the row left in place"; unit test `src/motion/containerTransform.test.ts`.

---

## 10. Benefit carousel: swipe

**Figma:** 3282:33359 (frames 1–6).

**Trigger:** a horizontal swipe on the cards, the left and right arrow keys, or a tap on a side card.

**What happens:**
1. The row of cards follows the finger 1:1.
2. While it moves, the card leaving focus shrinks from 572 toward 472 and the card arriving grows the other way. Their heights always add up to 572 + 472.
3. On release, the row settles to a card on a spring that carries the finger's speed.
   - A short, slow drag springs back.
   - A quick flick goes on one card; one swipe moves at most one card.
4. Past either end, the row gives a little, never more than 80 px.
5. The arrow keys and a tap on a side card step one card, with no bounce. The last card sits against the right margin.

**Values:**

| Key | Value |
| --- | --- |
| `BENEFIT_DETAILS.carousel.settle` | spring { stiffness 320, damping 32, mass 1 } |
| `BENEFIT_DETAILS.carousel.step` | spring(0.4, 0) |
| `BENEFIT_DETAILS.carousel.carry` | 0.998 per ms (a flick's deceleration) |
| `BENEFIT_DETAILS.carousel.perSwipe` | 1 card |
| `BENEFIT_DETAILS.carousel.edge` | 80 px |
| `BENEFIT_DETAILS.carousel.reducedMs` | 200 ms |

**Reduced motion:** the row still follows the finger, and settles in 200 ms with no bounce.

**Accessibility:** arrow keys move between cards, and focus follows the card in focus.

**Code:** `src/motion/carousel.ts` (positions, snap points, traded heights, a flick's target), `src/components/BenefitDetails.tsx`.

**Guarded by:** "a swipe brings the next card into focus, the two trading height as the row moves"; "a short, slow drag springs back; a quick flick goes on one card"; "the arrow keys step through the cards, the last one against the right margin (Figma frame 6)"; "a tap on a side card brings it into focus"; unit test `src/motion/carousel.test.ts`.

---

## 11. Benefit card: close

**Figma:** 3282:33359.

**Trigger:**
- The card's Okay, Got It button (Figma has no close button since 2026-12-07).
- A tap on the scrim.
- Escape.
- Pulling the card down.

A tap on the card itself does nothing.

**What happens:**
1. The card in focus shrinks back into its own row. This is the open in reverse, on a quicker spring. The cards beside it fade out together in 150 ms.
2. If you swiped to another card, it goes back into that card's row.
3. If that row is out of sight (behind a closed View more benefits), the card fades and shrinks to 96% where it is instead.
4. A close while the card is still opening turns it straight round from where it is.
5. **Pull down to close:**
   - While pulled, the card shrinks up to 8% over the first 240 px of the pull, and the scrim lightens.
   - Let go past 96 px, or flick down faster than 600 px/s, and it closes.
   - Less than that and it springs back.
6. Focus returns to the row that was tapped.

**Values:**

| Key | Value |
| --- | --- |
| `BENEFIT_DETAILS.close` | spring(0.25, 0.2) |
| `BENEFIT_DETAILS.sides.outMs` | 150 ms |
| `BENEFIT_DETAILS.inPlace` | ease out 0.2 s, shrink 0.96 |
| `BENEFIT_DETAILS.drag.distance` | 96 px |
| `BENEFIT_DETAILS.drag.flick` | 600 px/s |
| `BENEFIT_DETAILS.drag.shrink`, `over` | 0.08, 240 px |
| `BENEFIT_DETAILS.drag.scrimFade` | 0.35 |
| `BENEFIT_DETAILS.drag.back` | spring(0.35, 0.2) |

**Reduced motion:** the card fades out (200 ms).

**Code:** `src/components/BenefitDetails.tsx`, `src/motion/containerTransform.ts`.

**Guarded by:** "${how} shrinks it back into the row and gives the row its focus back" (button, scrim, Escape); "it shrinks back into the row of the card in focus"; "a card whose row is behind a closed View more benefits fades where it is, and focus goes back to the row tapped"; "a tap on the scrim while it opens turns it straight round"; "pulled down, it closes; a short pull springs back"; "a short pull caught as it springs back, then swiped on, leaves nothing pulled behind"; "a tap on the card itself leaves it open".

---

## 12. Floating button: entrance

**Figma:** 3298:5553. Open 3259:20363: 191 × 40 at x 85, y 720 (centred, 16 above the navigation bar). Minimized 3259:20804: the 40 × 40 arrow circle.

**Trigger:** the intro.

**What happens:**
1. The button slides up 72 px from below the screen, minimized.
2. A beat before the slide settles, it opens on screen to Explore New Benefits. The label fades in over the later part of the open.

**Values:**

| Key | Value |
| --- | --- |
| `INTRO['Floating button']['Slide in']` | at 4.36 s, 0.5 s; opacity 0 → 1, y 72 → 0; ease out |
| `INTRO['Floating button'].Expand` | at 4.76 s, 0.4 s; open 0 → 1; ease in-out |
| `FLOATING_BUTTON.labelFrom`, `labelTo` | 0.35, 1 (of the Expand) |

**Reduced motion:** it is simply there, open.

**Code:** `src/components/FloatingButton.tsx`.

**Guarded by:** "comes in after the intro, open, where Figma puts it"; "with reduced motion it is simply there, and fades instead of sliding".

---

## 13. Floating button: scroll away and back

**Figma:** 3298:5553.

**Trigger:** the page scrolls.

**What happens:**
1. Once the page scrolls past 16 px, the button slides 72 px down and off the screen, on a quick spring.
2. Back at the top, it slides back up on a softer spring.

It stops coming back for the rest of the visit once any of these is true:
- It has come back to the top twice.
- The member has tapped a benefit row (they have explored the benefits).
- The member has tapped the button itself (entry 14).

A reload brings it back.

**Values:**

| Key | Value |
| --- | --- |
| `FLOATING_BUTTON.top` | 16 px |
| `FLOATING_BUTTON.returns` | 2 |
| `FLOATING_BUTTON.away` | spring(0.25, 0) |
| `FLOATING_BUTTON.back` | spring(0.35, 0.2) |
| `FLOATING_BUTTON.awayPx` | 72 px |

**Reduced motion:** it fades out and in (0.2 s) instead of sliding.

**Code:** `src/components/FloatingButton.tsx` (the `gone` rule: dismissed, retired, explored, or not at the top).

**Guarded by:** "slides away as the page scrolls and comes back only at the top"; "comes back to the top twice, then stays away for the visit"; "once the member has tapped a benefit row, it stays away, even back at the top"; "a reload brings it back"; "with reduced motion it is simply there, and fades instead of sliding".

---

## 14. Floating button: tap

**Figma:** 3298:5553.

**Trigger:** a tap on Explore New Benefits.

**What happens:**
1. The page scrolls to Your Membership Benefits on a soft ease in-out. The section's title lands 28 px under the app bar (y 124 at 360 on a phone with a 40 px status bar).
2. The button slides away and stays away for the visit.
3. Focus moves to the Your Membership Benefits title.

**Values:**

| Key | Value |
| --- | --- |
| `FLOATING_BUTTON.scroll` | ease in-out (soft), 0.7 s |
| `FLOATING_BUTTON.landing` | 28 px under the app bar |

**Reduced motion:** the page jumps there.

**Accessibility:** focus moves to the section title (`#benefits-title`) without a second scroll.

**Code:** `src/components/FloatingButton.tsx`.

**Guarded by:** "a tap scrolls to Your Membership Benefits and it stays away, even back at the top".

---

## 15. Floating button: the arrow loop

**Figma:** the arrow in 3298:5553; `reference/floating-button-arrow.svg`.

**Trigger:** while the button is open and on screen, starting 50 ms after it opens.

**What happens:** a calm loop.
1. The arrow moves 1.5 px down, then back up.
2. It rests 800 ms before the next loop.
3. At the start of each loop, the arrow's head turns once around its shaft in 3D (the `'shaft'` style). A stem dims as it turns its back to you.

**Values:**

| Key | Value |
| --- | --- |
| `FLOATING_BUTTON.arrow.startMs` | 50 ms |
| `FLOATING_BUTTON.arrow.distance` | 1.5 px |
| `FLOATING_BUTTON.arrow.down`, `up` | ease in-out, 0.7 s each |
| `FLOATING_BUTTON.arrow.holdMs`, `restMs` | 0 ms, 800 ms |
| `FLOATING_BUTTON.arrow.style` | `'shaft'` |
| `FLOATING_BUTTON.arrow.spin` | ease in-out (soft), 1.2 s |
| `FLOATING_BUTTON.arrow.spinAtMs`, `turns`, `staggerMs` | 0 ms, 1, 0 ms |
| `FLOATING_BUTTON.arrow.backFade` | 0.4 |
| `FLOATING_BUTTON.arrow.edgeOn` | 0 |
| `FLOATING_BUTTON.arrow.direction` | 1 |
| `FLOATING_BUTTON.arrow.perspective` | 50 |
| `FLOATING_BUTTON.arrow.tilt` | 0° |

**Reduced motion:** the arrow stays still and fades softly instead.

**Code:** `src/motion/arrow.ts` (the loop's maths, no DOM), the `Arrow` in `src/components/FloatingButton.tsx`.

**Guarded by:** unit test `src/motion/arrow.test.ts`.

---

## 16. Compare: pinned rows

**Figma:** Compare Tier Benefits in 3003:34009; mid-scroll in the reference screenshots.

**Trigger:** scrolling through Compare Tier Benefits.

**What happens:** these pin in turn as the table scrolls under the app bar:
1. The section title pins 28 px under the app bar (124 with a 40 px status bar).
2. The header row (the tiers, with the member's tier highlighted) pins under the title (166).
3. The current category's band pins under the header (236).

The space between the bar and the title is filled with the page colour, so rows scrolling past never show through. No animation: this is CSS `position: sticky`.

**Values:** none in the spec. The offsets are in `src/components/CompareTable.module.css`:
- `--pin-gap`: 28px
- the header: the title + 42
- the band: the header + 70

**Reduced motion:** the same.

**Accessibility:** a div table with `role="table"`, `row`, `columnheader` and `cell`. It is not a `<table>`, because sticky rows inside a `<tbody>` never let go.

**Code:** `src/components/CompareTable.tsx`.

**Guarded by:** "Compare pins its title 28 px under the app bar, then its header row and current category"; screenshot "Compare pinned mid-scroll".

---

## 17. The "new" tag

**Figma:** the New Tag (3364:3076) on F&B and Spa Discount in 3282:32933: 32 × 14, on the title's line, 12 after the title, which takes the rest of the row. The picture is 32 × 14.222, 0.11 above the tag's box, with 4.741 px corners.

**Trigger:** the tag coming on screen for the first time, once the benefits list has started to fade in with the intro (the Sections clip, item 3). On a 360 × 800 phone the list is below the first screen, so this is usually the member's first scroll down to it. On a taller screen it plays as the list comes in.

**What happens:** an animated WebP plays once, about 6 s: the outlined "new" Figma shows, then from about 1.8 s a moving purple-red gradient fills it. It stops on the filled pill and stays there. The picture is added only then (an `IntersectionObserver` on the tag), so the animation never plays unseen, behind the skeleton or below the screen. The file is fetched ahead, as the list comes in.

**Values:** none to tune: the animation is the file (101 × 47, 182 frames at 33 ms, played once).
- The animation is `public/assets/icons/tag-new.webp`.
- The still is `tag-new-still.webp`, its last frame.

Browsers share one animation between all images of the same URL, and this one stops on its last frame. The prototype gives each play its own blob URL so a replay of the intro starts it from the first frame. In production, where the intro plays once per visit, setting the `src` when the tag is first seen is enough.

**Reduced motion:** only the still shows.

**Accessibility:** the picture's alt text is "new", read after the title.

**Code:** `NewTagImage` in `src/components/Benefits.tsx`; the tag is `newTag` on the benefit in `src/data/landing.ts`. The details card's copy of the row (row → card) shows the still, so the animation doesn't replay there.

**Guarded by:** "the new tag plays from its first frame once it's on screen, 12 after F&B's title"; "the new tag shows its last frame, with no animation".
