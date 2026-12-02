"use strict";

export const STORAGE_KEYS = Object.freeze({
  best: "shapeForgeBest",
  sound: "shapeForgeSound",
  music: "shapeForgeMusic",
  vibration: "shapeForgeVibration",
  stars: "shapeForgeStars",
  hammers: "shapeForgeHammers",
  shuffles: "shapeForgeShuffles",
  crystalUnlocked: "shapeForgeCrystalUnlocked",
  unlockedThemes: "shapeForgeUnlockedThemes",
  activeTheme: "shapeForgeActiveTheme",
  dailyState: "shapeForgeDailyState",
  blueprintProgress: "shapeForgeBlueprintProgress"
});

export function readNumber(key, fallback = 0) {
  try {
    const value = localStorage.getItem(key);
    const number = Number(value);
    return value !== null && Number.isFinite(number) && number >= 0 ? number : fallback;
  } catch (_) {
    return fallback;
  }
}

export function readBoolean(key, fallback = true) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value === "true";
  } catch (_) {
    return fallback;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch (_) {
    // The game must remain playable if storage is blocked or full.
  }
}

export function readString(key, fallback = "") {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch (_) {
    return fallback;
  }
}
