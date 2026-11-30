# Shape Forge — Release Readiness Report

**Date:** November 29, 2026  
**App ID:** `com.shapeforge.game`  
**Version:** `1.5.0` (`versionCode: 10500`)  

## Release Acceptance Gates

| Gate | Status | Evidence / Notes |
|---|---|---|
| Existing approved mechanics, levels & player data preserved | **VERIFIED** | 8×8 rules, scoring, Forge Fever, Mini-Missions, Forge Shop, Crystal Theme, and all `localStorage` keys preserved (`40/40` tests pass). |
| All existing screens reviewed & visual/formatting defects resolved | **VERIFIED** | Menu, Shop, Settings, Privacy, Gameplay, Missions, Pause, Game Over verified across 10 viewports (`320×568` to `1920×1080`) with `0` overflow and `0` small targets. |
| Original, consistent icons and assets integrated | **VERIFIED** | Inline SVG icon system replaced all UI emojis; launcher/splash PNGs rebuilt without bottom letter slivers; monochrome vector icon added; `512×512` & `1024×500` store art created. |
| Essential gameplay, controls, settings & lifecycle tests pass | **VERIFIED** | `npm test` (`40/40`), CDP touch drag/tap/privacy/settings persistence pass; background audio/RAF suspension fixed. |
| No known unresolved Critical or High release-blocking bugs | **VERIFIED** | All `SF-01` through `SF-10` audit issues fixed and re-tested. |
| Responsive & offline functionality verified | **VERIFIED** (Browser CDP) / **NOT RUN** (Physical Android) | Local offline HTTP + asset bundling verified; physical WebView offline airplane-mode QA requires device/emulator. |
| Performance measured & major regressions addressed | **VERIFIED** (Browser CDP) / **NOT RUN** (Physical Android) | Offscreen board cache + on-demand RAF reduced idle redraws from ~30/500ms to `0`; 60fps active loop in Chromium. Physical device profiling pending. |
| Target SDK, final manifest & 16 KB requirements verified | **VERIFIED** | `targetSdkVersion: 36`, `compileSdkVersion: 36`, `minSdkVersion: 24` via `aapt2`; `libnative_ui_png.so` (`arm64-v8a`, `x86_64`) `PT_LOAD 0x4000` + `zipalign -c -P 16 4` passed in both APK and AAB. |
| Fresh APK built & tested; signed AAB validated | **APK VERIFIED** / **SIGNED AAB BLOCKED** | Debug APK built & verified (`apksigner`, `aapt2`, `zipalign`). `:app:bundleRelease` compiled cleanly (`13,963,080` bytes) and passed lintVital, but is **UNSIGNED — NOT UPLOAD READY** because no keystore exists in `D:\GameStudio\Keystore\`. |
| Upgrade compatibility & retained saves tested | **NOT RUN** | Requires physical device or emulator with prior release APK/AAB installed. |
| Privacy, Data safety, App content & listing assets reviewed | **VERIFIED (Drafts)** / **OWNER ACTION REQUIRED** | Kit authored (`STORE-LISTING.md`, `PRIVACY-POLICY.md`, `DATA-SAFETY-WORKSHEET.md`, `APP-CONTENT-WORKSHEET.md`). Owner must host privacy URL, confirm AdMob live/ad-free decision, and answer Console forms. |
| Owner-dependent Console & closed testing status identified | **OWNER ACTION REQUIRED** | AdMob mode (`test` vs `live` vs removal), upload keystore, public privacy URL, target audience confirmation, and 12-tester / 14-day closed test (if new personal account). |
| Source checkpoint, changelog, build instructions & publishing kit complete | **VERIFIED** | Backup at `D:\GameStudio\.backups\shape-forge-baseline-v1.5.0`, all reports and Play kit completed. |

## Next Exact Owner Actions

1. Decide AdMob configuration (`src/ads/android-config.js`): keep ad-free by removing `@capacitor-community/admob` + `src/ads/`, OR supply verified production AdMob App/Unit IDs, set `audienceReviewed: true`, `mode: 'live'`, and run `npm run android:sync`.
2. Create or supply upload keystore in `D:\GameStudio\Keystore\shape-forge-upload.jks` and `android/keystore.properties`, then run `BUILD-AAB.bat` to produce a signed AAB in `D:\GameStudio\AAB\`.
3. Install `D:\GameStudio\APK\ShapeForge-v1.5.0-debug.apk` on a physical Android 16 (API 36) phone and older supported phone to run `google-play-publishing-kit/testing/TESTER-INSTRUCTIONS.md`.
4. Host `PRIVACY-POLICY.md` publicly, complete Google Play Console declarations, and complete closed testing before production submission.
