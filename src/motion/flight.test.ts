// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { anchors, flightCurve, flightEnds, pointHandle, type FlightPath } from './flight';
import { PATH_DEFAULT } from './tuning';

// A loader in the middle of a 360 x 800 phone and the brand gem at the top of the page
const from = { x: 180, y: 400 };
const to = { x: 180, y: 88 };
const path: FlightPath = { ...PATH_DEFAULT, bank: 1 };

describe('gem flight path', () => {
  it('starts at the loader and ends exactly on the brand gem', () => {
    const curve = flightCurve(from, to, path);
    expect(curve.point(0).x).toBeCloseTo(from.x, 9);
    expect(curve.point(0).y).toBeCloseTo(from.y, 9);
    expect(curve.point(1).x).toBeCloseTo(to.x, 9);
    expect(curve.point(1).y).toBeCloseTo(to.y, 9);
  });

  it('follows Vineel\'s curve by default: a bow to one side that stays on the phone', () => {
    expect(PATH_DEFAULT).toEqual({ out: { along: 0.204, side: 0.205 }, in: { along: -0.14, side: 0.237 } });
    const curve = flightCurve(from, to, path);
    const off = [0.25, 0.5, 0.75].map((t) => curve.point(t).x - from.x);
    for (const d of off) expect(Math.sign(d)).toBe(Math.sign(off[1]));
    expect(Math.abs(off[1])).toBeGreaterThan(1);
    // The whole 74 px loader gem stays inside a 360 px phone all the way up
    let widest = 0;
    for (let t = 0; t <= 1; t += 0.01) widest = Math.max(widest, Math.abs(curve.point(t).x - from.x));
    expect(widest).toBeLessThan(from.x - 74 / 2);
  });

  it('keeps the gem upright at both ends', () => {
    const curve = flightCurve(from, to, path);
    expect(curve.rotate(0)).toBeCloseTo(0, 9);
    expect(curve.rotate(1)).toBeCloseTo(0, 9);
  });

  it('reads a dragged handle back as the same values (on-page editor and panel agree)', () => {
    const bent: FlightPath = { out: { along: 0.2, side: -0.4 }, in: { along: -0.3, side: 0.25 }, bank: 1 };
    const curve = flightCurve(from, to, bent);
    const out = pointHandle(from, from, to, curve.h1);
    const inn = pointHandle(to, from, to, curve.h2);
    expect(out.along).toBeCloseTo(bent.out.along, 9);
    expect(out.side).toBeCloseTo(bent.out.side, 9);
    expect(inn.along).toBeCloseTo(bent.in.along, 9);
    expect(inn.side).toBeCloseTo(bent.in.side, 9);
  });
});

describe('where the gem flies to (flightEnds)', () => {
  // A 450 wide phone (zoom 1.2222) on a preview scaled 0.9 to the window, 100 px from its left edge:
  // the brand gem is drawn 68.4 wide at (190.8, 24.4) on the phone
  const zoom = 1.2222;
  const scale = 0.9;
  const at = { left: 100, top: 40 };
  type Box = { left: number; top: number; width: number; height: number };
  const box = (el: HTMLElement, b: Box) => {
    el.getBoundingClientRect = () => ({ ...b, right: b.left + b.width, bottom: b.top + b.height, x: b.left, y: b.top, toJSON: () => b });
  };
  const screen = (x: number) => at.left + x * scale;
  const setUp = (inZoom: (b: Box) => Box) => {
    const layer = document.createElement('div');
    Object.defineProperty(layer, 'offsetWidth', { value: 450 });
    Object.defineProperty(layer, 'offsetHeight', { value: 800 });
    box(layer, { left: at.left, top: at.top, width: 450 * scale, height: 800 * scale });
    const page = document.createElement('div');
    page.setAttribute('data-page', '');
    box(page, inZoom({ left: at.left, top: at.top, width: 450 * scale, height: 2400 * scale }));
    const gem = document.createElement('span');
    page.append(gem);
    box(gem, inZoom({ left: screen(190.8), top: at.top + 24.4 * scale, width: 68.4 * scale, height: 68.4 * scale }));
    anchors.layer = layer;
    anchors.target = gem;
    const ends = flightEnds();
    anchors.layer = null;
    anchors.target = null;
    return ends!;
  };

  it('lands on the brand gem where zoom is standard', () => {
    const ends = setUp((b) => b);
    expect(ends.to.x).toBeCloseTo(190.8 + 34.2, 6);
    expect(ends.to.y).toBeCloseTo(24.4 + 34.2, 6);
    expect(ends.tileSize).toBeCloseTo(68.4, 6);
  });

  it('lands on the brand gem in a browser that reports zoomed boxes divided by the zoom (Chromium before 128)', () => {
    const ends = setUp((b) => ({ left: b.left / zoom, top: b.top / zoom, width: b.width / zoom, height: b.height / zoom }));
    expect(ends.to.x).toBeCloseTo(190.8 + 34.2, 6);
    expect(ends.to.y).toBeCloseTo(24.4 + 34.2, 6);
    expect(ends.tileSize).toBeCloseTo(68.4, 6);
  });
});
