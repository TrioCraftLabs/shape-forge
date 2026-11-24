import test from "node:test";
import assert from "node:assert/strict";
import { MusicPlayer } from "../src/systems/music-player.js";
import { Feedback } from "../src/systems/feedback.js";
import { STORAGE_KEYS } from "../src/utils/storage.js";

async function withStorage(callback) {
  const previous = globalThis.localStorage;
  const values = new Map();
  globalThis.localStorage = {
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); }
  };
  try { return await callback(values); }
  finally {
    if (previous === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = previous;
  }
}

function fakeAudio() {
  return {
    paused: true, loop: false, volume: 1, preload: "none", starts: 0, stops: 0,
    play() { this.paused = false; this.starts++; return Promise.resolve(); },
    pause() { this.paused = true; this.stops++; }
  };
}

test("music is unlocked by interaction, not played on page load", async () => withStorage(async () => {
  const audio = fakeAudio();
  const player = new MusicPlayer(audio);
  assert.equal(player.enabled, true);
  assert.equal(audio.loop, true);
  assert.ok(audio.volume < 0.5);
  player.setPlaying(true);
  assert.equal(audio.starts, 0);
  player.unlock();
  assert.equal(audio.starts, 1);
  await Promise.resolve();
}));

test("music pauses and resumes on pause, background and game over", async () => withStorage(async () => {
  const audio = fakeAudio();
  const music = new MusicPlayer(audio);
  music.unlock(); music.setPlaying(true);
  await Promise.resolve();
  music.setSuspended(true);
  assert.equal(audio.paused, true);
  music.setSuspended(false);
  assert.equal(audio.paused, false);
  await Promise.resolve();
  music.setPlaying(false);
  assert.equal(audio.paused, true);
  music.setPlaying(true);
  assert.equal(audio.paused, false);
  await Promise.resolve();
}));

test("music toggle saves independently of sound effects", async () => withStorage(async (values) => {
  const audio = fakeAudio();
  const music = new MusicPlayer(audio);
  music.unlock(); music.setPlaying(true);
  await Promise.resolve();
  music.setEnabled(false);
  assert.equal(audio.paused, true);
  assert.equal(values.get(STORAGE_KEYS.music), "false");
  music.setEnabled(true);
  assert.equal(values.get(STORAGE_KEYS.music), "true");
  assert.equal(audio.paused, false);
  await Promise.resolve();
}));

test("audio still works safely without browser audio devices", () => withStorage(() => {
  const previous = globalThis.window;
  globalThis.window = {};
  try {
    const effects = new Feedback();
    assert.doesNotThrow(() => {
      effects.tone("mission");
      effects.tone("hammer");
      effects.tone("shuffle");
      effects.tone("gameOver");
      effects.setSound(false);
      effects.setSound(true);
    });
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
}));
