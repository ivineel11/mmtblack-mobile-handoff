import { PARSED } from '../motion/intro';
import { clearPicks, onSelection, selection, togglePick } from '../motion/linkedLayers';

/**
 * Shift-click selection in the DialKit timeline dock, like After Effects (Vineel, 2026-11-18).
 * - Shift-click a bar to add it to the selection or take it out; selected bars are outlined.
 * - Drag any selected bar and the whole selection moves with it (linkedLayers.ts does the move);
 *   hold Option (Alt) to move that one alone.
 * - Esc, a click on an empty lane, or pressing an unselected bar clears the selection.
 * - Holding Shift on into the drag works too (Vineel, 2026-11-27): Shift-pressing a bar only
 *   decides once the pointer moves or lets go. Moved: the selection is dragged, as without Shift.
 *   Let go where it was pressed: a selected bar leaves the selection (an unselected one joined it
 *   on the press). DialKit ignores a Shift-press on a bar, so the drag is handed to it as a plain
 *   press at the same spot.
 * DialKit's dock has no selection of its own and doesn't name its bars in the page, so a bar is
 * matched to its clip by its row's label and the layer folder above it.
 */

// DialKit's own label formatting (camelCase to words, first letter capitalised)
const formatLabel = (key: string) => key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()).trim();
const BY_LABEL = new Map(PARSED.clips.map((c) => [`${c.group ? formatLabel(c.group) : ''}|${c.label}`, c.key]));

/** The clip a dock bar belongs to (whole clips only, not a props clip's single-property rows) */
export function clipKeyOf(bar: Element): string | undefined {
  const row = bar.closest('.dialkit-timeline-row');
  if (!row || row.matches('.dialkit-timeline-group-row, .dialkit-timeline-track-row')) return undefined;
  const label = row.querySelector('.dialkit-timeline-label')?.textContent?.trim() ?? '';
  let group = '';
  if (row.hasAttribute('data-grouped')) {
    for (let r = row.previousElementSibling; r; r = r.previousElementSibling) {
      if (r.matches('.dialkit-timeline-group-row')) {
        group = r.querySelector('.dialkit-timeline-label')?.textContent?.trim() ?? '';
        break;
      }
    }
  }
  return BY_LABEL.get(`${group}|${label}`);
}

/** Outlines the selected bars (DialKit redraws its rows, so this runs again after each change) */
function paint() {
  const picked = selection();
  for (const bar of document.querySelectorAll('.dialkit-timeline-clip')) {
    const key = clipKeyOf(bar);
    bar.toggleAttribute('data-picked', Boolean(key && picked.has(key)));
  }
}

/** DialKit's own drag threshold (px): under it a press is a click */
export const DRAG_THRESHOLD_PX = 3;

/** A Shift-press on a bar, waiting to become a drag (moved) or a click (let go) */
type Pending = { target: Element; key: string; x: number; y: number; pointerId: number; pointerType: string; wasPicked: boolean };

/** What a Shift-press does when the pointer is let go without dragging: a selected bar leaves the selection */
export const shiftClickRemoves = (p: Pick<Pending, 'wasPicked'>) => p.wasPicked;

/** Whether the pointer has moved far enough from the press to be a drag */
export const movedPast = (p: Pick<Pending, 'x' | 'y'>, x: number, y: number) => Math.hypot(x - p.x, y - p.y) > DRAG_THRESHOLD_PX;

// Marks the plain press handed to DialKit, so these listeners let it through
const HANDED = Symbol('handed to DialKit');

export function enableTimelineSelect() {
  let pending: Pending | null = null;

  addEventListener(
    'pointerdown',
    (e) => {
      if ((e as PointerEvent & { [HANDED]?: true })[HANDED]) return;
      pending = null;
      const target = e.target instanceof Element ? e.target : null;
      const bar = target?.closest('.dialkit-timeline-clip');
      const key = bar ? clipKeyOf(bar) : undefined;
      if (bar && target && key && e.shiftKey && !target.closest('[data-edge], [data-boundary]')) {
        // Shift-press: keep DialKit from scrubbing or resetting its view, add the bar now if it
        // isn't selected, and wait to see whether this is a click or a drag
        e.preventDefault();
        e.stopPropagation();
        const wasPicked = selection().has(key);
        if (!wasPicked) togglePick(key);
        pending = { target, key, x: e.clientX, y: e.clientY, pointerId: e.pointerId, pointerType: e.pointerType, wasPicked };
      } else if (bar && key && !e.shiftKey && !selection().has(key)) {
        clearPicks(); // pressing another bar starts over, as in After Effects
      } else if (!bar && target?.closest('.dialkit-timeline-lane')) {
        clearPicks();
      }
    },
    { capture: true },
  );
  addEventListener(
    'pointermove',
    (e) => {
      const p = pending;
      if (!p || e.pointerId !== p.pointerId || !movedPast(p, e.clientX, e.clientY)) return;
      pending = null;
      // A drag: hand DialKit a plain press where the Shift-press was, so it picks the bar up
      // from there; this and the next moves then drag the selection as usual
      const press = new PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        composed: true,
        clientX: p.x,
        clientY: p.y,
        pointerId: p.pointerId,
        pointerType: p.pointerType,
        isPrimary: true,
        button: 0,
        buttons: 1,
        altKey: e.altKey,
      });
      Object.assign(press, { [HANDED]: true });
      p.target.dispatchEvent(press);
    },
    { capture: true },
  );
  for (const type of ['pointerup', 'pointercancel'] as const) {
    addEventListener(
      type,
      (e) => {
        const p = pending;
        if (!p || e.pointerId !== p.pointerId) return;
        pending = null;
        if (type === 'pointerup' && shiftClickRemoves(p)) togglePick(p.key);
      },
      { capture: true },
    );
  }
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && selection().size) clearPicks();
  });

  let frame = 0;
  const schedule = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(paint);
  };
  onSelection(schedule);
  // Only the dock's own changes matter; the page's rolling numbers etc. are skipped cheaply
  new MutationObserver((records) => {
    if (records.some((r) => (r.target as Element).closest?.('.dialkit-timeline'))) schedule();
  }).observe(document.body, { childList: true, subtree: true });
}
