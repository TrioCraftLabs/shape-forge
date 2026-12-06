"use strict";

import { CONFIG } from "../config.js";
import { BLUEPRINT_LEVELS, formatDateKey, loadBlueprintProgress } from "../game/blueprints.js";
import { DAILY_STREAK_REWARDS } from "../systems/daily-system.js";

const $ = (id) => document.getElementById(id);

const THEME_BUTTONS = [
  { id: "crystal", btn: "buyCrystal", text: "buyCrystalText", icon: "buyCrystalIcon", status: "shopCrystalStatus" },
  { id: "molten", btn: "buyMolten", text: "buyMoltenText", icon: "buyMoltenIcon", status: "shopMoltenStatus" },
  { id: "cyber", btn: "buyCyber", text: "buyCyberText", icon: "buyCyberIcon", status: "shopCyberStatus" },
  { id: "obsidian", btn: "buyObsidian", text: "buyObsidianText", icon: "buyObsidianIcon", status: "shopObsidianStatus" }
];

function formatScore(value) {
  return value.toLocaleString("en-US");
}

// All navigation, overlays, score labels and notifications live here.
export class ScreenManager {
  constructor() {
    this.screen = "splash";
    this.missionsOpen = false;
    this.privacyOpen = false;
    this.dailyOpen = false;
    this.blueprintsOpen = false;
    this.lobbyMode = "endless";
    this.nextTrialIndex = 0;
    this.toastTimeout = null;
    this.toastQueue = [];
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
    this.dailyOpen = false;
    this.blueprintsOpen = false;
    $("pauseOverlay").classList.remove("visible");
    $("overOverlay").classList.remove("visible");
    $("winOverlay")?.classList.remove("visible");
    $("missionsOverlay").classList.remove("visible");
    $("dailyOverlay")?.classList.remove("visible");
    $("blueprintsOverlay")?.classList.remove("visible");
    $("privacyOverlay")?.classList.remove("visible");
    $("toast").classList.remove("visible");
    this.toastQueue = [];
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

    const banner = $("blueprintBanner");
    if (banner) {
      const inBlueprint = game.mode !== "endless" && game.blueprint;
      banner.hidden = !inBlueprint;
      if (inBlueprint) {
        $("blueprintTitle").textContent = game.mode === "daily"
          ? `Daily: ${game.blueprint.name}`
          : `#${game.blueprint.id} ${game.blueprint.name}`;
        $("blueprintTargets").textContent = String(game.targetsRemaining);
        $("blueprintMoves").textContent = String(game.movesLeft);
      }
    }

    const bpProgress = loadBlueprintProgress();
    const solvedCount = Object.keys(bpProgress.cleared).length;
    const todaySolved = Boolean(bpProgress.dailyCleared[formatDateKey()]);
    const nextIdx = BLUEPRINT_LEVELS.findIndex((lvl) => !Number.isFinite(bpProgress.cleared[String(lvl.id)]));
    this.nextTrialIndex = nextIdx >= 0 ? nextIdx : 0;
    if ($("blueprintsMeta")) $("blueprintsMeta").textContent = `${solvedCount}/${BLUEPRINT_LEVELS.length}`;
    if ($("dailyBlueprintMeta")) $("dailyBlueprintMeta").textContent = todaySolved ? "Cleared" : "+5 Stars";
    if ($("lobbyThemeMeta")) {
      const themeName = CONFIG.themes[game.shop.activeTheme]?.name || "Themes";
      $("lobbyThemeMeta").textContent = themeName.split(" ")[0];
    }

    const snap = game.daily?.getSnapshot?.();
    if (snap) {
      if ($("dailyBadge")) $("dailyBadge").hidden = !(snap.canClaimStreak || snap.unclaimedOrderStars > 0);
      if ($("lobbyStreakMeta")) $("lobbyStreakMeta").textContent = snap.streak > 0 ? `${snap.streak}d Streak` : "Streak";
    }

    this.setLobbyMode(this.lobbyMode);
    this.refreshShop(game);
    this.refreshMissions(game);
  }

