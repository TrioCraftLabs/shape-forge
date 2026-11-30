"use strict";

import { CONFIG } from "../config.js";

const $ = (id) => document.getElementById(id);

function formatScore(value) {
  return value.toLocaleString("en-US");
}

// All navigation, overlays, score labels and notifications live here.
export class ScreenManager {
  constructor() {
    this.screen = "splash";
    this.missionsOpen = false;
    this.privacyOpen = false;
    this.toastTimeout = null;
    this.canvas = $("gameCanvas");
  }

  show(next) {
    this.screen = next;
    for (const element of document.querySelectorAll(".screen")) {
      element.classList.toggle("active", element.id === next);
    }
    this.hideOverlays();
  }

  hideOverlays() {
    this.missionsOpen = false;
    this.privacyOpen = false;
    $("pauseOverlay").classList.remove("visible");
    $("overOverlay").classList.remove("visible");
    $("missionsOverlay").classList.remove("visible");
    $("privacyOverlay")?.classList.remove("visible");
    $("toast").classList.remove("visible");
    if (this.toastTimeout !== null) {
      clearTimeout(this.toastTimeout);
      this.toastTimeout = null;
    }
  }

  refresh(game) {
    $("scoreLabel").textContent = formatScore(game.score);
    $("bestLabel").textContent = formatScore(game.best);
    $("menuBest").textContent = formatScore(game.best);
    $("remainingLabel").textContent = String(game.available);
    const running = game.feverMoves > 0;
    const percent = running ? 100 : Math.round(100 * game.feverMeter / CONFIG.feverThreshold);
    $("feverFill").style.width = `${percent}%`;
    $("feverDisplay").classList.toggle("fever-active", running);
    $("feverLabel").textContent = running ? "FEVER ×2 ACTIVE" : "FORGE FEVER";
    $("feverValue").textContent = running ? `${game.feverMoves} moves` : `${percent}%`;
    $("feverProgress").setAttribute("aria-valuenow", String(percent));
    $("feverProgress").setAttribute("aria-valuetext", running ?
      `Double points for ${game.feverMoves} more placements` : `${percent}% charged`);
    $("missionCount").textContent = `${game.missions.completedCount}/${CONFIG.miniMissions.length}`;
    $("starCount").textContent = String(game.missions.totalStars);
    $("missionsStars").textContent = String(game.missions.totalStars);
    $("menuStars").textContent = String(game.shop.stars);
    $("hammerCount").textContent = String(game.shop.hammers);
    $("shuffleCount").textContent = String(game.shop.shuffles);
    $("hammerButton").disabled = game.shop.hammers < 1;
    $("shuffleButton").disabled = game.shop.shuffles < 1;
    this.refreshShop(game);
    this.refreshMissions(game);
  }

  refreshMissions(game) {
    const list = $("missionList");
    // Rebuilt only when a block is placed or a round starts, not every frame.
    list.replaceChildren();
    for (let i = 0; i < CONFIG.miniMissions.length; i++) {
      const mission = CONFIG.miniMissions[i];
      const progress = game.missions.progress(mission);
      const done = game.missions.completed[i];
      const item = document.createElement("div");
      item.className = `mission-item${done ? " mission-done" : ""}`;
      const title = document.createElement("strong");
      title.textContent = mission.title;
      const counter = document.createElement("span");
      counter.textContent = done ? "COMPLETE (+1 Star)" : `${progress}/${mission.target}`;
      const heading = document.createElement("div");
      heading.className = "mission-item-heading";
      heading.append(title, counter);
      const detail = document.createElement("small");
      detail.textContent = mission.detail;
      const track = document.createElement("div");
      track.className = "mission-progress";
      const fill = document.createElement("div");
      fill.style.width = `${100 * progress / mission.target}%`;
      track.appendChild(fill);
      item.append(heading, detail, track);
      list.appendChild(item);
    }
  }

  refreshShop(game) {
    const shop = game.shop;
    $("shopStars").textContent = String(shop.stars);
    $("shopHammers").textContent = String(shop.hammers);
    $("shopShuffles").textContent = String(shop.shuffles);
    $("buyHammer").disabled = shop.stars < CONFIG.shop.hammerCost;
    $("buyShuffle").disabled = shop.stars < CONFIG.shop.shuffleCost;
    $("buyCrystal").disabled = !shop.crystalUnlocked && shop.stars < CONFIG.shop.crystalCost;
    const crystalLabel = $("buyCrystalText");
    const crystalIcon = $("buyCrystalIcon");
    if (crystalLabel && crystalIcon) {
      crystalIcon.style.display = shop.crystalUnlocked ? "none" : "";
      crystalLabel.textContent = !shop.crystalUnlocked
        ? String(CONFIG.shop.crystalCost)
        : shop.activeTheme === "crystal" ? "Equipped" : "Equip";
    } else {
      $("buyCrystal").textContent = !shop.crystalUnlocked ? `${CONFIG.shop.crystalCost}` : shop.activeTheme === "crystal" ? "Equipped" : "Equip";
    }
    $("buyCrystal").disabled ||= shop.crystalUnlocked && shop.activeTheme === "crystal";
    $("shopCrystalStatus").textContent = shop.crystalUnlocked ? "Permanently unlocked" : "Locked";
    $("useClassicTheme").disabled = shop.activeTheme === "classic";
    $("useClassicTheme").textContent = shop.activeTheme === "classic" ? "Classic Theme Equipped" : "Use Classic Theme";
    $("app").classList.toggle("theme-crystal", shop.activeTheme === "crystal");
  }

