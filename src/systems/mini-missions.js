"use strict";

import { CONFIG } from "../config.js";
import { readNumber, save, STORAGE_KEYS } from "../utils/storage.js";

// Round-local goals and permanent earned stars. This system NEVER changes core scoring.
export class MiniMissions {
  constructor({ onComplete = () => {} } = {}) {
    this.onComplete = onComplete;
    this.totalStars = Math.floor(readNumber(STORAGE_KEYS.stars, 0));
    this.completed = new Array(CONFIG.miniMissions.length).fill(false);
    this.completedCount = 0;
    this.reset();
  }

  reset() {
    this.completed.fill(false);
    this.completedCount = 0;
    this.blocksPlaced = 0;
    this.linesCleared = 0;
    this.score = 0;
  }

  record({ blocksPlaced, linesCleared, score }) {
    this.blocksPlaced = blocksPlaced;
    this.linesCleared = linesCleared;
    this.score = score;
    for (let i = 0; i < CONFIG.miniMissions.length; i++) {
      const mission = CONFIG.miniMissions[i];
      if (!this.completed[i] && this[mission.metric] >= mission.target) {
        this.completed[i] = true;
        this.completedCount++;
        this.totalStars++;
        save(STORAGE_KEYS.stars, this.totalStars);
        this.onComplete(mission);
      }
    }
  }

  // Stars are the player's wallet. Spends never modify mission progress.
  addStars(amount) {
    if (!Number.isSafeInteger(amount) || amount <= 0) return false;
    this.totalStars += amount;
    save(STORAGE_KEYS.stars, this.totalStars);
    return true;
  }

  spendStars(amount) {
    if (!Number.isSafeInteger(amount) || amount <= 0 || this.totalStars < amount) return false;
    this.totalStars -= amount;
    save(STORAGE_KEYS.stars, this.totalStars);
    return true;
  }

  progress(mission) {
    return Math.min(mission.target, this[mission.metric]);
  }
}
