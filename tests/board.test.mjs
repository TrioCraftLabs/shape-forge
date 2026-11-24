import test from "node:test";
import assert from "node:assert/strict";
import { Board } from "../src/game/board.js";
import { makePiece, makeSet } from "../src/game/pieces.js";

const one = { points: [[0, 0]], w: 1, h: 1, color: 1 };
const two = { points: [[0, 0], [1, 0]], w: 2, h: 1, color: 2 };

test("places pieces only on free, in-bounds cells", () => {
  const board = new Board();
  assert.equal(board.canPlace(two, 7, 7), false);
  assert.equal(board.canPlace(two, 6, 7), true);
  board.placeAndClear(two, 6, 7);
  assert.equal(board.cells[62], 2);
  assert.equal(board.cells[63], 2);
  assert.equal(board.canPlace(one, 6, 7), false);
  assert.equal(board.canPlace(one, 5, 7), true);
  assert.equal(board.canPlace(null, 0, 0), false);
});

test("clears a completed row", () => {
  const board = new Board();
  for (let column = 0; column < 7; column++) board.cells[column] = 1;
  const result = board.placeAndClear(one, 7, 0);
  assert.deepEqual(result, { rowBits: 1, colBits: 0, lines: 1 });
  assert.equal(board.cells.slice(0, 8).every((cell) => cell === 0), true);
});

test("clears row and column together without leaving intersection", () => {
  const board = new Board();
  for (let x = 0; x < 7; x++) board.cells[3 * 8 + x] = 2;
  for (let y = 0; y < 8; y++) if (y !== 3) board.cells[y * 8 + 7] = 3;
  const result = board.placeAndClear(one, 7, 3);
  assert.equal(result.lines, 2);
  assert.equal(result.rowBits, 1 << 3);
  assert.equal(result.colBits, 1 << 7);
  assert.equal(board.cells.every((cell) => cell === 0), true);
});

test("detects when none of the remaining pieces fit", () => {
  const board = new Board();
  board.cells.fill(1);
  board.cells[0] = 0;
  assert.equal(board.hasMove([two, null, null]), false);
  assert.equal(board.hasMove([one, null, null]), true);
  board.clear();
  assert.equal(board.hasMove([two, null, null]), true);
});

test("generates valid shapes and three playable slots", () => {
  const pieces = makeSet(() => 0.2);
  assert.equal(pieces.length, 3);
  for (const piece of pieces) {
    assert.ok(piece.points.length > 0);
    assert.ok(piece.w >= 1 && piece.h >= 1);
    assert.ok(piece.color >= 1 && piece.color <= 6);
  }
  assert.ok(makePiece(() => 0.99).points.length > 0);
});
