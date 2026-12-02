# Shape Forge v1.6 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform Shape Forge from a standard 8×8 block puzzle into a distinct, high-retention, ad-monetized game with Forged Special Blocks, Blueprint Trials & Daily Blueprint Mode, Daily Rotating Orders & Streak Rewards, 3 new unlockable themes, Second-Chance Revive, and viral result sharing.

**Architecture:** Modular vanilla ES modules with zero runtime dependencies, extending `Board`, `ShapeForgeGame`, `ForgeShop`, `CanvasRenderer`, and `ScreenManager` while preserving all existing v1.5 core behaviors and unit tests. New systems live in focused modules (`src/game/blueprints.js` and `src/systems/daily-system.js`) and share a unified theme registry in `src/config.js`.

**Tech Stack:** Vanilla JavaScript (ES Modules), HTML5 Canvas 2D, Web Audio API, CSS custom properties, Capacitor 8 Android + AdMob (`webAds` / `AndroidAds`), Node.js built-in test runner (`node --test`).

## Global Constraints

- Zero external runtime dependencies or CDN calls; everything bundles offline into `www/` via `scripts/build-web.mjs`.
- Zero raw Unicode emojis in UI markup, canvas text, or notifications; use the inline SVG sprite in `index.html`.
- Keep all 42 existing tests passing without modifying their assertions (`board.placeAndClear` keeps exact return `{ rowBits, colBits, lines }`; `MiniMissions` keeps its 3 per-run goals; `ForgeShop` keeps `hammerCost=5`, `shuffleCost=8`, `crystalCost=30`).
- Rewarded ads (`webAds.request("reward", ...)`) must never grant items or revive unless the request returns `true`, and must respect online/consent/busy guards.
- Responsive portrait layout must stay usable down to `320×568` with `>= 44px` touch targets.

## Review Focus

- `Board.placeAndClear()` vs `Board.placeAndResolve()` return contract: existing tests assert `deepEqual(result, { rowBits: 1, colBits: 0, lines: 1 })`, so `placeAndClear` must not leak extra fields.
- Ember Bomb chain blasts: if an Ember Bomb blast clears another Ember Bomb within its 3×3 radius, a visited guard must prevent infinite loops while clearing neighbors cleanly.
- Revive edge case: if the bottom 2 rows (`y = 6, 7`) are already empty when no pieces fit (e.g., upper board jammed), `game.revive()` must fall back to clearing the 2 densest rows AND ensure at least one unplayed piece fits so the player does not immediately re-trigger Game Over.
- Corrupt or disabled `localStorage`: `DailySystem` and `ForgeShop` multi-theme storage must fall back safely without throwing or equipping locked themes.
- Blueprint victory vs move limit: clearing the last Target Ore cell on the final allowed move must count as a Win, not a Loss.

---

### Task 1: Expand Theme Registry & Special Block Config in `src/config.js` and `src/utils/storage.js`

**Files:**
- Modify: `src/config.js`
- Modify: `src/utils/storage.js`
- Test: `tests/forge-shop.test.mjs`

**Interfaces:**
- Produces: `CONFIG.specials` (`NONE: 0, EMBER: 1, ANVIL: 2, RUNE: 3`), `CONFIG.themes` (map of `classic`, `crystal`, `molten`, `cyber`, `obsidian` with `cost`, `name`, `palette`), `STORAGE_KEYS` (`unlockedThemes`, `dailyState`, `blueprintProgress`).

- [ ] **Step 1: Write failing test for theme registry and new storage keys**
  Check `CONFIG.themes.molten.cost === 45`, `CONFIG.themes.cyber.cost === 60`, `CONFIG.themes.obsidian.cost === 80`, `CONFIG.specials.EMBER === 1`, and `STORAGE_KEYS.unlockedThemes`.
- [ ] **Step 2: Run `npm test` and confirm failure**
- [ ] **Step 3: Add `CONFIG.specials`, `CONFIG.themes`, `CONFIG.specialMeta`, and `STORAGE_KEYS` entries**
  Keep `CONFIG.colors`, `CONFIG.crystalColors`, and `CONFIG.shop` intact so existing consumers/tests continue to work identically.
- [ ] **Step 4: Run `npm test` and verify pass**

---

### Task 2: Forged Special Blocks in `Board` & `pieces.js`

**Files:**
- Modify: `src/game/board.js`
- Modify: `src/game/pieces.js`
- Test: `tests/forged-specials.test.mjs`

**Interfaces:**
- Consumes: `CONFIG.specials`
- Produces:
  - `Board.prototype.specials` (`Uint8Array(size * size)`), `Board.prototype.targets` (`Uint8Array(size * size)`)
  - `Board.prototype.placeAndResolve(piece, x, y)` -> `{ rowBits, colBits, lines, blastedCells, clearedTargets, bonusStars, runeMultiplier, clearedSpecials }`
  - `Board.prototype.clearDensestRows(count)` -> `number` (cleared cell count, prioritizes bottom rows when tied)
  - `makePiece(random, options)` / `makeSet(random, options)` supporting optional `piece.special = { index, type }`

