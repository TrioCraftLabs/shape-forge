# Shape Forge v1.3 — Audio Update

**Scope:** background music and sound effects only. Original 8×8 rules, scores, Forge Fever, Star Wallet, Forge Shop, mission rewards, and themes are unchanged.

## Original music

- `assets/audio/forge-loop.ogg`: 19.2-second seamless-ish OGG Vorbis loop for Android/Web (smallest file).
- `assets/audio/forge-loop.mp3`: MP3 fallback for browsers lacking OGG support.
- Both are the same original electronic melody, synthesized for Shape Forge using code (no external loops, downloads or commercial recordings).
- The project owner may use and distribute both music files with this game. See `assets/audio/LICENSE.txt`.
- The browser selects the first supported format through the two `<source>` elements in `index.html`. The WebView loads the files locally when bundled with Capacitor.

## Settings and behavior

- **Background music:** enabled by default, but does not start until a user taps a game button. Set via Settings; saved under `shapeForgeMusic`.
- **Sound effects:** independent toggle, saved under `shapeForgeSound`. `src/systems/feedback.js` synthesizes short distinct effects for UI, block placement, clears, Fever, mission reward, purchase, Hammer, Shuffle, invalid moves and game over.
- **Vibration:** existing independent setting, unchanged.
- Music plays in menu and during active gameplay; it pauses during gameplay pause, mission dialog, gameplay-origin shop, game over, and when the tab/app is backgrounded or unfocused.
- Music resumes only on an appropriate gameplay/menu state; an Android background/foreground transition does not silently unpause the puzzle.
- Audio controls never change scoring or purchases, and failures to play audio are handled without stopping the game.

## Files changed

- `src/systems/music-player.js` (new)
- `src/systems/feedback.js` (sound effect improvements)
- `src/main.js` (music screen/visibility lifecycle)
- `src/ui/screens.js` and `index.html` (music setting)
- `src/utils/storage.js`, `src/config.js` (settings and level)
- `src/game/game.js` (new effect identifiers only; scoring untouched)
- `scripts/build-web.mjs` (copies audio into `www/assets/audio`)
- `tests/audio.test.mjs`, `tests/audio-browser-smoke.py`

## How to test

1. `npm start`, open `http://127.0.0.1:8765`, and tap **Play**. Listen for the music and placement sound.
2. Pause: the music stops. Resume: it continues. Open mini-missions or Forge Shop during play: music stops there too.
3. Visit Settings from the menu. Toggle Music off/on; independently toggle Sound Effects. Reload: both preferences should persist.
4. Open the game offline within a Capacitor APK and verify the soundtrack plays after tapping Play and respects Android backgrounding.
5. `npm test`, then `npm run build`; check `www/assets/audio/` includes both music files.

To generate a new Android **debug APK** from v1.3, follow `BUILD-APK-ONLINE.md`. The ZIP does not contain an APK and no physical-device audio check is claimed.
