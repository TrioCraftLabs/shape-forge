# Shape Forge — Test Report

**Test Date:** November 29, 2026  

## 1. Automated Unit & Regression Tests (`npm test`)

Command: `node --test tests/*.test.mjs`  
Result: **40 / 40 PASS** (`0` fail, `0` skipped)

- `tests/android-ads.test.mjs`: 7/7 pass (platform guard, UMP consent flow, reward completion+dismissal, cancellation/no-fill/offline/background safety, interstitial, privacy refresh)
- `tests/audio.test.mjs`: 4/4 pass (gesture unlock, pause/background sync, independent toggles, missing Web Audio device fallback)
- `tests/board.test.mjs`: 5/5 pass (bounds/collision checks, row clear, simultaneous row+col intersection clear, no-move detection, piece generation)
- `tests/fever-missions.test.mjs`: 4/4 pass (5-line Fever charge, 3-placement ×2 scoring, mission star awards & reset, combo+Fever math)
- `tests/forge-shop.test.mjs`: 7/7 pass (wallet guards, purchases, Crystal unlock persistence, Hammer removal, Shuffle preservation, post-game-over locks)
- `tests/game.test.mjs`: 4/4 pass (start/restart, pause/resume, scoring/combo, game over)
- `tests/regression.test.mjs` *(New)*: 3/3 pass (multi-touch secondary pointer guard + touch drag lift offset, `boardRevision` + clean Hammer toast, `NO ADS` removal + `SystemBars` + monochrome icon contracts)
- `tests/storage.test.mjs`: 2/2 pass (localStorage persistence, storage-disabled resilience)
- `tests/web-ads.test.mjs`: 4/4 pass (localhost-only demo, reward gating, Google H5 callbacks, fail-closed consent)

## 2. Browser / Responsive CDP QA (`chromium-1248`, Local HTTP Server)

| Check | Scope | Result | Evidence |
|---|---|---|---|
| Responsive Layout & Overflow | `320×568`, `360×640`, `360×800`, `375×667`, `390×844`, `412×915`, `430×932`, `768×1024`, `1280×720`, `1920×1080` | **PASS** (`VERIFIED`) | `overflowX: false` across all 10 viewports |
| Touch Target Audit (`>= 40px` visible buttons) | Menu, Shop, Settings, Gameplay across all 10 viewports | **PASS** (`VERIFIED`) | `smallTargets: []` across all screens/viewports |
| Runtime / Console Errors | Full session across 10 viewports | **PASS** (`VERIFIED`) | `errors: []` |
| Touch Drag + Touch Lift Offset | `390×844` touch emulation (`touchStart`/`touchMove`/`touchEnd`) | **PASS** (`VERIFIED`) | `touchDragScore: "20"` |
| Tap-to-Select & Tap-to-Place | `390×844` touch emulation | **PASS** (`VERIFIED`) | `tapPlaceScore: "60"` |
| Mobile Keyboard Hint Suppression | `390×844` touch device detection | **PASS** (`VERIFIED`) | `mobileKeyboardHintHidden: true` |
| In-App Privacy Modal | Settings → Privacy button → Close | **PASS** (`VERIFIED`) | `privacyModal: true` |
| Settings Persistence | Toggle Sound OFF → Page Reload → Verify | **PASS** (`VERIFIED`) | `settingsPersisted: true` |

## 3. Android Packaging & Binary Checks

| Check | Result | Evidence |
|---|---|---|
| `npm run android:apk` | **PASS** (`VERIFIED`) | `app-debug.apk` (`21,965,168` bytes, SHA-256 `47CBE069A9B0BCE37F6E96E732971D65A431813531A9EBBA7A0CB56A0FEBE376`) |
| `apksigner verify --verbose` | **PASS** (`VERIFIED`) | Verified using APK Signature Scheme v2 (`1` debug signer) |
| `zipalign -c -P 16 -v 4` | **PASS** (`VERIFIED`) | All 4 ABIs (`arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64`) aligned, `Verification successful` |
| `aapt2 dump badging` | **PASS** (`VERIFIED`) | `com.shapeforge.game`, `versionCode 10500`, `versionName 1.5.0`, `minSdkVersion 24`, `targetSdkVersion 36`, `compileSdkVersion 36` |
| Physical Device / API 36 Emulator Run | **NOT RUN / BLOCKED** | No Android emulator or physical USB device attached (`adb devices` empty) |
| Live AdMob / UMP Consent Geography | **NOT RUN / BLOCKED** | Configured in `mode: 'test'`; requires physical device + owner AdMob account |
