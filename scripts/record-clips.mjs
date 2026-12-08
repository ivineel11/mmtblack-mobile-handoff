/**
 * Records the hub page's clips (hub/public/clips/*.mp4): one per interaction in docs/interactions.md, each at 1x and 4x slower.
 *
 *   npm run clips                 # every clip
 *   npm run clips -- app-bar      # only the clips whose id contains "app-bar"
 *
 * Needs ffmpeg with libx264 (macOS: `brew install ffmpeg`) and Playwright's Chromium (`npx playwright install chromium`).
 *
 * How: it builds the page as the live link does (VITE_DIALS=0, VITE_LOADING=page), serves it, opens it on a 360 x 800
 * phone at 2x, plays a short scripted scene and captures every frame Chrome draws (the DevTools screencast, ~60 fps).
 * ffmpeg turns the frames into an H.264 MP4 at 60 fps, cropped where a scene shows one part of the page. The 4x clips use
 * the page's own slow motion (?slow=4), and the scene's taps, drags and scrolls are four times slower too. A soft grey
 * dot shows where a finger touches; it's drawn by this script, not by the page.
 */
import { chromium } from '@playwright/test';
import { build, preview } from 'vite';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'hub/public/clips');
/** Each clip's size in px, so the hub can hold its space before it loads */
const SIZES = join(ROOT, 'hub/clips.json');
const PORT = 4191;
const SCALE = 2; // device pixels per CSS px
const only = process.argv[2];

// ── The finger dot and the scripted scroll, put into the page before it loads ─────────────────────────────────────────

function fingerScript({ clockRate }) {
  // For the Liquid sheen and the logo, which keep their own time: the 4x clip slows the page's clock instead
  if (clockRate !== 1) {
    const real = performance.now.bind(performance);
    const t0 = real();
    performance.now = () => t0 + (real() - t0) * clockRate;
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => raf(() => cb(performance.now()));
    document.addEventListener('play', (e) => (e.target.playbackRate = clockRate), true);
  }
  addEventListener('DOMContentLoaded', () => {
    const dot = document.createElement('div');
    dot.style.cssText =
      'position:fixed;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;pointer-events:none;' +
      'z-index:2147483647;background:rgba(40,32,20,.22);box-shadow:0 0 0 2px rgba(255,255,255,.85),0 2px 10px rgba(0,0,0,.18);' +
      'opacity:0;transition:opacity 120ms,scale 120ms;scale:1.15';
    document.body.append(dot);
    const at = (x, y) => (dot.style.translate = `${x}px ${y}px`);
    addEventListener('pointerdown', (e) => (at(e.clientX, e.clientY), (dot.style.opacity = '1'), (dot.style.scale = '1')), true);
    addEventListener('pointermove', (e) => at(e.clientX, e.clientY), true);
    addEventListener('pointerup', () => ((dot.style.opacity = '0'), (dot.style.scale = '1.15')), true);
    // A finger scroll: the page moves by `dy` over `ms` (eased in-out) while the dot drags up or down
    window.__scroll = (dy, ms, x = 300) =>
      new Promise((done) => {
        const el = document.querySelector('[data-page]').parentElement;
        const from = el.scrollTop;
        const travel = Math.max(-260, Math.min(260, dy));
        const y0 = dy > 0 ? 560 : 260;
        const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
        const start = performance.now();
        at(x, y0);
        dot.style.opacity = '1';
        dot.style.scale = '1';
        const step = () => {
          const t = Math.min(1, (performance.now() - start) / ms);
          el.scrollTop = from + dy * ease(t);
          at(x, y0 - travel * ease(t));
          if (t < 1) requestAnimationFrame(step);
          else ((dot.style.opacity = '0'), (dot.style.scale = '1.15'), setTimeout(done, 150));
        };
        requestAnimationFrame(step);
      });
  });
}

// ── Recording ────────────────────────────────────────────────────────────────────────────────────────────────────────

