import { StrictMode } from 'react';
import type { Root } from 'react-dom/client';
import { DialRoot, DialTimeline } from 'dialkit';
import 'dialkit/styles.css';
import './dialkit-layout.css';
import { App } from '../App';
import { setTransport } from '../motion/timeline';
import { keepPanelAboveDock } from './dialLayout';
import { DialTuningProvider } from './dials';
import { installFreshDefaults } from './freshDefaults';
import { InspectTimeline, dialTransport } from './introTimeline';
import { enableTimelineSelect } from './timelineSelect';

/**
 * The inspect build (localhost and the reference link): the page with DialKit's tuning panel and the intro's timeline
 * dock, both starting from src/spec/motion.ts. The live build (VITE_DIALS=0) never loads this file or DialKit.
 *
 * ?dials=0 hides the panel and the dock (the values they hold still apply). Both start minimized on every load. A phone
 * never shows them: they need the room the preview phone leaves around it.
 */
export function mountInspect(root: Root) {
  const query = new URLSearchParams(location.search);
  const phone = window.matchMedia('(max-width: 599px)').matches;
  const dials = query.get('dials') !== '0' && query.get('panel') !== '0' && !phone;

  // Tuning is saved in the browser, and a default changed in the spec replaces the saved value for that control
  installFreshDefaults({ save: true });
  // The page plays the intro on the dock's playhead
  setTransport(dialTransport());

  if (dials) {
    // The preview phone leaves room for the timeline dock along the bottom (App.module.css)
    document.documentElement.dataset.dials = '';
    keepPanelAboveDock();
    enableTimelineSelect(); // Shift-click bars in the timeline to move them together
  }

  root.render(
    <StrictMode>
      <DialTuningProvider>
        <InspectTimeline />
        <App />
      </DialTuningProvider>
      {dials ? <DialRoot position="top-right" theme="light" productionEnabled defaultOpen={false} /> : null}
      {dials ? <DialTimeline theme="light" productionEnabled defaultOpen={false} /> : null}
    </StrictMode>,
  );
}
