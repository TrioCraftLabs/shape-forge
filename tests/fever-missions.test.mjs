import test from "node:test";
import assert from "node:assert/strict";
import { ShapeForgeGame } from "../src/game/game.js";
import { CONFIG } from "../src/config.js";

const one = { points: [[0, 0]], w: 1, h: 1, color: 1 };

function forceLine(game, row, index) {
  // Pre-fill seven cells, leaving the eighth for an ordinary valid placement.
  for (let x = 0; x < 7; x++) game.board.cells[row * 8 + x] = 1;
  game.pieces[index] = one;
  assert.equal(game.place(index, 7, row), true);
}

test("five line clears charge Fever without changing original normal scoring", () => {
  const events = [];
  const game = new ShapeForgeGame({ random: () => 0.1, onFever: (value) => events.push(value) });
  game.start();
  for (let i = 0; i < 5; i++) {
    forceLine(game, i, i % 3);
    assert.equal(game.feverMeter, (i + 1) * CONFIG.feverChargePerLine);
    assert.equal(game.feverMoves, i === 4 ? 3 : 0);
  }
  assert.equal(game.score, 950); // 5 * 10 + (120 + 150 + 180 + 210 + 240)
  assert.deepEqual(events, ["start"]);
  assert.equal(game.missions.completedCount, 2); // 4 lines and 900 score
});

test("Fever doubles exactly the next three successful placements and resets", () => {
  const game = new ShapeForgeGame({ random: () => 0.1 });
  game.start();
  for (let i = 0; i < 5; i++) forceLine(game, i, i % 3);
  const preFeverScore = game.score;
  // Failed placement does not consume Fever, change the board, or count a mission.
  assert.equal(game.place(0, -1, 0), false);
  assert.equal(game.feverMoves, 3);
  assert.equal(game.score, preFeverScore);
  for (let i = 0; i < 3; i++) {
    const index = (5 + i) % 3;
    game.pieces[index] = one;
    assert.equal(game.place(index, i, 7), true);
    assert.equal(game.score, preFeverScore + (i + 1) * 20);
    assert.equal(game.feverMoves, 2 - i);
  }
  assert.equal(game.feverMeter, 0);
  assert.equal(game.blocksPlaced, 8);
  assert.equal(game.missions.completedCount, 3);
  assert.equal(game.missions.totalStars >= 3, true);
  game.pieces[2] = one;
  assert.equal(game.place(2, 5, 7), true);
  assert.equal(game.score, preFeverScore + 60 + 10);
});

test("mini-missions award exactly one star per goal in a run, restart resets progress", () => {
  const values = new Map();
  const oldStorage = globalThis.localStorage;
  globalThis.localStorage = {
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, String(value)); }
  };
  try {
    const complete = [];
    const game = new ShapeForgeGame({
      random: () => 0.1,
      onMission: (mission) => complete.push(mission.id)
    });
    game.start();
    for (let i = 0; i < 5; i++) forceLine(game, i, i % 3);
    for (let i = 0; i < 3; i++) {
      const index = (5 + i) % 3;
      game.pieces[index] = one;
      assert.equal(game.place(index, i, 7), true);
    }
    assert.deepEqual(complete, ["lines", "score", "builder"]);
    assert.equal(game.missions.totalStars, 3);
    assert.equal(values.get("shapeForgeStars"), "3");
    // Further progress should not give duplicate stars within one run.
    game.pieces[2] = one;
    assert.equal(game.place(2, 5, 7), true);
    assert.equal(game.missions.totalStars, 3);
    game.start();
    assert.equal(game.missions.completedCount, 0);
    assert.equal(game.missions.blocksPlaced, 0);
    assert.equal(game.missions.totalStars, 3);
    assert.equal(new ShapeForgeGame().missions.totalStars, 3);
  } finally {
    if (oldStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = oldStorage;
  }
});

test("Fever multiplies line bonuses without changing combo calculation", () => {
  const game = new ShapeForgeGame({ random: () => 0.1 });
  game.start();
  for (let i = 0; i < 5; i++) forceLine(game, i, i % 3);
  const previous = game.score;
  forceLine(game, 5, 2); // The sixth clear is the first FEVER move.
  // Normal sixth line = 10 + 120 + (5 * 30) = 280, then doubled.
  assert.equal(game.score - previous, 560);
  assert.equal(game.feverMoves, 2);
  assert.equal(game.feverMeter, 100); // No charging while Fever runs.
});
