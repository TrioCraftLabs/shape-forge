import test from "node:test";
import assert from "node:assert/strict";
import { ShapeForgeGame } from "../src/game/game.js";
import { CONFIG } from "../src/config.js";

function withStorage(fn, initial = {}) {
  const prev = globalThis.localStorage;
  const map = new Map(Object.entries(initial));
  globalThis.localStorage = {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, String(v))
  };
  try { return fn(map); }
  finally {
    if (prev === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prev;
  }
}

const one = { points: [[0, 0]], w: 1, h: 1, color: 1 };

test("Forged Specials award blast bonus, Star Anvil wallet gain, and Rune 2x multiplier", () => withStorage(() => {
  const game = new ShapeForgeGame({ random: () => 0.1 });
  game.start();
  for (let x = 0; x < 7; x++) game.board.cells[x] = 1;
  game.board.cells[1 * 8 + 7] = 2; // Will be blasted by Ember Bomb at (7,0)
  game.board.specials[2] = CONFIG.specials.ANVIL;
  game.board.specials[3] = CONFIG.specials.RUNE;

  game.pieces[0] = { ...one, special: { index: 0, type: CONFIG.specials.EMBER } };
  assert.equal(game.place(0, 7, 0), true);
  // 1 cell (10) + 1 line (120) doubled by Rune 2x = 260, plus 1 blasted cell * 25 = 285
  assert.equal(game.score, 285);
  assert.equal(game.missions.totalStars, 1); // Star Anvil awarded +1 Forge Star
  assert.equal(game.board.cells[1 * 8 + 7], 0);
}));

test("revive clears rows, unjams tray, restores playing state once per run", () => withStorage(() => {
  const game = new ShapeForgeGame({ random: () => 0.1 });
  game.start();
  game.board.cells.fill(1);
  // Leave only 1 isolated hole at (0,0) so a 3x1 piece cannot fit
  game.board.cells[0] = 0;
  game.pieces = [
    { points: [[0, 0], [1, 0], [2, 0]], w: 3, h: 1, color: 2 },
    null,
    null
  ];
  game.available = 1;
  game.status = "over";

  assert.equal(game.revive(), true);
  assert.equal(game.status, "playing");
  assert.equal(game.revivedThisRun, true);
  assert.equal(game.board.hasMove(game.pieces), true);

  // Second revive in the same run must be rejected
  game.status = "over";
  assert.equal(game.revive(), false);
}));

test("Blueprint mode wins on last target even on final move and preserves targets during revive", () => withStorage(() => {
  let wins = 0;
  const game = new ShapeForgeGame({ random: () => 0.1, onWin: () => wins++ });
  game.start({ mode: "blueprint", levelIndex: 0 });
  assert.equal(game.mode, "blueprint");
  assert.ok(game.targetsRemaining > 0);
  const initialTargets = game.targetsRemaining;

  // Test revive in blueprint mode preserves targets while clearing filler blocks
  game.board.cells[0] = 1; // Non-target filler
  game.status = "over";
  game.movesLeft = 0;
  assert.equal(game.revive(), true);
  assert.equal(game.targetsRemaining, initialTargets);
  assert.equal(game.movesLeft, 5);

  // Now clear all targets on the very last move
  game.start({ mode: "blueprint", levelIndex: 0 });
  game.board.clear();
  for (let x = 0; x < 7; x++) {
    game.board.cells[x] = 1;
    game.board.targets[x] = 1;
  }
  game.targetsRemaining = 7;
  game.movesLeft = 1;
  game.pieces[0] = one;
  assert.equal(game.place(0, 7, 0), true);
  assert.equal(game.status, "won");
  assert.equal(wins, 1);
  assert.equal(game.missions.totalStars, game.blueprint.rewardStars);
}));

test("Daily Blueprint victory awards stars and buildShareText formats cleanly without emojis", () => withStorage(() => {
  const game = new ShapeForgeGame({ random: () => 0.1 });
  game.start({ mode: "daily", dateStr: "2026-12-01" });
  game.board.clear();
  for (let x = 0; x < 7; x++) {
    game.board.cells[x] = 2;
    game.board.targets[x] = 1;
  }
  game.targetsRemaining = 7;
  game.pieces[0] = one;
  assert.equal(game.place(0, 7, 0), true);
  assert.equal(game.status, "won");
  assert.ok(game.missions.totalStars >= 5);

  const share = game.buildShareText();
  assert.ok(share.includes("Shape Forge"));
  assert.ok(share.includes("2026-12-01"));
  assert.equal(/[\u{1F300}-\u{1FAFF}]/u.test(share), false);
}));
