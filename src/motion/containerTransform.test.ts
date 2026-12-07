import { describe, expect, it } from 'vitest';
import { cubicBezier, spring } from 'motion';
import {
  dragCloses,
  draggedRect,
  morphFrame,
  placeCard,
  revealClip,
  revealFrame,
  revealTransform,
  rubberBand,
  sampleAt,
  sampleTransition,
  shadowOpacity,
  surfacePlace,
  type BezierFactory,
  type Morph,
  type SpringFactory,
} from './containerTransform';

// The F&B and Spa row (Figma 3054:648, the middle of the list: square corners) and its card (3054:5493 in 3054:2159)
const row = { x: 16, y: 259, w: 328, h: 66 };
const card = { x: 16, y: 114, w: 328, h: 572 };
const m: Morph = { from: row, to: card, fromRadius: [0, 0, 0, 0], toRadius: 24, rowWidth: 328, cardWidth: 328 };
const fades = { rowOut: 0.25, cardFrom: 0.1, cardTo: 0.5, zoom: 1.06 };

describe('row → card', () => {
  it('rests on the card where Figma puts it: 328 × 572, centred in 360 × 800', () => {
    expect(placeCard({ w: 328, h: 572 }, { w: 360, h: 800 }, { x: 16, w: 328 }, { top: 56, bottom: 40 })).toEqual(card);
  });

  it('starts exactly on the row and ends exactly on the card', () => {
    const start = morphFrame(0, m, fades);
    expect(start.rect).toEqual(row);
    expect(start.radius).toEqual([0, 0, 0, 0]);
    expect(start.rowOpacity).toBe(1);
    expect(start.cardOpacity).toBe(0);
    expect(start.lift).toBe(0);
    const end = morphFrame(1, m, fades);
    expect(end.rect).toEqual(card);
    expect(end.radius).toEqual([24, 24, 24, 24]);
    expect(end.rowOpacity).toBe(0);
    expect(end.cardOpacity).toBe(1);
    expect(end.pictureScale).toBe(1);
  });

  it('cross-fades: the row is gone by Row out by, the card in over Card in from → by', () => {
    expect(morphFrame(0.25, m, fades).rowOpacity).toBe(0);
    expect(morphFrame(0.1, m, fades).cardOpacity).toBe(0);
    expect(morphFrame(0.3, m, fades).cardOpacity).toBeCloseTo(0.5);
    expect(morphFrame(0.5, m, fades).cardOpacity).toBe(1);
  });

  it('keeps both faces at their own size (the row and the card are equally wide)', () => {
    for (const p of [0, 0.3, 0.7, 1]) {
      const f = morphFrame(p, m, fades);
      expect(f.rowScale).toBe(1);
      expect(f.cardScale).toBe(1);
    }
  });

  it('rounds the first row’s top corners and the card’s all round', () => {
    const first = morphFrame(0.5, { ...m, fromRadius: [16, 16, 0, 0] }, fades);
    expect(first.radius).toEqual([20, 20, 12, 12]);
  });

  it('carries on a touch past the card with a bouncy spring, without fading past it', () => {
    const over = morphFrame(1.02, m, fades);
    expect(over.rect.h).toBeGreaterThan(card.h);
    expect(over.cardOpacity).toBe(1);
    expect(over.radius).toEqual([24, 24, 24, 24]);
  });

  it('settles the picture from Picture zoom to its own size', () => {
    expect(morphFrame(0, m, fades).pictureScale).toBe(1.06);
    expect(morphFrame(0.5, m, fades).pictureScale).toBeCloseTo(1.03);
  });
});

describe('where the card rests', () => {
  it('stays clear of the status bar and home indicator, scaling down on a screen too short for it', () => {
    const r = placeCard({ w: 328, h: 572 }, { w: 360, h: 560 }, { x: 16, w: 328 }, { top: 56, bottom: 40 });
    expect(r.y).toBe(56);
    expect(r.y + r.h).toBeCloseTo(560 - 40);
    expect(r.w / r.h).toBeCloseTo(328 / 572);
    expect(r.x + r.w / 2).toBeCloseTo(180, 0); // still centred on the list (on a whole px)
  });
});

