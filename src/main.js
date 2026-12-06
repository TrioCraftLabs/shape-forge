"use strict";

import { Feedback } from "./systems/feedback.js";
import { MusicPlayer } from "./systems/music-player.js";
import { ShapeForgeGame } from "./game/game.js";
import { CanvasRenderer } from "./render/canvas-renderer.js";
import { InputController } from "./input/input-controller.js";
import { ScreenManager } from "./ui/screens.js";
import { registerAndroidBackButton } from "./platform/android.js";
import { createNetworkGate } from "./platform/network-gate.js";

import { webAds } from "./ads/web-ads.js";
import { CONFIG } from "./config.js";
import { readNumber, save } from "./utils/storage.js";

const ui = new ScreenManager();
const feedback = new Feedback();
const music = new MusicPlayer(document.getElementById("forgeMusic"));
const game = new ShapeForgeGame({ feedback });
const renderer = new CanvasRenderer(ui.canvas, document.getElementById("boardWrap"), game);
let shopOrigin = "menu";
let earnedAdReward = false;
let completedRounds = readNumber("shapeForgeAdRounds", 0);
let lastInterstitial = readNumber("shapeForgeAdTime", 0);
const rewardButton = document.getElementById("rewardAdButton");
const reviveButton = document.getElementById("reviveAdButton");
const adHammerButton = document.getElementById("adHammerButton");
const adShuffleButton = document.getElementById("adShuffleButton");
const streakAd2xButton = document.getElementById("streakAd2xButton");
const streakSaveAdButton = document.getElementById("streakSaveAdButton");
const ordersAd2xButton = document.getElementById("ordersAd2xButton");
const dailyAdStatus = document.getElementById("dailyAdStatus");
const adStatus = document.getElementById("rewardAdStatus");

function adsAvailable() {
  return webAds.ready && navigator.onLine !== false;
}

function refreshAds() {
  const ready = adsAvailable();
  const busy = webAds.busy;
  rewardButton.hidden = !ready || earnedAdReward;
  rewardButton.disabled = busy;
  if (reviveButton) {
    reviveButton.hidden = !ready || game.status !== "over" || game.revivedThisRun;
    reviveButton.disabled = busy;
  }
  if (adHammerButton) {
    adHammerButton.hidden = !ready || game.shop.hammers > 0 || game.adToolsThisRun >= 2;
    adHammerButton.disabled = busy;
  }
  if (adShuffleButton) {
    adShuffleButton.hidden = !ready || game.shop.shuffles > 0 || game.adToolsThisRun >= 2;
    adShuffleButton.disabled = busy;
  }
  if (ui.dailyOpen) {
    ui.refreshDaily(game, ready && !busy);
  }
}

void webAds.initialize().then(refreshAds);

const adHooks = {
  onOpen() {
    document.getElementById("app").inert = true;
    music.setSuspended(true);
    feedback.audioContext?.suspend().catch(() => {});
  },
  onClose() {
    document.getElementById("app").inert = false;
    music.setSuspended(document.hidden);
    if (!document.hidden && feedback.soundOn) {
      feedback.audioContext?.resume().catch(() => {});
    }
  }
};

const privacyButton = document.getElementById("adPrivacyButton");
privacyButton.hidden = typeof webAds.privacyOptions !== "function";
privacyButton.addEventListener("click", async () => {
  if (webAds.busy) return;
  const ok = await webAds.privacyOptions(adHooks);
  document.getElementById("adPrivacyStatus").textContent = ok
    ? "Privacy options updated."
    : "No regional consent form is required right now. See Privacy Policy above for details.";
  refreshAds();
});

window.addEventListener("online", () => {
  void webAds.initialize().then(refreshAds);
});
window.addEventListener("offline", refreshAds);

async function finishRound(action) {
  if (webAds.busy) return;
  if (game.status === "over" && completedRounds >= 3 &&
      Date.now() - lastInterstitial >= 120000 &&
      Date.now() - webAds.lastReward >= 120000) {
    if (await webAds.request("interstitial", "round-end", {
      ...adHooks,
      sound: feedback.soundOn || music.enabled
    })) {
      completedRounds = 0;
      lastInterstitial = Date.now();
      save("shapeForgeAdRounds", 0);
      save("shapeForgeAdTime", lastInterstitial);
    }
  }
  action();
}

