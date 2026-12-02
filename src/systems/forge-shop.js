"use strict";

import { CONFIG } from "../config.js";
import { readBoolean, readNumber, readString, save, STORAGE_KEYS } from "../utils/storage.js";

function loadUnlockedThemes() {
  const unlocked = new Set(["classic"]);
  if (readBoolean(STORAGE_KEYS.crystalUnlocked, false)) {
    unlocked.add("crystal");
  }
  const raw = readString(STORAGE_KEYS.unlockedThemes, "");
  if (!raw) return unlocked;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const id of parsed) {
        if (typeof id === "string" && Object.hasOwn(CONFIG.themes, id)) {
          unlocked.add(id);
        }
      }
    }
  } catch {
    // Ignore corrupt JSON and keep safe defaults.
  }
  return unlocked;
}

// Purchases use earned in-game Forge Stars only: no payments, ads, or network requests.
// MiniMissions owns the wallet so existing rewards remain the single source of truth.
export class ForgeShop {
  constructor(missions) {
    this.missions = missions;
    this.hammers = Math.floor(readNumber(STORAGE_KEYS.hammers, 0));
    this.shuffles = Math.floor(readNumber(STORAGE_KEYS.shuffles, 0));
    this.unlockedThemes = loadUnlockedThemes();
    const savedTheme = readString(STORAGE_KEYS.activeTheme, "classic");
    this.activeTheme = this.isThemeUnlocked(savedTheme) ? savedTheme : "classic";
  }

  get stars() { return this.missions.totalStars; }

  get crystalUnlocked() { return this.unlockedThemes.has("crystal"); }

  isThemeUnlocked(theme) {
    return Object.hasOwn(CONFIG.themes, theme) && this.unlockedThemes.has(theme);
  }

  _persistThemes() {
    save(STORAGE_KEYS.unlockedThemes, JSON.stringify([...this.unlockedThemes]));
    save(STORAGE_KEYS.crystalUnlocked, this.unlockedThemes.has("crystal"));
  }

  buy(item) {
    if (item === "hammer" || item === "shuffle") {
      const price = item === "hammer" ? CONFIG.shop.hammerCost : CONFIG.shop.shuffleCost;
      if (!this.missions.spendStars(price)) return { ok: false, message: `You need ${price} Forge Stars` };
      if (item === "hammer") { this.hammers++; save(STORAGE_KEYS.hammers, this.hammers); }
      else { this.shuffles++; save(STORAGE_KEYS.shuffles, this.shuffles); }
      return { ok: true, message: `${item === "hammer" ? "Magic Hammer" : "Shape Shuffle"} added!` };
    }

    const theme = Object.hasOwn(CONFIG.themes, item) ? CONFIG.themes[item] : null;
    if (!theme) return { ok: false, message: "Unknown shop item" };
    if (this.isThemeUnlocked(item)) return { ok: false, message: `${theme.name} is already unlocked` };
    if (!this.missions.spendStars(theme.cost)) return { ok: false, message: `You need ${theme.cost} Forge Stars` };

    this.unlockedThemes.add(item);
    this.activeTheme = item;
    this._persistThemes();
    save(STORAGE_KEYS.activeTheme, item);
    return { ok: true, message: `${theme.name} unlocked and equipped!` };
  }

  equip(theme) {
    if (!this.isThemeUnlocked(theme)) return false;
    this.activeTheme = theme;
    save(STORAGE_KEYS.activeTheme, theme);
    return true;
  }

  grantAdTool(item) {
    if (item === "hammer") {
      this.hammers++;
      save(STORAGE_KEYS.hammers, this.hammers);
      return true;
    }
    if (item === "shuffle") {
      this.shuffles++;
      save(STORAGE_KEYS.shuffles, this.shuffles);
      return true;
    }
    return false;
  }

  consume(item) {
    if (item === "hammer" && this.hammers > 0) {
      this.hammers--;
      save(STORAGE_KEYS.hammers, this.hammers);
      return true;
    }
    if (item === "shuffle" && this.shuffles > 0) {
      this.shuffles--;
      save(STORAGE_KEYS.shuffles, this.shuffles);
      return true;
    }
    return false;
  }
}