describe('pull down to close', () => {
  it('follows the finger down and shrinks a little around its centre', () => {
    const { rect, scale } = draggedRect(card, 120, 0.08, 240);
    expect(scale).toBeCloseTo(0.96);
    expect(rect.x + rect.w / 2).toBeCloseTo(card.x + card.w / 2);
    expect(rect.y + rect.h / 2).toBeCloseTo(card.y + card.h / 2 + 120);
  });

  it('only gives a little going up, more slowly the further it goes', () => {
    expect(rubberBand(40)).toBe(40);
    const a = rubberBand(-40);
    const b = rubberBand(-160);
    expect(a).toBeLessThan(0);
    expect(a).toBeGreaterThan(-40);
    expect(b - a).toBeGreaterThan(-120); // 120 px more pull, much less than 120 px more travel
    expect(rubberBand(-10_000)).toBeGreaterThan(-160);
    expect(draggedRect(card, -100, 0.08, 240).scale).toBe(1);
  });

  it('closes past Close after px or on a quick flick down, otherwise springs back (or on a flick back up)', () => {
    expect(dragCloses(96, 0, 96, 600)).toBe(true);
    expect(dragCloses(40, 0, 96, 600)).toBe(false);
    expect(dragCloses(30, 900, 96, 600)).toBe(true);
    expect(dragCloses(-30, 900, 96, 600)).toBe(false);
    expect(dragCloses(120, -300, 96, 600)).toBe(true);
    expect(dragCloses(120, -900, 96, 600)).toBe(false);
  });
});

// Drawn once, revealed through a window (2026-11-29): the card at its own size, moved and scaled, with a clip-path window
describe('the window over the card', () => {
  const size = { w: 328, h: 572 };
  const EXTRA = 120;

  it('starts as the row: the card’s top on the row’s top, the window as tall as the row, its corners the row’s', () => {
    const f = morphFrame(0, { ...m, fromRadius: [16, 16, 0, 0] }, fades);
    const r = revealFrame(f.rect, f.radius, size, EXTRA);
    expect([r.x, r.y, r.scale]).toEqual([16, 259, 1]);
    expect(r.bottom).toBe(572 + EXTRA - 66);
    expect(r.radius).toEqual([16, 16, 0, 0]);
  });

  it('ends as the card: the whole card shows, rounded 24, with the white under it hidden', () => {
    const f = morphFrame(1, m, fades);
    const r = revealFrame(f.rect, f.radius, size, EXTRA);
    expect([r.x, r.y, r.scale, r.bottom]).toEqual([16, 114, 1, EXTRA]);
    expect(revealClip(r)).toBe('inset(0px 0px 120px 0px round 24px 24px 24px 24px)');
    expect(revealTransform(r)).toBe('translate(16px, 114px) scale(1)');
  });

  it('shows the same box the surface used to be at every point', () => {
    for (const p of [0.1, 0.35, 0.6, 0.9]) {
      const f = morphFrame(p, m, fades);
      const r = revealFrame(f.rect, f.radius, size, EXTRA);
      expect(r.y).toBeCloseTo(f.rect.y);
      expect(size.h + EXTRA - r.bottom).toBeCloseTo(f.rect.h); // the window's height
    }
  });

  it('lets a bouncy spring carry the window a little past the card, into the white under it', () => {
    const f = morphFrame(1.02, m, fades);
    const r = revealFrame(f.rect, f.radius, size, EXTRA);
    expect(r.bottom).toBeLessThan(EXTRA);
    expect(r.bottom).toBeGreaterThan(0);
  });

  it('scales the card down whole on a screen too short for it, its corners still 24 in the card’s own px', () => {
    const short = { x: 32.4, y: 56, w: 295.2, h: 514.8 }; // 90%
    const r = revealFrame(short, [21.6, 21.6, 21.6, 21.6], size, EXTRA);
    expect(r.scale).toBeCloseTo(0.9);
    expect(r.bottom).toBeCloseTo(EXTRA);
    r.radius.forEach((v) => expect(v).toBeCloseTo(24));
  });

  // The carousel's cards (Figma 3282:33359) are 294 wide and their rows 328: the surface holds the row's face at its
  // width and the card's 17 in from it, and the window's sides come in from the row's to the card's
  describe('into a card narrower than its row', () => {
    const narrow: Morph = { from: row, to: { x: 33, y: 114, w: 294, h: 572 }, fromRadius: [0, 0, 0, 0], toRadius: 24, rowWidth: 328, cardWidth: 294 };
    const surface = { w: 328, h: 572 };
    const at = (p: number) => {
      const f = morphFrame(p, narrow, fades);
      return revealFrame(f.rect, f.radius, surface, EXTRA, surfacePlace(p, narrow, 17));
    };

    it('starts as the row, the window the row’s whole width', () => {
      const r = at(0);
      expect([r.x, r.y, r.scale, r.left, r.right]).toEqual([16, 259, 1, 0, 0]);
      expect(r.bottom).toBe(572 + EXTRA - 66);
    });

    it('ends as the card, the window 17 in on either side, with no stretch on the way', () => {
      const r = at(1);
      expect([r.x, r.y, r.scale, r.left, r.right, r.bottom]).toEqual([16, 114, 1, 17, 17, EXTRA]);
      expect(revealClip(r)).toBe('inset(0px 17px 120px 17px round 24px 24px 24px 24px)');
      for (const p of [0.2, 0.5, 0.8]) {
        const m = at(p);
        expect(m.scale).toBe(1);
        expect(m.left).toBeCloseTo(17 * p);
        expect(328 - m.left - m.right).toBeCloseTo(328 - 34 * p); // the window's width
      }
    });

    it('starts on the row as it looks while pressed, and ends at the card’s own size', () => {
      const pressed = { ...narrow, from: { x: 20.92, y: 260, w: 318.16, h: 64.02 } }; // 97%
      const start = surfacePlace(0, pressed, 17);
      expect(start.x).toBe(20.92);
      expect(start.scale).toBeCloseTo(0.97);
      expect(surfacePlace(1, pressed, 17)).toEqual({ x: 16, scale: 1 });
    });

    it('lands the first and last cards against the margins (no offset, or 34)', () => {
      expect(surfacePlace(1, { ...narrow, to: { x: 16, y: 114, w: 294, h: 572 } }, 0).x).toBe(16);
      expect(surfacePlace(1, { ...narrow, to: { x: 50, y: 114, w: 294, h: 572 } }, 34).x).toBe(16);
    });
  });

  it('brings the shadow up only as the card settles', () => {
    expect(shadowOpacity(0)).toBe(0);
    expect(shadowOpacity(0.8)).toBe(0);
    expect(shadowOpacity(0.925)).toBeCloseTo(0.5);
    expect(shadowOpacity(1)).toBe(1);
  });
});

