import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/global.css';
import { App } from './App';
import { TuningProvider } from './motion/tuning';

const root = createRoot(document.getElementById('root')!);

// The live site is built with VITE_DIALS=0 (a hosting environment variable, never in a .env file): the page reads its
// motion from src/spec/motion.ts and DialKit is left out of the build. Everywhere else (localhost, the reference link)
// the inspect build adds DialKit's tuning panel and the intro's timeline dock (src/dev/inspect.tsx).
if (import.meta.env.VITE_DIALS !== '0') {
  void import('./dev/inspect').then(({ mountInspect }) => mountInspect(root));
} else {
  root.render(
    <StrictMode>
      <TuningProvider>
        <App />
      </TuningProvider>
    </StrictMode>,
  );
}
