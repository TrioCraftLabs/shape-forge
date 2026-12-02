"use strict";

import { formatDateKey } from "../game/blueprints.js";
import { readString, save, STORAGE_KEYS } from "../utils/storage.js";

export const DAILY_STREAK_REWARDS = Object.freeze([1, 2, 2, 3, 3, 4, 6]);
export const DAILY_MASTER_CHEST_STARS = 3;

const ORDER_ARCHETYPES = [
  { metric: "lines", title: "Line Crusher", targets: [10, 14, 18], format: (t) => `Clear ${t} lines today` },
  { metric: "blocks", title: "Master Mason", targets: [20, 28, 36], format: (t) => `Place ${t} shapes today` },
  { metric: "fever", title: "Heat Wave", targets: [1, 2, 3], format: (t) => `Trigger Forge Fever ${t} time${t > 1 ? "s" : ""}` },
  { metric: "specials", title: "Relic Hunter", targets: [1, 2, 3], format: (t) => `Clear ${t} Forged Special${t > 1 ? "s" : ""}` },
  { metric: "score", title: "High Furnace", targets: [1500, 2200, 3000], format: (t) => `Score ${t.toLocaleString("en-US")} total points` },
  { metric: "blueprintWin", title: "Blueprint Smith", targets: [1, 1, 2], format: (t) => `Clear ${t} Blueprint puzzle${t > 1 ? "s" : ""}` }
];

function previousDateKey(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d - 1));
  return dt.toISOString().slice(0, 10);
}

function dateSeed(dateStr) {
  let seed = 17;
  for (let i = 0; i < dateStr.length; i++) {
    seed = (seed * 31 + dateStr.charCodeAt(i)) >>> 0;
  }
  return seed;
}

function generateDailyOrders(dateStr) {
  let seed = dateSeed(dateStr);
  const pool = ORDER_ARCHETYPES.slice();
  const picked = [];
  for (let i = 0; i < 3; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const idx = seed % pool.length;
    const arch = pool.splice(idx, 1)[0];
    const target = arch.targets[(seed >>> 8) % arch.targets.length];
    picked.push({
      id: `order_${dateStr}_${arch.metric}`,
      metric: arch.metric,
      title: arch.title,
      detail: arch.format(target),
      target,
      current: 0,
      completed: false,
      claimed: false,
      rewardStars: 1
    });
  }
  return picked;
}

function defaultState() {
  return {
    streak: 0,
    lastClaimDate: "",
    previousStreak: 0,
    ordersDate: "",
    orders: [],
    masterChestClaimed: false
  };
}

export class DailySystem {
  constructor() {
    this.state = this._load();
    this.syncToday();
  }

