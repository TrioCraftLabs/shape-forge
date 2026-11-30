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
const adStatus = document.getElementById("rewardAdStatus");

function refreshAds() {
  const online = navigator.onLine !== false;
  rewardButton.hidden = !webAds.ready || earnedAdReward || !online;
  rewardButton.disabled = webAds.busy;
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
    : "No privacy form available right now.";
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
    game.missions.totalStars += 2;
    save("shapeForgeStars", game.missions.totalStars);
    ui.refresh(game);
    ui.showGameOver(game);
    adStatus.textContent = "+2 Forge Stars added!";
  } else {
    adStatus.textContent = "No completed ad. No Stars added.";
  }
  refreshAds();
});

const actions = {
  start() {
    earnedAdReward = false;
    renderer.reset();
    input.reset();
    ui.setHammerMode(false);
    game.start();
    ui.show("game");
    music.setPlaying(true);
    renderer.start();
    ui.focusCanvas();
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
    else ui.showPause();
  },
  buy(item) {
    if (item === "crystal" && game.shop.crystalUnlocked) {
      actions.equip("crystal");
      return;
    }
    const result = game.buyItem(item);
    ui.refresh(game);
    ui.shopMessage(result.message, result.ok);
    if (result.ok) feedback.tone("purchase");
    if (result.ok && item === "crystal") renderer.setTheme(game.shop.activeTheme);
  },
  equip(theme) {
    if (game.equipTheme(theme)) {
      renderer.setTheme(theme);
      ui.shopMessage(`${theme === "crystal" ? "Crystal" : "Classic"} Theme equipped!`, true);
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
  start: () => {
    void networkGate.check().then((ok) => {
      if (ok) actions.start();
    });
  },
  retry: () => finishRound(wiredActions.start),
  overHome: () => finishRound(actions.home)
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
