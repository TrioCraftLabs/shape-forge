import test from "node:test";
import assert from "node:assert/strict";
import { ShapeForgeGame } from "../src/game/game.js";

const one = { points: [[0, 0]], w: 1, h: 1, color: 1 };
const two = { points: [[0, 0], [1, 0]], w: 2, h: 1, color: 1 };

test("new game and restart clear score, board and state", () => {
  const game = new ShapeForgeGame({ random: () => 0.2 });
  game.start();
  assert.equal(game.status, "playing");
  assert.equal(game.available, 3);
  game.pieces[0] = one;
  assert.equal(game.place(0, 0, 0), true);
  assert.equal(game.score, 10);
  game.start();
  assert.equal(game.score, 0);
  assert.equal(game.board.cells.every((cell) => cell === 0), true);
  assert.equal(game.available, 3);
});

test("pause blocks placement, resume enables it", () => {
  const game = new ShapeForgeGame();
  game.start();
  game.pieces[0] = one;
  assert.equal(game.pause(), true);
  assert.equal(game.place(0, 0, 0), false);
  assert.equal(game.resume(), true);
  assert.equal(game.place(0, 0, 0), true);
});

test("scoring applies cells, line bonus and combo", () => {
  const game = new ShapeForgeGame();
  game.start();
  for (let x = 0; x < 7; x++) game.board.cells[x] = 1;
  game.pieces[0] = one;
  assert.equal(game.place(0, 7, 0), true);
  assert.equal(game.score, 130);
  assert.equal(game.combo, 1);
  for (let x = 0; x < 7; x++) game.board.cells[8 + x] = 1;
  game.pieces[1] = one;
  assert.equal(game.place(1, 7, 1), true);
  assert.equal(game.score, 290);
  assert.equal(game.combo, 2);
});

test("game over occurs when all remaining pieces are impossible", () => {
  let ended = 0;
  const game = new ShapeForgeGame({ onEnd: () => ended++ });
  game.start();
  game.board.cells.fill(1);
  // One isolated hole in every row/column prevents clearing a whole line.
  for (let y = 0; y < 8; y++) game.board.cells[y * 8 + (y * 3) % 8] = 0;
  game.board.cells[0] = 0;
  game.board.cells[1] = 0;
  game.board.cells[3] = 0;
  game.board.cells[3 * 8] = 0;
  game.pieces = [two, { points: [[0, 0], [0, 1], [0, 2]], w: 1, h: 3, color: 2 }, null];
  game.available = 2;
  // Fill the two horizontally adjacent cells; no three-high opening remains.
  assert.equal(game.place(0, 0, 0), true);
  assert.equal(game.status, "over");
  assert.equal(ended, 1);
});
