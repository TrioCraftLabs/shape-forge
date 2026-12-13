"use strict";

import { readBoolean, save, STORAGE_KEYS } from "../utils/storage.js";

// Crisp layered Web Audio SFX with master compressor safety bus. No external files required.
const EFFECTS = Object.freeze({
  ui:       { notes: [520],                duration: 0.065, spacing: 0.055, volume: 0.14, wave: "sine",     harmonic: 0 },
  place:    { notes: [360, 520],           duration: 0.105, spacing: 0.048, volume: 0.20, wave: "triangle", harmonic: 0.5 },
  clear:    { notes: [440, 554, 659],      duration: 0.19,  spacing: 0.068, volume: 0.24, wave: "triangle", harmonic: 2 },
  mission:  { notes: [587, 740, 880, 1175],duration: 0.22,  spacing: 0.088, volume: 0.25, wave: "triangle", harmonic: 0.5 },
  fever:    { notes: [440, 554, 659, 880], duration: 0.25,  spacing: 0.075, volume: 0.26, wave: "triangle", harmonic: 2 },
  purchase: { notes: [523, 659, 784],      duration: 0.17,  spacing: 0.078, volume: 0.22, wave: "triangle", harmonic: 2 },
  hammer:   { notes: [260, 145],           duration: 0.18,  spacing: 0.050, volume: 0.28, wave: "sawtooth", harmonic: 0.5 },
  shuffle:  { notes: [440, 587, 740],      duration: 0.13,  spacing: 0.044, volume: 0.20, wave: "triangle", harmonic: 0 },
  blast:    { notes: [220, 155, 105],      duration: 0.24,  spacing: 0.045, volume: 0.28, wave: "sawtooth", harmonic: 0.5 },
  anvil:    { notes: [660, 880, 1320],     duration: 0.20,  spacing: 0.062, volume: 0.25, wave: "triangle", harmonic: 2 },
  win:      { notes: [523, 659, 784, 1046],duration: 0.26,  spacing: 0.080, volume: 0.26, wave: "triangle", harmonic: 2 },
  revive:   { notes: [392, 523, 659, 784], duration: 0.21,  spacing: 0.066, volume: 0.24, wave: "triangle", harmonic: 2 },
  error:    { notes: [245, 200],           duration: 0.14,  spacing: 0.080, volume: 0.20, wave: "triangle", harmonic: 0 },
  gameOver: { notes: [392, 330, 262, 220], duration: 0.28,  spacing: 0.115, volume: 0.20, wave: "triangle", harmonic: 0.5 }
});

export class Feedback {
  constructor() {
    this.soundOn = readBoolean(STORAGE_KEYS.sound, true);
    this.vibrationOn = readBoolean(STORAGE_KEYS.vibration, true);
    this.audioContext = null;
    this.masterBus = null;
  }

  getMasterBus() {
    if (!this.audioContext) return null;
    if (this.masterBus && this.masterBus.context === this.audioContext) {
      return this.masterBus;
    }
    const ctx = this.audioContext;
    if (typeof ctx.createDynamicsCompressor === "function" && typeof ctx.createGain === "function") {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 6;
      comp.ratio.value = 4;
      comp.attack.value = 0.002;
      comp.release.value = 0.09;
      const master = ctx.createGain();
      master.gain.value = 0.92;
      comp.connect(master);
      master.connect(ctx.destination);
      this.masterBus = comp;
      return this.masterBus;
    }
    return ctx.destination;
  }

  unlockAudio() {
    if (!this.soundOn) return;
    try {
      if (!this.audioContext) {
        const AudioCtor = window.AudioContext || window.webkitAudioContext;
        if (AudioCtor) {
          this.audioContext = new AudioCtor();
          this.masterBus = null;
        }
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
      const dest = this.getMasterBus() || this.audioContext.destination;
      for (let i = 0; i < effect.notes.length; i++) {
        const when = now + i * effect.spacing;
        const oscillator = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();
        oscillator.type = effect.wave;
        oscillator.frequency.setValueAtTime(effect.notes[i], when);
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.exponentialRampToValueAtTime(effect.volume, when + 0.007);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + effect.duration);
        oscillator.connect(gain);
        gain.connect(dest);
        oscillator.start(when);
        oscillator.stop(when + effect.duration + 0.005);

        if (effect.harmonic > 0) {
          const overtone = this.audioContext.createOscillator();
          const overGain = this.audioContext.createGain();
          overtone.type = "sine";
          overtone.frequency.setValueAtTime(effect.notes[i] * effect.harmonic, when);
          overGain.gain.setValueAtTime(0.0001, when);
          overGain.gain.exponentialRampToValueAtTime(effect.volume * 0.38, when + 0.006);
          overGain.gain.exponentialRampToValueAtTime(0.0001, when + effect.duration * 0.72);
          overtone.connect(overGain);
          overGain.connect(dest);
          overtone.start(when);
          overtone.stop(when + effect.duration + 0.005);
        }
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
