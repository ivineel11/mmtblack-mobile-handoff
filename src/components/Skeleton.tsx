import { useLayoutEffect, useRef, useState } from 'react';
import type { MotionValue } from 'motion/react';
import { useBoot } from '../motion/Boot';
import { useTuning } from '../motion/tuning';
import { BRAND_CLIP, BRAND_LINES, LOOP_CLIP, SECTIONS, SECTIONS_CLIP, SKELETON_OUT_CLIP, clipValue } from '../motion/intro';
import { boneOpacity, skeletonOn } from '../motion/skeleton';
import { useTheme } from '../theme';
import { useTier } from '../tier';
import { useFit } from '../layout';
import s_ from './Skeleton.module.css';

/**
 * The skeleton shown while the page loads (Vineel, 2026-12-06), in place of the gem loader. No Figma for it: it is the
 * first screen itself in grey, so it matches whatever the page is showing (light or dark, any tier, any phone width)
 * and nothing jumps when the page comes in. Elements on the page marked `data-bone` are measured where they will
 * land (their layout box, before the intro's rise moves them):
 *
 * - `text`: one rounded bar per line of text, as wide as the line, about 80% of the type's height
 * - `box`: the element's own box and corners (`data-bone-radius` overrides them): the gem, the period chip, the
 *   rails, the earnings tiles
 * - `card`: the card itself as a soft panel in its own surface colour, its bones drawn on it
 *
 * The bones are the empty rail's colour (`--track`, a few percent of ink in each theme and tier theme), the panels the
 * card surface's (`--surface`) at Skeleton · Card panel %, so the skeleton adds no colour of its own. Each bone's
 * opacity follows the Skeleton · Loop clip (motion/skeleton.ts): in one by one in reading order, hold, out together,
 * again. Then the hand-off (Skeleton · Hand-off): by default each bone fades out exactly as its own content fades in
 * (the brand's bones with their brand line, a card's with its section), so the cascade that brings the page in takes
 * the skeleton away with it and the screen is never empty; or the whole skeleton fades out at once with the Skeleton ·
 * Fade out clip. It sits under the content, which is transparent until then, and draws nothing once it has gone.
 */

type Kind = 'text' | 'box' | 'card';
/** Which item of the intro's cascade brings in a bone's content: a brand line, or a section (data-entry) */
type Entry = { clip: typeof BRAND_CLIP | typeof SECTIONS_CLIP; i: number };
type Bone = { kind: Kind; x: number; y: number; w: number; h: number; r: string; entry?: Entry };

/** Layout position of el inside root (the zoomed page), in the page's own px: offsets ignore the intro's transforms */
function offsetIn(el: HTMLElement, root: HTMLElement) {
  let x = 0;
  let y = 0;
  let n: HTMLElement | null = el;
  while (n && n !== root) {
    x += n.offsetLeft;
    y += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  return n === root ? { x, y } : null;
}

/** One bar per line of el's text: the line boxes, relative to el, in the page's px */
function textLines(el: HTMLElement): Omit<Bone, 'kind' | 'r'>[] {
  const box = el.getBoundingClientRect();
  // The page's zoom (and nothing else: the rise and the blur only move and soften it)
  const k = el.offsetWidth > 0 ? box.width / el.offsetWidth : 1;
  if (!k) return [];
  // The glyphs only (not the boxes of the spans around them), and only where they show in el's own box: a rolling
  // number's 0-9 strips run above and below its line (its hidden ghost digits hold the line's width), and its
  // screen-reader copy is a 1 px clip
  const rects: DOMRect[] = [];
  const range = document.createRange();
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    if (!node.textContent?.trim()) continue;
    range.selectNodeContents(node);
    for (const r of range.getClientRects()) {
      const mid = (r.top + r.bottom) / 2;
      if (r.width >= 2 && r.height >= 1 && mid > box.top && mid < box.bottom) rects.push(r);
    }
  }
  const lines: { top: number; bottom: number; left: number; right: number }[] = [];
  for (const r of rects) {
    const mid = (r.top + r.bottom) / 2;
    const line = lines.find((l) => mid > l.top && mid < l.bottom);
    if (line) {
      line.left = Math.min(line.left, r.left);
      line.right = Math.max(line.right, r.right);
      line.top = Math.min(line.top, r.top);
      line.bottom = Math.max(line.bottom, r.bottom);
    } else lines.push({ top: r.top, bottom: r.bottom, left: r.left, right: r.right });
  }
  return lines.map((l) => {
    const lineH = (l.bottom - l.top) / k;
    // Line boxes are about 1.2 × the type: the bar is 80% of the type's height, on whole even px
    const h = Math.max(8, Math.round((lineH / 1.2) * 0.4) * 2);
    return { x: (l.left - box.left) / k, y: (l.top - box.top) / k + (lineH - h) / 2, w: (l.right - l.left) / k, h };
  });
}

