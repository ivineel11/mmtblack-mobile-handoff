import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { motion } from 'motion/react';
import { Brand } from './components/Brand';
import { ProgressCard } from './components/ProgressCard';
import { Earnings } from './components/Earnings';
import { Benefits } from './components/Benefits';
import { About } from './components/About';
import { CompareTable } from './components/CompareTable';
import { Footer } from './components/Footer';
import { BenefitDetailsLayer } from './components/BenefitDetails';
import { useBenefitDetails } from './components/benefitDetailsStore';
import { AppBar } from './components/AppBar';
import { FloatingButton } from './components/FloatingButton';
import { NavBar } from './components/SystemBars';
import { Skeleton } from './components/Skeleton';
import { SheenBackdrop } from './backdrop/SheenBackdrop';
import type { SheenParams } from './backdrop/sheen';
import { BootProvider, useBoot } from './motion/Boot';
import { useTuning } from './motion/tuning';
import { clipStyle } from './motion/intro';
import { fitFor, scrollerRef, setFit, useFit } from './layout';
import s from './App.module.css';

const query = new URLSearchParams(location.search);
// A phone (or ?screen=full) shows the page full screen; a wider window shows it on a preview
// phone of the Preview panel's size
const FULL_QUERY = '(max-width: 599px)';
const forcedFull = query.get('screen') === 'full';

function useFullScreen() {
  const [full, setFull] = useState(() => forcedFull || window.matchMedia(FULL_QUERY).matches);
  useEffect(() => {
    if (forcedFull) return;
    const mq = window.matchMedia(FULL_QUERY);
    const on = () => setFull(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return full;
}

/** The phone screen's size (css px, before the preview's fit-to-window scale) */
function useScreenSize(el: React.RefObject<HTMLElement | null>) {
  const [size, setSize] = useState({ w: 360, h: 800 });
  useLayoutEffect(() => {
    const node = el.current;
    if (!node) return;
    const measure = () => setSize((p) => (p.w === node.offsetWidth && p.h === node.offsetHeight ? p : { w: node.offsetWidth, h: node.offsetHeight }));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(node);
    return () => ro.disconnect();
  }, [el]);
  return size;
}

/** The preview phone scaled down to fit a short window (Preview · Fit to window) */
/** Room the timeline dock takes along the bottom of the window when DialKit shows (main.tsx) */
const DOCK = 72;

function useWindowFit(w: number, h: number, on: boolean) {
  const dock = document.documentElement.hasAttribute('data-dials') ? DOCK : 0;
  const calc = () => (on ? Math.min(1, (window.innerHeight - 48 - dock) / h, (window.innerWidth - 48) / w) : 1);
  const [scale, setScale] = useState(calc);
  useEffect(() => {
    const update = () => setScale(calc());
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [w, h, on]); // eslint-disable-line react-hooks/exhaustive-deps
  return scale;
}

function Shell() {
  const { phase } = useBoot();
  const { preview, backdrop } = useTuning();
  const full = useFullScreen();
  const bars = preview.bars === 'show' || (preview.bars === 'auto' && !full);

  const device = useRef<HTMLDivElement>(null);
  const screen = useScreenSize(device);
  const windowFit = useWindowFit(preview.width, preview.height, !full && preview.fit);

  // How the 360 design fits this screen (layout.ts): the zoom and the width it is laid out at
  useLayoutEffect(() => setFit(fitFor(screen.w, preview.grow)), [screen.w, preview.grow]);
  const fit = useFit();

  // Lengths the page and its bars share, in content px (the zoom grows them): the status bar
  // (Figma's 40 on the preview phone, the phone's own inset on a real one), the app bar's
  // bottom edge and the navigation bar
  const vars = {
    '--k': fit.k,
    '--status': bars ? '40px' : `calc(env(safe-area-inset-top, 0px) / ${fit.k})`,
    '--nav': bars ? '24px' : `calc(env(safe-area-inset-bottom, 0px) / ${fit.k})`,
    '--bar': 'calc(var(--status) + 56px)',
  } as CSSProperties;

  return (
    <div className={full ? s.full : s.stage}>
      <div
        ref={device}
        className={full ? s.screen : `${s.screen} ${s.device}`}
        style={{ ...vars, ...(full ? {} : { width: preview.width, height: preview.height, scale: windowFit }) }}
      >
        <div ref={(el) => void (scrollerRef.current = el)} className={s.scroller} data-locked={phase === 'loading' || undefined}>
          <div className={s.page} data-page="" style={{ width: fit.layoutWidth }}>
            <motion.div className={s.backdrop} style={clipStyle('Backdrop.Fade in')} data-backdrop-layer="">
              <Sheen params={backdrop.sheen} moving={backdrop.sheenMoving} />
            </motion.div>
            {/* While the page loads: the first screen in grey, under the content (Skeleton.tsx) */}
            <Skeleton />
            <main className={s.content} style={{ width: fit.columnWidth }} aria-busy={phase !== 'entering'}>
              <Brand />
              <div className={s.hero}>
                <ProgressCard />
                <Earnings />
              </div>
              <div className={s.body}>
                <Benefits />
                {/* Everything under the Benefits list: it slides down as View more benefits opens the list */}
                <div className={s.belowBenefits}>
                  <About />
                  <CompareTable />
                </div>
              </div>
              <Footer />
            </main>
          </div>
        </div>
        <AppBar bars={bars} />
        <FloatingButton />
        {bars ? <NavBar /> : null}
        <BenefitDetailsLayer />
      </div>
    </div>
  );
}

/**
 * The Liquid sheen, the backdrop, which holds still while the benefit details carousel is up (under the scrim's blur) and
 * moves again once the card is back in its row: starting it as the card closes, under the blur still fading, cost
 * frames on a slowed phone (2026-12-04). Only this listens to the card, so opening one doesn't re-render the whole page
 * (a dropped frame on a phone, right at the tap).
 */
function Sheen({ params, moving }: { params: SheenParams; moving: boolean }) {
  const details = useBenefitDetails();
  const still = !!details;
  return <SheenBackdrop className={s.canvas} params={params} playing={moving && !still} />;
}

export function App() {
  return (
    <BootProvider>
      <Shell />
    </BootProvider>
  );
}
