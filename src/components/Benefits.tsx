import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { cubicBezier, motion, spring, type Variants } from 'motion/react';
import { benefits, type Benefit, type NewTag } from '../data/landing';
import { SECTIONS, SECTIONS_CLIP, clipStyle, clipValue } from '../motion/intro';
import { useBoot } from '../motion/Boot';
import { toCss, toMotion, useTuning } from '../motion/tuning';
import { EASE_OUT, s, timeScale } from '../motion/config';
import { sampleAt, sampleTransition, type BezierFactory, type SpringFactory } from '../motion/containerTransform';
import { benefitDetails, useBenefitDetails } from './benefitDetailsStore';
import { predecode } from './cardPictures';
import { SectionTitle } from './SectionTitle';
import s_ from './Benefits.module.css';

/** Keyframes every 1/120 s, as for the details card */
const STEP = 1000 / 120;
type ListRun = { values: number[]; k: number; anims: Animation[] };

/**
 * Your Membership Benefits (Figma 3282:33393, 2026-12-04): the first three benefits and View more benefits in one white
 * list. The intro's third section: title and list enter together in one piece (the Sections bar on the timeline),
 * nothing inside them animating (Vineel's stagger intro, 2026-11-27).
 *
 * View more benefits opens the list to its other five rows (two more since 2026-12-07) and closes it again (Figma 3282:32502, 2026-11-29): the
 * chevron turns from down to up and the rows fade and rise in one after another (View more benefits dials). The list is
 * laid out open at once; a window (clip-path) over it grows down on one spring while View more benefits and the sections
 * below slide down with it (transform), so nothing is laid out per frame and the browser plays it on its own. Closing
 * runs it back, then lays the list out closed.
 *
 * Every row has a details card (Figma section 3064:5900), so each is a button: a tap grows it into its card, in the
 * carousel of every card (BenefitDetails.tsx, Figma 3282:33359). The row of the card in focus stays empty while the
 * carousel is up; the card shrinks back into it.
 */
