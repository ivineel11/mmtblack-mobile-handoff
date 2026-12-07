import { useEffect, useRef, type Ref } from 'react';
import { motion, type MotionStyle, type MotionValue } from 'motion/react';
import { GEM_TURN } from '../motion/gemLoop';
import { GEM } from '../motion/loader';
import { atRest, frameAt } from '../motion/spin';

// Each sprite (the cream gem's, the white one's), loaded once for every gem that draws from it
const sheets = new Map<string, { image: HTMLImageElement; ready: Promise<HTMLImageElement> }>();
function loadSheet(src: string) {
  let s = sheets.get(src);
  if (!s) {
    const image = new Image();
    image.src = src;
    s = { image, ready: image.decode().then(() => image, () => image) };
    sheets.set(src, s);
  }
  return s;
}

/**
 * The gem at an angle (turns), drawn from the turn sprite in the mobile framing. Between two
 * frames it can blend them (Gem spin · Smooth between frames), so a slow turn glides instead
 * of stepping through the render's frames. With `still`, the rest pose is the crisp 224 px
 * still and the sprite only shows while the gem is turned (its class must position it: the
 * sprite is laid over the still). `when` (> 0 = shown) skips drawing while the gem is hidden.
 */
export function GemSprite({
  angle,
  smooth,
  still = false,
  when,
  label,
  className,
  style,
  ref,
  ...data
}: {
  angle: MotionValue<number>;
  smooth: boolean;
  still?: boolean;
  when?: MotionValue<number>;
  /** An accessible name (the brand gem); otherwise it is hidden from screen readers */
  label?: string;
  className?: string;
  style?: MotionStyle;
  ref?: Ref<HTMLSpanElement>;
  [data: `data-${string}`]: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const img = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx) return;
    const { image: sheet, ready } = loadSheet(GEM.sprite);
    let shown = '';
    let cancelled = false;
    const draw = () => {
      if (when && when.get() <= 0) return void (shown = '');
      const a = angle.get();
      if (still && img.current) {
        const rest = atRest(a);
        img.current.style.visibility = rest ? '' : 'hidden';
        c.style.visibility = rest ? 'hidden' : '';
        if (rest) return void (shown = '');
      }
      if (!sheet.complete || !sheet.naturalWidth) return;
      const f = frameAt(a);
      const i = Math.floor(f);
      const mix = smooth ? f - i : 0;
      const key = smooth ? `${i}:${mix.toFixed(3)}` : String(Math.round(f));
      if (key === shown) return;
      shown = key;
      const { cols, size: px, crop } = GEM_TURN;
      const cell = (n: number) => [(n % cols) * px + crop.inset, Math.floor(n / cols) * px + crop.inset] as const;
      ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, c.width, c.height);
      ctx.drawImage(sheet, ...cell(smooth ? i : Math.round(f)), crop.size, crop.size, 0, 0, c.width, c.height);
      if (smooth && mix > 0.001 && i + 1 < GEM_TURN.frames) {
        // The next frame over it: the gem's tile is the same in every frame, so this blends the two stars
        ctx.globalAlpha = mix;
        ctx.drawImage(sheet, ...cell(i + 1), crop.size, crop.size, 0, 0, c.width, c.height);
        ctx.globalAlpha = 1;
      }
    };
    ready.then(() => !cancelled && draw());
    draw();
    const offs = [angle.on('change', draw), when?.on('change', draw)];
    return () => {
      cancelled = true;
      offs.forEach((off) => off?.());
    };
  }, [angle, smooth, still, when]);

  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true as const };
  if (!still) {
    return (
      <motion.span ref={ref} className={className} style={{ display: 'block', ...style }} {...a11y} {...data}>
        <canvas ref={canvas} width={GEM_TURN.size} height={GEM_TURN.size} style={{ display: 'block', width: '100%', height: '100%' }} />
      </motion.span>
    );
  }
  return (
    <motion.span ref={ref} className={className} style={{ display: 'block', ...style }} {...a11y} {...data}>
      <img ref={img} src={GEM.tile} alt="" style={{ display: 'block', width: '100%', height: '100%' }} />
      <canvas
        ref={canvas}
        width={GEM_TURN.size}
        height={GEM_TURN.size}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      />
    </motion.span>
  );
}
