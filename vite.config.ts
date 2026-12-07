import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5182 },
  // One script and one stylesheet: the inspect build loads its DialKit tooling (src/dev/inspect.tsx) with a dynamic
  // import, kept in the same file so the single-file preview (scripts/inline-preview.mjs) still works. The live build
  // (VITE_DIALS=0) leaves that import, and DialKit, out altogether.
  build: { rollupOptions: { output: { inlineDynamicImports: true } } },
});
