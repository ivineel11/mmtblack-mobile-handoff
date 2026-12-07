import { useEffect, useRef } from 'react';
import { animate, motion, useMotionValue, useTransform, type MotionValue } from 'motion/react';
import { appBarTitle, darkAppBarTitle } from '../data/landing';
import { useTheme } from '../theme';
import { useBoot } from '../motion/Boot';
import { LOGO_STILL } from '../motion/loader';
import { toMotion, useTuning } from '../motion/tuning';
import { scrollerRef, useFit } from '../layout';
import { StatusBar } from './SystemBars';
import { useIcon } from '../icons';
import s_ from './AppBar.module.css';

/** The brand's tier line (MMTBLACK PLATINUM under the name): the title appears once it has passed under the bar */
export const appBarAnchor: { tier: HTMLElement | null } = { tier: null };

/** An element's top in the page's content px (offsetTop ignores the zoom and the entry's rise) */
function contentTop(el: HTMLElement) {
  let y = 0;
  let n: HTMLElement | null = el;
  while (n && !n.hasAttribute('data-page')) {
    y += n.offsetTop;
    n = n.offsetParent as HTMLElement | null;
  }
  return y;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/**
 * The status bar and top app bar (Figma 3003:34451, Top App Bar). Transparent over the satin at
 * the top of the page, so the page shows through; as the page scrolls underneath they fill
 * white (App bar · Fill from / to), and the logo with MMTBLACK PLATINUM appears in the middle
 * of the bar once the brand's own MMTBLACK PLATINUM has scrolled under it. The back arrow
 * stays put throughout.
 */
export function AppBar({ bars }: { bars: boolean }) {
  const icon = useIcon();
  const { appBar: a } = useTuning();
  const { reduced } = useBoot();
  const fit = useFit();
  // The page's scroll, read straight from the screen and never above the top: pulling past the top
  // (Safari's rubber band and pull to refresh) reports a position above 0, which must read as the
  // top, so the bar stays clear and its title hidden until the page really scrolls under it.
  const scrollTop = useMotionValue(0);
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const read = () => scrollTop.set(Math.max(0, el.scrollTop || 0));
    read();
    el.addEventListener('scroll', read, { passive: true });
    return () => el.removeEventListener('scroll', read);
  }, [scrollTop]);
  // Scroll in content px (the page is zoomed by k)
  const y = useTransform(() => scrollTop.get() / fit.k);

  const fill = useTransform(() => {
    const span = Math.max(1, a.fillTo - a.fillFrom);
    return clamp01((y.get() - a.fillFrom) / span);
  });

  // Where the title starts: the tier line's bottom passing the bar's bottom edge, + Title point
  const anchor = useRef<number | null>(null);
  useEffect(() => void (anchor.current = null), [fit, bars]);
  const start = () => {
    if (anchor.current === null) {
      const tier = appBarAnchor.tier;
      const bar = document.querySelector<HTMLElement>('[data-app-bar]');
      if (!tier || !bar) return Infinity;
      anchor.current = contentTop(tier) + tier.offsetHeight - bar.offsetHeight;
    }
    return anchor.current + a.point;
  };

  // Follows scroll: the title's progress is the scroll past the point. Plays at point: it
  // plays on its own once the point is passed (and back when scrolled above it).
  const played = useMotionValue(0);
  const progress = useTransform(() => (a.title === 'scroll' ? clamp01((y.get() - start()) / Math.max(1, a.distance)) : played.get()));
  useEffect(() => {
    if (a.title !== 'point') return;
    let target = -1;
    const check = (v: number) => {
      const next = v >= start() ? 1 : 0;
      if (next === target) return;
      target = next;
      animate(played, next, reduced ? { duration: 0 } : toMotion(a.motion));
    };
    check(y.get());
    return y.on('change', check);
  }, [a.title, a.motion, a.point, reduced, y, played]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={s_.appBar} data-app-bar="">
      <motion.span className={s_.fill} style={{ opacity: fill }} aria-hidden="true" data-bar-fill="" />
      {bars ? <StatusBar /> : null}
      <div className={s_.bar}>
        <a className={`${s_.back} hit`} href="#back" aria-label="Back">
          <img src={icon('/assets/icons/back.svg')} width={24} height={24} alt="" />
        </a>
        <Title progress={progress} rise={reduced ? 0 : a.rise} blur={reduced ? 0 : a.blur} />
      </div>
    </div>
  );
}

function Title({ progress, rise, blur }: { progress: MotionValue<number>; rise: number; blur: number }) {
  const ty = useTransform(progress, (p) => (1 - p) * rise);
  const filter = useTransform(progress, (p) => (blur && p < 0.999 ? `blur(${(1 - p) * blur}px)` : 'none'));
  const theme = useTheme();
  // The brand block already says this to a screen reader
  return (
    <motion.p className={s_.title} style={{ opacity: progress, y: ty, filter }} aria-hidden="true" data-bar-title="">
      <img src={LOGO_STILL} width={24} height={24} alt="" />
      <span>{theme === 'dark' ? darkAppBarTitle : appBarTitle}</span>
    </motion.p>
  );
}
