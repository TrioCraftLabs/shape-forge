import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ShapeForgeGame } from "../src/game/game.js";
import { InputController } from "../src/input/input-controller.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function withFakeWindow(fn) {
  const prevWindow = globalThis.window;
  globalThis.window = { addEventListener() {} };
  try { return fn(); }
  finally {
    if (prevWindow === undefined) delete globalThis.window;
    else globalThis.window = prevWindow;
  }
}

test("multi-touch ignores secondary pointer while dragging and touch drag applies lift offset", () => withFakeWindow(() => {
  const listeners = {};
  const canvas = {
    addEventListener(type, fn) { listeners[type] = fn; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 390, height: 560 }; },
    setPointerCapture() {},
    releasePointerCapture() {}
  };
  const renderer = {
    geo: { w: 390, h: 560, boardX: 19, boardY: 20, cell: 44, boardSize: 352, trayY: 387, trayH: 120, trayX: 16, slotW: 112, slotGap: 10 },
    scheduleFrame() {}
  };
  const game = new ShapeForgeGame({ random: () => 0.1 });
  game.start();
  game.pieces = [
    { points: [[0, 0]], w: 1, h: 1, color: 1 },
    { points: [[0, 0], [1, 0]], w: 2, h: 1, color: 2 },
    null
  ];
  game.available = 2;

  const ui = { screen: "game", privacyOpen: false, missionsOpen: false, setHammerMode() {}, notify() {}, focusCanvas() {} };
  const feedback = { unlockAudio() {}, tone() {}, vibrate() {} };
  const actions = { hammer() {}, pause() {}, closeMissions() {}, resume() {} };
  const input = new InputController(canvas, game, renderer, ui, feedback, actions);

  // Touch drag starts on slot 0 with pointerId 1
  listeners.pointerdown({ pointerId: 1, pointerType: "touch", clientX: 70, clientY: 430, preventDefault() {} });
  assert.equal(input.dragging, true);
  assert.equal(input.selected, 0);
  assert.equal(input.dragPointerId, 1);

  // Secondary finger tap inside board must NOT place or hijack drag
  listeners.pointerdown({ pointerId: 2, pointerType: "touch", clientX: 60, clientY: 60, preventDefault() {} });
  assert.equal(input.dragPointerId, 1);
  assert.equal(input.selected, 0);
  assert.equal(game.score, 0);

  // Touch move into board lifts piece visually above finger
  listeners.pointermove({ pointerId: 1, pointerType: "touch", clientX: 60, clientY: 160 });
  const pt = input.dragPoint();
  assert.ok(pt.y < 160, "expected touch lift offset above finger Y");

  // Mouse mode uses exact 1:1 Y without lift
  input.pointerType = "mouse";
  assert.equal(input.dragPoint().y, 160);
}));

test("boardRevision tracks board mutations and hammer notification has no emoji", () => {
  let note = "";
  const game = new ShapeForgeGame({ onNotify: (msg) => { note = msg; } });
  const rev0 = game.boardRevision;
  game.start();
  assert.ok(game.boardRevision > rev0);
  const revStart = game.boardRevision;
  game.pieces[0] = { points: [[0, 0]], w: 1, h: 1, color: 1 };
  assert.equal(game.place(0, 0, 0), true);
  assert.ok(game.boardRevision > revStart);
  const revPlace = game.boardRevision;
  game.missions.totalStars = 10;
  assert.equal(game.buyItem("hammer").ok, true);
  assert.equal(game.useHammer(0, 0), true);
  assert.ok(game.boardRevision > revPlace);
  assert.equal(/[\u{1F300}-\u{1FAFF}]/u.test(note), false);
});

