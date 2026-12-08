# FocusFlow

A premium offline-first task planner built with Expo and React Native.

## Quick start

```bash
npm install
npx expo prebuild
npx expo run:android
```

For an existing development build, start Metro with:

```bash
npx expo start --dev-client
```

iOS native builds require macOS and Xcode:

```bash
npx expo run:ios
```

## Features

- Offline-first task storage with AsyncStorage
- Today, Upcoming, and Done views
- Natural-language task parsing for dates, times, duration, and energy
- Optional native speech recognition
- Light and dark themes
- Haptic feedback and animated interactions
- Reorder tasks by dragging the grip handle or using the move control
- No account, backend, API key, paywall, or task limits

## Requirements

- Node.js 20.19+ (Node.js 22 recommended)
- npm
- Android Studio / Android SDK for Android
- macOS with Xcode for iOS

Speech recognition uses the native iOS and Android speech services. A development build is required; it is not available inside the standard Expo Go client. Actual offline speech recognition depends on the operating system, installed language packs, and device support. All task management and local parsing features work offline.

## Build checks

GitHub Actions installs dependencies, checks Expo SDK compatibility, exports the iOS JavaScript bundle, and builds a debug Android APK. No EAS token, signing secret, backend, or API key is required for the debug build.
