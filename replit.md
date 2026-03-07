# Magic Calculator

A fully functional iOS/Android-style calculator with a hidden "Stealth Mode" built with Expo React Native.

## Architecture

- **Frontend**: Expo Router (file-based routing), React Native + Reanimated animations
- **Backend**: Express server (serves landing page, no DB used for this app)
- **State**: Local AsyncStorage for magic mappings, history, and mode persistence
- **Context**: `MagicContext` manages magic mode and custom text mappings

## Key Files

- `app/(tabs)/index.tsx` — Main calculator screen with all logic
- `app/settings.tsx` — Hidden Vault settings screen (secret access only)
- `context/MagicContext.tsx` — Magic mode + mappings state (persisted via AsyncStorage)
- `constants/colors.ts` — CalcColors and VaultColors theme constants

## Features

### Calculator
- iOS-style UI: true black background, orange operators, dark grey numbers, grey functions
- All buttons same size (4 per row, no wide 0 button)
- **Button layout**: Row 1: ◁× (backspace), AC/C, %, ÷ | Rows 2-4: numbers + operators | Row 5: +/-, 0, ., =
- Smooth Reanimated button press animations (scale down on press, spring release)
- Haptic feedback on every button press
- Expression display (shows e.g. "38,670÷50,000" above main result)
- Long-press backspace = clear all

### Scientific Mode
- Toggle via calculator icon (top-right)
- 2 extra rows: sin, cos, tan, π, e / √, x², ln, log, xʸ
- 2ⁿᵈ button toggles: sin⁻¹, cos⁻¹, tan⁻¹, n!, 1/x
- Degrees/Radians toggle via three-dot menu
- DEG/RAD indicator shown when scientific mode is active

### History
- Tap list icon (top-left) to open calculation history
- Shows last 50 calculations (expression + result)
- Tap any entry to restore it to display
- Clear all history from history sheet or three-dot menu

### Three-Dot Menu (⋮)
- Switch Degrees ↔ Radians
- Clear History
- Access Vault (shortcut)

### Secret Codes (enter expression then press =)
- `100 + 100 =` → Opens Hidden Vault settings
- `200 + 200 =` or `300 + 300 =` → Toggles Magic Mode (subtle orange dot indicator)
- Any custom mapping trigger when Magic Mode is ON → shows custom text response

### Hidden Vault (Settings)
- Accessible only via `100+100=`
- Magic mode toggle
- Custom input→output text mappings (e.g., "888" → "Meeting at 3pm", "1+1" → "I Level")
- All mappings persisted to AsyncStorage
- "Lock & Hide Settings" button returns to calculator

## Secret Code Logic
- Magic mode toggled: shows correct math result + tiny orange dot in top-right appears/disappears
- Custom mapping: text shown in same font size as normal calculator numbers
- Priority: secret codes checked BEFORE math evaluation
- Settings code (`100+100`) → checked FIRST, before magic mode mapping check

## Storage Keys
- `@magic_mappings_v1` — JSON array of {id, input, output} mappings
- `@magic_mode_v1` — boolean magic mode state
- `@calc_history_v2` — JSON array of {id, expression, result, ts} history entries