- [ ] **Step 1: Write failing tests in `tests/forged-specials.test.mjs`**
  Test:
  - `placeAndClear` still returns exact `{ rowBits, colBits, lines }`.
  - Clearing a row with an Ember Bomb (`special = { index: 0, type: 1 }`) blasts occupied cells in its 3×3 neighborhood and triggers chain blasts safely without infinite recursion.
  - Clearing a row with a Star Anvil (`type: 2`) returns `bonusStars >= 1`.
  - Clearing a row with a 2× Rune (`type: 3`) returns `runeMultiplier === 2`.
  - `clearDensestRows(2)` clears 2 rows and removes specials/targets on cleared cells.
- [ ] **Step 2: Run `node --test tests/forged-specials.test.mjs` to confirm failure**
- [ ] **Step 3: Implement `specials`, `targets`, `placeAndResolve`, `clearDensestRows` in `src/game/board.js` and special piece generation in `src/game/pieces.js`**
- [ ] **Step 4: Run `npm test` to verify all tests pass**

---

### Task 3: Blueprint Trials & Daily Blueprint Engine (`src/game/blueprints.js`)

**Files:**
- Create: `src/game/blueprints.js`
- Test: `tests/blueprints.test.mjs`

**Interfaces:**
- Produces:
  - `BLUEPRINT_LEVELS` (15 curated levels with `id`, `name`, `maxMoves`, `rewardStars`, `cells` `[x, y, color]`)
  - `getDailyBlueprint(dateStr)` -> deterministic level `{ id, isDaily: true, dateStr, name, maxMoves, rewardStars: 5, cells }`
  - `formatDateKey(date)` -> `"YYYY-MM-DD"`
  - `loadBlueprintProgress()` / `saveBlueprintClear(id, movesUsed)`

- [ ] **Step 1: Write failing tests in `tests/blueprints.test.mjs`**
  Test:
  - `BLUEPRINT_LEVELS` has 15 valid, non-empty 8×8 puzzles with valid bounds `0..7` and `maxMoves >= 8`.
  - `getDailyBlueprint("2026-12-01")` is deterministic across repeated calls and differs from `"2026-12-02"`.
  - `getDailyBlueprint` never pre-fills an already complete row or column.
- [ ] **Step 2: Run `node --test tests/blueprints.test.mjs` to confirm failure**
- [ ] **Step 3: Implement `src/game/blueprints.js`**
- [ ] **Step 4: Run `npm test` to verify pass**

---

### Task 4: Daily Rotating Orders & Streak System (`src/systems/daily-system.js`)

**Files:**
- Create: `src/systems/daily-system.js`
- Test: `tests/daily-system.test.mjs`

**Interfaces:**
- Consumes: `STORAGE_KEYS.dailyState`, `formatDateKey`
- Produces:
  - `DailySystem` class:
    - `syncToday(date)` — resets daily orders on new date, checks streak status (`canClaimStreak`, `streakBroken`, `canSaveStreak`)
    - `claimStreak(multiplier = 1)` -> `{ ok, stars, streak }`
    - `saveStreakViaAd()` -> restores broken streak (`ok`)
    - `recordProgress(event)` (`lines`, `blocks`, `fever`, `specials`, `score`, `blueprintWin`) -> returns newly completed orders & awards stars + Daily Master Chest (+3 Stars when all 3 orders complete)
    - `getSnapshot()` -> `{ dateStr, streak, canClaimStreak, nextStreakReward, streakBroken, orders, masterChestClaimed }`

- [ ] **Step 1: Write failing tests in `tests/daily-system.test.mjs`**
  Test:
  - 7-day streak progression, 2× ad multiplier claim, missed-day detection (`streakBroken`), and `saveStreakViaAd()` recovery.
  - 3 deterministic daily rotating orders seeded by date, progress updates, individual +1 Star award, and Master Chest +3 Stars when all 3 complete (never double-awarded).
  - Persistence round-trip and corrupt JSON fallback.
- [ ] **Step 2: Run `node --test tests/daily-system.test.mjs` to confirm failure**
- [ ] **Step 3: Implement `src/systems/daily-system.js`**
- [ ] **Step 4: Run `npm test` to verify pass**

---

### Task 5: Multi-Theme `ForgeShop`, `ShapeForgeGame` Integration (Specials, Blueprint Mode, Revive, Daily Hook)

**Files:**
- Modify: `src/systems/forge-shop.js`
- Modify: `src/game/game.js`
- Test: `tests/forged-specials.test.mjs`, `tests/forge-shop.test.mjs`, `tests/game-v1.6.test.mjs`