test("UI copy, Capacitor SystemBars config, and adaptive monochrome icon contracts hold", () => {
  const html = readFileSync(path.join(root, "index.html"), "utf8");
  assert.equal(html.includes("NO ADS"), false);
  assert.equal(html.includes("user-scalable=no"), false);
  assert.ok(html.includes('id="privacyOverlay"'));

  const cap = JSON.parse(readFileSync(path.join(root, "capacitor.config.json"), "utf8"));
  assert.equal(cap.plugins?.SystemBars?.insetsHandling, "css");
  assert.equal(cap.plugins?.SystemBars?.style, "DARK");

  assert.equal(existsSync(path.join(root, "android", "app", "src", "main", "res", "drawable", "ic_launcher_monochrome.xml")), true);
});

test("v1.6 UI contracts: overlays, revive/share/ad buttons, CSS themes, and zero raw emojis", () => {
  const html = readFileSync(path.join(root, "index.html"), "utf8");
  for (const id of [
    "dailyButton",
    "dailyBlueprintButton",
    "blueprintsButton",
    "dailyOverlay",
    "blueprintsOverlay",
    "winOverlay",
    "reviveAdButton",
    "shareResultButton",
    "adHammerButton",
    "adShuffleButton",
    "buyMolten",
    "buyCyber",
    "buyObsidian"
  ]) {
    assert.ok(html.includes(`id="${id}"`), `Missing #${id} in index.html`);
  }
  assert.equal(/[\u{1F300}-\u{1FAFF}]/u.test(html), false, "index.html must not contain raw emojis");

  const css = readFileSync(path.join(root, "styles", "main.css"), "utf8");
  for (const cls of [".app.theme-molten", ".app.theme-cyber", ".app.theme-obsidian"]) {
    assert.ok(css.includes(cls), `Missing ${cls} in main.css`);
  }
});

test("game lobby layout contracts: top HUD bar, side rails, showcase, mode pill, and arcade CTA", () => {
  const html = readFileSync(path.join(root, "index.html"), "utf8");
  for (const id of [
    "menuTopBar",
    "menuBestPill",
    "menuStarsPill",
    "menuStage",
    "lobbyShowcase",
    "modeTogglePill",
    "modeOptEndless",
    "modeOptDaily",
    "modeOptTrials",
    "playButtonLabel"
  ]) {
    assert.ok(html.includes(`id="${id}"`), `Missing #${id} in index.html`);
  }
  const css = readFileSync(path.join(root, "styles", "main.css"), "utf8");
  for (const cls of [".lobby-top-bar", ".lobby-stage", ".lobby-tile", ".mode-pill", ".btn-arcade"]) {
    assert.ok(css.includes(cls), `Missing ${cls} in main.css`);
  }
});

test("responsive sizing contracts: fluid clamp tokens, flex modal rows, pinned shop footer", () => {
  const html = readFileSync(path.join(root, "index.html"), "utf8");
  assert.ok(html.includes('class="shop-footer"'), "Expected .shop-footer in index.html");
  const css = readFileSync(path.join(root, "styles", "main.css"), "utf8");
  assert.ok(css.includes(".modal-row-2 {\n  display: flex;") || /\.modal-row-2\s*\{\s*display:\s*flex/.test(css), "Expected flex .modal-row-2 so single visible button spans full width");
  assert.ok(/\.lobby-tile\s*\{[^}]*clamp\(/.test(css), "Expected fluid clamp() sizing on .lobby-tile");
  assert.ok(/\.btn-arcade\s*\{[^}]*clamp\(/.test(css), "Expected fluid clamp() sizing on .btn-arcade");
  assert.ok(/\.shop-items\s*\{[^}]*overflow-y:\s*auto/.test(css), "Expected scrollable .shop-items");
});

test("all ES modules under src/ pass node --check syntax validation", () => {
  const stack = [path.join(root, "src")];
  const files = [];
  while (stack.length) {
    const dir = stack.pop();
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.name.endsWith(".js")) files.push(full);
    }
  }
  assert.ok(files.length >= 12);
  for (const file of files) {
    execFileSync(process.execPath, ["--check", file]);
  }
});
