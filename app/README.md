# Recommend Something: app

Expo (SDK 58) + Expo Router app. Tap one button, get one recommendation from
the API in `../api`. See `../PLAN.md` for the roadmap.

## Run it

1. Install dependencies: `npm install`
2. Create `.env` (git-ignored) with the API's Function URL:

   ```
   EXPO_PUBLIC_API_URL=https://<your-function-url>.lambda-url.eu-west-1.on.aws
   ```

3. Start the dev server and scan the QR code with Expo Go for SDK 58
   (Android: install it from https://expo.dev/go if the Play Store version
   is behind):

   ```
   npx expo start
   ```

## Checks

```
npx tsc --noEmit
npx expo lint
npx expo-doctor
```

Add packages with `npx expo install <package>` so versions match the SDK.
