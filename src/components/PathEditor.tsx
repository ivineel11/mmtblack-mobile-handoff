import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { setPathHandles, useTuning } from '../motion/tuning';
import { flightCurve, flightEnds, flightFrames, pointHandle, type FlightPath } from '../motion/flight';
import s_ from './PathEditor.module.css';

type P = { x: number; y: number };
// ox, oy: where the page's layer sits on screen (moves with the review zoom's scroll)
type Geo = { from: P; to: P; h1: P; h2: P; k: number; dots: P[]; ox: number; oy: number };

/**
 * Gem hand-off · Edit path on page: the gem's flight path drawn over the page, After
 * Effects style. The two squares are the ends (the loader gem's centre and the tile gem's
 * centre, which the layout decides); drag the round handles to shape the curve. Each dot
 * is where the gem is at one frame (1/30 s) of the Gem flight clip, so bunched dots are
 * slow and spread ones fast. Drags go straight into the panel's Out and In pads,
 * saved like any other dial. Replay intro (or scrub the dock) to watch the gem fly it.
 */
export function PathEditor() {
  const { path } = useTuning();
  return path.edit ? <Editor path={path} /> : null;
}

function Editor({ path }: { path: FlightPath }) {
  const box = useRef<HTMLDivElement>(null);
  const live = useRef(path);
  live.current = path;
  const [geo, setGeo] = useState<Geo | null>(null);
  const [dragging, setDragging] = useState<'out' | 'in' | null>(null);

  // The ends move with the layout (resize, 4K, the review zoom): follow them every frame,
  // re-rendering only when something has moved
  useEffect(() => {
    let raf = 0;
    let last = '';
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const ends = flightEnds();
      if (!ends) return;
      const c = flightCurve(ends.from, ends.to, live.current);
      const r = box.current?.getBoundingClientRect();
      const g: Geo = { from: ends.from, to: ends.to, h1: c.h1, h2: c.h2, k: ends.k, dots: flightFrames.travel.map((t) => c.point(t)), ox: r?.left ?? 0, oy: r?.top ?? 0 };
      const key = JSON.stringify(g, (_, v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v));
      if (key !== last) {
        last = key;
        setGeo(g);
      }
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, []);

  if (!geo) return null;
  const { from, to, h1, h2, k, dots, ox, oy } = geo;
  // Constant on-screen size, whatever the review zoom
  const px = (v: number) => v / k;
  const curve = `M${from.x} ${from.y}C${h1.x} ${h1.y} ${h2.x} ${h2.y} ${to.x} ${to.y}`;

  const toLocal = (e: PointerEvent): P => {
    const r = box.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / k, y: (e.clientY - r.top) / k };
  };
  const grab = (which: 'out' | 'in') => ({
    onPointerDown: (e: PointerEvent<SVGGElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragging(which);
    },
    onPointerMove: (e: PointerEvent<SVGGElement>) => {
      if (dragging !== which) return;
      const anchor = which === 'out' ? from : to;
      setPathHandles({ [which]: pointHandle(anchor, from, to, toLocal(e)) });
    },
    onPointerUp: () => setDragging(null),
    onPointerCancel: () => setDragging(null),
  });

  const handle = (which: 'out' | 'in', anchor: P, h: P, label: string) => (
    <g className={s_.handle} data-dragging={dragging === which || undefined} {...grab(which)}>
      <line x1={anchor.x} y1={anchor.y} x2={h.x} y2={h.y} className={s_.arm} strokeWidth={px(1)} />
      <circle cx={h.x} cy={h.y} r={px(16)} className={s_.hit} />
      <circle cx={h.x} cy={h.y} r={px(5.5)} className={s_.knob} strokeWidth={px(1.5)} />
      <text x={h.x + px(10)} y={h.y - px(10)} className={s_.label} fontSize={px(11)}>
        {label}
      </text>
    </g>
  );
  const square = (p: P) => <rect x={p.x - px(4)} y={p.y - px(4)} width={px(8)} height={px(8)} className={s_.anchor} strokeWidth={px(1.5)} />;

  return (
    <>
      {/* The path sits with the page, under the DialKit panel and the timeline dock */}
      <div ref={box} className={s_.editor} aria-hidden="true">
        <svg className={s_.svg}>
          {/* A soft white casing under the line keeps it readable over text and cards */}
          <path d={curve} className={s_.casing} strokeWidth={px(4)} />
          <path d={curve} className={s_.path} strokeWidth={px(1.5)} />
          {dots.map((d, i) => (
            <circle key={i} cx={d.x} cy={d.y} r={px(2)} className={s_.dot} />
          ))}
          {square(from)}
          {square(to)}
        </svg>
      </div>
      {/* The handles sit above both, so one under the dock (Out, at 1920 × 1080) can still be grabbed */}
      {createPortal(
        <div className={`${s_.editor} ${s_.handles}`} aria-hidden="true">
          <svg className={s_.svg}>
            <g transform={`translate(${ox} ${oy}) scale(${k})`}>
              {handle('out', from, h1, 'Out')}
              {handle('in', to, h2, 'In')}
            </g>
          </svg>
        </div>,
        document.body,
      )}
    </>
  );
}