  setHammerMode(active) {
    $("hammerButton").classList.toggle("selected-tool", active);
    $("hammerButton").setAttribute("aria-pressed", String(active));
    $("controlHint").textContent = active
      ? "HAMMER: Tap an occupied cell to clear · Tap Hammer to cancel"
      : "Drag to the grid · Or tap a block, then tap the grid";
  }

  shopMessage(message, success = false) {
    $("shopMessage").textContent = message;
    $("shopMessage").classList.toggle("shop-good", success);
  }

  showMissions(game) {
    this.missionsOpen = true;
    this.refreshMissions(game);
    $("missionsOverlay").classList.add("visible");
    $("closeMissionsButton").focus({ preventScroll: true });
  }

  hideMissions() {
    this.missionsOpen = false;
    $("missionsOverlay").classList.remove("visible");
    this.focusCanvas();
  }

  showPrivacy() {
    this.privacyOpen = true;
    $("privacyOverlay").classList.add("visible");
    $("closePrivacyButton").focus({ preventScroll: true });
  }

  hidePrivacy() {
    this.privacyOpen = false;
    $("privacyOverlay").classList.remove("visible");
    $("privacyButton")?.focus({ preventScroll: true });
  }

  notify(message) {
    const toast = $("toast");
    toast.textContent = message;
    toast.classList.add("visible");
    if (this.toastTimeout !== null) clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      toast.classList.remove("visible");
      this.toastTimeout = null;
    }, 1300);
  }

  showPause() {
    $("pauseOverlay").classList.add("visible");
    $("resumeButton").focus({ preventScroll: true });
  }

  hidePause() {
    $("pauseOverlay").classList.remove("visible");
    this.focusCanvas();
  }

  showGameOver(game) {
    $("finalScore").textContent = formatScore(game.score);
    $("finalBest").textContent = formatScore(game.best);
    $("endMissions").textContent = `Missions ${game.missions.completedCount}/${CONFIG.miniMissions.length} · ${game.missions.totalStars} Forge Stars in wallet`;
    $("overSubtitle").textContent = game.score > 0 && game.score === game.best
      ? "A brilliant new best!" : "The board is full. Ready to forge again?";
    $("overOverlay").classList.add("visible");
    $("retryButton").focus({ preventScroll: true });
  }

  focusCanvas() {
    this.canvas.focus({ preventScroll: true });
  }

  wireActions(actions, feedback, music) {
    const click = (id, action) => $(id).addEventListener("click", () => {
      feedback.unlockAudio();
      music.unlock();
      feedback.tone("ui");
      action();
    });
    click("playButton", actions.start);
    click("settingsButton", actions.settings);
    click("shopButton", actions.openShop);
    click("shopBack", actions.closeShop);
    click("shopClose", actions.closeShop);
    click("gameShopButton", actions.openShop);
    click("pauseShopButton", actions.openShop);
    click("overShopButton", actions.openShop);
    click("hammerButton", actions.hammer);
    click("shuffleButton", actions.shuffle);
    click("buyHammer", () => actions.buy("hammer"));
    click("buyShuffle", () => actions.buy("shuffle"));
    click("buyCrystal", () => actions.buy("crystal"));
    click("useClassicTheme", () => actions.equip("classic"));
    click("settingsBack", actions.menu);
    click("privacyButton", actions.openPrivacy);
    click("closePrivacyButton", actions.closePrivacy);
    click("pauseButton", actions.pause);
    click("missionsButton", actions.missions);
    click("closeMissionsButton", actions.closeMissions);
    click("resumeButton", actions.resume);
    click("pauseRestartButton", actions.start);
    click("pauseHomeButton", actions.home);
    click("retryButton", actions.retry);
    click("overHomeButton", actions.overHome);

    $("soundToggle").checked = feedback.soundOn;
    $("musicToggle").checked = music.enabled;
    $("vibrationToggle").checked = feedback.vibrationOn;
    $("soundToggle").addEventListener("change", (event) => {
      feedback.unlockAudio();
      feedback.setSound(event.target.checked);
    });
    $("musicToggle").addEventListener("change", (event) => {
      music.unlock();
      music.setEnabled(event.target.checked);
    });
    $("vibrationToggle").addEventListener("change", (event) => feedback.setVibration(event.target.checked));
  }
}
