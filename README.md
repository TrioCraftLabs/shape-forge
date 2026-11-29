> **Current Android AdMob update:** See [ANDROID-ADMOB.md](ANDROID-ADMOB.md) for the Android-only native SDK, test IDs, build steps and production consent setup. Existing web ad configuration stays in [WEB-ADS.md](WEB-ADS.md). Older instructions below describe previous versions.

# Shape Forge — HTML5 Block Puzzle

A complete **modular browser game**, converted from the approved single-file prototype. Original artwork is generated with Canvas/CSS and the bundled Shape Forge logo. Sound effects use Web Audio; the new original soundtrack is stored locally in OGG and MP3 formats. No network downloads or external CDN dependencies are needed for gameplay. The prototype's 8×8 rules, scoring, visual style, settings and UI screens are retained. **Version 1.1** added Forge Fever, lightweight canvas effects, and three per-round mini-missions. **Version 1.2** added the Forge Shop, persistent Star Wallet, power-ups, and a permanent Crystal Theme. **Version 1.3** adds original looping background music, distinct action effects, and independent audio controls.

## Run locally

1. Install Node.js 18 or newer (Node 22 recommended).
2. Open a terminal in this folder.
3. Run `npm start`.
4. Open `http://127.0.0.1:8765` on your computer.

**Important:** ES modules need an HTTP server; do not double-click `index.html` using a `file://` URL. No internet connection is required, and `npm install` is not needed.

To test a phone on the same Wi-Fi, run `HOST=0.0.0.0 npm start` (macOS/Linux), or `$env:HOST="0.0.0.0"; npm start` (PowerShell) and use the computer's LAN IP. Use only on a trusted local network.

## Controls

- **Touch:** drag a shape from one of the three trays to the grid, or tap the tray then tap a grid location.
- **Mouse:** same drag or click controls.
- **Keyboard:** press `1`–`3` to select a tray, arrow keys to move, `Enter`/`Space` to place, and `P`/`Escape` to pause or resume.
- Fill a row or column to clear it. The round ends when no remaining piece fits anywhere.
- **Forge Fever:** every completed line adds **20%** to the meter. Once full, the **next three successful placements** give **2× points**, including line/combination points. The placement that charges the meter to 100% scores normally. Invalid drops do not use Fever. The meter resets when Fever ends. Cleared lines do not charge the meter while Fever is active.
- **Animations:** colorful snap sparks, line-clear flashes, floating score numbers, Fever board glow and mission-completion particles. These use a small fixed pool of particles and the existing Canvas loop; reduced-motion preferences disable the particles/glow effects.
- **Mini-missions:** tap the **★ button beside the Fever Meter** to view progress, which safely pauses the game. Each run has three goals: place **8 shapes**, clear **4 lines**, and score **900 points**. Completing a goal grants **1 Forge Star**, once per goal per run. Restarting clears mission progress but keeps collected Forge Stars.
- **Forge Shop (v1.2):** open from the **main menu**, **game**, or **pause/game-over** dialog. A shop visit from active gameplay pauses the round; Back resumes. Buying uses earned in-game Stars only, not real money.
- **Star Wallet:** stars earned in missions add to a persistent balance. Spending stars reduces the balance; restarting a run never resets it.
- **Magic Hammer (★5):** purchase one charge in the shop, then tap **Hammer** in the gameplay toolbar. Tap any **occupied** board cell to remove it. Invalid/empty taps do not consume a charge. Keyboard: `H`, arrow keys to select a cell, `Enter` to remove, `Escape` to cancel.
- **Shape Shuffle (★8):** purchase one charge, then tap **Shuffle** during play to replace currently unplayed tray shapes. Previously used slots stay empty. This does not alter score, missions, or Fever progress.
- **Crystal Theme (★30):** permanent unlock, automatically equips on purchase. Switch to Classic or re-equip Crystal using the Forge Shop. Theme persists locally.
- **Audio (v1.3):** gentle original music starts only after the first user action. Settings include separate Background Music and Sound Effects switches; both are saved locally. Music pauses with gameplay, when a running game opens the shop or missions, and while the app is in the background. Menu music plays after a user interaction. Sound effects include block placement, clear, Fever, mission, Hammer, Shuffle, shop purchase and game over.
- Best score, wallet balance, purchased power-ups, theme, music, sound and vibration settings are saved locally when storage is available.