export function Benefits() {
  const { reduced: still, phase } = useBoot();
  const list = useRef<HTMLDivElement>(null);
  const t = useTuning().more;
  /** Open, as the button says; and whether the other rows are laid out (until the list has finished closing) */
  const [expanded, setExpanded] = useState(false);
  const [laidOut, setLaidOut] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const moreItem = useRef<HTMLDivElement>(null);
  const running = useRef<ListRun | null>(null);
  const progress = useRef(0);
  const pending = useRef<0 | 1 | null>(null);
  const live = useRef({ t, still });
  live.current = { t, still };
  // The chevron's turn: a CSS transition on the open or close spring (as a linear() curve)
  const timing = { '--more-t': still ? '0s' : toCss(expanded ? t.open : t.close) } as CSSProperties;
  const first = benefits.items.slice(0, benefits.shown);
  const rest = benefits.items.slice(benefits.shown);

  // Decode the pictures ahead of a tap, once the page is in (the intro): a tap on any row opens the carousel of every card
  const entering = phase === 'entering';
  useEffect(() => {
    if (entering) benefits.items.forEach((b) => predecode(b.details));
  }, [entering]);

  const toggle = () => {
    const to = expanded ? 0 : 1;
    pending.current = to;
    setExpanded(!expanded);
    if (to) setLaidOut(true);
  };

  // After the list is laid out open (or before it is laid out closed), run the window and the slide on the spring,
  // from wherever a running one has got to, with its speed
  useLayoutEffect(() => {
    const to = pending.current;
    if (to === null) return;
    pending.current = null;
    const el = list.current;
    const w = wrap.current;
    const item = moreItem.current;
    if (!el || !w || !item) return;
    const below = el.closest('section')?.nextElementSibling as HTMLElement | null;
    const r0 = running.current;
    const at = r0 ? sampleAt(r0.values, STEP, Number(r0.anims[0]?.currentTime ?? 0) / r0.k) : { value: progress.current, velocity: 0 };
    r0?.anims.forEach((a) => a.cancel());
    running.current = null;
    // The other rows' height in the list's own px (the page's zoom and the preview's fit taken out)
    const ratio = el.getBoundingClientRect().width / (el.offsetWidth || 1) || 1;
    const delta = w.getBoundingClientRect().height / ratio;
    const { t: tune, still: instant } = live.current;
    if (instant || !delta) {
      progress.current = to;
      if (!to) setLaidOut(false);
      return;
    }
    const px = delta * ratio;
    const { values } = sampleTransition(to ? tune.open : tune.close, at.value, to, {
      velocity: at.velocity,
      step: STEP,
      settled: (x, v) => Math.abs(to - x) * px < 0.3 && Math.abs(v) * px < 6,
      spring: spring as unknown as SpringFactory,
      bezier: cubicBezier as unknown as BezierFactory,
    });
    const k = timeScale.get();
    const opts: KeyframeAnimationOptions = { duration: Math.max(1, (values.length - 1) * STEP * k), easing: 'linear', fill: 'both' };
    const hidden = (x: number) => Math.round((1 - x) * delta * 100) / 100; // px of the open list still out of sight
    const slide = values.map((x) => ({ transform: `translateY(${-hidden(x)}px)` }));
    const anims = [
      el.animate(values.map((x) => ({ clipPath: `inset(0px 0px ${Math.max(0, hidden(x))}px 0px round 16px)` })), opts),
      item.animate(slide, opts),
      ...(below ? [below.animate(slide, opts)] : []),
    ];
    const r: ListRun = { values, k, anims };
    running.current = r;
    anims[0].finished.then(
      () => {
        if (running.current !== r) return;
        progress.current = to;
        if (to) {
          anims.forEach((a) => a.cancel());
          running.current = null;
        } else setLaidOut(false); // laid out closed; the window and the slide end in the same frame (below)
      },
      () => undefined,
    );
  }, [expanded]); // eslint-disable-line react-hooks/exhaustive-deps

  // Laid out closed: drop the window and the slide before the browser paints
  useLayoutEffect(() => {
    if (laidOut) return;
    running.current?.anims.forEach((a) => a.cancel());
    running.current = null;
  }, [laidOut]);

  return (
    <motion.section className={s_.section} aria-labelledby="benefits-title" style={clipStyle(SECTIONS_CLIP, SECTIONS.indexOf('benefits'))} data-entry="benefits">
      <SectionTitle id="benefits-title">{benefits.title}</SectionTitle>
      <div ref={list} className={s_.list} style={timing}>
        <ul className={s_.rows}>
          {first.map((b) => (
            <li key={b.id} className={s_.item}>
              <Row benefit={b} />
            </li>
          ))}
        </ul>
        {/* Closed, the other rows aren't laid out; closing, they take no taps or focus (inert) */}
        <div ref={wrap} id="more-benefits" className={`${s_.moreWrap} ${laidOut ? s_.open : ''}`} inert={!expanded}>
          <ul className={s_.moreRows}>
            {rest.map((b, i) => (
              <motion.li key={b.id} className={s_.item} initial={false} animate={expanded ? 'shown' : 'hidden'} variants={moreRow(i, still, t)}>
                <Row benefit={b} />
              </motion.li>
            ))}
          </ul>
        </div>
        <div ref={moreItem} className={`${s_.item} ${s_.moreItem}`}>
          <button type="button" className={`${s_.more} noLiga`} aria-expanded={expanded} aria-controls="more-benefits" onClick={toggle}>
            {benefits.more}
            {/* Figma's 20 gold chevron, turned down (closed) or up (open) */}
            <img className={s_.moreChev} src="/assets/icons/chev-20-gold.svg" width={20} height={20} alt="" />
          </button>
        </div>
      </div>
    </motion.section>
  );
}

/** One of the other rows as the list opens (in one after another: fade and rise) and closes (out together) */
function moreRow(i: number, reduced: boolean, t: ReturnType<typeof useTuning>['more']): Variants {
  if (reduced) {
    const fade = { duration: s(t.fadeMs), ease: 'linear' as const };
    return { hidden: { opacity: 0, transition: fade }, shown: { opacity: 1, transition: fade } };
  }
  const { rows } = t;
  const inT = toMotion(rows.motion, rows.delay + i * rows.step);
  const out = s(t.outMs);
  // Blur only when it has a size: blur(0) → blur(0) still costs a filter every frame
  const blur = rows.blur > 0;
  return {
    // Out together, then (unseen) back down to where they rise from next time
    hidden: {
      opacity: 0,
      y: rows.rise,
      ...(blur ? { filter: `blur(${rows.blur}px)` } : {}),
      transition: { opacity: { duration: out, ease: EASE_OUT }, y: { duration: 0, delay: out }, filter: { duration: 0, delay: out } },
    },
    shown: {
      opacity: 1,
      y: 0,
      ...(blur ? { filter: 'blur(0px)' } : {}),
      // A spring may overshoot the rise, never the fade
      transition: rows.motion.type === 'spring' ? { ...inT, opacity: { duration: s(350), delay: inT.delay, ease: EASE_OUT } } : inT,
      ...(blur ? { transitionEnd: { filter: 'none' } } : {}),
    },
  };
}

