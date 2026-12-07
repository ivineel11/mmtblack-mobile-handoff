import { describe, expect, it } from 'vitest';
import { DRAG_THRESHOLD_PX, movedPast, shiftClickRemoves } from './timelineSelect';

// Shift held into a drag (Vineel, 2026-11-27): the press only decides on move or release
describe('Shift-press on a timeline bar', () => {
  const press = { x: 100, y: 40 };

  it("becomes a drag past DialKit's own threshold, so the selection moves instead of being cleared", () => {
    expect(movedPast(press, 100 + DRAG_THRESHOLD_PX, 40)).toBe(false);
    expect(movedPast(press, 100 + DRAG_THRESHOLD_PX + 1, 40)).toBe(true);
    expect(movedPast(press, 100, 40 - 5)).toBe(true);
  });

  it('let go without moving: a selected bar leaves the selection, a new one stays in it', () => {
    expect(shiftClickRemoves({ wasPicked: true })).toBe(true);
    expect(shiftClickRemoves({ wasPicked: false })).toBe(false);
  });
});
