"use strict";

import { readString, save, STORAGE_KEYS } from "../utils/storage.js";

export function formatDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function hashSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function parsePattern(patternRows) {
  const cells = [];
  for (let y = 0; y < patternRows.length; y++) {
    const row = patternRows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch >= "1" && ch <= "6") {
        cells.push([x, y, Number(ch)]);
      }
    }
  }
  return cells;
}

function makeLevel(id, name, maxMoves, rewardStars, patternRows) {
  return Object.freeze({
    id,
    name,
    isDaily: false,
    maxMoves,
    rewardStars,
    cells: Object.freeze(parsePattern(patternRows).map((c) => Object.freeze(c)))
  });
}

export const BLUEPRINT_LEVELS = Object.freeze([
  makeLevel(1, "First Spark", 14, 2, [
    "........",
    "........",
    "...11...",
    "..1221..",
    "..1221..",
    "...11...",
    "........",
    "........"
  ]),
  makeLevel(2, "Twin Pillars", 15, 2, [
    "........",
    "..3..3..",
    "..3..3..",
    "..3..3..",
    "..4..4..",
    "..4..4..",
    "........",
    "........"
  ]),
  makeLevel(3, "Iron Cross", 16, 2, [
    "........",
    "...55...",
    "...55...",
    ".55..55.",
    ".55..55.",
    "...55...",
    "...55...",
    "........"
  ]),
  makeLevel(4, "Corner Anvils", 16, 2, [
    "22....22",
    "2......2",
    "........",
    "........",
    "........",
    "........",
    "6......6",
    "66....66"
  ]),
  makeLevel(5, "Diagonal Ingot", 22, 3, [
    "11......",
    ".133....",
    "..344...",
    "...45...",
    "...54...",
    "...443..",
    "....331.",
    "......11"
  ]),
  makeLevel(6, "Forge Frame", 18, 3, [
    "........",
    ".22..22.",
    ".2....2.",
    "........",
    "........",
    ".6....6.",
    ".66..66.",
    "........"
  ]),
  makeLevel(7, "Split Gate", 18, 3, [
    "..1..4..",
    "..1..4..",
    ".1....4.",
    "........",
    "........",
    ".4....1.",
    "..4..1..",
    "..4..1.."
  ]),
  makeLevel(8, "Checkered Ore", 22, 3, [
    "........",
    "..33.33.",
    ".33..33.",
    "..33.33.",
    ".33..33.",
    "........",
    "........",
    "........"
  ]),
  makeLevel(9, "Molten Core", 20, 3, [
    "........",
    "........",
    "..6..6..",
    ".6.22.6.",
    ".6.22.6.",
    "..6..6..",
    "........",
    "........"
  ]),
  makeLevel(10, "Staircase", 20, 3, [
    "44......",
    ".44.....",
    "..44....",
    "...44...",
    "....55..",
    ".....55.",
    "......55",
    "........"
  ]),
  makeLevel(11, "Four Bastions", 21, 4, [
    "11....22",
    "1......2",
    "........",
    "...33...",
    "...33...",
    "........",
    "4......5",
    "44....55"
  ]),
  makeLevel(12, "Hammer Lock", 22, 4, [
    "..2222..",
    "..2..2..",
    "........",
    "...66...",
    "...66...",
    "........",
    "..1111..",
    "........"
  ]),
  makeLevel(13, "Lattice Matrix", 25, 4, [
    "..55.55.",
    ".5....5.",
    "..55.55.",
    "........",
    "..33.33.",
    ".3....3.",
    "..33.33.",
    "........"
  ]),
  makeLevel(14, "Reactor Ring", 25, 4, [
    "..1111..",
    ".1....1.",
    "1..44..1",
    "........",
    "........",
    "2..44..2",
    ".2....2.",
    "..2222.."
  ]),
  makeLevel(15, "Grand Citadel", 26, 5, [
    "66....66",
    ".6....6.",
    "........",
    "..2332..",
    "..2332..",
    "........",
    ".5....5.",
    "55....55"
  ])
]);

const DAILY_NAMES = [
  "Sunburst Foundry",
  "Ember Matrix",
  "Crystal Vein",
  "Obsidian Grid",
  "Starlight Press",
  "Cobalt Conduit",
  "Titan Bellows"
];

export function getDailyBlueprint(dateStr = formatDateKey()) {
  const rng = mulberry32(hashSeed(`shape-forge-daily-${dateStr}`));
  const targetCount = 12 + Math.floor(rng() * 5); // 12..16 cells
  const rowCounts = new Array(8).fill(0);
  const colCounts = new Array(8).fill(0);
  const used = new Set();
  const cells = [];

  let guard = 0;
  while (cells.length < targetCount && guard < 250) {
    guard++;
    const x = Math.floor(rng() * 8);
    const y = Math.floor(rng() * 8);
    const key = `${x},${y}`;
    if (used.has(key) || rowCounts[y] >= 5 || colCounts[x] >= 5) continue;
    used.add(key);
    rowCounts[y]++;
    colCounts[x]++;
    const color = 1 + Math.floor(rng() * 6);
    cells.push(Object.freeze([x, y, color]));
  }

  const titleIndex = hashSeed(dateStr) % DAILY_NAMES.length;
  return Object.freeze({
    id: `daily-${dateStr}`,
    name: DAILY_NAMES[titleIndex],
    isDaily: true,
    dateStr,
    maxMoves: 24,
    rewardStars: 5,
    cells: Object.freeze(cells)
  });
}

export function loadBlueprintProgress() {
  const fallback = { cleared: {}, dailyCleared: {} };
  const raw = readString(STORAGE_KEYS.blueprintProgress, "");
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return fallback;
    return {
      cleared: parsed.cleared && typeof parsed.cleared === "object" ? { ...parsed.cleared } : {},
      dailyCleared: parsed.dailyCleared && typeof parsed.dailyCleared === "object" ? { ...parsed.dailyCleared } : {}
    };
  } catch {
    return fallback;
  }
}

export function saveBlueprintClear({ id, isDaily = false, dateStr = "", movesUsed = 1 }) {
  const progress = loadBlueprintProgress();
  let firstClear = false;
  if (isDaily && dateStr) {
    const prev = progress.dailyCleared[dateStr];
    firstClear = !Number.isFinite(prev);
    progress.dailyCleared[dateStr] = firstClear ? movesUsed : Math.min(prev, movesUsed);
  } else {
    const key = String(id);
    const prev = progress.cleared[key];
    firstClear = !Number.isFinite(prev);
    progress.cleared[key] = firstClear ? movesUsed : Math.min(prev, movesUsed);
  }
  save(STORAGE_KEYS.blueprintProgress, JSON.stringify(progress));
  return { firstClear, progress };
}
