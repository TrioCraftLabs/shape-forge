# Shape Forge — Performance Report

**Measurement Environment:** Headless Chromium `chromium-1248` via CDP on Windows 10 (local HTTP `scripts/serve.mjs`, `390×844` @ DPR 3 mobile touch emulation). Physical Android device profiling remains `NOT RUN` (no device/emulator attached).

## Architectural Optimizations Implemented

1. **Offscreen Board Cache (`src/render/canvas-renderer.js`):**
   - **Before:** Every `requestAnimationFrame` tick cleared and redrew the board container, 64 rounded grid slots, and up to 64 multi-pass beveled tiles (~250–300 Canvas path operations per frame).
   - **After:** Static board container, recessed grid cells, and settled blocks render once into an offscreen `boardCache` canvas keyed by `(boardRevision, themeName, boardSize, devicePixelRatio)`. Active frames blit the cached image in a single `drawImage` call and draw only dynamic overlays (hover ghost, line-clear anticipation glow, particles, popups, dragged piece).
2. **On-Demand & Effect-Driven Animation Loop:**
   - **Before:** `CanvasRenderer.render()` called `requestAnimationFrame(this.render)` unconditionally every 16.7ms whenever the game screen was visible, even while idle or paused behind background recovery.
   - **After:** `render()` schedules the next frame only while `input.dragging` is active or `hasActiveEffects(now)` is true (Forge Fever active, flash, placement glow, particles, or popups), and `visibilitychange` resumes RAF only when `game.status === "playing"`.

## Measured Before vs. After (Browser CDP)

| Metric (`390×844` Mobile Viewport) | Baseline | Upgraded | Notes |
|---|---|---|---|
| Idle Canvas Redraws (`clearRect` / 500ms after settling) | ~30 (continuous 60Hz loop) | **0** (`idleClearRectsIn500ms: 0`) | Eliminates idle CPU/GPU wakeups between player moves |
| Active RAF Timing (`avgMs` / `maxMs` / `estFps`) | `16.67 ms` avg / `16.80 ms` max (`60.0 FPS`) | `16.67 ms` avg / `17.10 ms` max (`60.0 FPS`) | Holds 60Hz pacing in Chromium |
| Debug APK Size | `21,965,083` bytes (`20.95 MB`) | `21,965,168` bytes (`20.95 MB`) | Monochrome vector + upgraded icons/UI added only `+85 bytes` net |
| Physical Device Cold/Warm Launch & Sustained Thermals | `NOT RUN` | `NOT RUN` | Requires physical Android hardware / emulator |