  _load() {
    const raw = readString(STORAGE_KEYS.dailyState, "");
    if (!raw) return defaultState();
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object") return defaultState();
      return {
        streak: Number.isInteger(parsed.streak) && parsed.streak >= 0 ? parsed.streak : 0,
        lastClaimDate: typeof parsed.lastClaimDate === "string" ? parsed.lastClaimDate : "",
        previousStreak: Number.isInteger(parsed.previousStreak) && parsed.previousStreak >= 0 ? parsed.previousStreak : 0,
        ordersDate: typeof parsed.ordersDate === "string" ? parsed.ordersDate : "",
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        masterChestClaimed: Boolean(parsed.masterChestClaimed)
      };
    } catch {
      return defaultState();
    }
  }

  _save() {
    save(STORAGE_KEYS.dailyState, JSON.stringify(this.state));
  }

  syncToday(now = new Date()) {
    const todayStr = formatDateKey(now);
    const yesterdayStr = previousDateKey(todayStr);
    let dirty = false;

    if (this.state.ordersDate !== todayStr || this.state.orders.length !== 3) {
      this.state.ordersDate = todayStr;
      this.state.orders = generateDailyOrders(todayStr);
      this.state.masterChestClaimed = false;
      dirty = true;
    }

    if (
      this.state.lastClaimDate &&
      this.state.lastClaimDate !== todayStr &&
      this.state.lastClaimDate !== yesterdayStr &&
      this.state.streak > 0
    ) {
      this.state.previousStreak = this.state.streak;
      this.state.streak = 0;
      dirty = true;
    }

    if (dirty) this._save();
    return todayStr;
  }

  getSnapshot(now = new Date()) {
    const todayStr = this.syncToday(now);
    const canClaimStreak = this.state.lastClaimDate !== todayStr;
    const canSaveStreak = canClaimStreak && this.state.previousStreak > 0 && this.state.streak === 0;
    const nextDayIdx = this.state.streak % DAILY_STREAK_REWARDS.length;
    return {
      dateStr: todayStr,
      streak: this.state.streak,
      previousStreak: this.state.previousStreak,
      canClaimStreak,
      canSaveStreak,
      nextStreakReward: DAILY_STREAK_REWARDS[nextDayIdx],
      orders: this.state.orders.map((o) => ({ ...o })),
      masterChestClaimed: this.state.masterChestClaimed,
      unclaimedOrderStars: this.state.orders.reduce((sum, o) => sum + (o.completed && !o.claimed ? o.rewardStars : 0), 0)
        + (!this.state.masterChestClaimed && this.state.orders.length === 3 && this.state.orders.every((o) => o.completed) ? DAILY_MASTER_CHEST_STARS : 0)
    };
  }

  claimStreak(multiplier = 1, wallet = null, now = new Date()) {
    const todayStr = this.syncToday(now);
    if (this.state.lastClaimDate === todayStr) {
      return { ok: false, stars: 0, streak: this.state.streak };
    }
    this.state.streak = this.state.streak + 1;
    this.state.previousStreak = 0;
    this.state.lastClaimDate = todayStr;
    const baseStars = DAILY_STREAK_REWARDS[(this.state.streak - 1) % DAILY_STREAK_REWARDS.length];
    const stars = baseStars * (multiplier === 2 ? 2 : 1);
    if (wallet) {
      wallet.totalStars += stars;
      save(STORAGE_KEYS.stars, wallet.totalStars);
    }
    this._save();
    return { ok: true, stars, streak: this.state.streak };
  }

  saveStreakViaAd(now = new Date()) {
    const todayStr = this.syncToday(now);
    if (this.state.previousStreak <= 0 || this.state.streak > 0 || this.state.lastClaimDate === todayStr) {
      return false;
    }
    this.state.streak = this.state.previousStreak;
    this.state.previousStreak = 0;
    this.state.lastClaimDate = previousDateKey(todayStr);
    this._save();
    return true;
  }

  recordProgress(delta = {}, wallet = null, now = new Date()) {
    this.syncToday(now);
    const metricDelta = {
      lines: delta.lines || 0,
      blocks: delta.blocks || 0,
      fever: delta.fever || 0,
      specials: delta.specials || 0,
      score: delta.scoreDelta || 0,
      blueprintWin: delta.blueprintWin || 0
    };

    const newlyCompleted = [];
    let starsAwarded = 0;
    let changed = false;

    for (const order of this.state.orders) {
      const inc = metricDelta[order.metric] || 0;
      if (inc > 0 && !order.completed) {
        order.current = Math.min(order.target, order.current + inc);
        changed = true;
        if (order.current >= order.target) {
          order.completed = true;
          newlyCompleted.push({ ...order });
          if (wallet && !order.claimed) {
            order.claimed = true;
            starsAwarded += order.rewardStars;
          }
        }
      }
    }

    let masterChestAwarded = false;
    if (wallet && !this.state.masterChestClaimed && this.state.orders.length === 3 && this.state.orders.every((o) => o.completed)) {
      this.state.masterChestClaimed = true;
      masterChestAwarded = true;
      starsAwarded += DAILY_MASTER_CHEST_STARS;
      changed = true;
    }

    if (starsAwarded > 0 && wallet) {
      wallet.totalStars += starsAwarded;
      save(STORAGE_KEYS.stars, wallet.totalStars);
    }
    if (changed) this._save();

    return { newlyCompleted, masterChestAwarded, starsAwarded };
  }

  claimCompletedOrders(wallet, multiplier = 1, now = new Date()) {
    this.syncToday(now);
    let stars = 0;
    let changed = false;
    for (const order of this.state.orders) {
      if (order.completed && !order.claimed) {
        order.claimed = true;
        stars += order.rewardStars;
        changed = true;
      }
    }
    let chest = false;
    if (!this.state.masterChestClaimed && this.state.orders.length === 3 && this.state.orders.every((o) => o.completed)) {
      this.state.masterChestClaimed = true;
      stars += DAILY_MASTER_CHEST_STARS;
      chest = true;
      changed = true;
    }
    const total = stars * (multiplier === 2 ? 2 : 1);
    if (total > 0 && wallet) {
      wallet.totalStars += total;
      save(STORAGE_KEYS.stars, wallet.totalStars);
    }
    if (changed) this._save();
    return { ok: total > 0, stars: total, masterChestClaimed: chest };
  }
}
