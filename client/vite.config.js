import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/* Two builds from one codebase:
 *   npm run build         → talks to the Node/SQLite backend
 *   npm run build:static  → VITE_LOCAL=1, everything in localStorage, for
 *                           GitHub Pages, which cannot run a server
 *
 * BASE_PATH is set by the Pages workflow to "/<repo>/" because the site is
 * served from a subdirectory rather than the domain root. */
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [react()],
  server: {
    port: 5173,
    // shared/ lives above the Vite root, so dev has to be allowed to read it
    fs: { allow: ['..'] },
    proxy: { '/api': 'http://localhost:3001' },
  },
  build: {
    outDir: process.env.VITE_LOCAL === '1' ? 'dist-static' : 'dist',
    emptyOutDir: true,
  },
});
