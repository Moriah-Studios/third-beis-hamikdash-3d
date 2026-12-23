import { defineConfig, type Plugin } from 'vite';
import { CHANGELOG_ENTRIES } from './src/data/changelog';

const APP_VERSION = CHANGELOG_ENTRIES[0]?.version ?? '0.0.0';
const buildEnv = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
const APP_COMMIT = (buildEnv?.WORKERS_CI_COMMIT_SHA || buildEnv?.CF_PAGES_COMMIT_SHA || buildEnv?.GITHUB_SHA || '').slice(0, 7);

const FORBIDDEN_MODULES: readonly RegExp[] = [
  /^three(?:\/|$)/,
  /\/node_modules\/three\//,
  /\/src\/builders\//,
  /\/src\/materials\//,
  /\/src\/engine\/(?:scene|vrController|webgpuRuntime|assetLibrary|visibility|portalCells|sourcePicker|staticShadowCache|frameMatrices|geometryWorkerPool|gpuBackend|gpuCrowdVat|indexedGeometry|opaqueOrder|steppedRoad|studioEnvironment|tunnelOpenings|audioEngine|templeAudio)\.ts$/,
];

const FORBIDDEN_BUNDLE_MARKERS: readonly RegExp[] = [
  /\bWebGLRenderer\b/,
  /\bWebGPURenderer\b/,
  /\btempleArchitecture\b/,
  /\bjerusalemCity\b/,
  /\btempleEras\b/,
  /from\s*["']three(?:\/|["'])/,
];

function joinPosix(...parts: string[]): string {
  const joined = parts.join('/').replace(/\\/g, '/').replace(/\/+/g, '/');
  const out: string[] = [];
  const abs = joined.startsWith('/');
  for (const seg of joined.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') out.pop();
    else out.push(seg);
  }
  return (abs ? '/' : '') + out.join('/');
}

function dirPosix(file: string): string {
  const norm = file.replace(/\\/g, '/');
  const idx = norm.lastIndexOf('/');
  return idx <= 0 ? '' : norm.slice(0, idx);
}

/**
 * Enforces the zero-Three.js / zero-3D-builder architectural contract of `dist-ue-hud/`.
 *
 * Redirects only the two shared UI helper imports (`flythrough.ts` -> `flythroughShim.ts`,
 * `keilimInspector.ts` -> `keilimCatalogShim.ts`) and fails the build immediately if any
 * other Three.js, WebGL, or 3D builder module enters the dependency graph.
 */
function ueHudZeroThreeGuard(): Plugin {
  let rootDir = '';
  return {
    name: 'ue-hud-zero-three-guard',
    enforce: 'pre',
    configResolved(config) {
      rootDir = config.root.replace(/\\/g, '/');
    },
    resolveId(source, importer) {
      const normImporter = importer?.replace(/\\/g, '/') ?? '';

      // Redirect shared flythrough UI helpers (`topDialog`, `sceneKeysBlocked`) to the zero-Three.js shim.
      if (
        (source === '../cinematic/flythrough' || source === './cinematic/flythrough' || source.endsWith('/src/cinematic/flythrough.ts'))
        && !normImporter.endsWith('/src/ueHud/shims/flythroughShim.ts')
      ) {
        return `${rootDir}/src/ueHud/shims/flythroughShim.ts`;
      }

      // Redirect `searchIndex.ts` dynamic import of `keilimInspector` to the zero-Three.js vessel catalog shim.
      if (
        (source === '../builders/keilimInspector' || source === './builders/keilimInspector' || source.endsWith('/src/builders/keilimInspector.ts'))
        && !normImporter.endsWith('/src/ueHud/shims/keilimCatalogShim.ts')
      ) {
        return `${rootDir}/src/ueHud/shims/keilimCatalogShim.ts`;
      }

      if (FORBIDDEN_MODULES.some((re) => re.test(source))) {
        this.error(`dist-ue-hud forbids 3D/Three.js module "${source}" (imported by ${normImporter || 'entry'})`);
      }

      if (importer && source.startsWith('.')) {
        const candidate = joinPosix(dirPosix(normImporter), source);
        const withTs = candidate.endsWith('.ts') ? candidate : `${candidate}.ts`;
        if (FORBIDDEN_MODULES.some((re) => re.test(candidate) || re.test(withTs))) {
          this.error(`dist-ue-hud forbids 3D/Three.js module "${withTs}" (imported by ${normImporter})`);
        }
      }

      return null;
    },
    generateBundle(_options, bundle) {
      for (const [fileName, item] of Object.entries(bundle)) {
        if (item.type !== 'chunk') continue;
        for (const marker of FORBIDDEN_BUNDLE_MARKERS) {
          if (marker.test(item.code)) {
            this.error(`dist-ue-hud chunk "${fileName}" matched forbidden 3D/WebGL marker ${marker}`);
          }
        }
      }
    },
  };
}

/** Emit `ue-hud.html` cleanly as `dist-ue-hud/index.html` for direct UE5 mounting. */
function ueHudEntryRename(): Plugin {
  return {
    name: 'ue-hud-entry-rename',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const entry = bundle['ue-hud.html'];
      if (entry && entry.type === 'asset') {
        this.emitFile({ type: 'asset', fileName: 'index.html', source: entry.source });
        delete bundle['ue-hud.html'];
      }
    },
  };
}

/** Copy only the minimal offline HUD assets (icon, audio voices/SFX, legal docs) without 3D models/textures. */
function ueHudStaticAssets(): Plugin {
  let publicDir = '';
  let outDir = '';
  return {
    name: 'ue-hud-static-assets',
    apply: 'build',
    configResolved(config) {
      publicDir = config.publicDir.replace(/\\/g, '/');
      outDir = `${config.root.replace(/\\/g, '/')}/${config.build.outDir}`;
    },
    async writeBundle() {
      const copyDirRecursive = async (src: string, dest: string): Promise<void> => {
        await this.fs.mkdir(dest, { recursive: true });
        const entries = await this.fs.readdir(src);
        for (const name of entries) {
          if (name.startsWith('.')) continue;
          const from = `${src}/${name}`;
          const to = `${dest}/${name}`;
          const st = await this.fs.stat(from);
          if (st.isDirectory()) await copyDirRecursive(from, to);
          else await this.fs.copyFile(from, to);
        }
      };
      await this.fs.mkdir(`${outDir}/icons`, { recursive: true });
      await this.fs.copyFile(`${publicDir}/icons/icon.svg`, `${outDir}/icons/icon.svg`);
      for (const file of ['LICENSE', 'privacy.html', 'terms.html']) {
        await this.fs.copyFile(`${publicDir}/${file}`, `${outDir}/${file}`);
      }
      await copyDirRecursive(`${publicDir}/audio`, `${outDir}/audio`);
    },
  };
}

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(APP_VERSION),
    __APP_COMMIT__: JSON.stringify(APP_COMMIT),
    __MIKDASH_NATIVE__: JSON.stringify(false),
  },
  plugins: [
    ueHudZeroThreeGuard(),
    ueHudEntryRename(),
    ueHudStaticAssets(),
  ],
  server: { host: '127.0.0.1', port: 5174 },
  preview: { host: '127.0.0.1', port: 4174 },
  build: {
    target: 'es2022',
    outDir: 'dist-ue-hud',
    emptyOutDir: true,
    copyPublicDir: false,
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      input: {
        index: 'ue-hud.html',
      },
      output: {
        entryFileNames: 'assets/ue-hud-[hash].js',
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});
