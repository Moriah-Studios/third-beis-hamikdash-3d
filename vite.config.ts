import { defineConfig } from 'vite';

// `base: './'` keeps every asset URL relative, so the same build works from
// GitHub Pages sub-paths, a local static server and the dev server.
export default defineConfig({
  base: './',
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
  build: {
    target: 'es2022',
    outDir: 'dist',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1600,
  },
});