/** The bones on the first screen (the page is locked while the skeleton shows, so nothing below it is ever seen) */
function measure(page: HTMLElement, screen: HTMLElement): Bone[] {
  const k = page.offsetWidth ? page.getBoundingClientRect().width / page.offsetWidth : 1;
  const fold = screen.clientHeight / (k || 1);
  const bones: Bone[] = [];
  let brandLine = 0;
  for (const el of page.querySelectorAll<HTMLElement>('[data-bone]')) {
    const kind = el.dataset.bone as Kind;
    // The brand's bones are its lines in order (the gem, the name, the tier, the validity; dark has no name), each
    // section's bones belong to the section
    const section = el.closest<HTMLElement>('[data-entry]')?.dataset.entry;
    const entry: Entry | undefined = el.closest('header')
      ? { clip: BRAND_CLIP, i: Math.min(brandLine++, BRAND_LINES.length - 1) }
      : section && SECTIONS.includes(section as (typeof SECTIONS)[number])
        ? { clip: SECTIONS_CLIP, i: SECTIONS.indexOf(section as (typeof SECTIONS)[number]) }
        : undefined;
    const at = offsetIn(el, page);
    if (!at || !el.offsetWidth || !el.offsetHeight || at.y >= fold) continue;
    if (kind === 'text') {
      for (const l of textLines(el)) bones.push({ kind, x: at.x + l.x, y: at.y + l.y, w: l.w, h: l.h, r: `${l.h / 2}px`, entry });
    } else {
      const r = el.dataset.boneRadius ? `${el.dataset.boneRadius}px` : getComputedStyle(el).borderRadius;
      bones.push({ kind, x: at.x, y: at.y, w: el.offsetWidth, h: el.offsetHeight, r, entry });
    }
  }
  // Reading order: top to bottom, and left to right along a row (within 4 px counts as one row)
  return bones.sort((a, b) => (Math.abs(a.y - b.y) < 4 ? a.x - b.x : a.y - b.y));
}

const round = (n: number) => Math.round(n * 100) / 100;

export function Skeleton() {
  const { phase, loopPeriod } = useBoot();
  const { skeleton: t } = useTuning();
  const theme = useTheme();
  const tier = useTier();
  const fit = useFit();
  const layer = useRef<HTMLDivElement>(null);
  const [bones, setBones] = useState<Bone[]>([]);

  // Measure the page under it, again whenever its layout changes (a theme, the phone's size, the fonts arriving)
  useLayoutEffect(() => {
    const page = layer.current?.parentElement;
    const main = page?.querySelector('main');
    const screen = page?.parentElement;
    if (!page || !main || !screen) return;
    let cancelled = false;
    const update = () => {
      if (cancelled) return;
      const next = measure(page, screen);
      setBones((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    };
    update();
    document.fonts.ready.then(update);
    const ro = new ResizeObserver(update);
    ro.observe(main);
    ro.observe(screen);
    return () => {
      cancelled = true;
      ro.disconnect();
    };
  }, [theme, tier, fit.layoutWidth]);

  // Each bone's opacity at the playhead, written straight to the bones (no React render per frame): its place in the
  // cascade, times the hand-off. Redrawn once a frame whatever moved (the loop, the fade, the page's cascade).
  const live = useRef({ t, loopPeriod, bones });
  live.current = { t, loopPeriod, bones };
  useLayoutEffect(() => {
    const el = layer.current;
    if (!el) return;
    const loop = clipValue(LOOP_CLIP, 'loop');
    const out = clipValue(SKELETON_OUT_CLIP, 'opacity');
    const content = (e: Entry) => clipValue(e.clip, 'opacity', e.i);
    const entries = [...BRAND_LINES.map((_, i) => ({ clip: BRAND_CLIP, i })), ...SECTIONS.map((_, i) => ({ clip: SECTIONS_CLIP, i }))] as Entry[];
    let raf = 0;
    const draw = () => {
      raf = 0;
      const { t: tn, loopPeriod: period, bones: list } = live.current;
      const nodes = el.children;
      const v = loop.get();
      const on = skeletonOn.get();
      const together = tn.handoff === 'together';
      let any = false;
      for (let i = 0; i < nodes.length; i++) {
        const b = list[i];
        const gone = together || !b?.entry ? out.get() : 1 - content(b.entry).get();
        const o = round(on * boneOpacity(v, i, nodes.length, period, tn) * gone);
        (nodes[i] as HTMLElement).style.opacity = String(o);
        any ||= o > 0;
      }
      el.style.visibility = any ? 'visible' : 'hidden';
    };
    const schedule = () => void (raf ||= requestAnimationFrame(draw));
    draw();
    const values: MotionValue<number>[] = [loop, out, skeletonOn, ...entries.map(content)];
    const offs = values.map((mv) => mv.on('change', schedule));
    return () => {
      cancelAnimationFrame(raf);
      offs.forEach((off) => off());
    };
  }, [bones, t, loopPeriod]);

  return (
    <>
      <div ref={layer} className={s_.skeleton} style={{ ['--panel' as string]: `${t.panel}%` }} aria-hidden="true" data-skeleton="">
        {bones.map((b, i) => (
          <span key={i} className={b.kind === 'card' ? s_.panel : s_.bone} style={{ left: b.x, top: b.y, width: b.w, height: b.h, borderRadius: b.r, opacity: 0 }} />
        ))}
      </div>
      {phase === 'loading' ? (
        <span role="status" className="srOnly">
          Loading your MMTBLACK membership
        </span>
      ) : null}
    </>
  );
}
