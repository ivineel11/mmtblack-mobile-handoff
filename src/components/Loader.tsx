import { useLayoutEffect, useRef } from 'react';
import { motion, useTransform } from 'motion/react';
import { useBoot } from '../motion/Boot';
import { useTuning } from '../motion/tuning';
import { clipStyle } from '../motion/intro';
import { anchors, gemRotate, gemSize, gemStage, gemX, gemY } from '../motion/flight';
import { gemAngle } from '../motion/spin';
import { useFit } from '../layout';
import { GemSprite } from './GemSprite';
import { PathEditor } from './PathEditor';
import s_ from './Loader.module.css';

/**
 * The gem loader over the live Satin fold, in the middle of the phone screen. Its timing is on
 * the intro timeline: the gem fades in (Loader · Gem in), turns (Loader · Gem turn, drawn
 * frame by frame from a sprite, once more for every turn the load takes), then flies up to
 * the brand gem at the top of the page (Gem flight), turning as it goes (Gem spin). This
 * layer isn't zoomed, so its sizes are the dials × the page's zoom.
 */
export function Loader() {
  const { phase } = useBoot();
  const { look, smoothFrames } = useTuning();
  const { k } = useFit();
  const gem = look.gemSize * k;
  const layer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    anchors.layer = layer.current;
    return () => {
      anchors.layer = null;
    };
  }, []);

  const inLoader = useTransform(gemStage, (s): number => (s === 0 ? 1 : 0));
  const flying = useTransform(gemStage, (s): number => (s === 1 ? 1 : 0));

  return (
    <>
      <div ref={layer} data-loader="" className={s_.loader} role="status">
        <motion.div className={s_.stage} style={{ width: gem, height: gem, opacity: inLoader }}>
          <motion.div style={clipStyle('Loader.Gem in')}>
            <GemSprite angle={gemAngle} smooth={smoothFrames} when={inLoader} className={s_.gem} style={{ width: gem, height: gem }} />
          </motion.div>
        </motion.div>
        {/* The same gem, carried to the brand by the Gem flight clip, still turning; facing front it is
            the crisp still, as the brand gem it hands over to */}
        <GemSprite
          angle={gemAngle}
          smooth={smoothFrames}
          still
          when={flying}
          className={s_.flying}
          style={{ x: gemX, y: gemY, rotate: gemRotate, width: gemSize, height: gemSize, opacity: flying }}
          data-flying-gem=""
        />
        {phase === 'loading' ? <span className="srOnly">Loading your MMTBLACK membership</span> : null}
      </div>
      {/* Gem hand-off · Edit path on page: the flight path with draggable handles (authoring) */}
      <PathEditor />
    </>
  );
}
