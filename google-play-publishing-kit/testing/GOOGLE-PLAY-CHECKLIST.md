# Google Play Submission Checklist — Shape Forge

- [x] **Web & Gameplay Rules Verified:** `npm test` (`40/40` pass), browser CDP responsive QA (`10` viewports, `0` errors, `0` overflow).
- [x] **Target & Compile SDK:** `targetSdkVersion = 36`, `compileSdkVersion = 36`, `minSdkVersion = 24` verified in `aapt2 dump badging`.
- [x] **16 KB Page-Size Compatibility:** `libnative_ui_png.so` (`arm64-v8a`, `x86_64`) verified `PT_LOAD 0x4000` + `zipalign -c -P 16 4` passed.
- [x] **Store Listing Assets Prepared:** `app-icon-512.png`, `feature-graphic-1024x500.png`, 5 real gameplay/UI screenshots.
- [ ] **BLOCKED — Production Upload Keystore & Signed AAB:** Create or place `shape-forge-upload.jks` in `D:\GameStudio\Keystore\`, configure `android/keystore.properties`, and run `BUILD-AAB.bat`.
- [ ] **OWNER ACTION REQUIRED — AdMob Mode Decision:** Currently `mode: 'test'` in `src/ads/android-config.js`. Either configure real verified AdMob App/Unit IDs + `audienceReviewed: true` + `mode: 'live'` after Families/UMP review, OR remove `@capacitor-community/admob` if shipping ad-free.
- [ ] **OWNER ACTION REQUIRED — Physical Android QA:** Install `D:\GameStudio\APK\ShapeForge-v1.5.0-debug.apk` on Android 16 (API 36) and older supported devices; test live/test ads, audio, vibration, and system navigation.
- [ ] **OWNER ACTION REQUIRED — Play Console Forms & URL:** Host `PRIVACY-POLICY.md` at public HTTPS URL, fill Data safety, Ads, Target Audience, Content Rating, and complete 12-tester / 14-day closed test if required by account policy.
