# Aria — Field App (Android)

> **Aria** is a field-service management and route-optimization tool for utilities. It manages field service notes, matches jobs to field teams by skill, and builds optimized multi-stop routes — reducing kilometres driven, keeping priority services on track, and using field labour more effectively.

This repository is the **field app** used by technicians on Android. Routes and service notes are planned in the [Aria web console](https://github.com/tomashugo/projeto-aguas) and served by the [Aria backend](https://github.com/tomashugo/projeto-aguas-backend).

## What it does

- **Login and shift start** — sign in, then start a shift (`shift-start`).
- **My service notes** — see assigned service notes, open a note's detail (`note-detail/[id]`), and track execution.
- **Checklists** — complete on-site checklists for each service note.
- **Evidence capture** — take photos (`expo-image-picker`, `expo-media-library`) and capture customer signatures (`react-native-signature-canvas`).
- **Maps and location** — view jobs on a map (`react-native-maps`) with live location (`expo-location`).
- **Offline-first sync** — work offline with local storage, then sync automatically when back online (`sync-service`, `auto-sync-runner`, `storage-service`, NetInfo).
- **Notifications and profile** — in-app notifications and technician profile.

## Tech stack

- **Expo SDK ~54**, **React Native 0.81**, **React 19**, **TypeScript ~5.9**
- **Navigation** — Expo Router (file-based routing)
- **Maps & location** — `react-native-maps`, `expo-location`
- **Styling** — NativeWind / Tailwind CSS
- **Storage & sync** — `@react-native-async-storage/async-storage`, `expo-file-system`
- **Tests** — Jest with `@testing-library/react-native` (`npm test`, `npm run test:coverage`)

## Getting started

Prerequisites: Node.js and npm, plus Android Studio / an Android emulator or device (Expo Go for quick preview).

```bash
npm install
```

### Environment variables

Create a `.env` file from the example:

```bash
cp .env.example .env
```

Then add your Google Maps API key:

```
EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=<your-key>
```

Get a key at https://console.cloud.google.com/apis/credentials. See the full security guide in [`docs/GOOGLE_MAPS_SECURITY.md`](docs/GOOGLE_MAPS_SECURITY.md) — restrict the key by Android app (package name + SHA-1), allowed APIs, quotas and monitoring. The key is visible in the client, so these restrictions are required.

### Run

```bash
npx expo start          # then press a for Android, i for iOS, w for web
npm run android         # expo start --android
npm run ios             # expo start --ios
npm test                # Jest tests
npm run lint            # expo lint
```

## Related repositories

- Backend (TypeScript, Express, Prisma, routing engine): https://github.com/tomashugo/projeto-aguas-backend
- Web console (Angular 20, Google Maps): https://github.com/tomashugo/projeto-aguas
