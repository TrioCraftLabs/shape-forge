"use strict";

import { CONFIG } from "../config.js";
import { readBoolean, save, STORAGE_KEYS } from "../utils/storage.js";

// One reusable HTMLAudioElement is efficient on mobile and works offline in Capacitor.
// Music is NEVER autoplayed: a real tap or key interaction must unlock it first.
export class MusicPlayer {
  constructor(audioElement) {
    this.audio = audioElement;
    this.enabled = readBoolean(STORAGE_KEYS.music, true);
    this.unlocked = false;
    this.wanted = false;
    this.suspended = false;
    this.pending = false;
    if (this.audio) {
      this.audio.loop = true;
      this.audio.volume = CONFIG.audio.musicVolume;
      this.audio.preload = "auto";
    }
  }

  // Call in direct response to a user click/tap/key, never from a timer.
  unlock() {
    this.unlocked = true;
    this.sync();
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    save(STORAGE_KEYS.music, this.enabled);
    this.sync();
  }

  setPlaying(wanted) {
    this.wanted = Boolean(wanted);
    this.sync();
  }

  setSuspended(suspended) {
    this.suspended = Boolean(suspended);
    this.sync();
  }

  sync() {
    if (!this.audio) return;
    if (!this.enabled || !this.unlocked || !this.wanted || this.suspended) {
      this.audio.pause();
      return;
    }
    if (!this.audio.paused || this.pending) return;
    try {
      this.pending = true;
      const result = this.audio.play();
      if (result && typeof result.then === "function") {
        result.then(() => {
          this.pending = false;
          if (!this.enabled || !this.wanted || this.suspended) this.audio.pause();
        }).catch(() => {
          // Autoplay restrictions or unavailable codecs must never block gameplay.
          this.pending = false;
        });
      } else {
        this.pending = false;
      }
    } catch (_) {
      this.pending = false;
    }
  }
}
