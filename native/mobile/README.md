# The Android app

The app is a Capacitor 9 shell around the website. The whole site is inside it, so it works without a network from the
first start. Only accounts, feedback and the staff review tools call `https://mikdash.app`.

| Part | Where |
| --- | --- |
| Version, app id, SDK levels | [`../version.json`](../version.json), the one place that holds them |
| Offline build of the site | `npm run build:native` in the root folder, writes `dist-native/` |
| Calls from the page to the phone | [`src/platform/`](../../src/platform/index.ts) |
| Voice, secure store, files and printing | [`MikdashNativePlugin.java`](android/app/src/main/java/app/mikdash/MikdashNativePlugin.java) |
| Sign-in on the server | [`worker/nativeAuth.ts`](../../worker/nativeAuth.ts) |
| Build on GitHub | [`build-mobile.yml`](../../.github/workflows/build-mobile.yml) |

## Install the app on a phone

1. On GitHub, open **Actions → Android App** and pick the latest green run.
2. Under **Artifacts**, download `mikdash-android-debug.apk`. GitHub packs it in a `.zip`. Unpack it.
3. Copy the `.apk` to the phone and open it. Android asks once to allow installs from that app (browser or file manager).
   With a cable, use `adb install -r mikdash-android-debug.apk` instead.

The app needs Android 8 or later and WebGL 2. Each run on GitHub signs the debug APK with a new key. If Android says that
the app conflicts with an installed one, uninstall the old one first. This also removes the progress that it saved.

The Unity build for Android and Quest uses the same app id, `app.mikdash`. A phone can hold only one of the two.

## Build it on your computer

You need Node 24, Java 21, and the Android SDK with `platforms;android-37.0` and `build-tools;37.0.0`.

```bash
npm ci
npm run build:native          # dist-native/, checked by scripts/check-dist-native.mjs
npm run test:native           # starts it in a browser without a network
cd native/mobile
npm ci
npx cap sync android          # copies dist-native/ into the Android project
cd android
./gradlew assembleDebug       # app/build/outputs/apk/debug/app-debug.apk
```

A debug build can be inspected from a computer at `chrome://inspect`.

After a change to `public/icons/icon.svg`, run `node scripts/generate-android-icons.mjs` in the root folder.

## Raise the version

Change `version` in `native/version.json` together with the newest entry of the changelog. The build stops when they
differ. Add 1 to `versionCode` for each bundle that goes to Google Play.

## Sign a release

1. Make an upload key once, and keep a copy of it and of its passwords in a safe place:

   ```bash
   keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
   ```

2. Add four secrets to the GitHub repository:

   | Secret | Value |
   | --- | --- |
   | `MIKDASH_UPLOAD_KEYSTORE_BASE64` | the output of `base64 -w0 upload.jks` |
   | `MIKDASH_KEYSTORE_PASSWORD` | the password of the keystore |
   | `MIKDASH_KEY_ALIAS` | `upload` |
   | `MIKDASH_KEY_PASSWORD` | the password of the key |

From then on, each run except those for pull requests also makes `mikdash-android-release.aab`. On your own computer, set
`MIKDASH_UPLOAD_KEYSTORE` to the path of `upload.jks`, set the other three variables, and run `./gradlew bundleRelease`.

## Before the sign-in works

1. Create the two new tables: `npx wrangler d1 migrations apply mikdash-db --remote`. Do this before the Worker is
   deployed. Without the tables, the app gets the answer 503 when someone signs in. The website is not affected.
2. Deploy the Worker. The Google sign-in client and its callback address stay as they are.

## Let links to mikdash.app open in the app

Android checks `https://mikdash.app/.well-known/assetlinks.json` for the fingerprint of the key that signed the app. The
file in the repository holds zeros. Until the real fingerprint is there, links open in the browser. Sign-in works anyway,
because it returns through `app.mikdash:/auth/callback`.

1. In the Play Console, open **Test and release → App integrity → App signing**, and copy the SHA-256 fingerprint of the
   **app signing key**. This is Google's key, not the upload key.
2. Write it into the file, and deploy the site:

   ```bash
   node scripts/stamp-app-links.mjs --android AA:BB:…
   node scripts/stamp-app-links.mjs --check
   ```

Repeat `--android` to allow a second key, for example of a debug build. `--apple-team` does the same for a later iOS app.
