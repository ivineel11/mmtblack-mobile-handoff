// Liquid sheen, mobile: light ripples across the surface like poured cream catching a lamp.
// The same field as the backdrop studio's Liquid sheen (backdrop-studio/src/backdrop/sheen.ts,
// itself the October landing's src/sheen.js): a low-resolution warped field (64 × 92 over the
// 390 × 560 phone frame), blurred and scaled up. Here the blur is done on the 64 × 92 field
// itself (a Gaussian, about one field cell at the default 6 px) and the browser scales the small
// canvas up smoothly, so a frame costs ~6,000 pixels of maths and no full-screen blur filter
// over the page (CLAUDE.md, performance).

export type SheenParams = {
  /** Clock multiplier: 0 holds the frame */
  speed: number;
  /** Ripples across and down the frame */
  scaleX: number;
  scaleY: number;
  warp: number;
  /** Field level above which the surface brightens (higher = smaller highlights) */
  highlight: number;
  /** Field level below which the surface darkens (higher = larger shadows) */
  shadow: number;
  shadowStrength: number;
  /** Softness, as the studio's CSS blur in phone px (390 wide) */
  blur: number;
  /** Solid to this fraction of the 560 frame, then fades to the page */
  fade: number;
  base: string;
  low: string;
  high: string;
};

/** Vineel's tuned values (2026-11-27), from the studio's Gold defaults */
export const SHEEN_DEFAULTS: SheenParams = {
  speed: 0.75,
  scaleX: 2.8,
  scaleY: 4.2,
  warp: 1.8,
  highlight: 0.7,
  shadow: 0.55,
  shadowStrength: 0.85,
  blur: 9,
  fade: 0.55,
  base: '#FBF5E9',
  low: '#f7e8ca',
  high: '#FFFDF7',
};

export const SHEEN_W = 64;
export const SHEEN_H = 92;
/** The studio draws the field over a 390 × 560 phone frame */
const FRAME_W = 390;

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const v = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/** RGB of the field at phase s (the clock already scaled by speed), 3 floats per cell. Same maths as the studio. */
export function sheenField(p: SheenParams, s: number, out = new Float32Array(SHEEN_W * SHEEN_H * 3)) {
  const [A, B, C] = [p.base, p.low, p.high].map(hexToRgb);
  const hiSpan = Math.max(0.01, 1 - p.highlight);
  const loSpan = Math.max(0.01, p.shadow);
  let k = 0;
  for (let y = 0; y < SHEEN_H; y++) {
    for (let x = 0; x < SHEEN_W; x++) {
      const u = (x / SHEEN_W) * p.scaleX;
      const v = (y / SHEEN_H) * p.scaleY;
      const q = Math.sin(u * 1.3 + s) + Math.sin(v * 1.1 - s * 0.8);
      const n = 0.5 + 0.5 * Math.sin(u * 1.6 + v * 2.2 + q * p.warp + s * 0.6);
      const hi = Math.pow(Math.max(0, n - p.highlight) / hiSpan, 2);
      const lo = Math.pow(Math.max(0, p.shadow - n) / loSpan, 1.4) * p.shadowStrength;
      for (let c = 0; c < 3; c++) out[k + c] = A[c] + (B[c] - A[c]) * lo + (C[c] - A[c]) * hi;
      k += 3;
    }
  }
  return out;
}

/** Gaussian kernel for a blur of `px` phone px, in field cells */
export function kernel(px: number): Float32Array {
  const sigma = (px * SHEEN_W) / FRAME_W;
  if (sigma < 0.05) return new Float32Array([1]);
  const r = Math.ceil(sigma * 3);
  const k = new Float32Array(r * 2 + 1);
  let sum = 0;
  for (let i = -r; i <= r; i++) sum += k[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma));
  for (let i = 0; i < k.length; i++) k[i] /= sum;
  return k;
}

/** Separable blur of the field (edges clamped), into RGBA pixels */
export function blurToPixels(field: Float32Array, k: Float32Array, tmp: Float32Array, out: Uint8ClampedArray) {
  const r = (k.length - 1) / 2;
  const W = SHEEN_W;
  const H = SHEEN_H;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let a = 0, b = 0, c = 0;
      for (let i = -r; i <= r; i++) {
        const xx = Math.min(W - 1, Math.max(0, x + i));
        const j = (y * W + xx) * 3;
        const w = k[i + r];
        a += field[j] * w;
        b += field[j + 1] * w;
        c += field[j + 2] * w;
      }
      const o = (y * W + x) * 3;
      tmp[o] = a;
      tmp[o + 1] = b;
      tmp[o + 2] = c;
    }
  }
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let a = 0, b = 0, c = 0;
      for (let i = -r; i <= r; i++) {
        const yy = Math.min(H - 1, Math.max(0, y + i));
        const j = (yy * W + x) * 3;
        const w = k[i + r];
        a += tmp[j] * w;
        b += tmp[j + 1] * w;
        c += tmp[j + 2] * w;
      }
      const o = (y * W + x) * 4;
      out[o] = a;
      out[o + 1] = b;
      out[o + 2] = c;
      out[o + 3] = 255;
    }
  }
  return out;
}

export type SheenRenderer = { draw: (s: number) => void; update: (p: SheenParams) => void };

/** Draws the field into a 64 × 92 canvas; CSS stretches it over the frame */
export function createSheenRenderer(canvas: HTMLCanvasElement, initial: SheenParams): SheenRenderer | null {
  canvas.width = SHEEN_W;
  canvas.height = SHEEN_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  let p = initial;
  let k = kernel(p.blur);
  const field = new Float32Array(SHEEN_W * SHEEN_H * 3);
  const tmp = new Float32Array(SHEEN_W * SHEEN_H * 3);
  const image = ctx.createImageData(SHEEN_W, SHEEN_H);
  return {
    draw(s) {
      sheenField(p, s, field);
      blurToPixels(field, k, tmp, image.data);
      ctx.putImageData(image, 0, 0);
    },
    update(next) {
      if (next.blur !== p.blur) k = kernel(next.blur);
      p = next;
    },
  };
}
