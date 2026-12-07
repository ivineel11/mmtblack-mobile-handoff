import { describe, expect, it } from 'vitest';
import { companions, grabsBar, linkedMove, linker, withFollowers, type LinkClip } from './linkedLayers';

const tile: LinkClip[] = [
  { key: 'Status tile.Tile surface', at: 2.74, duration: 0.68 },
  { key: 'Status tile.Name and tier', at: 3.06, duration: 0.35 },
  { key: 'Status tile.Earnings cards', at: 3.68, duration: 0.4 },
];
const set = (key: string, change: Partial<LinkClip>) => tile.map((c) => (c.key === key ? { ...c, ...change } : c));

/** A tiny DialKit store: the linker reads it, writes to it, and is called after every change */
function store(start: LinkClip[], dragging: () => boolean, picked: () => ReadonlySet<string>, pins: () => [string, string][] = () => []) {
  let clips = start.map((c) => ({ ...c }));
  const writes: Record<string, number>[] = [];
  const listen = linker(
    () => ({ duration: 5.5, clips }),
    (u) => {
      writes.push(u);
      clips = clips.map((c) => (`${c.key}.at` in u ? { ...c, at: u[`${c.key}.at`] } : c));
      listen(); // the store notifies again, as DialKit's does
    },
    dragging,
    picked,
    pins,
  );
  return {
    writes,
    ats: () => clips.map((c) => c.at),
    change: (key: string, at: number) => {
      clips = clips.map((c) => (c.key === key ? { ...c, at } : c));
      listen();
    },
  };
}

describe('moving timeline layers together', () => {
  it('moves every clip given when one of them is dragged, keeping the spacing', () => {
    expect(linkedMove(tile, set('Status tile.Name and tier', { at: 3.26 }), 5.5)).toEqual({
      'Status tile.Tile surface.at': 2.94,
      'Status tile.Earnings cards.at': 3.88,
    });
    expect(linkedMove(tile, set('Status tile.Earnings cards', { at: 3.38 }), 5.5)).toEqual({
      'Status tile.Tile surface.at': 2.44,
      'Status tile.Name and tier.at': 2.76,
    });
  });

  it('leaves the other clips alone when one is stretched', () => {
    // Its end (duration only), or its start (at and duration together)
    expect(linkedMove(tile, set('Status tile.Name and tier', { duration: 0.5 }), 5.5)).toBeNull();
    expect(linkedMove(tile, set('Status tile.Name and tier', { at: 3.01, duration: 0.4 }), 5.5)).toBeNull();
  });

  it('ignores changes to several clips at once (reset, presets, the page following the gem)', () => {
    const all = tile.map((c) => ({ ...c, at: c.at + 0.1 }));
    expect(linkedMove(tile, all, 5.5)).toBeNull();
    expect(linkedMove(tile, tile, 5.5)).toBeNull();
  });

  it('stops them all, the dragged clip too, at the start and end of the timeline', () => {
    // Dragging the last clip to 0.5 s would put the first before 0
    expect(linkedMove(tile, set('Status tile.Earnings cards', { at: 0.5 }), 5.5)).toEqual({
      'Status tile.Tile surface.at': 0,
      'Status tile.Name and tier.at': 0.32,
      'Status tile.Earnings cards.at': 0.94,
    });
    // Dragging the first clip to 4.5 s would run the last past 5.5 s
    expect(linkedMove(tile, set('Status tile.Tile surface', { at: 4.5 }), 5.5)).toEqual({
      'Status tile.Tile surface.at': 4.16,
      'Status tile.Name and tier.at': 4.48,
      'Status tile.Earnings cards.at': 5.1,
    });
  });

  it('moves a plain drag on its own: no layers are linked any more', () => {
    const s = store(tile, () => true, () => new Set());
    s.change('Status tile.Name and tier', 3.26);
    expect(s.writes).toEqual([]);
    expect(s.ats()).toEqual([2.74, 3.26, 3.68]);
  });

  it('moves a selection only while one of its bars is dragged, never on a reset or a saved version', () => {
    let dragging = false;
    const s = store(tile, () => dragging, () => new Set(tile.map((c) => c.key)));
    // A reset (or a saved version) that changes one selected clip lands as it is
    s.change('Status tile.Name and tier', 3.26);
    s.change('Status tile.Name and tier', 3.06);
    expect(s.writes).toEqual([]);
    expect(s.ats()).toEqual([2.74, 3.06, 3.68]);
    // A drag of its bar moves the selection, once
    dragging = true;
    s.change('Status tile.Name and tier', 3.16);
    expect(s.writes).toEqual([{ 'Status tile.Tile surface.at': 2.84, 'Status tile.Earnings cards.at': 3.78 }]);
    expect(s.ats()).toEqual([2.84, 3.16, 3.78]);
  });

  it('knows a press on a bar from a press on its stretch handles', () => {
    const el = (...matches: string[]) => ({ closest: (sel: string) => (matches.some((m) => sel.includes(m)) ? {} : null) });
    expect(grabsBar(el('.dialkit-timeline-clip'))).toBe(true);
    expect(grabsBar(el('.dialkit-timeline-clip', '[data-edge]'))).toBe(false);
    expect(grabsBar(el())).toBe(false);
    expect(grabsBar(null)).toBe(false);
  });

  describe('Shift-click selection', () => {
    const page: LinkClip[] = [
      { key: 'Loader.Halo out', group: 'Loader', at: 2.15, duration: 0.25 },
      { key: 'Gem flight', at: 2.15, duration: 0.6 },
      { key: 'Status tile.Tile surface', group: 'Status tile', at: 2.74, duration: 0.68 },
      { key: 'Status tile.Spend rail', group: 'Status tile', at: 3.33, duration: 0.7 },
      { key: 'Benefits.Title', group: 'Benefits', at: 4.03, duration: 0.35 },
      { key: 'Benefits.Tiles', group: 'Benefits', at: 4.08, duration: 0.4 },
    ];
    const pins: [string, string][] = [
      ['Gem flight', 'Status tile'],
      ['Status tile.Spend rail', 'Benefits'],
    ];

    it('moves the selection with a dragged selected clip, and a clip outside it alone', () => {
      const sel = new Set(['Loader.Halo out', 'Status tile.Spend rail']);
      expect([...companions('Loader.Halo out', sel)]).toEqual(['Loader.Halo out', 'Status tile.Spend rail']);
      expect([...companions('Gem flight', sel)]).toEqual(['Gem flight']);
      expect([...companions('Benefits.Title', new Set())]).toEqual(['Benefits.Title']);
    });

    it('takes along whole groups the page pins to a moving clip, so none moves twice', () => {
      const keys = withFollowers(new Set(['Loader.Halo out', 'Gem flight', 'Benefits.Title']), page, pins);
      expect([...keys].sort()).toEqual(page.map((c) => c.key).sort());
      // With the pins off (Manual), only what was picked
      expect([...withFollowers(new Set(['Gem flight', 'Benefits.Title']), page, [])]).toEqual(['Gem flight', 'Benefits.Title']);
    });

    it('drags a selection: every picked clip and every pinned follower moves by the same amount', () => {
      const s = store(page, () => true, () => new Set(['Loader.Halo out', 'Gem flight', 'Benefits.Title']), () => pins);
      s.change('Gem flight', 2.35);
      expect(s.writes.length).toBe(1);
      expect(s.ats().map((at, i) => Math.round((at - page[i].at) * 100) / 100)).toEqual([0.2, 0.2, 0.2, 0.2, 0.2, 0.2]);
    });
  });
});
