import type { CapacitorConfig } from '@capacitor/cli';

/** `npx cap sync` copies this into the Android project. `scripts/test.mjs` compares it with `native/version.json`. */
const config: CapacitorConfig = {
  appId: 'app.mikdash',
  appName: 'Beis HaMikdash 3D',
  webDir: '../../dist-native',
  backgroundColor: '#0b0a0dff',
  server: {
    // The app runs at https://localhost. The API accepts exactly this origin (worker/nativeAuth.ts).
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    // The log of Capacitor holds every call to a plugin, and with it the sign-in token. A debug build can still be
    // inspected from a computer at chrome://inspect.
    loggingBehavior: 'none',
  },
  plugins: {
    SystemBars: {
      // Draw behind the bars. The page keeps its controls clear of them with env(safe-area-inset-*).
      insetsHandling: 'native',
      initialViewportFitValueHint: 'cover',
      // Light icons, for a dark page.
      style: 'DARK',
    },
  },
};

export default config;
