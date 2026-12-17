import { defineConfig } from 'vite';

// `base: './'` keeps every asset URL relative, so the same build works from
// GitHub Pages sub-paths, a local static server and the dev server.
export default defineConfig({
  base: './',
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
  worker: {
    rolldownOptions: {
      // A worker runs one job of the module that it starts from. Leave out the modules that it only imports and never
      // uses. The painter of the textures then needs no three.js, which matters because main.ts carries it inline.
      treeshake: { moduleSideEffects: false },
    },
  },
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
            { name: 'three-vendor', test: /\/node_modules\/three\/(?!.*(?:\/GLTFExporter\.js$|\/three\.webgpu(?:\.nodes)?\.js$|\/three\.tsl\.js$|\/tsl\/))/ },
            { name: 'three-webgpu', test: /\/node_modules\/three\/(?:build\/three\.(?:webgpu(?:\.nodes)?|tsl)\.js|examples\/jsm\/tsl\/)/ },
            { name: 'webgpu-tsl', test: /\/src\/(?:engine\/webgpuRuntime|materials\/tslShaders)\.ts$/ },
            // Static imports, preloaded in parallel with the entry. Reuse the model across HUD-only releases.
            { name: 'temple-model', test: /\/src\/(builders\/(templeArchitecture|sacredVessels)|engine\/scene)\.ts$/ },
            { name: 'sources-he', test: /\/src\/data\/sourcesHe\.ts$/ },
            { name: 'kohanim', test: /\/src\/builders\/kohanim\.ts$/ },
            { name: 'matmoniyos', test: /\/src\/builders\/matmoniyosCutaway\.ts$/ },
            { name: 'stories-data', test: /\/src\/data\/stories(Extra\w+)?\.ts$/ },
            { name: 'story-stage', test: /\/src\/builders\/storyStage(Extra\w+)?\.ts$/ },
            { name: 'playthroughs', test: /\/src\/(data\/playthrough|builders\/playthrough|ui\/playthrough)/ },
            { name: 'present-day', test: /\/src\/builders\/presentDayMount\.ts$/ },
            { name: 'vr-xr', test: /\/src\/engine\/vrController\.ts$/ },
            { name: 'events-data', test: /\/src\/data\/events\.ts$/ },
            { name: 'festival-staging', test: /\/src\/builders\/festivalStaging\.ts$/ },
            { name: 'har-habayis', test: /\/src\/builders\/harHabayisLife\.ts$/ },
            // Used by the daily service and by the festivals, so neither of them carries it for the other.
            { name: 'living-avodah', test: /\/src\/builders\/livingAvodah\.ts$/ },
          ],
        },
        chunkFileNames({ name }) {
          const lazy: Record<string, string> = {
            GLTFExporter: 'gltf-exporter',
            templeEras: 'eras',
            shittahVisuals: 'shittos-3d',
            avodahSequences: 'avodah-3d',
            templeAudio: 'temple-audio',
            webgpuRuntime: 'webgpu-runtime',
            tslShaders: 'tsl-shaders',
          };
          return `assets/${lazy[name] ?? '[name]'}-[hash].js`;
        },
      },
    },
  },
});
