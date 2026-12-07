import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

/**
 * The hand-off hub (hub/): the clips, the intro timeline and every motion value, read from src/spec/motion.ts when it's
 * built, so it always matches the code. `npm run hub` serves it locally; `npm run build:links` puts it at /hub/.
 * Its clips are in hub/public/clips (made by `npm run clips`).
 */
export default defineConfig({
  root: resolve(import.meta.dirname, 'hub'),
  base: '/hub/',
  plugins: [react()],
  server: { port: 5187, strictPort: true },
  build: { outDir: resolve(import.meta.dirname, 'dist/hub'), emptyOutDir: true },
});