  setLobbyMode(mode) {
    this.lobbyMode = mode === "daily" || mode === "trials" ? mode : "endless";
    const opts = [
      { id: "modeOptEndless", mode: "endless" },
      { id: "modeOptDaily", mode: "daily" },
      { id: "modeOptTrials", mode: "trials" }
    ];
    for (const opt of opts) {
      const btn = $(opt.id);
      if (!btn) continue;
      const active = opt.mode === this.lobbyMode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", String(active));
    }
    const label = $("playButtonLabel");
    if (label) {
      label.textContent = this.lobbyMode === "daily"
        ? "PLAY DAILY"
        : this.lobbyMode === "trials"
          ? `PLAY TRIAL #${this.nextTrialIndex + 1}`
          : "PLAY ENDLESS";
    }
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

  _flushToast() {
    if (!this.toastQueue.length) {
      this.toastTimeout = null;
      return;
    }
    const toast = $("toast");
    toast.textContent = this.toastQueue.shift();
    toast.classList.add("visible");
    const delay = this.toastQueue.length > 0 ? 950 : 1300;
    this.toastTimeout = setTimeout(() => {
      toast.classList.remove("visible");
      if (this.toastQueue.length > 0) {
        this.toastTimeout = setTimeout(() => this._flushToast(), 120);
      } else {
        this.toastTimeout = null;
      }
    }, delay);
  }

  notify(message) {
    if (!message) return;
    if (this.toastQueue[this.toastQueue.length - 1] === message) return;
    this.toastQueue.push(message);
    if (this.toastTimeout === null) {
      this._flushToast();
    }
  }

  showPause() {
    $("pauseOverlay").classList.add("visible");
    $("resumeButton").focus({ preventScroll: true });
  }

  hidePause() {
    $("pauseOverlay").classList.remove("visible");
    this.focusCanvas();
  }

  focusCanvas() {
    this.canvas.focus({ preventScroll: true });
  }

  refreshShop(game) {
    const shop = game.shop;
    $("shopStars").textContent = String(shop.stars);
    $("shopHammers").textContent = String(shop.hammers);
    $("shopShuffles").textContent = String(shop.shuffles);
    $("buyHammer").disabled = shop.stars < CONFIG.shop.hammerCost;
    $("buyShuffle").disabled = shop.stars < CONFIG.shop.shuffleCost;

    for (const entry of THEME_BUTTONS) {
      const btn = $(entry.btn);
      if (!btn) continue;
      const theme = CONFIG.themes[entry.id];
      const unlocked = shop.isThemeUnlocked(entry.id);
      const equipped = shop.activeTheme === entry.id;
      const label = $(entry.text);
      const icon = $(entry.icon);
      const status = $(entry.status);
      if (icon) icon.style.display = unlocked ? "none" : "";
      if (label) {
        label.textContent = !unlocked ? String(theme.cost) : equipped ? "Equipped" : "Equip";
      } else {
        btn.textContent = !unlocked ? `${theme.cost}` : equipped ? "Equipped" : "Equip";
      }
      btn.disabled = (!unlocked && shop.stars < theme.cost) || (unlocked && equipped);
      if (status) status.textContent = unlocked ? (equipped ? "Equipped" : "Unlocked") : "Locked";
    }

    $("useClassicTheme").disabled = shop.activeTheme === "classic";
    $("useClassicTheme").textContent = shop.activeTheme === "classic" ? "Classic Theme Equipped" : "Use Classic Theme";
    const app = $("app");
    for (const key of Object.keys(CONFIG.themes)) {
      if (key !== "classic") app.classList.toggle(`theme-${key}`, shop.activeTheme === key);
    }
  }

  refreshDaily(game, adsAvailable = false) {
    if (!game.daily || !$("dailyOverlay")) return;
    const snap = game.daily.getSnapshot();
    $("dailyStreakCount").textContent = `${snap.streak}d`;
    const nextDay = (snap.streak % DAILY_STREAK_REWARDS.length) + 1;
    const rewardWord = snap.nextStreakReward === 1 ? "Star" : "Stars";
    $("streakHeadline").textContent = snap.canSaveStreak
      ? `Save Your ${snap.previousStreak}-Day Streak!`
      : snap.canClaimStreak
        ? `Day ${nextDay} Reward (+${snap.nextStreakReward} ${rewardWord})`
        : `Streak Active: ${snap.streak} Day${snap.streak === 1 ? "" : "s"}`;
    $("streakSubtext").textContent = snap.canSaveStreak
      ? "You missed a day. Watch an ad to restore your streak or claim Day 1."
      : snap.canClaimStreak
        ? "Claim daily Forge Stars or watch an ad to double them."
        : "Come back tomorrow to extend your Forge Streak.";

    const claimBtn = $("claimStreakButton");
    claimBtn.disabled = !snap.canClaimStreak;
    claimBtn.textContent = snap.canClaimStreak ? `Claim +${snap.nextStreakReward}` : "Claimed";
    $("streakAd2xButton").hidden = !(snap.canClaimStreak && adsAvailable);
    $("streakSaveAdButton").hidden = !(snap.canSaveStreak && adsAvailable);

    const pips = $("streakPips");
    pips.replaceChildren();
    const activeIndex = snap.canClaimStreak ? snap.streak % 7 : Math.max(0, (snap.streak - 1) % 7);
    for (let i = 0; i < DAILY_STREAK_REWARDS.length; i++) {
      const pip = document.createElement("div");
      const done = snap.canClaimStreak ? i < (snap.streak % 7) : i <= ((snap.streak - 1) % 7) && snap.streak > 0;
      pip.className = `streak-pip${done ? " done" : (snap.canClaimStreak && i === activeIndex) ? " current" : ""}`;
      const dayLabel = document.createElement("span");
      dayLabel.textContent = `D${i + 1}`;
      const val = document.createElement("strong");
      val.textContent = `+${DAILY_STREAK_REWARDS[i]}`;
      pip.append(dayLabel, val);
      pips.appendChild(pip);
    }

    const list = $("dailyOrderList");
    list.replaceChildren();
    for (const order of snap.orders) {
      const item = document.createElement("div");
      item.className = `mission-item${order.completed ? " mission-done" : ""}`;
      const heading = document.createElement("div");
      heading.className = "mission-item-heading";
      const title = document.createElement("strong");
      title.textContent = order.title;
      const counter = document.createElement("span");
      counter.textContent = order.claimed
        ? "CLAIMED"
        : order.completed
          ? "READY (+1 Star)"
          : `${order.current}/${order.target}`;
      heading.append(title, counter);
      const detail = document.createElement("small");
      detail.textContent = order.detail;
      const track = document.createElement("div");
      track.className = "mission-progress";
      const fill = document.createElement("div");
      fill.style.width = `${Math.min(100, (100 * order.current) / order.target)}%`;
      track.appendChild(fill);
      item.append(heading, detail, track);
      list.appendChild(item);
    }

    $("masterChestStatus").textContent = snap.masterChestClaimed
      ? "Master Chest Claimed!"
      : `Master Chest: +3 Bonus Stars`;
    const claimOrdersBtn = $("claimOrdersButton");
    claimOrdersBtn.disabled = snap.unclaimedOrderStars <= 0;
    claimOrdersBtn.textContent = snap.unclaimedOrderStars > 0
      ? `Claim +${snap.unclaimedOrderStars} ${snap.unclaimedOrderStars === 1 ? "Star" : "Stars"}`
      : "Claim Ready";
    $("ordersAd2xButton").hidden = !(snap.unclaimedOrderStars > 0 && adsAvailable);
  }

  showDaily(game, adsAvailable = false) {
    this.dailyOpen = true;
    if ($("dailyAdStatus")) $("dailyAdStatus").textContent = "";
    this.refreshDaily(game, adsAvailable);
    $("dailyOverlay").classList.add("visible");
    $("closeDailyButton").focus({ preventScroll: true });
  }

  hideDaily() {
    this.dailyOpen = false;
    $("dailyOverlay")?.classList.remove("visible");
  }

  showBlueprints(onSelectLevel) {
    this.blueprintsOpen = true;
    const progress = loadBlueprintProgress();
    const solved = Object.keys(progress.cleared).length;
    $("blueprintsSolvedLabel").textContent = `${solved}/${BLUEPRINT_LEVELS.length}`;
    const todaySolved = Boolean(progress.dailyCleared[formatDateKey()]);
    $("dailyCardLabel").textContent = todaySolved
      ? "Daily Blueprint · Cleared (Replay)"
      : "Daily Blueprint · +5 Stars";

    const grid = $("blueprintGrid");
    grid.replaceChildren();
    for (let i = 0; i < BLUEPRINT_LEVELS.length; i++) {
      const level = BLUEPRINT_LEVELS[i];
      const bestMoves = progress.cleared[String(level.id)];
      const card = document.createElement("button");
      card.type = "button";
      card.className = `bp-card${Number.isFinite(bestMoves) ? " bp-solved" : ""}`;
      const num = document.createElement("span");
      num.className = "bp-card-num";
      num.textContent = `TRIAL ${level.id}`;
      const name = document.createElement("span");
      name.className = "bp-card-name";
      name.textContent = level.name;
      const meta = document.createElement("span");
      meta.className = "bp-card-meta";
      meta.textContent = Number.isFinite(bestMoves) ? `Best: ${bestMoves}m` : `+${level.rewardStars} Stars`;
      card.append(num, name, meta);
      card.addEventListener("click", () => onSelectLevel(i));
      grid.appendChild(card);
    }

    $("blueprintsOverlay").classList.add("visible");
    $("closeBlueprintsButton").focus({ preventScroll: true });
  }

  hideBlueprints() {
    this.blueprintsOpen = false;
    $("blueprintsOverlay")?.classList.remove("visible");
  }

  showWin(game) {
    $("winMoves").textContent = String(game.blocksPlaced);
    $("winScore").textContent = formatScore(game.score);
    const bp = game.blueprint;
    $("winTitle").textContent = bp?.isDaily ? "Daily Blueprint Forged!" : `Trial #${bp?.id || 1} Complete!`;
    $("winSubtitle").textContent = `${bp?.name || "Blueprint"} cleared with ${game.movesLeft} moves to spare.`;
    $("winStarsText").textContent = game.lastWinReward > 0
      ? `+${game.lastWinReward} Forge Stars Earned!`
      : "Already cleared earlier · Best moves updated";
    const hasNext = bp && !bp.isDaily && bp.id < BLUEPRINT_LEVELS.length;
    $("winNextButton").hidden = !hasNext;
    $("winOverlay").classList.add("visible");
    (hasNext ? $("winNextButton") : $("winHomeButton")).focus({ preventScroll: true });
  }

  showGameOver(game) {
    $("finalScore").textContent = formatScore(game.score);
    $("finalBest").textContent = formatScore(game.best);
    if (game.mode !== "endless" && game.blueprint) {
      $("overTitle").textContent = game.movesLeft <= 0 ? "Out of Moves" : "No More Moves";
      $("overSubtitle").textContent = `${game.targetsRemaining} Target Ore left in ${game.blueprint.name}.`;
      $("endMissions").textContent = `${game.missions.totalStars} Forge Stars in wallet`;
    } else {
      $("overTitle").textContent = "No More Moves";
      $("endMissions").textContent = `Missions ${game.missions.completedCount}/${CONFIG.miniMissions.length} · ${game.missions.totalStars} Forge Stars in wallet`;
      $("overSubtitle").textContent = game.score > 0 && game.score === game.best
        ? "A brilliant new best!" : "The board is full. Ready to forge again?";
    }
    $("overOverlay").classList.add("visible");
    $("retryButton").focus({ preventScroll: true });
  }

  wireActions(actions, feedback, music) {
    const click = (id, action) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("click", () => {
        feedback.unlockAudio();
        music.unlock();
        feedback.tone("ui");
        action();
      });
    };
    click("playButton", actions.playSelected || actions.start);
    click("modeOptEndless", () => this.setLobbyMode("endless"));
    click("modeOptDaily", () => this.setLobbyMode("daily"));
    click("modeOptTrials", () => this.setLobbyMode("trials"));
    click("menuStarsPill", actions.openShop);
    click("dailyBlueprintButton", actions.startDaily);
    click("playDailyFromModalButton", actions.startDaily);
    click("blueprintsButton", actions.openBlueprints);
    click("closeBlueprintsButton", actions.closeBlueprints);
    click("dailyButton", actions.openDaily);
    click("closeDailyButton", actions.closeDaily);
    click("claimStreakButton", actions.claimStreak);
    click("claimOrdersButton", actions.claimOrders);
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
    click("buyMolten", () => actions.buy("molten"));
    click("buyCyber", () => actions.buy("cyber"));
    click("buyObsidian", () => actions.buy("obsidian"));
    click("useClassicTheme", () => actions.equip("classic"));
    click("settingsBack", actions.menu);
    click("privacyButton", actions.openPrivacy);
    click("fullPrivacyButton", () => { window.location.assign("./privacy.html"); });
    click("closePrivacyButton", actions.closePrivacy);
    click("pauseButton", actions.pause);
    click("missionsButton", actions.missions);
    click("closeMissionsButton", actions.closeMissions);
    click("resumeButton", actions.resume);
    click("pauseRestartButton", actions.restart);
    click("pauseHomeButton", actions.home);
    click("retryButton", actions.retry);
    click("overHomeButton", actions.overHome);
    click("shareResultButton", actions.shareResult);
    click("winShareButton", actions.shareResult);
    click("winNextButton", actions.nextTrial);
    click("winHomeButton", actions.winHome);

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
