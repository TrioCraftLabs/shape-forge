import test from "node:test";
import assert from "node:assert/strict";
import { DailySystem, DAILY_STREAK_REWARDS } from "../src/systems/daily-system.js";
import { MiniMissions } from "../src/systems/mini-missions.js";
import { STORAGE_KEYS } from "../src/utils/storage.js";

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

test("streak rewards escalate over 7 days, support 2x multiplier, and block duplicate same-day claims", () => withStorage(() => {
  const wallet = new MiniMissions();
  const daily = new DailySystem();

  const day1 = new Date(2026, 11, 1);
  daily.syncToday(day1);
  assert.equal(daily.getSnapshot(day1).canClaimStreak, true);
  const res1 = daily.claimStreak(1, wallet, day1);
  assert.deepEqual(res1, { ok: true, stars: DAILY_STREAK_REWARDS[0], streak: 1 });
  assert.equal(wallet.totalStars, 1);
  // Duplicate claim same day must fail
  assert.equal(daily.claimStreak(1, wallet, day1).ok, false);

  // Next consecutive day with 2x rewarded multiplier
  const day2 = new Date(2026, 11, 2);
  const res2 = daily.claimStreak(2, wallet, day2);
  assert.deepEqual(res2, { ok: true, stars: DAILY_STREAK_REWARDS[1] * 2, streak: 2 });
  assert.equal(wallet.totalStars, 1 + 4);
}));

test("missed day marks streak recoverable and saveStreakViaAd restores it", () => withStorage(() => {
  const wallet = new MiniMissions();
  const daily = new DailySystem();
  daily.claimStreak(1, wallet, new Date(2026, 11, 1));
  daily.claimStreak(1, wallet, new Date(2026, 11, 2));
  assert.equal(daily.getSnapshot(new Date(2026, 11, 2)).streak, 2);

  // Skip Dec 3, return Dec 4
  const dec4 = new Date(2026, 11, 4);
  const snap = daily.getSnapshot(dec4);
  assert.equal(snap.canSaveStreak, true);
  assert.equal(snap.previousStreak, 2);

  assert.equal(daily.saveStreakViaAd(dec4), true);
  const res = daily.claimStreak(1, wallet, dec4);
  assert.equal(res.streak, 3);
}));

test("daily rotating orders award +1 per order and +3 Master Chest once per day", () => withStorage((map) => {
  const wallet = new MiniMissions();
  const daily = new DailySystem();
  const day = new Date(2026, 11, 1);
  const snap = daily.getSnapshot(day);
  assert.equal(snap.orders.length, 3);

  // Complete all 3 orders via generous progress deltas
  const update = daily.recordProgress({
    lines: 50,
    blocks: 50,
    fever: 10,
    specials: 10,
    scoreDelta: 10000,
    blueprintWin: 5
  }, wallet, day);

  assert.equal(update.newlyCompleted.length, 3);
  assert.equal(update.masterChestAwarded, true);
  assert.equal(update.starsAwarded, 6); // 3 * 1 + 3 chest
  assert.equal(wallet.totalStars, 6);

  // Further progress same day must not double-award
  const repeat = daily.recordProgress({ lines: 10, scoreDelta: 1000 }, wallet, day);
  assert.equal(repeat.starsAwarded, 0);
  assert.equal(wallet.totalStars, 6);

  // Claim flow when recordProgress runs without wallet (like ShapeForgeGame.place)
  const day2 = new Date(2026, 11, 2);
  daily.recordProgress({ lines: 50, blocks: 50, fever: 10, specials: 10, scoreDelta: 10000, blueprintWin: 5 }, null, day2);
  assert.equal(daily.getSnapshot(day2).unclaimedOrderStars, 6);
  const claimed = daily.claimCompletedOrders(wallet, 2, day2);
  assert.deepEqual(claimed, { ok: true, stars: 12, masterChestClaimed: true });
  assert.equal(wallet.totalStars, 18);
  assert.equal(daily.claimCompletedOrders(wallet, 1, day2).ok, false);

  // Corrupt storage fallback
  map.set(STORAGE_KEYS.dailyState, "not-json");
  const safeDaily = new DailySystem();
  assert.equal(safeDaily.getSnapshot(day).orders.length, 3);
}));
