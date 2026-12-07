import { DialStore } from 'dialkit';

/**
 * New defaults always win over saved values (Vineel, 2026-11-26).
 *
 * DialKit saves each panel's values in the browser and, on the next visit, prefers them over the
 * defaults in code. So a default changed in code never reached a browser that had visited before.
 *
 * - Live site (VITE_DIALS=0): nothing is saved or read back. Every visit uses the defaults in code.
 * - Localhost and the preview: your tuning is still saved, but beside it we keep the defaults it
 *   was saved against. When a control's default in code changes, that control takes the new
 *   default and your other tuned controls stay as they are. The same happens without a reload
 *   when the code hot-reloads.
 *
 * Persist ids are unchanged; only the values inside them are refreshed.
 */

type Values = Record<string, unknown>;
type Saved = { version: 1; values?: Values; baseValues?: Values; presets?: unknown; activePresetId?: unknown };
type Options = { persist?: unknown } & Record<string, unknown>;

/** The record of defaults saved values were tuned against sits beside them in the same storage */
export const recordKey = (key: string) => `${key}:defaults`;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Controls whose default in code differs from the one recorded when the values were saved */
export function changedDefaults(recorded: Values | null, defaults: Values): string[] {
  if (!recorded) return [];
  return Object.keys(defaults).filter((path) => path in recorded && !same(recorded[path], defaults[path]));
}

/** Saved panel state with every changed control set to its new default */
export function refresh(saved: Saved, changed: string[], defaults: Values): Saved {
  if (changed.length === 0) return saved;
  const patch = (v: Values | undefined) => (v ? { ...v, ...Object.fromEntries(changed.map((p) => [p, defaults[p]])) } : v);
  return { ...saved, values: patch(saved.values), baseValues: patch(saved.baseValues) };
}

// DialKit 2.0.2 internals used here (not in its typings): parseConfig turns a config into its
// flat default values, normalizePersistConfig gives the storage key, defaultValues holds the
// defaults each registered panel was built from.
type Internals = {
  parseConfig: (config: unknown, shortcuts?: unknown) => { defaultValues: Values };
  normalizePersistConfig: (id: string, persist: unknown) => { key: string; storage: 'localStorage' | 'sessionStorage' } | null;
  defaultValues: Map<string, Values>;
  registerPanel: (id: string, name: string, config: unknown, shortcuts?: unknown, options?: Options) => void;
  updatePanel: (id: string, name: string, config: unknown, shortcuts?: unknown, options?: Options) => void;
};

const read = (storage: Storage, key: string) => {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};
const write = (storage: Storage, key: string, value: unknown) => {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: tuning just isn't saved */
  }
};

export function installFreshDefaults({ save }: { save: boolean }) {
  const store = DialStore as unknown as Internals;
  const register = store.registerPanel.bind(store);
  const update = store.updatePanel.bind(store);

  const storageFor = (id: string, options?: Options) => {
    const config = store.normalizePersistConfig(id, options?.persist);
    if (!config) return null;
    try {
      return { key: config.key, storage: config.storage === 'sessionStorage' ? sessionStorage : localStorage };
    } catch {
      return null;
    }
  };

  // A panel registered again in the same page (hot reload, remount) keeps its values in memory
  // rather than reading storage, so changed defaults are applied to those values too
  const applyInMemory = (id: string, before: Values | null, defaults: Values) => {
    const changed = changedDefaults(before, defaults);
    if (changed.length > 0) DialStore.updateValues(id, Object.fromEntries(changed.map((p) => [p, defaults[p]])) as never);
  };

  store.registerPanel = (id, name, config, shortcuts, options) => {
    const defaults = store.parseConfig(config, shortcuts).defaultValues;
    const before = store.defaultValues.get(id) ?? null;
    const at = save ? storageFor(id, options) : null;
    if (at) {
      const saved = read(at.storage, at.key) as Saved | null;
      const changed = changedDefaults(read(at.storage, recordKey(at.key)), defaults);
      if (saved && changed.length > 0) write(at.storage, at.key, refresh(saved, changed, defaults));
      write(at.storage, recordKey(at.key), defaults);
    }
    register(id, name, config, shortcuts, save ? options : { ...options, persist: false });
    applyInMemory(id, before, defaults);
  };

  store.updatePanel = (id, name, config, shortcuts, options) => {
    const defaults = store.parseConfig(config, shortcuts).defaultValues;
    const before = store.defaultValues.get(id) ?? null;
    update(id, name, config, shortcuts, save ? options : { ...options, persist: false });
    applyInMemory(id, before, defaults);
    const at = save ? storageFor(id, options) : null;
    if (at) write(at.storage, recordKey(at.key), defaults);
  };
}