describe('a spring as keyframes the browser plays', () => {
  const o = { spring: spring as unknown as SpringFactory, bezier: cubicBezier as unknown as BezierFactory };
  const open = { type: 'spring' as const, visualDuration: 0.3, bounce: 0.2 };

  it('starts where it is and lands exactly where it is going, a frame every 1/120 s', () => {
    const { values, step } = sampleTransition(open, 0, 1, o);
    expect(step).toBeCloseTo(1000 / 120);
    expect(values[0]).toBe(0);
    expect(values[values.length - 1]).toBe(1);
    expect(Math.max(...values)).toBeGreaterThan(1); // bounce 0.2 carries it a touch past
  });

  it('never goes past with no bounce', () => {
    const { values } = sampleTransition({ type: 'spring', visualDuration: 0.4, bounce: 0 }, 0, 1, o);
    expect(Math.max(...values)).toBeLessThanOrEqual(1);
    values.slice(1).forEach((v, i) => expect(v).toBeGreaterThanOrEqual(values[i] - 1e-9));
  });

  it('stops once settled, landing on the target, so the page is not held for an invisible tail', () => {
    // A short move (40 px): within 0.3 px it lands, well before Motion's own end
    const slow = { type: 'spring' as const, visualDuration: 0.4, bounce: 0 };
    const all = sampleTransition(slow, 0, 1, o).values;
    const early = sampleTransition(slow, 0, 1, { ...o, settled: (x, v) => Math.abs(1 - x) * 40 < 0.3 && Math.abs(v) * 40 < 6 }).values;
    expect(early.length).toBeLessThan(all.length);
    expect(early[early.length - 1]).toBe(1);
  });

  it('turns round with the speed it had (a close mid-way), with a physics spring', () => {
    // Motion starts a time-defined spring (Time: duration and bounce) from rest whatever the speed, as the JS-driven
    // spring did before; a physics spring (Physics: stiffness, damping, mass) carries the speed on
    const { values } = sampleTransition({ type: 'spring', stiffness: 300, damping: 30, mass: 1 }, 0.6, 0, { ...o, velocity: 3 });
    expect(values[1]).toBeGreaterThan(0.6); // still moving towards open for a moment
    expect(values[values.length - 1]).toBe(0);
  });

  it('plays an easing curve evenly over its duration', () => {
    const { values } = sampleTransition({ type: 'easing', duration: 0.2, ease: [0.23, 1, 0.32, 1] }, 0, 1, o);
    expect(values.length).toBe(25); // 0.2 s at 120 a second, and the start
    expect(values[values.length - 1]).toBe(1);
    expect(values[12]).toBeGreaterThan(0.5); // ease out: most of the way by half time
  });

  it('reads where the keyframes are at a time, and how fast they move', () => {
    const values = [0, 0.1, 0.3, 0.6, 1];
    const at = sampleAt(values, 10, 15);
    expect(at.value).toBeCloseTo(0.2);
    expect(at.velocity).toBeCloseTo(20); // 0.2 in 10 ms
    expect(sampleAt(values, 10, 100)).toEqual({ value: 1, velocity: 0 });
  });
});
