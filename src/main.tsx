import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DialRoot, DialTimeline } from 'dialkit';
import 'dialkit/styles.css';
import './dev/dialkit-layout.css';
import './styles/global.css';
import './theme'; // light or dark, before the first render
import { App } from './App';
import { TuningProvider } from './motion/tuning';
import { keepPanelAboveDock } from './dev/dialLayout';
import { enableTimelineSelect } from './dev/timelineSelect';
import { installFreshDefaults } from './dev/freshDefaults';

const query = new URLSearchParams(location.search);
// ?dials=0 hides the DialKit panel and timeline (the values they hold still apply). Both start
// minimized on every load; click to expand. A live site would be built with VITE_DIALS=0 (a
// hosting environment variable, never in a .env file), so tuning happens on localhost.
// A phone never shows them: they need the room the preview phone leaves around it.
const phone = window.matchMedia('(max-width: 599px)').matches;
const dials = import.meta.env.VITE_DIALS !== '0' && query.get('dials') !== '0' && query.get('panel') !== '0' && !phone;

// The live build saves no dial values, so every visit gets the defaults in code. Elsewhere tuning
// is saved, and a default changed in code replaces the saved value for that control.
installFreshDefaults({ save: import.meta.env.VITE_DIALS !== '0' });

if (dials) {
  // The preview phone leaves room for the timeline dock along the bottom (App.module.css)
  document.documentElement.dataset.dials = '';
  keepPanelAboveDock();
  enableTimelineSelect(); // Shift-click bars in the timeline to move them together
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TuningProvider>
      <App />
    </TuningProvider>
    {dials ? <DialRoot position="top-right" theme="light" productionEnabled defaultOpen={false} /> : null}
    {dials ? <DialTimeline theme="light" productionEnabled defaultOpen={false} /> : null}
  </StrictMode>,
);
