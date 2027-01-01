# Unbored: app

Expo (SDK 58) + Expo Router app. Tap one button, get one recommendation from
the API in `../api`. See [../README.md](../README.md) for the whole project
and [../PLAN.md](../PLAN.md) for the roadmap.

## Run it

1. Install dependencies: `npm ci`
2. Create `.env` (git-ignored) with the API's Function URL:
   ```dotenv
   EXPO_PUBLIC_API_URL=https://<your-function-url>.lambda-url.eu-west-1.on.aws
   ```
3. Start the dev server and scan the QR code with Expo Go for SDK 58
   (Android: install it from https://expo.dev/go if the Play Store version
   is behind):
   ```bash
   npx expo start --go
   ```
   Without `--go`, the server expects the development build below.

## Build it for Android

Builds run on Expo's servers and need an Expo account. The profiles are in
`eas.json`:

| Profile | What you get |
|---|---|
| `development` | an APK that loads the app from the dev server, in place of Expo Go |
| `preview` | an APK that runs on its own, for testing and sharing |
| `production` | an app bundle for Google Play |

```bash
npx eas-cli@latest build --platform android --profile preview
```

Only this folder is uploaded, without what Git ignores ([.easignore](../.easignore)).
`.env` is left out too, so set `EXPO_PUBLIC_API_URL` once for each environment
(`development`, `preview`, `production`) with `npx eas-cli@latest env:set`.

## Checks

`tsc` needs `expo-env.d.ts`, which `npx expo start` generates (it is
git-ignored). On a fresh clone, start the dev server once first; CI writes
the file directly.

```bash
npx tsc --noEmit
npx expo lint
npm test
npx expo-doctor
```

Add packages with `npx expo install <package>` so versions match the SDK.
