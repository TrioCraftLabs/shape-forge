"use strict";

import { CONFIG } from "../config.js";
import { readBoolean, readNumber, readString, save, STORAGE_KEYS } from "../utils/storage.js";

// Purchases use earned in-game Forge Stars only: no payments, ads, or network requests.
// MiniMissions owns the wallet so existing rewards remain the single source of truth.
export class ForgeShop {
  constructor(missions) {
    this.missions = missions;
    this.hammers = Math.floor(readNumber(STORAGE_KEYS.hammers, 0));
    this.shuffles = Math.floor(readNumber(STORAGE_KEYS.shuffles, 0));
    this.crystalUnlocked = readBoolean(STORAGE_KEYS.crystalUnlocked, false);
    const savedTheme = readString(STORAGE_KEYS.activeTheme, "classic");
    this.activeTheme = this.crystalUnlocked && savedTheme === "crystal" ? "crystal" : "classic";
  }

  get stars() { return this.missions.totalStars; }

  buy(item) {
    let price;
    if (item === "hammer") price = CONFIG.shop.hammerCost;
    else if (item === "shuffle") price = CONFIG.shop.shuffleCost;
    else if (item === "crystal") {
      if (this.crystalUnlocked) return { ok: false, message: "Crystal Theme is already unlocked" };
      price = CONFIG.shop.crystalCost;
    } else return { ok: false, message: "Unknown shop item" };

    if (!this.missions.spendStars(price)) return { ok: false, message: `You need ${price} Forge Stars` };
    if (item === "hammer") { this.hammers++; save(STORAGE_KEYS.hammers, this.hammers); }
    else if (item === "shuffle") { this.shuffles++; save(STORAGE_KEYS.shuffles, this.shuffles); }
    else {
      this.crystalUnlocked = true;
      this.activeTheme = "crystal";
      save(STORAGE_KEYS.crystalUnlocked, true);
      save(STORAGE_KEYS.activeTheme, "crystal");
    }
    return { ok: true, message: item === "crystal" ? "Crystal Theme unlocked and equipped!" : `${item === "hammer" ? "Magic Hammer" : "Shape Shuffle"} added!` };
  }

  equip(theme) {
    if (theme !== "classic" && theme !== "crystal") return false;
    if (theme === "crystal" && !this.crystalUnlocked) return false;
    this.activeTheme = theme;
    save(STORAGE_KEYS.activeTheme, theme);
    return true;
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
