# FocusFlow

A premium offline-first task planner built with Expo and React Native.

## Quick start

```bash
npm install
npx expo start
```

## Features

- Offline-first task storage with AsyncStorage
- Today, Upcoming, and Done views
- Natural-language task parsing for dates, times, duration, and energy
- Optional on-device speech recognition
- Light and dark themes
- Haptic feedback and animated interactions
- No account, backend, API key, paywall, or task limits

## Requirements

- Node.js 20.19+ (Node.js 22 recommended)
- npm
- iOS Simulator / Xcode on macOS, or Android Studio for Android

Speech recognition availability depends on the device OS, language packs, and native permissions. The rest of the app works offline.

## Build checks

GitHub Actions runs dependency checks and exports the app for Android and iOS on pushes and pull requests.