## Layout

```text
shape-forge/
├── index.html                 All screens and accessible controls
├── styles/main.css            Responsive, portrait-first styling
├── src/
│   ├── config.js              Configurable colors, speeds, scoring and shapes
│   ├── main.js                Application wiring and lifecycle
│   ├── game/
│   │   ├── board.js           Pure placement / line clearing rules
│   │   ├── game.js            Round state, scoring and game over
│   │   └── pieces.js          Shape generation
│   ├── input/input-controller.js  Touch / mouse / keyboard interaction
│   ├── render/canvas-renderer.js  Single-canvas rendering
│   ├── systems/feedback.js   Distinct synthesized SFX and haptics
│   ├── systems/music-player.js   Music playback and mobile lifecycle
│   ├── systems/mini-missions.js   Goal progress and earn/spend Star Wallet
│   ├── systems/forge-shop.js      In-game purchases and permanent theme
│   ├── ui/screens.js         Screen navigation, dialogs and HUD
│   └── utils/storage.js      Defensive localStorage persistence
├── assets/
│   ├── images/                Reserved for future licensed/original images
│   ├── audio/                 Original loop (OGG + MP3) and license
│   └── fonts/                 Reserved for future licensed/original fonts
├── tests/                     Automated Node.js unit tests
├── scripts/
│   ├── serve.mjs              Zero-dependency local web server
│   ├── build-web.mjs          Copies web assets into www/ for Capacitor
│   ├── android-init.mjs       Initializes Android project, config and icons
│   ├── configure-android.mjs  Applies portrait lock, AdMob ID and version
│   └── build-apk.mjs          Runs Gradle assembleDebug locally
└── package.json               npm scripts and Capacitor dependencies
```

## Testing

Run `npm test` to validate rules, base scoring, combos, Fever charge/expiry, its double-score calculations, mission completion, star earning/spending, purchased power-ups, persistent theme, no-move detection and pause/restart.

The optional browser smoke test (`python tests/browser-smoke.py`) uses local Playwright and Chromium installations and validates touch, mouse, keyboard, menus and dialogs on several screen sizes. It is not required to play the game or use the ZIP.

## Offline support and licensing

This build loads no CDN resources, so it works without an internet connection **when served locally or bundled inside a mobile WebView**. A hosted website requires a network connection for its initial page load; service-worker caching has not been added. All project code and visuals are original; there are no third-party libraries or external asset license obligations.

## Scope

This is the **full modular web game** with a local **Capacitor 8.6.2 Android build pipeline** (`android/`, `www/`, and `scripts/`). Prebuilt APK/AAB binaries and keystores are kept outside the repository in your local output folders.

## Local Windows Android Build (APK & AAB)

All Android builds run locally on Windows using Node.js, Microsoft OpenJDK 21, Android SDK, Gradle 8.14.3, and Capacitor 8.6.2.

Common commands:

- `npm install` — install Capacitor and AdMob dependencies.
- `npm test` — run all automated Node.js unit tests.
- `npm run build` — bundle offline web assets into `www/`.
- `npm run android:init` — build web assets, initialize `android/` (if missing), configure manifest/version, generate icons/splashes, and sync Capacitor.
- `npm run android:sync` — rebuild `www/`, update Android manifest/version configuration, and sync Capacitor plugins.
- `npm run android:open` — open the `android/` project in Android Studio.
- `npm run android:apk` — run `npm run android:sync` and compile the local debug APK (`android/app/build/outputs/apk/debug/app-debug.apk`).

See [ANDROID-RELEASE.md](ANDROID-RELEASE.md) for full Windows environment paths, Java 21 configuration, debug APK testing, and **local signed AAB generation** instructions.

## Forge Shop implementation notes

See [FORGE-SHOP-v1.2.md](FORGE-SHOP-v1.2.md) for purchase rules, wallet keys, usability and update scope.

## Audio details

See [AUDIO-v1.3.md](AUDIO-v1.3.md) for audio source files, settings, playback rules, and test instructions. The original soundtrack is also available as `assets/audio/forge-loop.mp3`.


## Web advertising update
See [WEB-ADS.md](WEB-ADS.md) for local demo mode, approved Google H5 ads setup, consent and release requirements. Live ads are disabled by default. Native Android AdMob integration is documented in [ANDROID-ADMOB.md](ANDROID-ADMOB.md).