rewardButton.addEventListener("click", async () => {
  if (game.status !== "over" || earnedAdReward || webAds.busy) return;
  rewardButton.disabled = true;
  adStatus.textContent = "Checking ad availability…";
  const ok = await webAds.request("reward", "bonus-stars", {
    ...adHooks,
    reward: "2 Forge Stars",
    sound: feedback.soundOn || music.enabled
  });
  if (ok && !earnedAdReward && game.status === "over") {
    earnedAdReward = true;
    game.missions.addStars(2);
    ui.refresh(game);
    ui.showGameOver(game);
    adStatus.textContent = "+2 Forge Stars added!";
  } else {
    adStatus.textContent = "No completed ad. No Stars added.";
  }
  refreshAds();
});

reviveButton?.addEventListener("click", async () => {
  if (game.status !== "over" || game.revivedThisRun || webAds.busy) return;
  reviveButton.disabled = true;
  adStatus.textContent = "Checking ad availability…";
  const ok = await webAds.request("reward", "second-chance-revive", {
    ...adHooks,
    reward: "Second Chance (Clear 2 Rows)",
    sound: feedback.soundOn || music.enabled
  });
  if (ok && game.revive()) {
    adStatus.textContent = "";
    ui.hideOverlays();
    renderer.start();
    music.setPlaying(true);
    ui.focusCanvas();
  } else {
    adStatus.textContent = "Ad not completed. Revive unavailable.";
  }
  refreshAds();
});

async function watchAdTool(item) {
  if (game.status !== "playing" || game.adToolsThisRun >= 2 || webAds.busy) return;
  const label = item === "hammer" ? "1 Magic Hammer" : "1 Shape Shuffle";
  const ok = await webAds.request("reward", `free-${item}`, {
    ...adHooks,
    reward: label,
    sound: feedback.soundOn || music.enabled
  });
  if (ok && game.grantAdTool(item)) {
    ui.refresh(game);
  } else {
    ui.notify("Ad not completed");
  }
  refreshAds();
}

adHammerButton?.addEventListener("click", () => void watchAdTool("hammer"));
adShuffleButton?.addEventListener("click", () => void watchAdTool("shuffle"));

streakAd2xButton?.addEventListener("click", async () => {
  if (webAds.busy) return;
  const snap = game.daily.getSnapshot();
  if (!snap.canClaimStreak) return;
  dailyAdStatus.textContent = "Checking ad availability…";
  const ok = await webAds.request("reward", "double-daily-streak", {
    ...adHooks,
    reward: `${snap.nextStreakReward * 2} Forge Stars`,
    sound: feedback.soundOn || music.enabled
  });
  if (ok) {
    const res = game.daily.claimStreak(2, game.missions);
    if (res.ok) {
      feedback.tone("purchase");
      dailyAdStatus.textContent = `+${res.stars} Forge Stars claimed (2x)!`;
      ui.refresh(game);
    }
  } else {
    dailyAdStatus.textContent = "Ad not completed. No bonus claimed.";
  }
  refreshAds();
});

streakSaveAdButton?.addEventListener("click", async () => {
  if (webAds.busy) return;
  const snap = game.daily.getSnapshot();
  if (!snap.canSaveStreak) return;
  dailyAdStatus.textContent = "Checking ad availability…";
  const ok = await webAds.request("reward", "save-daily-streak", {
    ...adHooks,
    reward: `Restore ${snap.previousStreak}-Day Streak`,
    sound: feedback.soundOn || music.enabled
  });
  if (ok && game.daily.saveStreakViaAd()) {
    feedback.tone("revive");
    dailyAdStatus.textContent = "Streak restored! Claim today's reward.";
    ui.refresh(game);
  } else {
    dailyAdStatus.textContent = "Ad not completed. Streak not restored.";
  }
  refreshAds();
});

