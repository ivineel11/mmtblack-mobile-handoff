import { describe, expect, it } from 'vitest';
import { CAROUSEL, cardFrame, edgeBand, geometry, nearest, position, project, shortness, sideDelay, swipeTarget } from './carousel';

// Figma 3282:33359 "Benefit Details Interaction": six cards, one frame per card in focus (360 × 800, the row at 114)
const g = geometry(6, 360);
/** Where card `i` sits on screen with the track scrolled to `s` */
const x = (i: number, s: number) => g.left[i] - s;

describe('the row of cards', () => {
  it('is Figma’s: 294 wide, 16 apart, 16 from the edges', () => {
    expect(g.card).toBe(294);
    expect(g.left).toEqual([16, 326, 636, 946, 1256, 1566]);
  });

  it('centres a card in focus with 17 of each neighbour showing (frames 2 to 5)', () => {
    for (const i of [1, 2, 3, 4]) {
      expect(x(i, g.snaps[i])).toBe(33);
      expect(x(i - 1, g.snaps[i]) + g.card).toBe(17);
      expect(x(i + 1, g.snaps[i])).toBe(343);
    }
  });

  it('keeps the first card against the left margin and the last against the right (frames 1 and 6)', () => {
    expect(g.snaps[0]).toBe(0);
    expect(x(0, g.snaps[0])).toBe(16);
    expect(x(1, g.snaps[0])).toBe(326);
    expect(g.snaps[5]).toBe(g.max);
    expect(x(5, g.snaps[5])).toBe(50);
    expect(x(4, g.snaps[5])).toBe(-260);
  });

  it('grows with a wider layout, keeping the 33 px either side', () => {
    const wide = geometry(6, 440);
    expect(wide.card).toBe(374);
    expect(wide.left[2] - wide.snaps[2]).toBe(33);
  });
});

describe('heights follow the scroll', () => {
  it('reads the scroll as a position along the cards, by their snap points', () => {
    expect(position(g.snaps[2], g.snaps)).toBe(2);
    expect(position((g.snaps[2] + g.snaps[3]) / 2, g.snaps)).toBeCloseTo(2.5);
    expect(position(-40, g.snaps)).toBe(0);
    expect(position(g.max + 40, g.snaps)).toBe(5);
    // The end gaps are shorter (293 rather than 310), so the first and last cards trade height over them
    expect(position(g.snaps[0] + (g.snaps[1] - g.snaps[0]) / 2, g.snaps)).toBeCloseTo(0.5);
  });

  it('makes the card in focus tall and the rest short, trading height as the track moves', () => {
    expect(shortness(2, 2)).toBe(0);
    expect(shortness(2, 3)).toBe(1);
    expect(shortness(2, 5)).toBe(1);
    expect(shortness(2.25, 2)).toBeCloseTo(0.25);
    expect(shortness(2.25, 3)).toBeCloseTo(0.75);
  });

  it('shortens a card to Figma’s 472, 50 in at the top and bottom, its centre line kept', () => {
    const picture = { frameW: 270, frameH: 364, w: 304, h: 364 };
    expect(cardFrame(0, picture).inset).toBe(0);
    expect(cardFrame(1, picture).inset).toBe(50);
    expect(CAROUSEL.height - 2 * cardFrame(1, picture).inset).toBe(472);
    expect(cardFrame(0.5, picture).inset).toBe(25);
  });

  it('re-fits the picture as Figma’s Fill does: by height in focus, by width once short (88.8%)', () => {
    for (const h of [344, 364, 390]) {
      const picture = { frameW: 270, frameH: h, w: 304, h };
      expect(cardFrame(0, picture).picture).toBe(1);
      expect(cardFrame(1, picture).picture).toBeCloseTo(270 / 304);
      // On the way it first follows the frame's height, then holds at the width's
      expect(cardFrame(0.2, picture).picture).toBeCloseTo((h - 20) / h);
      expect(cardFrame(0.9, picture).picture).toBeCloseTo(270 / 304);
    }
  });

  it('re-fits a picture as wide as its frame by the frame alone (Flight since 2026-12-07): beside it, the middle shows', () => {
    const picture = { frameW: 270, frameH: 390, w: 270, h: 390 };
    expect(cardFrame(0, picture).picture).toBe(1);
    expect(cardFrame(1, picture).picture).toBe(1);
  });

  it('shows the whole height of a square picture beside it, as Figma does (Priority Customer Support)', () => {
    const picture = { frameW: 270, frameH: 370, w: 370, h: 370 };
    expect(cardFrame(0, picture).picture).toBe(1);
    expect(370 * cardFrame(1, picture).picture).toBeCloseTo(270);
  });

  it('scales a picture that sits in its frame straight to its size beside it (Holiday Gift Cards: 256 → 208)', () => {
    const picture = { frameW: 270, frameH: 364, w: 256, h: 285, short: 208 / 256 };
    expect(cardFrame(0, picture).picture).toBe(1);
    expect(256 * cardFrame(1, picture).picture).toBeCloseTo(208);
    expect(256 * cardFrame(0.5, picture).picture).toBeCloseTo(232);
  });
});

