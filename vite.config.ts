import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: process.env.PAGES_BASE || '/',
  server: { fs: { strict: true, allow: ['.'] } },
  build: {
    sourcemap: false,
    // One bundle on purpose: the offline copy inlines everything into a single file.
    chunkSizeWarningLimit: 700,
    // The artifact host answers 403 to separate font requests, so woff2 fonts go inside the CSS.
    assetsInlineLimit: (file) => (file.endsWith('.woff2') ? true : undefined),
  },
  test: {
    // Tests run on a frozen copy of the live data, so changes made during the trip (and the
    // `live pull` that copies them into the app) never break them. tests/liveNow.test.ts checks
    // the real copy.
    alias: [
      {
        find: /^.*\/live-seed\.json$/,
        replacement: fileURLToPath(new URL('./tests/fixtures/live-seed.json', import.meta.url)),
      },
    ],
  },
});
