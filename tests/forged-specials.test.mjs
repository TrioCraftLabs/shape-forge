import test from "node:test";
import assert from "node:assert/strict";
import { Board } from "../src/game/board.js";
import { makePiece, makeSet } from "../src/game/pieces.js";
import { CONFIG } from "../src/config.js";

const one = { points: [[0, 0]], w: 1, h: 1, color: 1 };

test("placeAndClear preserves exact return shape while clearing specials and targets", () => {
  const board = new Board();
  for (let x = 0; x < 7; x++) {
    board.cells[x] = 1;
    board.targets[x] = 1;
  }
  const emberOne = { ...one, special: { index: 0, type: CONFIG.specials.EMBER } };
  const result = board.placeAndClear(emberOne, 7, 0);
  assert.deepEqual(result, { rowBits: 1, colBits: 0, lines: 1 });
  assert.equal(board.specials[7], 0);
  assert.equal(board.targets[0], 0);
});

test("placeAndResolve detonates Ember Bomb 3x3 blast and chains safely without loops", () => {
  const board = new Board();
  // Fill row 2 cols 0..6, leaving (7,2) for Ember Bomb
  for (let x = 0; x < 7; x++) board.cells[2 * 8 + x] = 2;
  // Place neighbor blocks around (7,2) in row 1 and row 3, plus a chained Ember Bomb at (6,3)
  board.cells[1 * 8 + 6] = 3;
  board.cells[1 * 8 + 7] = 4;
  board.cells[3 * 8 + 7] = 5;
  board.cells[3 * 8 + 6] = 6;
  board.specials[3 * 8 + 6] = CONFIG.specials.EMBER;
  // Chained Ember at (6,3) should also clear (5,4) in its 3x3 radius
  board.cells[4 * 8 + 5] = 1;
  board.targets[4 * 8 + 5] = 1;

  const emberOne = { ...one, special: { index: 0, type: CONFIG.specials.EMBER } };
  const res = board.placeAndResolve(emberOne, 7, 2);

  assert.equal(res.lines, 1);
  assert.equal(res.blastedCells, 5);
  assert.equal(res.clearedTargets, 1);
  assert.equal(board.cells[1 * 8 + 6], 0);
  assert.equal(board.cells[1 * 8 + 7], 0);
  assert.equal(board.cells[3 * 8 + 7], 0);
  assert.equal(board.cells[3 * 8 + 6], 0);
  assert.equal(board.specials[3 * 8 + 6], 0);
  assert.equal(board.cells[4 * 8 + 5], 0);
  assert.equal(board.targets[4 * 8 + 5], 0);
});

test("placeAndResolve awards bonusStars for Star Anvil and runeMultiplier for Rune 2x", () => {
  const board = new Board();
  for (let x = 0; x < 7; x++) board.cells[x] = 1;
  board.specials[2] = CONFIG.specials.ANVIL;
  const runeOne = { ...one, special: { index: 0, type: CONFIG.specials.RUNE } };

  const res = board.placeAndResolve(runeOne, 7, 0);
  assert.equal(res.lines, 1);
  assert.equal(res.bonusStars, 1);
  assert.equal(res.runeMultiplier, 2);
  assert.deepEqual(res.clearedSpecials.sort(), [CONFIG.specials.ANVIL, CONFIG.specials.RUNE].sort());
});

test("clearDensestRows clears non-empty rows prioritizing densest and bottom rows on ties", () => {
  const board = new Board();
  // Row 0 has 4 cells, Row 6 has 4 cells, Row 7 has 6 cells
  for (let x = 0; x < 4; x++) {
    board.cells[0 * 8 + x] = 1;
    board.cells[6 * 8 + x] = 2;
  }
  for (let x = 0; x < 6; x++) board.cells[7 * 8 + x] = 3;
  board.specials[7 * 8 + 0] = CONFIG.specials.ANVIL;
  board.targets[6 * 8 + 1] = 1;

  const cleared = board.clearDensestRows(2);
  assert.equal(cleared, 10);
  assert.equal(board.cells.slice(6 * 8, 8 * 8).every((c) => c === 0), true);
  assert.equal(board.specials[7 * 8 + 0], 0);
  assert.equal(board.targets[6 * 8 + 1], 0);
  // Row 0 stays intact
  assert.equal(board.cells[0], 1);
});

test("makeSet spawns at most one special piece per set when specials are enabled", () => {
  let step = 0;
  const seq = [0.05, 0.1, 0.2, 0.15, 0.05, 0.5, 0.6, 0.7, 0.8];
  const rng = () => seq[step++ % seq.length];
  const set = makeSet(rng, { specialChance: 1 });
  const specialsCount = set.filter((p) => p && p.special).length;
  assert.equal(specialsCount, 1);
  const specialPiece = set.find((p) => p.special);
  assert.ok(specialPiece.special.index >= 0 && specialPiece.special.index < specialPiece.points.length);
  assert.ok([1, 2, 3].includes(specialPiece.special.type));

  const plain = makePiece(() => 0.1, { allowSpecial: false });
  assert.equal(plain.special, undefined);
});
