# Shape Forge v1.2 — Forge Shop & Star Wallet

All purchases use **earned Forge Stars only**. There are no real-money transactions, ads, logins, or external requests.

| Item | Star cost | Behavior | Inventory |
|---|---:|---|---|
| Magic Hammer | 5 | Removes one occupied board cell | One use per purchase |
| Shape Shuffle | 8 | Replaces remaining unplayed tray shapes, retaining used slots | One use per purchase |
| Crystal Theme | 30 | Changes the board and block color palette | Permanent unlock |

## Star income and saving

The mini-missions from v1.1 remain unchanged: place 8 shapes, clear 4 lines, and earn 900 points. Each completed mission grants 1 Star **once per run**, maximum 3 Stars per run. Mission progress resets on a new game, while the **wallet balance** does not. Completing missions after spending Stars adds new Stars to the remaining balance.

Everything is saved on the same device via the game's defensive `localStorage` wrapper. Key names: `shapeForgeStars`, `shapeForgeHammers`, `shapeForgeShuffles`, `shapeForgeCrystalUnlocked`, `shapeForgeActiveTheme`.

## Access and controls

- The **Forge Shop** button appears on the main menu and in the gameplay toolbar, pause dialog, and game-over dialog.
- Leaving the shop returns the player to the exact previous flow. Shopping during gameplay temporarily pauses the round.
- Use a purchased **Hammer** while playing: select Hammer, then tap an occupied cell. Empty/out-of-bounds taps do not use it. On keyboard, press `H`, choose a cell with the arrows, and press `Enter`; `Escape` cancels.
- Use a purchased **Shuffle** directly from the gameplay toolbar. It does not change score, Fever, combo, or mission progress. If no replacement can fit but there is an empty space, a single-cell shape is guaranteed.
- The **Crystal Theme** is equipped after its first purchase. Press **Use Classic Theme** or **Equip** for Crystal from the shop to switch freely afterward.
- Power-ups only work during live gameplay; they cannot be used from Game Over. They do not award scoring points or mission progress.
- The HUD displays counts of purchased Hammer and Shuffle charges. These controls are disabled at zero inventory; open Shop to buy more.

## Changed modules

- `src/systems/forge-shop.js`: NEW independent inventory, purchase, theme logic
- `src/systems/mini-missions.js`: added wallet spending (earning unchanged)
- `src/game/game.js`: added power-up actions and purchases (regular placements unchanged)
- `src/config.js`, `src/utils/storage.js`: prices, Crystal colors and local save keys
- `src/ui/screens.js`, `index.html`, `styles/main.css`: shop screen, wallet, toolbar
- `src/input/input-controller.js`, `src/render/canvas-renderer.js`: Hammer controls, theme drawing, light effects
- `src/main.js`, `src/platform/android.js`: return-to-game and Android Back navigation
- `tests/forge-shop.test.mjs`: purchase, persistence and power-up tests

## Build

For web development: `npm start` and `npm test` (no npm install required for browser-only use).

For Android source: `npm install`, `npm test`, `npm run android:init`, and then `npx cap open android`. See `ANDROID-RELEASE.md` and `BUILD-APK-ONLINE.md` for full instructions. The debug APK is **not precompiled** in this ZIP.
