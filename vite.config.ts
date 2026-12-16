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
        // Rolldown's manualChunks equivalent. Keep shared dimensions and era
        // data out of the optional chunks so neither is preloaded at boot.
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            { name: 'three-vendor', test: /\/node_modules\/three\/(?!.*\/GLTFExporter\.js$)/ },
            { name: 'present-day', test: /\/src\/builders\/presentDayMount\.ts$/ },
            { name: 'vr-xr', test: /\/src\/engine\/vrController\.ts$/ },
            { name: 'events-data', test: /\/src\/data\/events\.ts$/ },
            { name: 'festival-staging', test: /\/src\/builders\/festivalStaging\.ts$/ },
          ],
        },
        chunkFileNames({ name }) {
          const lazy: Record<string, string> = {
            GLTFExporter: 'gltf-exporter',
            templeEras: 'eras',
            shittahVisuals: 'shittos-3d',
            avodahSequences: 'avodah-3d',
            templeAudio: 'temple-audio',
          };
          return `assets/${lazy[name] ?? '[name]'}-[hash].js`;
        },
      },
    },
  },
});
