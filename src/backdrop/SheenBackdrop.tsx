import { useEffect, useRef } from 'react';
import { createSheenRenderer, SHEEN_DEFAULTS, type SheenParams, type SheenRenderer } from './sheen';
import s from './SheenBackdrop.module.css';

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * Animated Liquid sheen at the top of the page, in the Satin fold's place: the same 560 px frame,
 * scrolling with the content and fading into the page. As in the studio, the field is zoomed 6 %
 * so its soft edges stay outside the frame. Pauses when the tab is hidden or the sheen has
 * scrolled out of view, and holds still under prefers-reduced-motion.
 */
export function SheenBackdrop({ className, params = SHEEN_DEFAULTS, playing = true }: { className?: string; params?: SheenParams; playing?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scene = useRef<SheenRenderer | null>(null);
  const live = useRef({ params, playing });
  live.current = { params, playing };
  const clock = useRef(0);

  useEffect(() => {
    const canvas = ref.current!;
    const r = createSheenRenderer(canvas, live.current.params);
    if (!r) return;
    scene.current = r;
    r.draw(clock.current);
    let visible = true;
    const io = new IntersectionObserver((es) => (visible = es[0]?.isIntersecting ?? true));
    io.observe(canvas);
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (document.hidden || !visible || !live.current.playing || prefersReducedMotion()) return;
      clock.current += dt * live.current.params.speed;
      r.draw(clock.current);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    if (!scene.current) return;
    scene.current.update(params);
    scene.current.draw(clock.current);
  }, [params]);

  const mask = `linear-gradient(to bottom, #000 ${params.fade * 100}%, transparent 100%)`;
  return (
    <div className={`${s.frame} ${className ?? ''}`} style={{ maskImage: mask, WebkitMaskImage: mask }} aria-hidden="true">
      <canvas ref={ref} className={s.field} data-backdrop="sheen" />
    </div>
  );
}
