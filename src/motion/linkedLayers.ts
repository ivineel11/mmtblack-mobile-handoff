/**
 * Layers that move together on the Intro timeline, like After Effects (Vineel, 2026-11-18):
 * Shift-click bars in the dock to select several clips (they're outlined), then drag any selected
 * bar and the whole selection moves with it, keeping its spacing. Esc, or a click on an empty
 * lane or an unselected bar, clears it (src/dev/timelineSelect.ts). Hold Option (Alt) while
 * dragging to move one selected clip alone. A plain drag of an unselected bar moves just that
 * clip, as DialKit does, and stretching a clip's start or end changes only that clip.
 *
 * DialKit's dock moves one clip per drag (its layer folders only fold), so this listens to the
 * timeline's values and, while a selected clip's bar is being dragged in the dock, moves the rest
 * of the selection by the same amount in the same tick (before anything is drawn). Nothing else
 * moves clips together: a reset, a saved version or the page's own pins can change one clip too,
 * and must land as they are.
 */
export type LinkClip = { key: string; at: number; duration: number; group?: string };

const EPS = 1e-6;
const round4 = (n: number) => Math.round(n * 1e4) / 1e4;

/**
 * The `<clip>.at` values that turn a one-clip move into a move of all of `prev`'s clips, or null
 * when the change isn't a move of one clip (a stretch, or several clips at once). The clips never
 * leave the timeline: at its edges every clip, the dragged one included, stops together.
 */
export function linkedMove(prev: LinkClip[], next: LinkClip[], timelineDuration: number): Record<string, number> | null {
  const before = new Map(prev.map((c) => [c.key, c]));
  const changed = next.filter((c) => {
    const p = before.get(c.key);
    return p && (Math.abs(c.at - p.at) > EPS || Math.abs(c.duration - p.duration) > EPS);
  });
  if (changed.length !== 1 || next.length !== prev.length) return null;
  const moved = changed[0];
  const was = before.get(moved.key)!;
  if (Math.abs(moved.duration - was.duration) > EPS) return null; // a stretch, not a move

  const lo = -Math.min(...prev.map((c) => c.at));
  const hi = timelineDuration - Math.max(...prev.map((c) => c.at + c.duration));
  const delta = Math.min(Math.max(moved.at - was.at, lo), Math.max(lo, hi));

  const updates: Record<string, number> = {};
  for (const c of prev) {
    const at = round4(c.at + delta);
    if (c.key !== moved.key || Math.abs(at - moved.at) > EPS) updates[`${c.key}.at`] = at;
  }
  return updates;
}

/** The clips that move when `key` is dragged: the selection when it holds that clip, else the clip alone */
export function companions(key: string, selection: ReadonlySet<string>): Set<string> {
  return new Set(selection.has(key) ? selection : [key]);
}

/**
 * Adds the groups the page pins to a moving clip (Page enters: the Status tile follows the Gem
 * flight; Benefits start: the Benefits follow the Spend rail), all of each group, as the pin
 * would move them anyway. Moving them here, whole and in the same tick, keeps a pin from moving
 * a partly selected group a second time.
 */
export function withFollowers(keys: Set<string>, clips: LinkClip[], pins: [anchor: string, group: string][]) {
  for (let grew = true; grew; ) {
    grew = false;
    for (const [anchor, group] of pins) {
      if (!keys.has(anchor)) continue;
      for (const c of clips) if (c.group === group && !keys.has(c.key)) (keys.add(c.key), (grew = true));
    }
  }
  return keys;
}

/**
 * A store listener that moves companions with a dragged clip. `read` gives the timeline as it
 * stands, `write` sets values, `linking` says whether a clip's bar is being dragged (and Option
 * isn't held), `selection` gives the selected clips and `pins` the page's pins that are on.
 * Whatever changes, the next comparison starts from what the store now holds.
 */
export function linker(
  read: () => { duration: number; clips: LinkClip[] },
  write: (updates: Record<string, number>) => void,
  linking: () => boolean,
  selection: () => ReadonlySet<string> = () => new Set(),
  pins: () => [string, string][] = () => [],
) {
  let prev = read().clips;
  return () => {
    const now = read();
    const was = prev;
    prev = now.clips;
    if (!linking()) return;
    const before = new Map(was.map((c) => [c.key, c]));
    const changed = now.clips.filter((c) => {
      const p = before.get(c.key);
      return p && (Math.abs(c.at - p.at) > EPS || Math.abs(c.duration - p.duration) > EPS);
    });
    if (changed.length !== 1) return;
    const keys = companions(changed[0].key, selection());
    if (keys.size < 2) return; // one clip alone: the page's pins (if any) follow it as before
    withFollowers(keys, now.clips, pins());
    const only = (clips: LinkClip[]) => clips.filter((c) => keys.has(c.key));
    const updates = linkedMove(only(was), only(now.clips), now.duration);
    if (!updates || !Object.keys(updates).length) return;
    // What the store will hold once these land, so the notify they cause reads as no change
    prev = now.clips.map((c) => (`${c.key}.at` in updates ? { ...c, at: updates[`${c.key}.at`] } : c));
    write(updates);
  };
}

// ── The selection (Shift-click in the dock, see src/dev/timelineSelect.ts) ───────────────

let picked: ReadonlySet<string> = new Set();
const pickListeners = new Set<() => void>();
const setPicked = (next: ReadonlySet<string>) => {
  picked = next;
  pickListeners.forEach((fn) => fn());
};
export const selection = () => picked;
export const onSelection = (fn: () => void) => (pickListeners.add(fn), () => void pickListeners.delete(fn));
export function togglePick(key: string) {
  const next = new Set(picked);
  if (!next.delete(key)) next.add(key);
  setPicked(next);
}
export function clearPicks() {
  if (picked.size) setPicked(new Set());
}

// ── The drag ──────────────────────────────────────────────────────────────────────────────

type Target = { closest(selector: string): unknown } | null;

/** Pressing on a clip's bar in the dock, not on its stretch handles or a step boundary */
export const grabsBar = (target: Target) =>
  Boolean(target?.closest('.dialkit-timeline-clip')) && !target?.closest('[data-edge], [data-boundary]');

// The pointer that is down: on a clip's bar, and with Option (Alt) held or not
let onBar = false;
let alone = false;
if (typeof window !== 'undefined') {
  const opts = { capture: true };
  window.addEventListener('pointerdown', (e) => {
    onBar = grabsBar(e.target instanceof Element ? e.target : null);
    alone = e.altKey;
  }, opts);
  window.addEventListener('pointermove', (e) => void (alone = e.altKey), opts);
  for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, () => void (onBar = false), opts);
}
/** A clip's bar is being dragged in the dock, without Option */
export const linkingDrag = () => onBar && !alone;
