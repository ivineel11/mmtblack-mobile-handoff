// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { DialStore } from 'dialkit';
import { installFreshDefaults } from './freshDefaults';

// The live build (VITE_DIALS=0) neither reads nor writes saved dial values
describe('live site: always the defaults in code', () => {
  it('ignores values an earlier visit saved, and saves nothing', () => {
    const key = 'dialkit:mmtblack-mobile:test-live:v1';
    localStorage.setItem(key, JSON.stringify({ version: 1, values: { 'Gem size': 96 } }));
    installFreshDefaults({ save: false });
    const store = DialStore as unknown as { registerPanel: (...a: unknown[]) => void };
    store.registerPanel('mmtblack-mobile:test-live:v1', 'Look', { 'Gem size': [74, 48, 160, 2] }, undefined, { persist: true });
    expect(DialStore.getValues('mmtblack-mobile:test-live:v1')['Gem size']).toBe(74);
    DialStore.updateValue('mmtblack-mobile:test-live:v1', 'Gem size', 100);
    expect(JSON.parse(localStorage.getItem(key)!).values['Gem size']).toBe(96);
  });
});
