import { useEffect, useRef } from 'react';
import { createSatinRenderer, type SatinRenderer } from './satin';
import { SATIN_DEFAULTS, SATIN_T0, type SatinParams } from './satinParams';

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * Animated Satin fold at the top of the page. It scrolls with the content (Figma's scrolled
 * state moves it up with the page). Frame one equals the Figma still. Pauses when the tab is
 * hidden or the satin has scrolled out of view, and holds the still frame under
 * prefers-reduced-motion. `width` is the page's layout width in content px, `k` the zoom.
 */
export function SatinBackdrop({
  className,
  params = SATIN_DEFAULTS,
  playing = true,
  width,
  k,
}: {
  className?: string;
  params?: SatinParams;
  playing?: boolean;
  width: number;
  k: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scene = useRef<SatinRenderer | null>(null);
  const live = useRef({ params, playing, width, k });
  live.current = { params, playing, width, k };
  const clock = useRef(SATIN_T0);

  useEffect(() => {
    const canvas = ref.current!;
    const s = createSatinRenderer(canvas, live.current.params);
    if (!s) return;
    scene.current = s;
    s.resize(live.current.width, live.current.k);
    s.draw(clock.current);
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
      s.draw(clock.current);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      s.destroy();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    if (!scene.current) return;
    scene.current.resize(width, k);
    scene.current.draw(clock.current);
  }, [width, k]);

  useEffect(() => {
    if (!scene.current) return;
    scene.current.update(params);
    scene.current.draw(clock.current);
  }, [params]);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
