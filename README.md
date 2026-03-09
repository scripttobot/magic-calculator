# Magic Calculator

An iOS-style calculator app with a hidden "Stealth Mode" — a secret vault accessible only via a code sequence. Built with Expo React Native, runs on Android & iOS.

---

## Features

- iOS-style calculator UI (true black, orange operators, circular buttons)
- Scientific calculator mode (5 rows × 6 buttons, matching iOS layout)
- Calculation history panel
- **Hidden Vault** — secret settings screen (accessible by entering `100+100=`)
- **Magic Mode** — toggle via `200+200=` or `300+300=`; lets you map any expression to a custom text response
- All data stored locally (AsyncStorage — no backend, no database)

---

## Quick Start (Local Development)

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- [Expo Go](https://expo.dev/go) app on your phone **or** Android/iOS simulator
- [EAS CLI](https://docs.expo.dev/eas/) for building APK/IPA

```bash
# Install dependencies
npm install

# Start the dev server (scan QR code with Expo Go)
npm start
```

---

## Build APK / IPA with EAS

### 1. Install EAS CLI

```bash
npm install -g eas-cli
```

### 2. Log in to Expo

```bash
eas login
```

### 3. Configure your project

On first build, EAS will ask to link your project. Run:

```bash
eas build:configure
```

This creates/updates `eas.json` (already included).

### 4. Build

**Android APK (for direct install / testing):**
```bash
eas build --platform android --profile preview
```

**Android App Bundle (for Play Store):**
```bash
eas build --platform android --profile production
```

**iOS IPA (for App Store / TestFlight):**
```bash
eas build --platform ios --profile production
```

**Both platforms at once:**
```bash
eas build --platform all --profile production
```

Builds run in the cloud — no Xcode/Android Studio required. You will receive a download link when the build finishes.

---

## GitHub Actions (Optional — Automated Builds)

To auto-build on every push, create `.github/workflows/eas-build.yml`:

```yaml
name: EAS Build
on:
  push:
    branches: [main]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
      - run: npm install
      - uses: expo/expo-github-action@v8
        with:
          eas-version: latest
          token: ${{ secrets.EXPO_TOKEN }}
      - run: eas build --platform android --profile preview --non-interactive
```

Set `EXPO_TOKEN` in your GitHub repository → Settings → Secrets.  
Get your token at: https://expo.dev/accounts/[username]/settings/access-tokens

---

## Project Structure

```
magic-calculator/
├── app/
│   ├── _layout.tsx          # Root layout with providers
│   ├── (tabs)/
│   │   ├── _layout.tsx      # Tab layout
│   │   └── index.tsx        # Main calculator screen
│   └── settings.tsx         # Hidden Vault settings screen
├── assets/images/           # App icons and splash screen
├── components/
│   └── ErrorBoundary.tsx    # Error boundary component
├── constants/
│   └── colors.ts            # Color constants
├── context/
│   └── MagicContext.tsx     # Magic mode state (AsyncStorage)
├── lib/
│   └── query-client.ts      # React Query client
├── patches/                 # expo-asset HTTPS patch
├── app.json                 # Expo config
├── eas.json                 # EAS Build config
└── babel.config.js
```

---

## Secret Codes

| Expression | Action |
|------------|--------|
| `100 + 100 =` | Opens hidden Vault settings |
| `200 + 200 =` | Toggles Magic Mode |
| `300 + 300 =` | Toggles Magic Mode |
| Custom trigger | Shows custom text (set in Vault) |

---

## App IDs

- **iOS Bundle ID:** `com.magiccalculator`
- **Android Package:** `com.magiccalculator`

Change these in `app.json` before publishing if you want a unique identifier.
