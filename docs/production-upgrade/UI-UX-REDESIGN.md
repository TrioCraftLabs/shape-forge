# Shape Forge — UI/UX Redesign Report

**Target:** Android phones & tablets (Capacitor 8.6.2 WebView)  
**Version:** `1.5.0`  

## Design Direction & Token System

- **Aesthetic Direction:** Modern Arcane Forge — deep obsidian surfaces (`#0b1022` to `#212e54`), high-contrast forged alloy panels (`#141d38` / `#182342`), bioluminescent mint/cyan primary CTAs (`#73f1c5` / `#62d4f0`), ember-gold Forge Stars & Fever progress (`#ffd46c` / `#f4a76c`), and Crystal Theme palette (`#091d32` / `#9cf5fa`).
- **Typography & Contrast:** Unified sans stack with tabular numerals (`font-variant-numeric: tabular-nums`) on all scores, stars, counters, and timers. Raised muted footer/hint colors (`#b3c0de` and `#9aaad0`) for WCAG AA contrast on `#0b1022`.
- **Differentiation Anchor:** Seamless canvas-to-app backdrop (transparent 2D canvas over the ambient forge glow), dimensional beveled blocks with top specular and bottom depth shading, recessed grid cells, and luminous line-clear anticipation highlights when hovering a completing placement.

## Screen-by-Screen Improvements

1. **Splash & Main Menu (`#splash`, `#menu`)**
   - Replaced misleading `NO ADS` footer with truthful `OFFLINE PUZZLE · ORIGINAL ART`.
   - Unified Best Score + Forge Star Wallet into one structured summary card with clear inline explanation (`Earn Forge Stars in Mini-Missions · Spend in Forge Shop`).
   - Replaced Unicode/emoji button glyphs (`▶`, `★`, `⚙`) with crisp 24×24 SVG icons (`#icon-play`, `#icon-star`, `#icon-settings`, `#icon-trophy`).
   - Enlarged menu buttons to `min-height: 46–50px` across all viewports (`320×568` through `1920×1080`) and replaced absolute footer positioning with flex layout to eliminate overlap risk.

2. **Forge Shop (`#shop`)**
   - Replaced emoji glyphs (`🔨`, `🔀`, `❄`, `★`) with custom SVG icons (`#icon-hammer`, `#icon-shuffle`, `#icon-crystal`, `#icon-star`).
   - Enlarged Back, Buy (`★ 5`, `★ 8`, `★ 30` / `Equip`), and Theme Switch buttons to `44–48px+` touch targets.
   - Improved disabled button contrast so unaffordable items remain clearly readable.

3. **Settings & Privacy (`#settings`, `#privacyOverlay`, `privacy.html`)**
   - Replaced the `21px` underlined `<a href="privacy.html">` link with a `60px` tactile Settings action row (`#privacyButton`) opening an in-app dark-themed Privacy Notice modal (`#privacyOverlay`), preventing WebView navigation state/audio loss and supporting Android Back.
   - Styled standalone `privacy.html` to match the dark forge theme for external browser viewing.

4. **Gameplay HUD, Canvas & Modals (`#game`, `#pauseOverlay`, `#overOverlay`, `#missionsOverlay`)**
   - Removed the opaque `#0e162b` canvas background rect that created a harsh horizontal seam below the toolbar.
   - Enlarged `missionsButton`, `hammerButton`, `shuffleButton`, `gameShopButton`, and `pauseButton` to `44–48px` on standard phones (`40–42px` on ultra-compact `<680px` heights) with crisp readable `0`-charge states.
   - Hid desktop keyboard shortcut hints on touch-primary / native Android viewports (`body.touch-device`) and enabled wrap-safe Hammer hints on `320px` screens.
   - Added real-time row/column line-clear anticipation highlights during block placement hover.
