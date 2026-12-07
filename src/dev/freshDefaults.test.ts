// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DialStore } from 'dialkit';
import { changedDefaults, installFreshDefaults, recordKey, refresh } from './freshDefaults';

const KEY = 'dialkit:mmtblack-mobile:test-look:v1';
const ID = 'mmtblack-mobile:test-look:v1';
const opts = { persist: true as const };
const config = (gem: number, halo = 240) => ({ 'Gem size': [gem, 48, 160, 2], 'Halo size': [halo, 120, 480, 10], Spin: true });
const store = DialStore as unknown as { registerPanel: (...a: unknown[]) => void; unregisterPanel: (id: string) => void; updatePanel: (...a: unknown[]) => void };
const saved = () => JSON.parse(localStorage.getItem(KEY)!);

describe('changed defaults', () => {
  it('finds only controls whose default moved since the values were saved', () => {
    expect(changedDefaults({ a: 1, b: { x: 1 }, c: true }, { a: 2, b: { x: 1 }, c: true, d: 4 })).toEqual(['a']);
  });
  it('changes nothing for a browser with no record yet', () => {
    expect(changedDefaults(null, { a: 2 })).toEqual([]);
  });
  it('sets changed controls to the new default in the values and the preset base', () => {
    const s = { version: 1 as const, values: { a: 9, b: 7 }, baseValues: { a: 9, b: 7 } };
    expect(refresh(s, ['a'], { a: 2, b: 1 })).toEqual({ version: 1, values: { a: 2, b: 7 }, baseValues: { a: 2, b: 7 } });
  });
});

describe('DialKit with fresh defaults (localhost: values saved)', () => {
  beforeAll(() => installFreshDefaults({ save: true }));
  beforeEach(() => {
    store.unregisterPanel(ID);
    localStorage.clear();
  });

  it('keeps your tuning while the defaults stay the same', () => {
    store.registerPanel(ID, 'Look', config(96), undefined, opts);
    DialStore.updateValue(ID, 'Gem size', 120);
    store.unregisterPanel(ID);
    store.registerPanel(ID, 'Look', config(96), undefined, opts);
    expect(DialStore.getValues(ID)['Gem size']).toBe(120);
  });

  it('a new default in code replaces the saved value for that control only', () => {
    store.registerPanel(ID, 'Look', config(96, 240), undefined, opts);
    DialStore.updateValues(ID, { 'Gem size': 120, 'Halo size': 300 });
    // Next visit, after the code's Gem size default moved from 96 to 74
    store.unregisterPanel(ID);
    (DialStore as unknown as { snapshots: Map<string, unknown> }).snapshots.delete(ID); // a fresh page
    store.registerPanel(ID, 'Look', config(74, 240), undefined, opts);
    expect(DialStore.getValues(ID)['Gem size']).toBe(74);
    expect(DialStore.getValues(ID)['Halo size']).toBe(300);
    expect(saved().values['Gem size']).toBe(74);
    expect(JSON.parse(localStorage.getItem(recordKey(KEY))!)['Gem size']).toBe(74);
  });

  it('hot reload applies a changed default straight away', () => {
    store.registerPanel(ID, 'Look', config(96), undefined, opts);
    DialStore.updateValue(ID, 'Gem size', 120);
    store.updatePanel(ID, 'Look', config(74), undefined, opts);
    expect(DialStore.getValues(ID)['Gem size']).toBe(74);
  });
});
