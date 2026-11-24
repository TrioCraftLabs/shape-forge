import test from "node:test";
import assert from "node:assert/strict";
import { readNumber, readBoolean, save, STORAGE_KEYS } from "../src/utils/storage.js";
import { ShapeForgeGame } from "../src/game/game.js";

test("persists best score and player preferences in localStorage", () => {
  const previous = globalThis.localStorage;
  const values = new Map();
  globalThis.localStorage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); }
  };
  try {
    assert.equal(readNumber(STORAGE_KEYS.best, 0), 0);
    assert.equal(readBoolean(STORAGE_KEYS.sound, true), true);
    save(STORAGE_KEYS.sound, false);
    save(STORAGE_KEYS.vibration, false);
    assert.equal(readBoolean(STORAGE_KEYS.sound, true), false);
    assert.equal(readBoolean(STORAGE_KEYS.vibration, true), false);
    const game = new ShapeForgeGame();
    game.start();
    game.pieces[0] = { points: [[0, 0]], w: 1, h: 1, color: 1 };
    assert.equal(game.place(0, 0, 0), true);
    assert.equal(values.get(STORAGE_KEYS.best), "10");
    const restored = new ShapeForgeGame();
    assert.equal(restored.best, 10);
  } finally {
    if (previous === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous;
  }
});

test("plays safely when storage is disabled", () => {
  const previous = globalThis.localStorage;
  globalThis.localStorage = {
    getItem() { throw new Error("Storage disabled"); },
    setItem() { throw new Error("Storage disabled"); }
  };
  try {
    assert.equal(readNumber(STORAGE_KEYS.best, 0), 0);
    assert.equal(readBoolean(STORAGE_KEYS.sound, true), true);
    assert.doesNotThrow(() => save(STORAGE_KEYS.best, 100));
    assert.doesNotThrow(() => new ShapeForgeGame().start());
  } finally {
    if (previous === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous;
  }
});
