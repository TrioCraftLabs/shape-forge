import test from "node:test";
import assert from "node:assert/strict";
import {
  BLUEPRINT_LEVELS,
  formatDateKey,
  getDailyBlueprint,
  loadBlueprintProgress,
  saveBlueprintClear
} from "../src/game/blueprints.js";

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

function assertValidBlueprint(level) {
  assert.ok(level.cells.length >= 6);
  assert.ok(level.maxMoves >= 8);
  const rowCounts = new Array(8).fill(0);
  const colCounts = new Array(8).fill(0);
  const seen = new Set();
  for (const [x, y, color] of level.cells) {
    assert.ok(x >= 0 && x < 8 && y >= 0 && y < 8);
    assert.ok(color >= 1 && color <= 6);
    const key = `${x},${y}`;
    assert.equal(seen.has(key), false);
    seen.add(key);
    rowCounts[y]++;
    colCounts[x]++;
  }
  assert.equal(rowCounts.every((n) => n < 8), true);
  assert.equal(colCounts.every((n) => n < 8), true);
}

test("BLUEPRINT_LEVELS contains 15 valid puzzles with no pre-filled lines", () => {
  assert.equal(BLUEPRINT_LEVELS.length, 15);
  for (let i = 0; i < BLUEPRINT_LEVELS.length; i++) {
    const level = BLUEPRINT_LEVELS[i];
    assert.equal(level.id, i + 1);
    assert.ok(level.name.length > 0);
    assert.ok(level.rewardStars >= 2);
    assertValidBlueprint(level);
  }
});

test("getDailyBlueprint is deterministic per date and varies across dates", () => {
  const a1 = getDailyBlueprint("2026-12-01");
  const a2 = getDailyBlueprint("2026-12-01");
  const b = getDailyBlueprint("2026-12-02");
  assert.deepEqual(a1, a2);
  assert.equal(a1.isDaily, true);
  assert.equal(a1.rewardStars, 5);
  assertValidBlueprint(a1);
  assertValidBlueprint(b);
  assert.notDeepEqual(a1.cells, b.cells);
  assert.equal(formatDateKey(new Date(2026, 11, 1)), "2026-12-01");
});

test("blueprint progress tracks best moves, first-clear detection, and survives corrupt JSON", () => withStorage((map) => {
  map.set("shapeForgeBlueprintProgress", "{broken");
  const clean = loadBlueprintProgress();
  assert.deepEqual(clean, { cleared: {}, dailyCleared: {} });

  const first = saveBlueprintClear({ id: 1, isDaily: false, movesUsed: 12 });
  assert.equal(first.firstClear, true);
  const repeat = saveBlueprintClear({ id: 1, isDaily: false, movesUsed: 9 });
  assert.equal(repeat.firstClear, false);
  assert.equal(loadBlueprintProgress().cleared["1"], 9);

  const dailyFirst = saveBlueprintClear({ id: "daily-2026-12-01", isDaily: true, dateStr: "2026-12-01", movesUsed: 14 });
  assert.equal(dailyFirst.firstClear, true);
  const dailyRepeat = saveBlueprintClear({ id: "daily-2026-12-01", isDaily: true, dateStr: "2026-12-01", movesUsed: 11 });
  assert.equal(dailyRepeat.firstClear, false);
  assert.equal(loadBlueprintProgress().dailyCleared["2026-12-01"], 11);
}));