/** A benefit row: a button that grows into its details card */
function Row({ benefit: b }: { benefit: Benefit }) {
  const open = useBenefitDetails();
  const { reduced } = useBoot();
  if (!b.details) {
    return (
      <a className={s_.row} href={`#${b.id}`} data-benefit={b.id}>
        <RowFace benefit={b} />
      </a>
    );
  }
  return (
    <button
      type="button"
      // With reduced motion the card only fades in over the page, so the row stays where it is
      className={`${s_.row} ${open?.id === b.id && !reduced ? s_.away : ''}`}
      data-benefit={b.id}
      aria-haspopup="dialog"
      aria-expanded={open?.id === b.id}
      onPointerDown={() => predecode(b.details)}
      onClick={(e) => benefitDetails.open(b.id, e.currentTarget)}
    >
      <RowFace benefit={b} />
    </button>
  );
}

/** A row's content: the icon, the title and its tag, and the chevron. The card's surface carries it too (`still`). */
export function RowFace({ benefit: b, still = false }: { benefit: Benefit; still?: boolean }) {
  return (
    <span className={s_.line}>
      <span className={s_.iconTitle}>
        <img className={s_.icon} src={b.icon} width={36} height={36} alt="" draggable={false} />
        <span className={`${s_.text} ${b.newTag ? s_.withNew : ''}`}>
          <span className={s_.title}>{b.title}</span>
          {b.tag ? <span className={s_.tag}>{b.tag}</span> : null}
          {b.newTag ? <NewTagImage tag={b.newTag} still={still} /> : null}
        </span>
      </span>
      <img className="chev" src="/assets/icons/chev-20.svg" width={20} height={20} alt="" />
    </span>
  );
}

/** The benefit list's place in the Sections cascade: the tag waits for it to start fading in */
const BENEFITS_IN = SECTIONS.indexOf('benefits');
const blobs = new Map<string, Promise<Blob>>();
const blobOf = (src: string) => {
  let b = blobs.get(src);
  if (!b) blobs.set(src, (b = fetch(src).then((r) => r.blob())));
  return b;
};

/**
 * The "new" tag: plays once from its first frame the first time it is on screen after the list has started to come in
 * (on a 360 × 800 phone the list is below the first screen), and again on each replay of the intro. Each play is a fresh
 * blob URL: the browser shares one animation between images of one URL, and this one stops on its last frame. Reduced
 * motion and the details card show the last frame (Vineel, 2026-12-08).
 */
function NewTagImage({ tag, still }: { tag: NewTag; still: boolean }) {
  const { reduced } = useBoot();
  const animated = !still && !reduced;
  const box = useRef<HTMLSpanElement>(null);
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!animated || !el) return;
    const opacity = clipValue(SECTIONS_CLIP, 'opacity', BENEFITS_IN);
    let alive = true;
    let entered = false;
    let seen = false;
    let url: string | null = null;
    const play = () => {
      if (!entered || !seen || url) return;
      blobOf(tag.src).then(
        (b) => {
          if (!alive || !entered || url) return;
          url = URL.createObjectURL(b);
          setSrc(url);
        },
        () => alive && entered && setSrc(tag.src),
      );
    };
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      seen = true;
      play();
    });
    const onOpacity = (o: number) => {
      if (o > 0 === entered) return;
      entered = o > 0;
      if (entered) {
        void blobOf(tag.src); // fetched ahead, so the picture is there the moment it's seen
        return play();
      }
      // A replay of the intro: back to waiting, and to being seen again
      if (url) URL.revokeObjectURL(url);
      url = null;
      seen = false;
      setSrc(null);
      io.unobserve(el);
      io.observe(el);
    };
    io.observe(el);
    onOpacity(opacity.get());
    const off = opacity.on('change', onOpacity);
    return () => {
      alive = false;
      off();
      io.disconnect();
      if (url) URL.revokeObjectURL(url);
      setSrc(null);
    };
  }, [animated, tag.src]);

  const shown = animated ? src : tag.still;
  return (
    <span ref={box} className={s_.newTag} data-new-tag="">
      {shown ? <img src={shown} alt={tag.alt} draggable={false} /> : null}
    </span>
  );
}

/** Class names for the row's content inside the card's surface (BenefitDetails.tsx) */
export const rowClasses = { row: s_.row, list: s_.list };
