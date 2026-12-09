# MMTBLACK mobile landing: hand-off build v1.0

This is the MMTBLACK member landing for phones, in the light theme, showing a Platinum member in the renewal state. It is a working prototype built 1:1 from Figma, with every interaction and animation in place. Build the production page from it: match its layout to Figma, and its motion to this prototype.

| Start here | |
| --- | --- |
| **See it** | [Live](https://mmtblack-mobile-handoff.vercel.app), as it should ship · [Inspect](https://mmtblack-mobile-handoff.vercel.app/inspect/), with the tuning panel and the intro timeline · [Hub](https://mmtblack-mobile-handoff.vercel.app/hub/), every interaction as a clip at real speed and 4× slower, with its values |
| **Every motion value** | [`src/spec/motion.ts`](src/spec/motion.ts), one plain file |
| **Every interaction, one by one** | [`docs/interactions.md`](docs/interactions.md): what triggers it, what moves, its values, reduced motion and the test that guards it |
| **Every string and number** | [`src/data/landing.ts`](src/data/landing.ts) (see [Data](#data) below) |
| **Design** | Figma file `9yGAbqFFdrKdx27VQxbxEP`, page "Claude Build" (nodes under [Scope](#scope)) |

## Links

| Link | What it is |
| --- | --- |
| https://mmtblack-mobile-handoff.vercel.app | **Live:** the page as it should ship. No tuning tools; every motion value comes from `src/spec/motion.ts`. |
| https://mmtblack-mobile-handoff.vercel.app/inspect/ | **Inspect:** the same page with the tuning panel (top right) and the intro timeline (bottom). You can scrub the intro, slow it down, or open any value. Changes stay in your own browser. |
| https://mmtblack-mobile-handoff.vercel.app/hub/ | **Hub:** every interaction as a clip at real speed and 4× slower, the intro as a timeline, and every motion value. Its values are read from `src/spec/motion.ts` when it's built, so they always match the code. |

Open them on a phone for the real feel. On a computer the page shows inside a preview phone. All three deploy from `main` on every push (Vercel project `mmtblack-mobile-handoff`, Node 22). Vercel runs the unit tests first, and a failing test stops the deploy. `npm run build:links` makes them into `dist/`, `dist/inspect/` and `dist/hub/` locally.

Useful additions to either link:

| Add | What it does |
| --- | --- |
| `?slow=4` | Plays the intro and every transition four times slower |
| `?load=0`, `?load=6000` | Simulates a load of that many ms (0 skips the skeleton) |
| `?w=440` | Preview phone width (360, 375, 390, 393, 402, 412, 430, 440) |
| `?bars=show` | Draws Figma's status and navigation bars on the preview phone |
| `?screen=full` | Fills the window, as on a phone |
| `?dials=0` | (Inspect) hides the panel and timeline; their values still apply |

## Run it

Needs Node 20 or newer (22 recommended). On a Mac you can also double-click **Start prototype.command**.

```sh
npm install
npm run proto        # http://localhost:5182, the inspect build
```

To open it on a phone on the same Wi-Fi, run `npm run proto -- --host` and open the Network address it prints.

| Command | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript |
| `npm test` | Unit tests (Vitest, ~1 s), then layout and behaviour tests (Playwright, ~1 min) |
| `npm run build:links` | Both links into `dist/` (live) and `dist/inspect/` |
| `npm run preview:single` | One self-contained `dist/preview.html` (every font and image inlined) |
| `npm run hub` | The hub on http://localhost:5187/hub/ |
| `npm run clips` | Remakes the hub's clips (`hub/public/clips`); needs ffmpeg. `npm run clips -- swipe` remakes one |

## Scope

In: the light theme of the Black member landing, for a Platinum member in the renewal state.

| Part | Figma node |
| --- | --- |
| The landing at 360 | 3003:34009 "Black Member Landing Screen" |
| Its scrolled state (app bar filled) | 3003:34451 |
| Light dates and flat gold rails | 3113:710 |
| Earnings and Savings | 3280:24047 |
| Benefits list, closed and open | 3282:32933, 3282:32502 |
| Benefit details cards and their carousel | 3064:5900 (copy and pictures), 3282:33359 (interaction) |
| Floating button | 3298:5553 (open 3259:20363, minimized 3259:20804) |
| Footer | 3326:3051 |

Out of scope: dark mode, the tier colour themes, the earlier gem loaders and the desktop landing. They live in the design repo, not here.

## How the code is organised

Every file below is production code unless marked **prototype-only**.

| Where | What |
| --- | --- |
| `src/spec/motion.ts` | Every motion value: the intro timeline, the loading rules and every interaction's timing, curve and distance |
| `src/data/landing.ts` | Every string and number on the page |
| `src/styles/global.css` | Colour, type and spacing tokens (Figma's variables), the fonts, shared classes |
| `src/layout.ts` | The grow-with-width rule (`fitFor`), the current zoom and the scroll container. Every script that measures the page goes through it |
| `src/App.tsx` | The screen: the page, the backdrop, the skeleton, the bars |
| `src/components/` | One component per section: `Brand`, `ProgressCard`, `Earnings`, `Benefits`, `BenefitDetails` (the carousel), `About`, `CompareTable`, `Footer`, `AppBar`, `FloatingButton`, `Skeleton`, `RollingNumber`, `SectionTitle`. `SystemBars` is **prototype-only** (the preview phone's status and navigation bars) |
| `src/motion/timeline.ts` | Plays the intro: a small clock and the cubic-bézier maths |
| `src/motion/Boot.tsx` | Loading: when the skeleton shows, its passes while loading, and the hand-over to the page |
| `src/motion/intro.ts` | The intro's clips as Motion values the components read (no re-render per frame) |
| `src/motion/skeleton.ts` | The skeleton bones' timing inside one pass |
| `src/motion/containerTransform.ts` | Benefit row → card: the in-between box, corners, cross-fade, pull to close, springs sampled into keyframes |
| `src/motion/carousel.ts` | The carousel: card positions, snap points, heights traded with the scroll, a flick's target |
| `src/motion/arrow.ts` | The floating button's arrow loop |
| `src/motion/tuning.tsx` | `useTuning()`: hands the spec's values to the components (`toMotion`, `toCss` turn a `Transition` into Motion or CSS) |
| `src/backdrop/` | The Liquid sheen backdrop: `sheen.ts` (the field maths), `SheenBackdrop.tsx` (the canvas) |
| `src/dev/` | **Prototype-only.** DialKit's tuning panel and timeline dock, for the inspect build. The live build never loads it |
| `public/` | Fonts, icons, the logo's still and loops, the benefit pictures, the About card backgrounds |
| `e2e/`, `src/**/*.test.ts` | Tests (see [Tests](#tests)) |
| `hub/` | The hub page (built with `vite.hub.config.ts`) and its clips. `scripts/record-clips.mjs` records them |
| `reference/` | Figma renders of the landing and its scrolled state, for comparing by eye, and the floating button's arrow |
| `scripts/` | How the assets were made from Figma exports and the logo render. You won't need these to build |

## Data

All content is in `src/data/landing.ts`, copied from Figma. Nothing in it is invented. In production most of it comes from the member's account, and the layout must hold for other values too.

| Field | What it is | In production |
| --- | --- | --- |
| `member.name`, `tierLabel`, `validity`, `tier` | The header | From the member's account |
| `goal.spendTarget`, `spendDone`, `bookingsTarget`, `bookingsDone`, `deadline`, `periodLabel` | The progress card | From the account. The headline, the amounts left (`spendLeft`, `bookingsLeft`) and the spend rail's width (46.8% here) are all computed from these |
| `headline` | The progress card's sentence, word by word. Gold runs are the amounts | Built from `goal`. Figma breaks the line after "booking" |
| `earnings` | The total and its period (`totalLabel`, on one line), and the two tiles (myCash, Savings) | From the account. The total is the tiles' sum |
| `benefits.items` | Eight benefits in Figma's order, each with `id`, `title`, `icon` and `details` (the card: picture, title, text, button). F&B also has `newTag`, the animated "new" beside its title | Likely from a CMS or config. A row gets a card by having `details`, and the "new" tag by having `newTag` |
| `benefits.shown` | 3: the rows always shown. The rest open with View more benefits | Fixed |
| `about`, `compare`, `compareRows` | Program copy and the tier table. `compare.yours` is the highlighted column (the member's tier) | Program copy. `yours` follows the member's tier |
| `floatingButton`, `footer`, `appBarTitle` | Fixed copy | Fixed |

Numbers use Indian formatting (`₹1,06,304`, `inr()`). The links (View Spend Details, the earnings tiles, See how the program works, the back arrow, the footer) have placeholder targets (`#…`). Their destinations aren't decided yet.

## Motion

Every value is in `src/spec/motion.ts`, and every interaction is written up in [`docs/interactions.md`](docs/interactions.md). The rules behind them:

- Entrances ease out (`cubic-bezier(0.23, 1, 0.32, 1)`), moves on screen ease in-out (`cubic-bezier(0.77, 0, 0.175, 1)`). Springs are Motion's (`visualDuration` + `bounce`, or `stiffness` / `damping` / `mass`).
- Only `transform`, `opacity`, `filter` and `clip-path` animate. A card or list that changes size is laid out once and revealed through a clip-path window while it moves, so nothing re-lays out per frame.
- Blur is 4 px or less and is removed when an entrance ends, so text stays crisp.
- **Reduced motion:** everything only fades, the backdrop holds still, the intro is skipped (the settled page shows at once), and scrolls jump. Each interaction's entry says exactly what it does.
- The prototype uses [Motion](https://motion.dev) for React (`motion/react`). Any library that can play a cubic-bézier tween and a spring with the same parameters gives the same result.

To see an animation's values live, open the inspect link, expand the panel, and play it. `?slow=4` slows everything.

## Layout

- **Built at 360, grows to 440.** The page is laid out at Figma's 360 and drawn larger on wider phones with CSS `zoom` (`zoom = min(width, 440) / 360`). Type, spacing, icons and radii grow together, so every phone shows Figma's composition and line breaks. At 320 it shrinks to 89%. Wider than 440 (foldables, tablets), it shows the 440 page in a centred column. The rule is `fitFor` in `src/layout.ts`.
- Use `zoom`, never `transform: scale`, because transforms break `position: sticky`.
- **Status bar:** on a real phone the page reads the status bar's height from `env(safe-area-inset-top)`, and the app bar sits under it. The app bar is transparent at the top and the page scrolls under it. Nothing `fixed` or `sticky` may sit at the very top edge: iOS 26 tints its status bar with such an element's colour (a test checks this).
- **Compare Tier Benefits** is a div table with ARIA roles, not a `<table>`, because sticky rows inside a `<tbody>` never let go. Its title pins 28 px under the app bar, then its header row, then the current category.
- **Fonts:** Lato 2.0 is self-hosted with metric overrides (`ascent-override` and others in `global.css`), so text sits where Figma puts it on every OS. Google Fonts' Lato has no SemiBold or Heavy, and without the overrides text sits 2 px high on Windows and Android.
- Type is in rem (Figma px / 16) with unitless line heights. Spacing is in px on Figma's 4 px grid.

## Performance

- The backdrop is a canvas: a 64 × 92 field drawn each frame and scaled up, about 6,000 pixels of maths a frame. It pauses when off screen, while a benefit card is open, and with reduced motion.
- No `backdrop-filter` or large blur over the moving backdrop. The one exception is the benefit card's scrim (Figma's 4 px blur). It comes up only once the card has landed, because a live full-screen blur costs about 6 times the compositor's work per frame while anything moves above it.
- Benefit pictures are fetched and decoded before the tap (`src/components/cardPictures.ts`): the first three rows' once the list is on screen, the rest as it opens and on a row's press.
- Springs for the card and the list are sampled into keyframes and handed to the browser (`element.animate`), so a busy main thread can't stall them.
- Safari runs page animations at 60 fps even on 120 Hz screens, so web transitions look a little less fluid than native ones.

## Accessibility

- Reduced motion is respected everywhere (see [Motion](#motion)).
- The benefit carousel is a modal dialog (`role="dialog"`, `aria-modal`). Focus moves into the card in focus and stays inside it. Okay, Got It, a scrim tap, Escape and a pull down close it (Figma has no close button), and focus returns to the row. The page behind is `inert` while it's open.
- View more benefits is a button with `aria-expanded` and `aria-controls`. The hidden rows are `inert` while closed.
- The floating button's tap moves focus to the Your Membership Benefits title.

## Prototype-only: don't port

- `src/dev/`: DialKit's tuning panel and timeline dock, and their helpers.
- The preview phone on a computer, `SystemBars` (the drawn status and navigation bars), and the URL additions (`?w=`, `?bars=`, `?screen=`, `?load=`, `?slow=`, `?dials=`).
- `__intro` and `__tuning` on `window`: dev-only handles for automated checks.
- The simulated load. In production the skeleton follows the real load, with the rules in `LOADING` (see [Loading: the skeleton](docs/interactions.md#1-loading-the-skeleton)).

## Deliberate: don't "fix" these

These differ from Figma, or look odd, on purpose:

- **The spend rail is 46.8% wide**: the real spend (93,696 of 2,00,000), not the width Figma draws.
- **The progress card has no background blur.** Figma has one, but a blur over the moving backdrop costs frames, so its glass is a touch lighter.
- **The backdrop is the animated Liquid sheen**, not Figma's still satin picture.
- **The Earnings and Savings total is ₹2,042**, the sum of the two tiles, where Figma 3280:24053 reads ₹2,613. Design chose this.
- **Copy is exactly Figma's**, including "Early Check-in & Late Check-out", "FAQ’s" and the short year in the headline's "16 Aug 27". Wording changes go through design.
- **Flight's "Used 2 times" tag is hidden**, as Figma hides it.
- **The skeleton shows for at least 4.9 s on every visit** (`LOADING.load` and `hold`), even on a fast load, so every member sees its passes. This was a design choice: change it only with design.
- **The floating button stops coming back** once the member has tapped a benefit row or the button itself, or after it has come back to the top twice.
- At 440, Chrome snaps zoomed lines to its layout grid, so far down the page boxes sit up to about 2 px off an exact 122%, under 0.1%.

## Tests

```sh
npm run typecheck
npm test
```

On a Mac, run `npx playwright install chromium` once first. GitHub runs everything on each pull request and push to `main` (`.github/workflows/tests.yml`).

- **Unit tests** (`src/**/*.test.ts`) cover:
  - the copy and numbers (a snapshot of every string)
  - grow-with-width
  - the intro timeline (every clip's timing, snapshotted), and the live clock matching DialKit's curves
  - the skeleton's passes
  - the carousel and row-to-card maths
  - the arrow loop
  - the backdrop's field
  - the motion spec's values
- **Layout and behaviour tests** (`e2e/`, Playwright) build the page as the live link does. They check:
  - every section where Figma puts it at 360, and zoomed at 320, 412, 440 and 800
  - Compare's sticky rows and the app bar on scroll
  - the skeleton and the intro
  - the numbers rolling up
  - View more benefits
  - every benefit card: open, swipe, close, drag and focus
  - the floating button
  - reduced motion throughout
- **Six reference screenshots** (`e2e/__screenshots__`) are compared only on GitHub's runner, because text renders slightly differently on other machines. After an approved visual change, run the Tests workflow by hand with "Update screenshots" ticked.

Snapshots guard the Figma copy and the tuned motion values. Update them (`npm run test:unit -- -u`) only when a change was meant: new copy from Figma, or new values from design.

## Licences

- Lato 2.0 (`public/fonts/lato-*.woff2`): SIL Open Font License 1.1.
- Roboto (`public/fonts/roboto-regular.woff2`, only the preview's status bar clock): Apache License 2.0.
- Motion and DialKit: MIT.