async function recorder(page, height = 800) {
  const cdp = await page.context().newCDPSession(page);
  let frames = [];
  let dir = '';
  let offsets = [];
  cdp.on('Page.screencastFrame', async (f) => {
    const n = frames.length;
    const file = join(dir, `f${String(n).padStart(5, '0')}.jpg`);
    writeFileSync(file, Buffer.from(f.data, 'base64'));
    frames.push({ file, t: f.metadata.timestamp });
    offsets.push(Date.now() / 1000 - f.metadata.timestamp);
    await cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  return {
    async start() {
      dir = mkdtempSync(join(tmpdir(), 'clip-'));
      frames = [];
      offsets = [];
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1, maxWidth: 360 * SCALE, maxHeight: height * SCALE });
    },
    async stop() {
      const end = Date.now() / 1000;
      await cdp.send('Page.stopScreencast');
      await new Promise((r) => setTimeout(r, 100));
      offsets.sort((a, b) => a - b);
      const offset = offsets[Math.floor(offsets.length / 2)] ?? 0;
      return { dir, frames: [...frames], end: end - offset };
    },
  };
}

/** Frames (each shown until the next one) → an H.264 MP4 at 60 fps, cropped to `crop` (CSS px) if given */
function encode({ dir, frames, end }, name, crop) {
  if (frames.length < 2) throw new Error(`${name}: only ${frames.length} frames`);
  let list = '';
  frames.forEach((f, i) => {
    const next = i + 1 < frames.length ? frames[i + 1].t : end;
    list += `file '${f.file}'\nduration ${Math.max(0.001, next - f.t).toFixed(4)}\n`;
  });
  list += `file '${frames.at(-1).file}'\n`;
  writeFileSync(join(dir, 'list.txt'), list);
  const even = (v) => Math.round((v * SCALE) / 2) * 2;
  const filters = [];
  if (crop) filters.push(`crop=${even(crop.width)}:${even(crop.height)}:${even(crop.x)}:${even(crop.y)}`);
  filters.push('fps=60', 'format=yuv420p');
  const out = join(OUT, `${name}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-vf', filters.join(','),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-tune', 'animation', '-movflags', '+faststart', '-an', out]);
  rmSync(dir, { recursive: true, force: true });
  const [w, h] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', out]).toString().trim().split(',').map(Number);
  const sizes = existsSync(SIZES) ? JSON.parse(readFileSync(SIZES, 'utf8')) : {};
  sizes[name] = [w, h];
  writeFileSync(SIZES, JSON.stringify(Object.fromEntries(Object.entries(sizes).sort()), null, 2) + '\n');
  return out;
}

/** A clip slowed `k` times by ffmpeg (each frame held k times longer), for things the page's slow motion can't slow */
function stretch(from, name, k) {
  const out = join(OUT, `${name}.mp4`);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(OUT, `${from}.mp4`), '-vf', `setpts=${k}*PTS,fps=60,format=yuv420p`,
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-tune', 'animation', '-movflags', '+faststart', '-an', out]);
  const sizes = JSON.parse(readFileSync(SIZES, 'utf8'));
  sizes[name] = sizes[from];
  writeFileSync(SIZES, JSON.stringify(Object.fromEntries(Object.entries(sizes).sort()), null, 2) + '\n');
  return out;
}

// ── Helpers the scenes use (`k` is the slow-motion factor: every wait and gesture is k times longer) ──────────────────

const helpers = (page, k) => {
  const wait = (ms) => page.waitForTimeout(ms * k);
  const center = async (selector) => {
    const b = await page.locator(selector).first().boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  const h = {
    wait,
    /** Wait for the page to enter, then for the intro to finish */
    ready: async () => {
      await page.locator('main[aria-busy="false"]').waitFor({ timeout: 60_000 });
      await page.waitForTimeout(3400 * k);
    },
    /** A tap: the finger lands, holds a moment and lifts */
    tap: async (selector, hold = 110) => {
      const [x, y] = Array.isArray(selector) ? selector : await center(selector);
      await page.mouse.move(x, y);
      await page.mouse.down();
      await wait(hold);
      await page.mouse.up();
    },
    /** A drag from [x, y] by [dx, dy] over `ms` */
    drag: async ([x, y], [dx, dy], ms, release = true) => {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await wait(60);
      const steps = Math.max(4, Math.round((ms * k) / 16));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const e = 1 - (1 - t) * (1 - t); // the finger slows a little as it goes
        await page.mouse.move(x + dx * e, y + dy * e);
        await page.waitForTimeout(16);
      }
      if (release) await page.mouse.up();
    },
    scroll: (dy, ms) => page.evaluate(([dy, ms]) => window.__scroll(dy, ms), [dy, ms * k]),
    /** Jump the page so `selector`'s top sits at `y` on screen */
    place: (selector, y) =>
      page.evaluate(([s, y]) => {
        const el = document.querySelector('[data-page]').parentElement;
        el.scrollTop += document.querySelector(s).getBoundingClientRect().top - y;
      }, [selector, y]),
    box: async (selector, pad = 0) => {
      const b = await page.locator(selector).first().boundingBox();
      return { x: b.x - pad, y: b.y - pad, width: b.width + 2 * pad, height: b.height + 2 * pad };
    },
  };
  return h;
};

// ── The scenes, in docs/interactions.md's order. `url` is added to the page's address; `setup` runs before recording,
//    `play` while recording; `crop` (CSS px) picks out one part of the screen; `height` makes the screen taller. `slowClock` slows the page's clock for
//    the 4x clip instead of ?slow=4, for things that keep their own time. One scene can make several clips. ────────────

const LIST = '#benefits-title + *';
const ROW = '[data-page] [data-benefit="fnb-spa"]';
const FAB = '[data-floating-button] button';

const scenes = [
  {
    // 1, plus the intro after it
    id: 'loading',
    url: '/?bars=show',
    recordFromLoad: true,
    play: async (h) => {
      await h.ready();
      await h.wait(1200); // a beat on the settled page before the clip loops
    },
  },
  {
    // 2, 3 and 12 come from one recording of the intro (no skeleton: ?load=0)
    id: 'intro',
    url: '/?bars=show&load=0',
    recordFromLoad: true,
    play: async (h) => {
      await h.ready();
      await h.wait(1200); // a beat on the settled page before the clip loops
    },
    clips: [
      { id: 'intro' },
      { id: 'numbers', crop: async (h) => h.box('section[aria-labelledby="progress-headline"]', 8) },
      { id: 'fab-entrance', crop: async () => ({ x: 0, y: 600, width: 360, height: 200 }) },
    ],
  },
  {
    // 17: the "new" tag plays once, from when the benefits list fades in (no skeleton: ?load=0)
    id: 'new-tag',
    // An animated picture keeps its own time (?slow=4 can't slow it), so its 4x clip is the 1x one slowed by ffmpeg
    stretch: true,
    // A taller screen, so F&B's row is on it as the list comes in (at 800 it is just below the fold)
    height: 1200,
    url: '/?bars=show&load=0',
    recordFromLoad: true,
    play: async (h) => {
      await h.ready();
      await h.wait(4400); // the tag's ~6 s play, then a beat on its filled pill
    },
    clips: [{ id: 'new-tag', crop: async (h) => h.box(`${LIST} [data-benefit="fnb-spa"]`, 8) }],
  },
  {
    id: 'sheen',
    slowClock: true,
    url: '/?bars=show&load=0',
    setup: async (h) => h.ready(),
    play: async (h) => h.wait(6000),
    clips: [{ id: 'sheen', crop: async () => ({ x: 0, y: 0, width: 360, height: 440 }) }],
  },
  {
    id: 'logo',
    slowClock: true,
    url: '/?bars=show&load=0',
    setup: async (h) => h.ready(),
    play: async (h) => h.wait(5000),
    clips: [{ id: 'logo', crop: async (h) => h.box('[data-brand-gem]', 28) }],
  },
  {
    id: 'app-bar',
    url: '/?bars=show&load=0',
    setup: async (h) => h.ready(),
    play: async (h) => {
      await h.wait(500);
      await h.scroll(320, 1400);
      await h.wait(700);
      await h.scroll(-320, 1400);
      await h.wait(700);
    },
  },
  {
    id: 'press',
    url: '/?bars=show&load=0',
    setup: async (h) => {
      await h.ready();
      await h.place('#earnings-title', 140);
      await h.wait(400);
    },
    play: async (h, page) => {
      await h.wait(400);
      const tiles = page.locator('#earnings-title + * a');
      for (const i of [0, 1]) {
        const b = await tiles.nth(i).boundingBox();
        await h.tap([b.x + b.width / 2, b.y + b.height / 2], 600);
        await h.wait(500);
      }
      await h.wait(300);
    },
  },
  {
    id: 'view-more',
    url: '/?bars=show&load=0',
    setup: async (h) => {
      await h.ready();
      await h.place(LIST, 162);
      await h.wait(400);
    },
    play: async (h) => {
      await h.wait(500);
      await h.tap('[aria-controls="more-benefits"]');
      await h.wait(1600);
      await h.tap('[aria-controls="more-benefits"]');
      await h.wait(1300);
    },
  },
  {
    id: 'card-open',
    url: '/?bars=show&load=0',
    setup: async (h) => {
      await h.ready();
      await h.place(LIST, 162);
      await h.wait(400);
    },
    play: async (h) => {
      await h.wait(500);
      await h.tap(ROW);
      await h.wait(1800);
    },
  },
  {
    id: 'swipe',
    url: '/?bars=show&load=0',
    setup: async (h) => {
      await h.ready();
      await h.place(LIST, 162);
      await h.wait(300);
      await h.tap(ROW);
      await h.wait(1800);
    },
    play: async (h) => {
      await h.wait(500);
      await h.drag([280, 420], [-190, 0], 260);
      await h.wait(1100);
      await h.drag([280, 420], [-190, 0], 260);
      await h.wait(1100);
      await h.drag([200, 420], [60, 0], 500); // a short, slow drag springs back
      await h.wait(1100);
      await h.tap([8, 420]); // a tap on the side card (the 17 px of it showing) brings it back
      await h.wait(1200);
    },
  },
  {
    id: 'close',
    url: '/?bars=show&load=0',
    setup: async (h) => {
      await h.ready();
      await h.place(LIST, 162);
      await h.wait(300);
      await h.tap(ROW);
      await h.wait(1800);
    },
    play: async (h) => {
      await h.wait(500);
      await h.tap('[role="dialog"] [data-active] button');
      await h.wait(1500);
      await h.tap(ROW);
      await h.wait(1700);
      await h.drag([180, 380], [0, 70], 500, true); // a short pull springs back
      await h.wait(1100);
      await h.drag([180, 380], [0, 190], 450, true); // a longer one closes
      await h.wait(1500);
    },
  },
  {
    id: 'fab-scroll',
    url: '/?bars=show&load=0',
    setup: async (h) => h.ready(),
    play: async (h) => {
      await h.wait(600);
      await h.scroll(300, 1100);
      await h.wait(1100);
      await h.scroll(-300, 1100);
      await h.wait(1500);
    },
  },
  {
    id: 'fab-tap',
    url: '/?bars=show&load=0',
    setup: async (h) => h.ready(),
    play: async (h) => {
      await h.wait(600);
      await h.tap(FAB);
      await h.wait(2200);
    },
  },
  {
    id: 'arrow',
    url: '/?bars=show&load=0',
    setup: async (h) => h.ready(),
    play: async (h) => h.wait(4800),
    clips: [{ id: 'arrow', crop: async (h) => h.box(FAB, 16) }],
  },
  {
    id: 'compare',
    url: '/?bars=show&load=0',
    setup: async (h) => {
      await h.ready();
      await h.place('#compare-title', 420);
      await h.wait(400);
    },
    play: async (h, page) => {
      await h.wait(400);
      const travel = await page.evaluate(() => document.querySelector('[role="table"]').getBoundingClientRect().height);
      await h.scroll(Math.round(travel), 6500);
      await h.wait(600);
    },
  },
];

// ── Run ──────────────────────────────────────────────────────────────────────────────────────────────────────────────

mkdirSync(OUT, { recursive: true });
const dist = mkdtempSync(join(tmpdir(), 'clips-dist-'));
process.env.VITE_DIALS = '0';
process.env.VITE_LOADING = 'page';
await build({ root: ROOT, logLevel: 'warn', build: { outDir: dist, emptyOutDir: true } });
const server = await preview({ root: ROOT, preview: { port: PORT, strictPort: true }, build: { outDir: dist } });
const browser = await chromium.launch({ args: ['--font-render-hinting=none', `--force-device-scale-factor=${SCALE}`] });

try {
  for (const scene of scenes) {
    const clips = scene.clips ?? [{ id: scene.id }];
    if (only && !clips.some((c) => c.id.includes(only))) continue;
    for (const k of scene.stretch ? [1] : [1, 4]) {
      const context = await browser.newContext({ viewport: { width: 360, height: scene.height ?? 800 }, deviceScaleFactor: SCALE });
      const page = await context.newPage();
      await page.addInitScript(fingerScript, { clockRate: scene.slowClock && k > 1 ? 1 / k : 1 });
      const h = helpers(page, k);
      const rec = await recorder(page, scene.height);
      const url = `http://localhost:${PORT}${scene.url}${!scene.slowClock && k > 1 ? `&slow=${k}` : ''}`;
      if (scene.recordFromLoad) {
        await page.goto('about:blank');
        await rec.start();
        await page.goto(url);
      } else {
        await page.goto(url);
        await page.evaluate(() => document.fonts.ready);
        await scene.setup?.(h, page);
        await rec.start();
      }
      await page.evaluate(() => document.fonts.ready);
      await scene.play(h, page);
      // Crops are measured on the settled page, before the recording stops
      const crops = await Promise.all(clips.map((c) => (c.crop ? c.crop(h) : null)));
      const taken = await rec.stop();
      if (process.env.CLIP_GAPS) {
        const t0 = taken.frames[0].t;
        const gaps = taken.frames.slice(1).map((f, i) => [f.t - taken.frames[i].t, taken.frames[i].t - t0]).filter(([g]) => g > 0.034);
        console.log('gaps over 34 ms (gap, at):', gaps.map(([g, at]) => `${(g * 1000).toFixed(0)}@${at.toFixed(2)}`).join(' '));
      }
      clips.forEach((c, i) => {
        const copy = mkdtempSync(join(tmpdir(), 'clip-copy-'));
        const frames = taken.frames.map((f, n) => {
          const file = join(copy, `f${String(n).padStart(5, '0')}.jpg`);
          execFileSync('cp', [f.file, file]);
          return { ...f, file };
        });
        const out = encode({ dir: copy, frames, end: taken.end }, `${c.id}-${k}x`, crops[i]);
        console.log(`${c.id}-${k}x`, `${frames.length} frames`, `${(taken.end - frames[0].t).toFixed(1)} s`, out.replace(ROOT + '/', ''));
      });
      rmSync(taken.dir, { recursive: true, force: true });
      await context.close();
    }
    if (scene.stretch) for (const c of clips) console.log(`${c.id}-4x`, 'from the 1x clip', stretch(`${c.id}-1x`, `${c.id}-4x`, 4).replace(ROOT + '/', ''));
  }
} finally {
  await browser.close();
  await server.close();
  rmSync(dist, { recursive: true, force: true });
}
