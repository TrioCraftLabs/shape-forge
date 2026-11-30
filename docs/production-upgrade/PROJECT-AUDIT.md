# Shape Forge — Production Upgrade Audit

**Audit Date:** November 29, 2026  
**Project Path:** `D:\GameStudio\Projects\shape-forge`  
**Git Baseline Commit:** `e6a23d0d2c91bd1b547a58aae227a4d7c84a6b29` (`main`)  
**Recovery Checkpoint:** `D:\GameStudio\.backups\shape-forge-baseline-v1.5.0`

## 1. Baseline Identity & Technical Stack

| Property | Baseline Value |
|---|---|
| App Name | Shape Forge |
| Application ID | `com.shapeforge.game` |
| Version | `1.5.0` (`versionCode: 10500`) |
| Stack | Vanilla HTML5, CSS3, ES6 Modules, HTML5 2D Canvas |
| Capacitor | `8.6.2` (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`) |
| Capacitor Plugins | `@capacitor/app@8.1.2`, `@capacitor-community/admob@8.4.2` |
| Android SDK | `minSdkVersion = 24`, `compileSdkVersion = 36`, `targetSdkVersion = 36` |
| Gradle / AGP / Java | Gradle `8.14.3` / AGP `8.13.0` / Microsoft OpenJDK `21.0.13.1` |
| Storage Keys (`localStorage`) | `shapeForgeBest`, `shapeForgeSound`, `shapeForgeMusic`, `shapeForgeVibration`, `shapeForgeStars`, `shapeForgeHammers`, `shapeForgeShuffles`, `shapeForgeCrystalUnlocked`, `shapeForgeActiveTheme`, `shapeForgeAdRounds`, `shapeForgeAdTime` |
| Baseline Unit Tests | `npm test`: **37 / 37 passed** (`node --test tests/*.test.mjs`) |
| Baseline Android Build | `npm run android:apk`: **Succeeded** (`app-debug.apk`, `21,965,083` bytes) |
| Native `.so` 16 KB Check | `libnative_ui_png.so` (`arm64-v8a`, `x86_64`, `armeabi-v7a`, `x86`): `PT_LOAD p_align = 0x4000` (16 KB OK), `zipalign -c -P 16 4` passed |

## 2. Tracked Issues & Defects

| ID | Severity | Area | Summary & Reproduction | Affected Files | Proposed Fix | Status |
|---|---|---|---|---|---|---|
| SF-01 | High | Policy / UI Copy | Main menu footer claims `OFFLINE GAME · NO ADS · ORIGINAL ART`, contradicting the active `@capacitor-community/admob` (`mode: 'test'`), rewarded star button, interstitial hook, and privacy options in the app. | `index.html` | Replace misleading `NO ADS` copy with truthful `OFFLINE PUZZLE · ORIGINAL ART`; keep existing AdMob test config intact until owner enables live IDs. | Resolved (`VERIFIED`) |
| SF-02 | High | Android Icons / Assets | `assets/icon-foreground.png` and `assets/icon-only.png` show clipped green letter slivers at the bottom edge from cropping the wordmark; `ic_launcher.xml` / `ic_launcher_round.xml` apply `16.7%` inset to `<background>` and lack `<monochrome>`. | `assets/icon-*.png`, `android/app/src/main/res/mipmap-anydpi-v26/*`, `scripts/configure-android.mjs` | Cleanly rebuild launcher/foreground/monochrome assets with no clipped remnants; fix adaptive background inset and add monochrome vector layer. | Resolved (`VERIFIED`) |
| SF-03 | High | Capacitor 8 SystemBars & Safe Area | `capacitor.config.json` lacks `plugins.SystemBars`, causing light-mode devices to draw black status bar icons over the dark `#0b1022` UI. `styles/main.css` duplicates `env(safe-area-inset-*)` across `.app`, `.screen`, and `.shop-screen`, and omits left/right insets. `styles.xml` lacks dark window background. | `capacitor.config.json`, `styles/main.css`, `android/app/src/main/res/values/` | Set `SystemBars: { insetsHandling: "css", style: "DARK" }`; unify safe-area padding cleanly on `.screen`; set dark window background color. | Resolved (`VERIFIED`) |
| SF-04 | High | Touch Input & Multi-Touch | `InputController.onPointerDown` does not ignore extra touches while `this.dragging` is true, allowing a second finger to hijack or prematurely place the dragged piece. Touch drags draw directly under the finger (`pointerY`), obscuring target cells. | `src/input/input-controller.js`, `src/render/canvas-renderer.js` | Guard active drag against secondary pointers; apply ergonomic vertical touch lift offset during touch drags while keeping mouse/pen exact and hitboxes intact. | Resolved (`VERIFIED`) |
| SF-05 | High | Android WebView Navigation & Privacy | Settings `Game privacy notice` is a `21px`-tall `<a>` navigating WebView to unstyled white `privacy.html`, breaking audio/state and Android back button handling. `viewport` sets `user-scalable=no`. | `index.html`, `styles/main.css`, `src/ui/screens.js`, `src/platform/android.js`, `privacy.html` | Add accessible dark-themed in-app Privacy Notice dialog triggered by a `>=52px` settings button; handle Back button; style `privacy.html` to match; remove `user-scalable=no`. | Resolved (`VERIFIED`) |
| SF-06 | High | Lifecycle / Audio / Ads Edge Cases | `visibilitychange` restarts `renderer.start()` even when paused/over; `feedback.audioContext` is not resumed on ad close or suspended on background; `refreshAds()` checks `webAds.ready` instead of online/available state; Android back on Game Over bypasses `finishRound`. | `src/main.js`, `src/platform/android.js` | Gate RAF restart on `game.status === "playing"`; manage `audioContext` suspend/resume cleanly; update `refreshAds()` for `available()` & `online`/`offline`; route back on Game Over consistently. | Resolved (`VERIFIED`) |
| SF-07 | Medium | Mobile Touch Targets & Responsive CSS | Buttons below 44–48dp on mobile (`320x568` menu `40px`, shop buy `43px`, classic theme `39px`, toolbar `25–35px`, missions pill `31–36px`); low-contrast disabled toolbar labels (`opacity: .46`); `white-space: nowrap` clips long Hammer hint on 320px; keyboard hint shown on phones; dead `.logo` CSS and duplicate media queries. | `styles/main.css`, `index.html`, `src/ui/screens.js` | Build cohesive CSS variable token system; enlarge touch targets toward `44–48px+`; fix disabled contrast, wrap-safe hints, touch-only footer cleanup, and remove dead CSS. | Resolved (`VERIFIED`) |
| SF-08 | Medium | Canvas Integration & Performance | Canvas background `#0e162b` creates a hard rectangular edge over `.app` gradient; 64 grid cells + tiles redraw from scratch every frame at 60Hz; no line-clear preview highlight when hovering a completing placement. | `src/render/canvas-renderer.js`, `src/game/board.js` | Use transparent/blended canvas over unified forge backdrop; cache static board+tiles in an offscreen layer; add line-clear anticipation glow; enhance 3D beveled tile art. | Resolved (`VERIFIED`) |
| SF-09 | Medium | Build Pipeline & Star Economy UX | `scripts/build-web.mjs` hardcodes only `shape-forge-logo.webp`. Menu `Forge Stars` pill lacks concise explanation of how Stars are earned and spent. | `scripts/build-web.mjs`, `index.html`, `styles/main.css` | Copy runtime `assets/images`, `assets/audio`, `assets/fonts` cleanly in `build-web.mjs`; clarify Star earn/spend loop in Menu & Shop UI without altering economy values. | Resolved (`VERIFIED`) |
| SF-10 | Low | Emoji / Placeholder Icons | UI uses OS emojis/raw glyphs (`🔨`, `🔀`, `❄`, `★`, `⚙`, `▶`, `⏸`, `✦`) across buttons, shop cards, modals, and `game.js` toast. | `index.html`, `src/game/game.js`, `src/ui/screens.js` | Replace all UI emojis with an original, consistent geometric SVG icon set; use clean plain text in toast notifications. | Resolved (`VERIFIED`) |
