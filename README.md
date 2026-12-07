# MMTBLACK mobile landing — hand-off build v1.0

The MMTBLACK member landing for phones, light theme: a Platinum member in the renewal state. It is a working prototype built 1:1 from Figma, with every interaction and animation in place, for the tech team to implement from.

> This README is a short starting point. The full developer guide (file map, data contract, what is prototype-only) and the interaction spec (every animation, with its values, Figma node and test) follow in this repo.

## In scope

- **Figma:** file `9yGAbqFFdrKdx27VQxbxEP` ("MakeMyTrip-Interactions"), page "Claude Build". The landing is node 3003:34009 (360 wide) and its scrolled state is 3003:34451. The benefits list, the benefit cards and their carousel are in section 3282:33359, and the floating button is in section 3298:5553.
- **What's built:**
  - the skeleton loader and the intro, with the light beam logo
  - the app bar filling in on scroll
  - Spend details, with the numbers rolling up
  - Earnings and Savings
  - the benefits list with View more benefits
  - the benefit details carousel
  - About MMTBLACK
  - Compare Tier Benefits, with its sticky header rows
  - the footer
  - the floating button
  - the Liquid sheen backdrop
- **Phone widths:** the page is laid out at 360 and scales up with the phone's width to 440 (122%), using CSS `zoom` (`src/layout.ts`).

Not in this build: dark mode, the tier colour themes, the earlier gem loaders, and the desktop landing.

## Links

| Link | What it is |
| --- | --- |
| https://mmtblack-mobile-handoff.vercel.app | **Live:** the page as it should ship. No tuning tools; every motion value from `src/spec/motion.ts`. |
| https://mmtblack-mobile-handoff.vercel.app/inspect/ | **Inspect:** the same page with the tuning panel (top right) and the intro timeline (bottom). Scrub the intro, slow it down, or open any value. Changes stay in your browser only. |

Open them on a phone for the real feel. On a computer the page shows inside a preview phone. Both links deploy from `main` on every push (Vercel project `mmtblack-mobile-handoff`, Node 22). Vercel runs the unit tests first, and a failing test stops the deploy. `npm run build:links` makes both into `dist/` locally.

## Run it

Needs Node 20 or newer (22 recommended).

```sh
npm install
npm run proto        # http://localhost:5182
```

On a computer the page shows inside a preview phone, with the tuning panel (top right) and the intro timeline (bottom). Both start minimized. They start from `src/spec/motion.ts` and are only for inspecting and tuning. A production build made with `VITE_DIALS=0` leaves them, and DialKit, out. To open the page on a phone on the same Wi-Fi, run `npm run proto -- --host` and open the Network address it prints.

| URL | What it does |
| --- | --- |
| `/?w=440` | Preview phone width (360, 375, 390, 393, 402, 412, 430, 440) |
| `/?bars=show` | Draw Figma's status and navigation bars |
| `/?screen=full` | Fill the window as a phone does |
| `/?load=0`, `/?load=6000` | Simulated load time in ms (0 skips the skeleton) |
| `/?slow=4` | Play the intro four times slower |
| `/?dials=0` | Hide the tuning panel and timeline (their values still apply) |

## Tests

```sh
npm run typecheck
npm test             # unit tests (Vitest, ~1 s), then layout and behaviour tests (Playwright, ~1 min)
```

On a Mac, run `npx playwright install chromium` once first. The Playwright tests build the page as the live site would be built (`VITE_DIALS=0`, `VITE_LOADING=page`). The six reference screenshots in `e2e/__screenshots__` are only compared on GitHub's runner, because text renders slightly differently on other machines. `.github/workflows/tests.yml` runs everything on each pull request and each push to `main`. To remake the screenshots after an approved visual change, run that workflow by hand with "Update screenshots" ticked.

## Stack

Vite 8, React 19, TypeScript (strict), Motion 14.9, CSS Modules. DialKit 2.0.2 (the tuning panel and timeline) is only in the inspect build.

- **Every motion value:** `src/spec/motion.ts`. This one plain file holds the intro timeline, the loading rules and every interaction's timing, curve and distance, with a comment on each.
- **Copy and numbers:** `src/data/landing.ts`
- **Colour tokens:** `src/styles/global.css`
- **Playing the intro:** `src/motion/timeline.ts` (the clock and the curves), `src/motion/Boot.tsx` (loading, the skeleton's passes, the hand-over to the page)
- **Prototype-only tooling:** `src/dev/` (the DialKit panel, the timeline dock and their helpers). The live build (`VITE_DIALS=0`) never loads it.

Lato 2.0 is self-hosted under the SIL Open Font License, with metric overrides in `global.css`.