**Interfaces:**
- `ForgeShop`:
  - Supports buying & equipping all themes in `CONFIG.themes` (`classic`, `crystal`, `molten`, `cyber`, `obsidian`) while keeping `crystalUnlocked` synced for backward compatibility.
  - `grantAdTool(item)` (`"hammer" | "shuffle"`) increments count & persists.
- `ShapeForgeGame`:
  - `start(options = {})` supports `{ mode: "endless" | "blueprint" | "daily", levelIndex?: number, dateStr?: string }` (default `"endless"` keeps all existing calls identical!).
  - `place(index, x, y)` uses `board.placeAndResolve`, applies Ember Blast (`+25` per blasted cell), Star Anvil (`+bonusStars` to `missions.totalStars`), Rune 2× (`runeMultiplier`), tracks `targetsRemaining` and `movesLeft` in blueprint/daily modes, triggers `"won"` status on Blueprint completion!
  - `revive()` — available once per run when `status === "over"` (`!this.revivedThisRun`), clears 2 densest/bottom rows, ensures a playable tray piece if needed, restores `"playing"`.
  - `buildShareText()` -> clean shareable summary string for Endless or Blueprint runs.

- [ ] **Step 1: Write failing tests in `tests/game-v1.6.test.mjs` and expand `tests/forge-shop.test.mjs`**
  Cover multi-theme purchase/equip, Ember Bomb blast scoring, Star Anvil wallet gain, Rune 2× + Fever stacking, Blueprint win on exact last move, Blueprint out-of-moves loss, `revive()` once-per-run guard & unjamming guarantee, and `buildShareText()`.
- [ ] **Step 2: Run `npm test` to confirm failures**
- [ ] **Step 3: Update `src/systems/forge-shop.js` and `src/game/game.js`**
- [ ] **Step 4: Run `npm test` to verify all unit tests pass**

---

### Task 6: Canvas Renderer Visuals, Web Audio SFX, UI Screens, & Rewarded Ad Flows

**Files:**
- Modify: `src/render/canvas-renderer.js`
- Modify: `src/systems/feedback.js`
- Modify: `index.html`
- Modify: `styles/main.css`
- Modify: `src/ui/screens.js`
- Modify: `src/main.js`
- Test: `tests/regression.test.mjs`

**Interfaces:**
- `CanvasRenderer`:
  - `setTheme(theme)` reads `CONFIG.themes[theme]`.
  - `tile(...)` draws distinct forged badges for Ember Bomb (`1`), Star Anvil (`2`), Rune 2× (`3`), and golden ore border for Blueprint targets.
  - `powerEffect({ type: "blast" | "revive" | ... })` draws explosion/revive bursts.
- `Feedback`:
  - Add `"blast"`, `"anvil"`, `"win"`, `"revive"` synthesized tones.
- UI & Ads (`index.html`, `styles/main.css`, `src/ui/screens.js`, `src/main.js`):
  - Main menu: Endless Forge, Daily Blueprint, Blueprint Trials button, Daily Hub button (streak + 3 rotating orders + 2× Ad claim).
  - Shop screen: All 5 themes (`classic`, `crystal`, `molten`, `cyber`, `obsidian`) + Ad freebie option (`+1 Hammer` / `+1 Shuffle` when ready & online).
  - Game screen: Compact mode/target pill when in Blueprint mode; toolbar quick-ad button when tools are `0` (capped at 2 per run).
  - Game Over / Victory overlay: `reviveAdButton` (*Watch Ad · Revive*), `rewardAdButton` (*Watch Ad · +2 Stars*), `shareResultButton` (*Share Result*).
  - Theme CSS overrides in `styles/main.css` for `.app.theme-molten`, `.app.theme-cyber`, `.app.theme-obsidian`.

- [ ] **Step 1: Add regression tests in `tests/regression.test.mjs` for new UI contracts (no emojis, new overlays/buttons present, theme classes/tokens)**
- [ ] **Step 2: Run `npm test` to confirm new regression assertions fail**
- [ ] **Step 3: Implement `canvas-renderer.js`, `feedback.js`, `index.html`, `styles/main.css`, `screens.js`, and `main.js`**
- [ ] **Step 4: Run `npm test` and `npm run build` and verify in live local browser / Playwright if available**

---

### Task 7: Final Verification & Android Sync Check

- [ ] **Step 1: Run full `npm test` suite after final edits**
- [ ] **Step 2: Run `npm run build` to verify `www/` bundle builds cleanly**
- [ ] **Step 3: Run headless browser UI smoke test via local server / Playwright (if available) to verify layout at `390×844` and `320×568` with 0 console/page errors**
- [ ] **Step 4: Update `CHANGELOG.md` / `README.md` notes if needed and report exact verified results to user in Gujulish**
