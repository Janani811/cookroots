# CookRoots mobile

The CookRoots Android app: Expo SDK 57 (React Native 0.86), Expo Router, NativeWind v4, Reanimated 4.
It talks to the NestJS API in `apps/api`. Only Android is built and shipped.

- Expo project: `@janani2411/cookroots`
- Android package: `com.cookroots.app`

## 1. Prerequisites

- Node 18 or newer and npm (the repo is an npm workspaces monorepo).
- Android Studio with the Android SDK, plus an emulator or a phone with USB debugging on.
- JDK 17, the version React Native recommends, for building Android locally.
- EAS CLI 28 or newer for builds and updates: `npm i -g eas-cli`, then `eas login`.

## 2. First-time setup

From the repo root:

```bash
npm install
```

Then create the app's environment file:

```bash
cp apps/mobile/.env.example apps/mobile/.env
```

Set `EXPO_PUBLIC_API_URL` to an API the phone can reach:

- **API on your Mac:** use your Mac's LAN IP, not `localhost`. Find it with `ipconfig getifaddr en0`, then set `http://<that-ip>:4000/api`. Start the API from the repo root with `npm run dev:api`. It listens on `PORT` from `apps/api/.env`, 4000 by default.
- **Deployed API:** `https://cookroots-api.vercel.app/api`.

## 3. Running the app

The app uses native modules that Expo Go doesn't include (react-native-svg, expo-image, expo-updates and others), so development runs in a **development build** rather than Expo Go.

**Option A: build and install on a device, all local.**

```bash
cd apps/mobile
npm run android      # expo run:android: builds, installs and starts Metro
```

**Option B: install a development build once, then only run Metro.**

```bash
cd apps/mobile
eas build --profile development --platform android --local   # or without --local to build in the cloud
# install the generated APK on the phone, then:
npx expo start --dev-client
```

After changing `.env`, restart Metro with a cleared cache: `npx expo start -c`.

You need a new development build (or another `npm run android`) after any native change: adding a native package, editing plugins or permissions in `app.json`, or upgrading Expo.

## 4. Scripts (run in `apps/mobile`)

| Script | What it does |
|---|---|
| `npm run start` | Starts Metro |
| `npm run android` | Builds, installs and runs on a connected device or emulator |
| `npm run prebuild` | Regenerates `android/`, which is generated and not committed |
| `npm run check-types` | TypeScript check |
| `npm test` | Jest + React Native Testing Library |
| `npm run update:preview` | Publishes an over-the-air update to the preview channel |
| `npm run update:production` | Publishes an over-the-air update to the production channel |

From the repo root, `npm run check-types` checks every package.

## 5. Environment variables

Two variables, both public (they are compiled into the app):

| Variable | Required | Purpose |
|---|---|---|
| `EXPO_PUBLIC_API_URL` | Yes | API base URL, including `/api` |
| `EXPO_PUBLIC_WEB_URL` | No (defaults to `https://cookroots.vercel.app`) | Website URL, used for shareable links |

Where each kind of run gets them:

| How you run it | Source |
|---|---|
| `npx expo start`, `npm run android` | `apps/mobile/.env` |
| `eas build` (cloud or `--local`) | The profile's `env` block in `eas.json` |
| `eas update` (the npm scripts) | The matching EAS environment (`eas env:list --environment preview`) |

`.env` is git-ignored, so EAS builds never see it. When a URL changes, update it in both `eas.json` and the EAS environments (`eas env:update`).

## 6. Builds (EAS)

Profiles in `eas.json`:

| Profile | Output | Use |
|---|---|---|
| `development` | APK with the dev client | Daily development with `npx expo start --dev-client` |
| `preview` | Standalone APK | Testers; runs without a laptop |
| `production` | `.aab` for the Play Store | Store releases; the version code goes up automatically |

```bash
eas build --profile preview --platform android --local   # build on this machine
eas build --profile preview --platform android           # build on EAS servers
```

A `--local` build works from a git copy of the project and writes the APK or `.aab` into `apps/mobile`.

## 7. Over-the-air updates (EAS Update)

JavaScript-only changes (screens, text, styles, logic) can ship without a new build. Each build profile has its own channel (`development`, `preview`, `production`); the channels already exist on Expo.

```bash
npm run update:preview -- --message "Fix code step layout"
```

Installed builds check for an update on each launch, download it in the background and run it on the next launch.

A build only accepts updates published for the same app version (`runtimeVersion: { policy: "appVersion" }`, so `version` in `app.json`).

**Rule:** after any native change (adding a native package, editing plugins or permissions in `app.json`, upgrading Expo), bump `version` in `app.json` and make a new build. Updates published afterwards then go only to builds with the new version; older builds keep their last compatible update. JavaScript-only changes keep the same version and ship with `npm run update:*`.

## 8. App links

The app opens these `https://cookroots.vercel.app` links directly: `/recipes/…`, `/users/…`, `/reset-password` and `/verify-email`. They are declared under `intentFilters` in `app.json`.

Android only verifies these links if the signing key's SHA-256 fingerprint is listed in `apps/web/public/.well-known/assetlinks.json`. Today that file lists only the standard debug key. For EAS-signed builds:

1. Run `eas credentials -p android` and copy the SHA-256 fingerprint.
2. Add it to `sha256_cert_fingerprints` in `assetlinks.json` and redeploy the website.
3. Once the app is on the Play Store, also add the app-signing fingerprint from Play Console.

## 9. How sign-in works

- **Default, passwordless:** the user enters their email, the API emails a 6-digit code (`POST /auth/code/request`), and the code is exchanged for a session (`POST /auth/code/verify`). Signing up uses the same two steps with a name.
- **Fallback:** "Use password instead" for accounts that have a password, plus forgot and reset password.
- **Session:** every request from the app sends `X-Client-Platform: mobile`, so sign-in responses include a token. The app stores it in AsyncStorage and sends it as `Authorization: Bearer …`. The web app gets an httpOnly cookie instead.
- **Without email configured:** a non-production API with no SMTP settings returns the code in its response, and the app shows it, labelled "Development only". A production API never does, so it needs SMTP settings.

## 10. Project layout

```
app/            Screens (Expo Router). (tabs)/ = Home, Explore, Create, Saved, Profile; (auth)/ = sign-in flows
components/     UI. ui/ = design-system primitives (Icon, Photo, Input, Button…), recipe/, auth/, saved/, profile/
lib/            API client (api.ts), auth/theme/saved contexts, theme tokens, helpers
__tests__/      Jest tests; test-utils/ has a render helper with the app's providers
assets/brand/   Logo, Android icons, splash
```

Conventions:

- Import with the `@/` alias.
- Style with NativeWind classes; colours come from theme tokens in `lib/theme/tokens.ts`, so light and dark mode both work.
- Icons: use `<Icon name="…">` (Lucide). Remote photos: use `<Photo>` (expo-image).

## 11. Troubleshooting

| Symptom | Fix |
|---|---|
| "Can't reach CookRoots" / sign-in can't reach the server | Your LAN IP changed. Update `.env` and run `npx expo start -c` |
| Changes to `.env` don't show up | Restart Metro with `-c` (variables are compiled in at bundle time) |
| App crashes on launch after adding a package | It's a native module. Make a new development build or run `npm run android` again |
| An update doesn't arrive | The build's fingerprint doesn't match the update. Check the channel, or make a new build |
| Email or reset links open the browser | The signing fingerprint isn't in `assetlinks.json` (see section 8) |
