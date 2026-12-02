"use strict";

import { readBoolean, save, STORAGE_KEYS } from "../utils/storage.js";

// Original, lightweight synthesized sound effects. No third-party samples or downloads.
const EFFECTS = Object.freeze({
  ui:       { notes: [520],               duration: 0.055, spacing: 0.055, volume: 0.019, wave: "sine" },
  place:    { notes: [390, 520],          duration: 0.085, spacing: 0.052, volume: 0.027, wave: "triangle" },
  clear:    { notes: [440, 554, 659],     duration: 0.16,  spacing: 0.072, volume: 0.041, wave: "sine" },
  mission:  { notes: [587, 740, 880, 1175],duration: 0.20,spacing: 0.095, volume: 0.043, wave: "sine" },
  fever:    { notes: [440, 554, 659, 880],duration: 0.23, spacing: 0.080, volume: 0.041, wave: "triangle" },
  purchase: { notes: [523, 659, 784],     duration: 0.15,  spacing: 0.085, volume: 0.035, wave: "sine" },
  hammer:   { notes: [240, 150],          duration: 0.16,  spacing: 0.055, volume: 0.046, wave: "triangle" },
  shuffle:  { notes: [440, 587, 740],     duration: 0.11,  spacing: 0.046, volume: 0.030, wave: "triangle" },
  blast:    { notes: [210, 160, 110],     duration: 0.22,  spacing: 0.048, volume: 0.048, wave: "sawtooth" },
  anvil:    { notes: [660, 880, 1320],    duration: 0.18,  spacing: 0.065, volume: 0.040, wave: "sine" },
  win:      { notes: [523, 659, 784, 1046], duration: 0.24, spacing: 0.085, volume: 0.042, wave: "triangle" },
  revive:   { notes: [392, 523, 659, 784], duration: 0.19, spacing: 0.070, volume: 0.038, wave: "sine" },
  error:    { notes: [245, 207],          duration: 0.13,  spacing: 0.083, volume: 0.030, wave: "triangle" },
  gameOver: { notes: [392, 330, 262, 220],duration: 0.26, spacing: 0.120, volume: 0.028, wave: "sine" }
});

export class Feedback {
  constructor() {
    this.soundOn = readBoolean(STORAGE_KEYS.sound, true);
    this.vibrationOn = readBoolean(STORAGE_KEYS.vibration, true);
    this.audioContext = null;
  }

  unlockAudio() {
    if (!this.soundOn) return;
    try {
      if (!this.audioContext) {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (AudioCtor) this.audioContext = new AudioCtor();
      }
      if (this.audioContext?.state === "suspended") {
        this.audioContext.resume().catch(() => {});
      }
    } catch (_) {
      // Optional audio must never interfere with game input.
    }
  }

  tone(kind) {
    if (!this.soundOn) return;
    this.unlockAudio();
    if (!this.audioContext || this.audioContext.state === "closed") return;
    try {
      const effect = EFFECTS[kind] || EFFECTS.place;
      const now = this.audioContext.currentTime;
      for (let i = 0; i < effect.notes.length; i++) {
        const when = now + i * effect.spacing;
        const oscillator = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();
        oscillator.type = effect.wave;
        oscillator.frequency.setValueAtTime(effect.notes[i], when);
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.exponentialRampToValueAtTime(effect.volume, when + 0.009);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + effect.duration);
        oscillator.connect(gain);
        gain.connect(this.audioContext.destination);
        oscillator.start(when);
        oscillator.stop(when + effect.duration + 0.004);
      }
    } catch (_) {
      // Browser sound policies and unusual audio hardware must be safe to ignore.
    }
  }

  vibrate(milliseconds) {
    if (!this.vibrationOn || typeof navigator.vibrate !== "function") return;
    try { navigator.vibrate(milliseconds); } catch (_) { /* Ignore device restrictions. */ }
  }

  setSound(enabled) {
    this.soundOn = Boolean(enabled);
    save(STORAGE_KEYS.sound, this.soundOn);
    if (this.soundOn) this.tone("place");
  }

  setVibration(enabled) {
    this.vibrationOn = Boolean(enabled);
    save(STORAGE_KEYS.vibration, this.vibrationOn);
    if (this.vibrationOn) this.vibrate(20);
  }
}
