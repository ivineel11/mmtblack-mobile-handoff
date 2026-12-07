import { useSyncExternalStore } from 'react';

/**
 * Which benefit's details card is in focus, and the list row it grows from. The row (Benefits.tsx) opens the carousel,
 * the carousel (BenefitDetails.tsx) moves the focus as it is swiped and closes it, and App.tsx reads it to hold the page
 * still behind it. Same shape as the desktop's pop-up store (desktop-landing/src/components/benefitDialogStore.ts).
 *
 * `id` is the card in focus (its row stays empty while the carousel is up); `from` is the row tapped to open it, and
 * `session` changes only when the carousel opens again.
 */
export type OpenBenefit = { id: string; from: HTMLElement; closing: boolean; session: number };

let current: OpenBenefit | null = null;
let sessions = 0;
const listeners = new Set<() => void>();
const emit = () => {
  for (const l of listeners) l();
};

export const benefitDetails = {
  open(id: string, from: HTMLElement) {
    current = { id, from, closing: false, session: ++sessions };
    emit();
  },
  /** Another card has come into focus */
  focus(id: string) {
    if (!current || current.id === id) return;
    current = { ...current, id };
    emit();
  },
  /** The card has started shrinking back into its row */
  closing() {
    if (!current || current.closing) return;
    current = { ...current, closing: true };
    emit();
  },
  /** Back in the row: the row shows again */
  done() {
    current = null;
    emit();
  },
  get: () => current,
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

export const useBenefitDetails = () => useSyncExternalStore(subscribe, benefitDetails.get, () => null);
