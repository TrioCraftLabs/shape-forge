# Shape Forge — QA & Closed Tester Instructions

**Package ID:** `com.shapeforge.game`  
**Version:** `1.5.0` (`versionCode: 10500`)  

## Installation & Smoke Scenarios

1. **Cold Launch & Offline Check**
   - Turn on Airplane Mode before launching.
   - Verify native dark splash transitions smoothly to the Main Menu without white flash or clipping.
2. **Main Menu, Settings & Privacy**
   - Check Personal Best and Forge Stars display.
   - Open Settings → toggle Sound effects, Background music, and Vibration → open **Game privacy notice** modal and close with Close button and Android Back button.
   - Force close and reopen app; verify settings persist.
3. **Core Gameplay & Touch Drag**
   - Tap **Play Game**.
   - Drag a block from the tray onto the 8×8 grid; verify the block floats clearly above your finger and highlights rows/columns when a line clear is ready.
   - Test tap-to-select (tap tray block, then tap grid cell) and verify two-finger touch during drag does not corrupt placement.
4. **Forge Fever & Mini-Missions**
   - Clear 5 lines to reach 100% Forge Fever; verify next 3 placements score ×2 points.
   - Tap the Missions pill (`0/3`) to verify Pause + mission progress + Forge Star rewards (`+1` per goal).
5. **Forge Shop & Power-ups**
   - Open Forge Shop from Menu, Gameplay toolbar, Pause, or Game Over.
   - Purchase **Magic Hammer** (5 Stars) and **Shape Shuffle** (8 Stars) when earned; verify Hammer removes 1 filled cell and Shuffle refreshes remaining tray slots.
   - When 30 Stars are earned, unlock **Crystal Theme** and test switching between Crystal and Classic.
6. **Lifecycle, Background & System Navigation**
   - Minimize the app while playing; verify audio pauses and Resume dialog appears upon returning.
   - Test Android Back button from Game → Pause → Home → Exit, and from Shop/Missions/Settings/Privacy.
   - Test across gesture navigation, 3-button navigation, and split-screen/tablet resizing if available.
