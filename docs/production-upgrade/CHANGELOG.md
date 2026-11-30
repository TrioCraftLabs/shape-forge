# Shape Forge — Changelog (Production Upgrade v1.5.0)

## UI/UX & Visual Assets
- Replaced all UI emojis and raw Unicode icon glyphs with a cohesive inline SVG icon sprite (`Play`, `Star`, `Settings`, `Back`, `Pause`, `Hammer`, `Shuffle`, `Crystal`, `Fever`, `Trophy`, `Shield`, `Check`).
- Removed legacy misleading `NO ADS` footer text on the main menu (`OFFLINE PUZZLE · ORIGINAL ART`) and added clear Star Wallet earn/spend explanation.
- Redesigned CSS token system (`styles/main.css`) with WCAG AA text contrast, `>= 44–48px` mobile touch targets, wrap-safe hints, readable zero-charge tool states, and suppressed keyboard hints on touch/native devices.
- Upgraded `assets/icon-foreground.png`, `assets/icon-background.png`, `assets/icon-only.png`, `assets/splash.png` (eliminating bottom clipped wordmark slivers via a chamfered obsidian plinth), regenerated Android mipmaps/splashes, removed `16.7%` `<background>` inset, and added Android 13+ `ic_launcher_monochrome.xml`.

## Gameplay, Input, Performance & Lifecycle
- Added multi-touch drag guard (ignoring secondary pointers during active drag) and ergonomic vertical touch lift offset (`pointerType === "touch"`) in `src/input/input-controller.js`.
- Switched `#gameCanvas` to seamless transparent rendering over `.app`'s ambient gradient, added offscreen `boardCache` keyed on `boardRevision`, added line-clear anticipation highlights on hover, and converted `CanvasRenderer` to on-demand + effect-driven `requestAnimationFrame` (`0` idle redraws).
- Added in-app dark-themed Privacy Notice modal (`#privacyOverlay`) with Android hardware Back support and styled `privacy.html` to match.
- Fixed `visibilitychange` RAF restart when paused/over, added `audioContext` suspend/resume across backgrounding and AdMob hooks, and added `navigator.onLine` / `offline` checks to `refreshAds()`.
- Configured Capacitor 8 `SystemBars` (`insetsHandling: "css"`, `style: "DARK"`), fixed double `safe-area-inset` padding, and matched `styles.xml` window background to `#0B1022`.
- Updated `scripts/build-web.mjs` to copy all runtime images, audio, and fonts cleanly, and added `tests/regression.test.mjs` (`40/40` tests passing).