ordersAd2xButton?.addEventListener("click", async () => {
  if (webAds.busy) return;
  const snap = game.daily.getSnapshot();
  if (snap.unclaimedOrderStars <= 0) return;
  dailyAdStatus.textContent = "Checking ad availability…";
  const ok = await webAds.request("reward", "double-daily-orders", {
    ...adHooks,
    reward: `${snap.unclaimedOrderStars * 2} Forge Stars`,
    sound: feedback.soundOn || music.enabled
  });
  if (ok) {
    const res = game.daily.claimCompletedOrders(game.missions, 2);
    if (res.ok) {
      feedback.tone("purchase");
      dailyAdStatus.textContent = `+${res.stars} Order Stars claimed (2x)!`;
      ui.refresh(game);
    }
  } else {
    dailyAdStatus.textContent = "Ad not completed.";
  }
  refreshAds();
});

function startRun(options = {}) {
  earnedAdReward = false;
  adStatus.textContent = "";
  renderer.reset();
  input.reset();
  ui.setHammerMode(false);
  game.start(options);
  ui.show("game");
  music.setPlaying(true);
  renderer.start();
  refreshAds();
  ui.focusCanvas();
}

const actions = {
  start: () => startRun({ mode: "endless" }),
  startDaily: () => startRun({ mode: "daily" }),
  startBlueprint: (levelIndex) => startRun({ mode: "blueprint", levelIndex }),
  restart: () => startRun({
    mode: game.mode,
    levelIndex: game.blueprint ? (game.blueprint.id - 1) : 0,
    dateStr: game.blueprint?.dateStr
  }),
  nextTrial: () => {
    const nextIdx = game.blueprint && !game.blueprint.isDaily ? game.blueprint.id : 0;
    startRun({ mode: "blueprint", levelIndex: nextIdx });
  },
  menu() {
    game.home();
    renderer.stop();
    ui.show("menu");
    ui.refresh(game);
    music.setPlaying(true);
  },
  home() {
    input.reset();
    ui.setHammerMode(false);
    actions.menu();
  },
  settings() {
    renderer.stop();
    ui.show("settings");
    music.setPlaying(true);
  },
  openDaily() {
    ui.showDaily(game, adsAvailable() && !webAds.busy);
  },
  closeDaily() {
    ui.hideDaily();
    ui.refresh(game);
  },
  claimStreak() {
    const res = game.daily.claimStreak(1, game.missions);
    if (res.ok) {
      feedback.tone("purchase");
      dailyAdStatus.textContent = `+${res.stars} Forge Stars claimed!`;
      ui.refresh(game);
      ui.refreshDaily(game, adsAvailable() && !webAds.busy);
    }
  },
  claimOrders() {
    const res = game.daily.claimCompletedOrders(game.missions, 1);
    if (res.ok) {
      feedback.tone("purchase");
      dailyAdStatus.textContent = `+${res.stars} Daily Order Stars claimed!`;
      ui.refresh(game);
      ui.refreshDaily(game, adsAvailable() && !webAds.busy);
    }
  },
  openBlueprints() {
    ui.showBlueprints((levelIndex) => {
      ui.hideBlueprints();
      wiredActions.startBlueprint(levelIndex);
    });
  },
  closeBlueprints() {
    ui.hideBlueprints();
  },
  async shareResult() {
    const text = game.buildShareText();
    try {
      if (navigator.share) {
        await navigator.share({ title: "Shape Forge", text });
        return;
      }
    } catch (err) {
      if (err?.name === "AbortError") return;
    }
    try {
      await navigator.clipboard?.writeText(text);
      ui.notify("Result copied to clipboard!");
    } catch {
      ui.notify(text);
    }
  },
  openPrivacy() {
    ui.showPrivacy();
  },
  closePrivacy() {
    ui.hidePrivacy();
  },
  openShop() {
    if (ui.screen === "shop") return;
    shopOrigin = ui.screen === "game" ? game.status : "menu";
    if (shopOrigin === "playing") game.pause();
    input.reset();
    ui.setHammerMode(false);
    renderer.stop();
    music.setPlaying(shopOrigin === "menu");
    ui.show("shop");
    ui.refreshShop(game);
    ui.shopMessage("");
    document.getElementById("shopBack").focus({ preventScroll: true });
  },
  closeShop() {
    if (shopOrigin === "menu") { actions.menu(); return; }
    ui.show("game");
    if (shopOrigin === "playing") game.resume();
    music.setPlaying(game.status === "playing");
    if (game.status === "playing") { renderer.start(); ui.focusCanvas(); }
    else if (game.status === "over") ui.showGameOver(game);
    else if (game.status === "won") ui.showWin(game);
    else ui.showPause();
  },
  buy(item) {
    if (Object.hasOwn(CONFIG.themes, item) && game.shop.isThemeUnlocked(item)) {
      actions.equip(item);
      return;
    }
    const result = game.buyItem(item);
    ui.refresh(game);
    ui.shopMessage(result.message, result.ok);
    if (result.ok) feedback.tone("purchase");
    if (result.ok && Object.hasOwn(CONFIG.themes, item)) renderer.setTheme(game.shop.activeTheme);
  },
  equip(theme) {
    if (game.equipTheme(theme)) {
      renderer.setTheme(theme);
      const label = CONFIG.themes[theme]?.name || "Theme";
      ui.shopMessage(`${label} equipped!`, true);
    }
  },
  hammer() {
    if (game.status !== "playing" || game.shop.hammers < 1) return;
    input.setHammerMode(!input.hammerMode);
    ui.focusCanvas();
  },
  hammerOff() { input.setHammerMode(false); },
  shuffle() {
    if (game.status !== "playing" || game.shop.shuffles < 1) return;
    input.reset();
    ui.setHammerMode(false);
    if (!game.useShuffle()) ui.notify("Cannot shuffle right now");
    renderer.scheduleFrame();
    ui.focusCanvas();
  },
  pause() {
    if (!game.pause()) return;
    input.reset();
    ui.setHammerMode(false);
    renderer.stop();
    music.setPlaying(false);
    ui.showPause();
  },
  resume() {
    if (game.resume()) {
      ui.hidePause();
      renderer.start();
      music.setPlaying(true);
    }
  },
  missions() {
    if (!game.pause()) return;
    input.reset();
    ui.setHammerMode(false);
    renderer.stop();
    music.setPlaying(false);
    ui.showMissions(game);
  },
  closeMissions() {
    if (game.resume()) {
      ui.hideMissions();
      renderer.start();
      music.setPlaying(true);
    }
  }
};

