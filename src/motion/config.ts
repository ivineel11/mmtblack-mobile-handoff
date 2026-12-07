// Motion tokens (Emil Kowalski's rules): enters ease out, on-screen moves ease in-out,
// only transform / opacity / filter animate, and blur is removed when an enter ends.
export const EASE_OUT = [0.23, 1, 0.32, 1] as const;

// Slow motion for motion outside the timeline, like the app bar's title (Playback · Slow
// motion, or ?slow=4). The intro timeline has its own slow playback in Boot.tsx.
let scale = Math.max(1, Number(new URLSearchParams(location.search).get('slow')) || 1);
export const timeScale = {
  get: () => scale,
  set: (v: number) => {
    scale = v;
  },
};
/** ms → seconds, scaled by the slow-motion factor */
export const s = (ms: number) => (ms / 1000) * scale;

// The intro's timing lives on the DialKit timeline (intro.ts); everything else is in
// tuning.tsx (DialKit panel).
