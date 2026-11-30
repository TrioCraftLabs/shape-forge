# Shape Forge — Asset & Licensing Report

## Visual & Icon Assets

| Asset | Purpose | Format & Dimensions | Origin / Status |
|---|---|---|---|
| `assets/images/shape-forge-logo.webp` | Splash & Main Menu emblem | WebP RGBA (`1254×1254`, `187,834` B) | Existing original project artwork (retained) |
| `assets/images/shape-forge-logo.png` | High-res master emblem (excluded from `www/` bundle) | PNG RGBA (`1254×1254`, `1,693,455` B) | Existing original project master |
| `assets/icon-foreground.png` | Android adaptive icon foreground | PNG RGBA (`1024×1024`) | Upgraded from original emblem; removed bottom clipped wordmark slivers and added chamfered obsidian plinth inside 66% safe zone |
| `assets/icon-background.png` | Android adaptive icon background | PNG RGB (`1024×1024`) | Upgraded radial obsidian & warm hearth glow (`#0b1022` base) |
| `assets/icon-only.png` | Legacy launcher icon | PNG RGB (`1024×1024`) | Upgraded composite of background + foreground |
| `assets/splash.png` | Android native splash screen | PNG RGB (`2732×2732`) | Upgraded radial obsidian backdrop with centered logo inside Android 12 safe zone |
| `android/app/src/main/res/drawable/ic_launcher_monochrome.xml` | Android 13+ themed icon layer | Vector XML (`108dp`) | Created original monochrome vector silhouette |
| `index.html` inline `<svg class="svg-sprite">` | UI icons (Play, Star, Settings, Back, Pause, Hammer, Shuffle, Crystal, Fever, Trophy, Shield, Check) | Inline SVG (`24×24` viewBox) | Created original vector icon system (zero external requests) |
| `google-play-publishing-kit/store-listing/app-icon-512.png` | Google Play Store icon | PNG RGB (`512×512`) | Generated from upgraded Shape Forge launcher art |
| `google-play-publishing-kit/store-listing/feature-graphic-1024x500.png` | Google Play Feature Graphic | PNG RGB (`1024×500`) | Generated from original emblem + 5×5 block showcase |
| `google-play-publishing-kit/store-listing/screenshots/*.png` | Store screenshots (`01`–`05`) | PNG (`1170×2532` @ DPR 3) | Captured from live upgraded application |

## Audio Assets

| Asset | Format | Attribution / License |
|---|---|---|
| `assets/audio/forge-loop.ogg`, `assets/audio/forge-loop.mp3` | OGG Vorbis / MP3 | Original synthesized loop (`assets/audio/LICENSE.txt`: copyright retained by Shape Forge owner, no third-party samples) |
| Synthesized UI / gameplay SFX (`src/systems/feedback.js`) | Web Audio API oscillators | Original procedural audio (zero external assets) |

## Third-Party Runtime Dependencies

- `@capacitor/core@8.6.2`, `@capacitor/android@8.6.2`, `@capacitor/app@8.1.2` (MIT)
- `@capacitor-community/admob@8.4.2` (MIT; wraps Google Mobile Ads SDK & UMP SDK on Android under Google terms)
- Zero CDN fonts, scripts, or stylesheets; gameplay is 100% offline-capable.