const networkGate = createNetworkGate({
  appName: "Shape Forge",
  theme: {
    backdrop: "rgba(6, 11, 27, 0.92)",
    card: "linear-gradient(160deg, #253456, #16203d 62%)",
    border: "#344675",
    text: "#f4f7ff",
    muted: "#b8c7e4",
    accent: "#73f1c5",
    accentText: "#09211d"
  },
  canRestoreApp: () => !webAds.busy,
  isBusy: () => webAds.busy,
  onOffline() {
    if (ui.screen === "game" && game.status === "playing") {
      actions.pause();
    } else {
      input.reset();
      renderer.stop();
    }
    music.setSuspended(true);
    feedback.audioContext?.suspend().catch(() => {});
    refreshAds();
  },
  onOnline() {
    music.setSuspended(document.hidden || webAds.busy);
    if (!document.hidden && !webAds.busy && feedback.soundOn) {
      feedback.audioContext?.resume().catch(() => {});
    }
    void webAds.initialize().then(refreshAds);
  }
});

const input = new InputController(ui.canvas, game, renderer, ui, feedback, actions);
renderer.input = input;

game.onChange = () => {
  ui.refresh(game);
  refreshAds();
  renderer.scheduleFrame();
};
game.onNotify = (message) => ui.notify(message);
game.onClear = (rows, columns) => renderer.flash(rows, columns);
game.onPlace = (details) => renderer.impact(details);
game.onFever = (state) => renderer.feverPulse(state);
game.onPower = (details) => renderer.powerEffect(details);
game.onMission = (mission) => {
  renderer.missionBurst();
  ui.notify(`${mission.title} complete! +1 Forge Star`);
};
game.onWin = () => {
  completedRounds++;
  save("shapeForgeAdRounds", completedRounds);
  refreshAds();
  music.setPlaying(false);
  input.reset();
  ui.showWin(game);
};
game.onEnd = () => {
  completedRounds++;
  save("shapeForgeAdRounds", completedRounds);
  adStatus.textContent = "";
  refreshAds();
  music.setPlaying(false);
  input.reset();
  ui.showGameOver(game);
};

