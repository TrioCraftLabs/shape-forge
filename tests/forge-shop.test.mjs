import test from "node:test";
import assert from "node:assert/strict";
import { ShapeForgeGame } from "../src/game/game.js";
import { ForgeShop } from "../src/systems/forge-shop.js";
import { MiniMissions } from "../src/systems/mini-missions.js";
import { CONFIG } from "../src/config.js";
import { STORAGE_KEYS } from "../src/utils/storage.js";

function withStorage(fn, entries = {}) {
  const original = globalThis.localStorage;
  const map = new Map(Object.entries(entries).map(([key, value]) => [key, String(value)]));
  globalThis.localStorage = {
    getItem(key) { return map.get(key) ?? null; },
    setItem(key, value) { map.set(key, String(value)); }
  };
  try { fn(map); }
  finally {
    if (original === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = original;
  }
}

const single = { points: [[0, 0]], w: 1, h: 1, color: 1 };

test("shop rejects unaffordable and unknown purchases without spending Stars", () => withStorage(() => {
  const game = new ShapeForgeGame();
  assert.equal(game.shop.stars, 0);
  assert.equal(game.buyItem("hammer").ok, false);
  assert.equal(game.buyItem("shuffle").ok, false);
  assert.equal(game.buyItem("crystal").ok, false);
  assert.equal(game.buyItem("fake").ok, false);
  assert.equal(game.shop.hammers, 0);
  assert.equal(game.shop.shuffles, 0);
  assert.equal(game.shop.stars, 0);
}));

test("shop deducts exact prices, persists items, and keeps theme unlock permanent", () => withStorage((map) => {
  const game = new ShapeForgeGame();
  game.missions.totalStars = 50;
  assert.equal(game.buyItem("hammer").ok, true);
  assert.equal(game.buyItem("shuffle").ok, true);
  assert.equal(game.buyItem("crystal").ok, true);
  assert.equal(game.shop.stars, 7);
  assert.equal(game.shop.hammers, 1);
  assert.equal(game.shop.shuffles, 1);
  assert.equal(game.shop.crystalUnlocked, true);
  assert.equal(game.shop.activeTheme, "crystal");
  assert.equal(game.buyItem("crystal").ok, false); // No duplicate charge.
  assert.equal(game.shop.stars, 7);
  assert.equal(game.equipTheme("classic"), true);
  assert.equal(game.equipTheme("crystal"), true);
  assert.equal(game.equipTheme("mystery"), false);
  assert.equal(map.get(STORAGE_KEYS.stars), "7");
  const reopened = new ShapeForgeGame();
  assert.equal(reopened.shop.stars, 7);
  assert.equal(reopened.shop.hammers, 1);
  assert.equal(reopened.shop.shuffles, 1);
  assert.equal(reopened.shop.crystalUnlocked, true);
  assert.equal(reopened.shop.activeTheme, "crystal");
}));

test("locked theme cannot be equipped even with corrupt stored theme", () => withStorage(() => {
  const shop = new ForgeShop(new MiniMissions());
  assert.equal(shop.equip("crystal"), false);
  assert.equal(shop.activeTheme, "classic");
}, { [STORAGE_KEYS.activeTheme]: "crystal" }));

test("hammer removes only an occupied cell and spends exactly one owned charge", () => withStorage((map) => {
  const game = new ShapeForgeGame({ random: () => 0.1 });
  game.start();
  game.missions.totalStars = 5;
  assert.equal(game.buyItem("hammer").ok, true);
  game.board.cells[2 * 8 + 3] = 2;
  game.score = 120;
  game.feverMeter = 40;
  const oldBoard = Array.from(game.board.cells);
  assert.equal(game.useHammer(0, 0), false);
  assert.deepEqual(Array.from(game.board.cells), oldBoard);
  assert.equal(game.shop.hammers, 1);
  game.pause();
  assert.equal(game.useHammer(3, 2), false);
  game.resume();
  assert.equal(game.useHammer(3, 2), true);
  assert.equal(game.board.cells[2 * 8 + 3], 0);
  assert.equal(game.useHammer(3, 2), false);
  assert.equal(game.shop.hammers, 0);
  assert.equal(map.get(STORAGE_KEYS.hammers), "0");
  assert.equal(game.score, 120);
  assert.equal(game.feverMeter, 40);
  assert.equal(game.missions.completedCount, 0);
}));

test("shuffle replaces only unplayed tray items and preserves board, score, Fever and mission state", () => withStorage(() => {
  const game = new ShapeForgeGame({ random: () => 0.1 });
  game.start();
  game.missions.totalStars = 8;
  assert.equal(game.buyItem("shuffle").ok, true);
  game.board.cells[0] = 1;
  game.pieces[1] = null;
  game.available = 2;
  const boardBefore = Array.from(game.board.cells);
  const scoreBefore = game.score;
  game.feverMeter = 60;
  assert.equal(game.useShuffle(), true);
  assert.equal(game.pieces[1], null);
  assert.equal(game.available, 2);
  assert.equal(game.board.hasMove(game.pieces), true);
  assert.equal(game.shop.shuffles, 0);
  assert.equal(game.useShuffle(), false);
  assert.deepEqual(Array.from(game.board.cells), boardBefore);
  assert.equal(game.score, scoreBefore);
  assert.equal(game.feverMeter, 60);
  assert.equal(game.missions.completedCount, 0);
}));

test("newly earned mission Stars add to wallet after earlier purchases", () => withStorage(() => {
  const game = new ShapeForgeGame({ random: () => 0.1 });
  game.missions.totalStars = 5;
  assert.equal(game.buyItem("hammer").ok, true);
  game.start();
  game.missions.record({ blocksPlaced: 8, linesCleared: 0, score: 0 });
  assert.equal(game.missions.totalStars, 1);
  assert.equal(game.shop.stars, 1);
  assert.equal(game.missions.completedCount, 1);
  game.start();
  assert.equal(game.shop.stars, 1);
  assert.equal(game.shop.hammers, 1);
}));

test("hammer is never allowed after game over and shuffle cannot bypass pause", () => withStorage(() => {
  const game = new ShapeForgeGame();
  game.start();
  game.missions.totalStars = 13;
  game.buyItem("hammer");
  game.buyItem("shuffle");
  game.board.cells[0] = 1;
  game.status = "over";
  assert.equal(game.useHammer(0, 0), false);
  assert.equal(game.useShuffle(), false);
  assert.equal(game.shop.hammers, 1);
  assert.equal(game.shop.shuffles, 1);
}));

test("config exposes specials registry, 5 themes, and storage keys", () => {
  assert.deepEqual(CONFIG.specials, { NONE: 0, EMBER: 1, ANVIL: 2, RUNE: 3 });
  assert.equal(CONFIG.themes.classic.cost, 0);
  assert.equal(CONFIG.themes.crystal.cost, 30);
  assert.equal(CONFIG.themes.molten.cost, 45);
  assert.equal(CONFIG.themes.cyber.cost, 60);
  assert.equal(CONFIG.themes.obsidian.cost, 80);
  for (const key of ["classic", "crystal", "molten", "cyber", "obsidian"]) {
    assert.equal(CONFIG.themes[key].palette.pieces.length, 6);
  }
  assert.equal(typeof STORAGE_KEYS.unlockedThemes, "string");
  assert.equal(typeof STORAGE_KEYS.dailyState, "string");
  assert.equal(typeof STORAGE_KEYS.blueprintProgress, "string");
});

test("shop supports molten, cyber, obsidian themes, corrupt theme storage, and ad tools", () => withStorage((map) => {
  map.set(STORAGE_KEYS.unlockedThemes, "{corrupt");
  map.set(STORAGE_KEYS.activeTheme, "obsidian");
  const game = new ShapeForgeGame();
  assert.equal(game.shop.activeTheme, "classic");
  assert.equal(game.shop.equip("molten"), false);

  game.missions.totalStars = 200;
  assert.equal(game.buyItem("molten").ok, true);
  assert.equal(game.shop.activeTheme, "molten");
  assert.equal(game.shop.stars, 155);
  assert.equal(game.buyItem("cyber").ok, true);
  assert.equal(game.shop.stars, 95);
  assert.equal(game.buyItem("obsidian").ok, true);
  assert.equal(game.shop.stars, 15);
  assert.equal(game.buyItem("molten").ok, false); // No duplicate purchase

  const reopened = new ShapeForgeGame();
  assert.equal(reopened.shop.isThemeUnlocked("molten"), true);
  assert.equal(reopened.shop.isThemeUnlocked("cyber"), true);
  assert.equal(reopened.shop.isThemeUnlocked("obsidian"), true);
  assert.equal(reopened.shop.activeTheme, "obsidian");
  assert.equal(reopened.equipTheme("crystal"), false);
  assert.equal(reopened.equipTheme("molten"), true);

  assert.equal(reopened.shop.grantAdTool("hammer"), true);
  assert.equal(reopened.shop.grantAdTool("invalid"), false);
  assert.equal(reopened.shop.hammers, 1);
}));