describe('a swipe', () => {
  it('picks the card nearest the track', () => {
    expect(nearest(g.snaps[3] - 100, g.snaps)).toBe(3);
    expect(nearest(g.snaps[3] - 200, g.snaps)).toBe(2);
  });

  it('projects a flick to where it would come to rest (Apple’s deceleration)', () => {
    expect(project(1000)).toBeCloseTo(499, 0);
    expect(project(-1000, 0.99)).toBeCloseTo(-99, 0);
  });

  it('moves one card per swipe: a flick goes on, a slow short drag springs back', () => {
    // From card 2 (603), dragged 60 px on and let go slowly: back to 2; flicked: on to 3
    expect(swipeTarget(g.snaps[2] + 60, 50, g.snaps, 2)).toBe(2);
    expect(swipeTarget(g.snaps[2] + 60, 600, g.snaps, 2)).toBe(3);
    // A hard flick still stops at the next card, either way
    expect(swipeTarget(g.snaps[2] + 60, 6000, g.snaps, 2)).toBe(3);
    expect(swipeTarget(g.snaps[2] - 60, -6000, g.snaps, 2)).toBe(1);
    // Dragged past half way and held: on to the next
    expect(swipeTarget(g.snaps[2] + 200, 0, g.snaps, 2)).toBe(3);
    // Cards per swipe 2
    expect(swipeTarget(g.snaps[2] + 60, 6000, g.snaps, 2, 2)).toBe(4);
    // Never past either end
    expect(swipeTarget(-30, -4000, g.snaps, 0)).toBe(0);
    expect(swipeTarget(g.max + 30, 4000, g.snaps, 5)).toBe(5);
  });

  it('gives a little past either end, less the further it goes', () => {
    expect(edgeBand(300, g.max, 80)).toBe(300);
    const a = edgeBand(-40, g.max, 80);
    const b = edgeBand(-160, g.max, 80);
    expect(a).toBeLessThan(0);
    expect(a).toBeGreaterThan(-40);
    expect(b - a).toBeGreaterThan(-120);
    expect(edgeBand(-10_000, g.max, 80)).toBeGreaterThan(-80);
    expect(edgeBand(g.max + 40, g.max, 80)).toBeGreaterThan(g.max);
    expect(edgeBand(g.max + 40, g.max, 80)).toBeLessThan(g.max + 40);
  });
});

describe('the side cards come in', () => {
  it('after the one tapped, one step per card further from it', () => {
    expect(sideDelay(1, 2, 150, 50)).toBe(150);
    expect(sideDelay(3, 2, 150, 50)).toBe(150);
    expect(sideDelay(0, 2, 150, 50)).toBe(200);
    expect(sideDelay(5, 2, 150, 50)).toBe(250);
  });
});