const wiredActions = {
  ...actions,
  playSelected: () => {
    if (ui.lobbyMode === "daily") wiredActions.startDaily();
    else if (ui.lobbyMode === "trials") wiredActions.startBlueprint(ui.nextTrialIndex);
    else wiredActions.start();
  },
  start: () => {
    void networkGate.check({ maxAgeMs: 15000 }).then((ok) => {
      if (ok) actions.start();
    });
  },
  startDaily: () => {
    void networkGate.check({ maxAgeMs: 15000 }).then((ok) => {
      if (ok) actions.startDaily();
    });
  },
  startBlueprint: (levelIndex) => {
    void networkGate.check({ maxAgeMs: 15000 }).then((ok) => {
      if (ok) actions.startBlueprint(levelIndex);
    });
  },
  restart: () => {
    void networkGate.check({ maxAgeMs: 15000 }).then((ok) => {
      if (ok) actions.restart();
    });
  },
  nextTrial: () => finishRound(() => {
    void networkGate.check({ maxAgeMs: 15000 }).then((ok) => {
      if (ok) actions.nextTrial();
    });
  }),
  retry: () => finishRound(wiredActions.restart),
  overHome: () => finishRound(actions.home),
  winHome: () => finishRound(actions.home)
};
ui.wireActions(wiredActions, feedback, music);

window.addEventListener("keydown", (e) => {
  if (webAds.busy && !e.target.closest?.(".web-ad-dialog")) {
    e.stopImmediatePropagation();
    e.preventDefault();
  }
}, true);

ui.refresh(game);
renderer.setTheme(game.shop.activeTheme);
function updateInputMode() {
  const isNative = window.Capacitor?.isNativePlatform?.() === true;
  const isTouchLike = isNative || ((navigator.maxTouchPoints > 0 || "ontouchstart" in window) && window.innerWidth < 1024);
  document.body.classList.toggle("touch-device", isTouchLike);
}
updateInputMode();
window.addEventListener("resize", updateInputMode);
window.addEventListener("keydown", (event) => {
  if (networkGate.blocked) return;
  if (ui.privacyOpen && event.key === "Escape") {
    event.preventDefault();
    actions.closePrivacy();
    return;
  }
  if (ui.dailyOpen && event.key === "Escape") {
    event.preventDefault();
    actions.closeDaily();
    return;
  }
  if (ui.blueprintsOpen && event.key === "Escape") {
    event.preventDefault();
    actions.closeBlueprints();
    return;
  }
  if (ui.screen === "shop" && event.key === "Escape") {
    event.preventDefault();
    actions.closeShop();
  }
});
registerAndroidBackButton({
  ui,
  game,
  actions: wiredActions,
  isAdBusy: () => webAds.busy,
  isNetworkBlocked: () => networkGate.blocked
});

window.addEventListener("resize", () => {
  if (ui.screen === "game") renderer.resize();
});
if (window.ResizeObserver) {
  new ResizeObserver(() => {
    if (ui.screen === "game") renderer.resize();
  }).observe(document.getElementById("boardWrap"));
}

document.addEventListener("visibilitychange", () => {
  music.setSuspended(document.hidden || webAds.busy || networkGate.blocked);
  if (document.hidden) {
    feedback.audioContext?.suspend().catch(() => {});
    actions.pause();
    renderer.stop(); // Avoid drawing when the mobile app is backgrounded.
  } else {
    if (!webAds.busy && !networkGate.blocked && feedback.soundOn) {
      feedback.audioContext?.resume().catch(() => {});
    }
    if (!networkGate.blocked && ui.screen === "game" && game.status === "playing") {
      renderer.start();
    }
  }
});
window.addEventListener("blur", () => {
  music.setSuspended(true);
  if (game.status === "playing" && ui.screen === "game") actions.pause();
});

window.addEventListener("focus", () => {
  music.setSuspended(document.hidden || webAds.busy || networkGate.blocked);
  if (!document.hidden && !webAds.busy && !networkGate.blocked && feedback.soundOn) {
    feedback.audioContext?.resume().catch(() => {});
  }
});

Promise.all([
  new Promise((resolve) => setTimeout(resolve, 750)),
  networkGate.ensureReady()
]).then(() => {
  if (ui.screen === "splash") actions.menu();
});
