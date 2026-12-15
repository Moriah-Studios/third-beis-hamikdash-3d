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
    rollupOptions: {
      output: {
        // Rolldown follows dependencies recursively in manualChunks. Let
        // import() split the four optional entries so they stay off the
        // preload list and cannot pull shared scene code into a lazy chunk.
        manualChunks(id) {
          if (id.includes('/node_modules/three/') && !id.endsWith('/GLTFExporter.js')) return 'three-vendor';
        },
        chunkFileNames({ name }) {
          const lazy: Record<string, string> = {
            GLTFExporter: 'gltf-exporter',
            templeEras: 'eras',
            shittahVisuals: 'shittos-3d',
            avodahSequences: 'avodah-3d',
          };
          return `assets/${lazy[name] ?? '[name]'}-[hash].js`;
        },
      },
    },
  },
});
