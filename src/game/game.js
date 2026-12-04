"use strict";

import { CONFIG } from "../config.js";
import { Board } from "./board.js";
import { makeSet } from "./pieces.js";
import { BLUEPRINT_LEVELS, formatDateKey, getDailyBlueprint, saveBlueprintClear } from "./blueprints.js";
import { MiniMissions } from "../systems/mini-missions.js";
import { ForgeShop } from "../systems/forge-shop.js";
import { DailySystem } from "../systems/daily-system.js";
import { readNumber, save, STORAGE_KEYS } from "../utils/storage.js";

// Game state and scoring. Events let UI/renderer react without depending on the DOM.
export class ShapeForgeGame {
  constructor({ random = Math.random, feedback = null, onChange = () => {},
                onNotify = () => {}, onClear = () => {}, onEnd = () => {}, onWin = () => {},
                onPlace = () => {}, onFever = () => {}, onMission = () => {}, onPower = () => {} } = {}) {
    this.board = new Board();
    this.pieces = new Array(CONFIG.piecesPerSet).fill(null);
    this.random = random;
    this.feedback = feedback;
    this.onChange = onChange;
    this.onNotify = onNotify;
    this.onClear = onClear;
    this.onEnd = onEnd;
    this.onWin = onWin;
    this.onPlace = onPlace;
    this.onFever = onFever;
    this.onMission = onMission;
    this.onPower = onPower;
    this.missions = new MiniMissions({ onComplete: (mission) => {
      this.onMission(mission);
      this.feedback?.tone("mission");
    } });
    this.shop = new ForgeShop(this.missions);
    this.daily = new DailySystem();
    this.score = 0;
    this.best = readNumber(STORAGE_KEYS.best, 0);
    this.available = 0;
    this.combo = 0;
    this.feverMeter = 0;
    this.feverMoves = 0;
    this.blocksPlaced = 0;
    this.hammersUsed = 0;
    this.linesCleared = 0;
    this.specialsCleared = 0;
    this.boardRevision = 0;
    this.mode = "endless";
    this.blueprint = null;
    this.targetsRemaining = 0;
    this.movesLeft = 0;
    this.revivedThisRun = false;
    this.adToolsThisRun = 0;
    this.lastWinReward = 0;
    this.lastWinFirstClear = false;
    this.status = "menu";
  }

  start({ mode = "endless", levelIndex = 0, dateStr = formatDateKey() } = {}) {
    this.board.clear();
    this.boardRevision++;
    this.mode = mode === "blueprint" || mode === "daily" ? mode : "endless";
    this.blueprint = null;
    this.targetsRemaining = 0;
    this.movesLeft = 0;
    this.score = 0;
    this.combo = 0;
    this.feverMeter = 0;
    this.feverMoves = 0;
    this.blocksPlaced = 0;
    this.hammersUsed = 0;
    this.linesCleared = 0;
    this.specialsCleared = 0;
    this.revivedThisRun = false;
    this.adToolsThisRun = 0;
    this.lastWinReward = 0;
    this.lastWinFirstClear = false;
    this.missions.reset();

    if (this.mode !== "endless") {
      const level = this.mode === "daily"
        ? getDailyBlueprint(dateStr)
        : (BLUEPRINT_LEVELS[levelIndex] || BLUEPRINT_LEVELS[0]);
      this.blueprint = level;
      for (const [x, y, color] of level.cells) {
        const idx = y * this.board.size + x;
        this.board.cells[idx] = color;
        this.board.targets[idx] = 1;
      }
      this.targetsRemaining = this.board.countTargets();
      this.movesLeft = level.maxMoves;
    }

    this.pieces = makeSet(this.random);
    if (!this.board.hasMove(this.pieces)) {
      this.pieces[0] = { points: CONFIG.shapes[0], w: 1, h: 1, color: 1 };
    }
    this.available = CONFIG.piecesPerSet;
    this.status = "playing";
    this.onChange();
  }

  pause() {
    if (this.status !== "playing") return false;
    this.status = "paused";
    return true;
  }

  resume() {
    if (this.status !== "paused") return false;
    this.status = "playing";
    return true;
  }

  home() { this.status = "menu"; }

  canPlace(piece, x, y) { return this.board.canPlace(piece, x, y); }

  _completeBlueprint() {
    this.status = "won";
    const movesUsed = Math.max(1, this.blocksPlaced + this.hammersUsed);
    const saved = saveBlueprintClear({
      id: this.blueprint.id,
      isDaily: Boolean(this.blueprint.isDaily),
      dateStr: this.blueprint.dateStr || "",
      movesUsed
    });
    const reward = saved.firstClear ? this.blueprint.rewardStars : 0;
    if (reward > 0) this.missions.addStars(reward);
    this.lastWinReward = reward;
    this.lastWinFirstClear = saved.firstClear;
    this.daily.recordProgress({ blueprintWin: 1 });
    this.feedback?.tone("win");
    this.feedback?.vibrate(60);
    this.onChange();
    this.onWin({
      blueprint: this.blueprint,
      firstClear: saved.firstClear,
      rewardStars: reward,
      movesUsed
    });
  }

  // Power-ups never award scores, lines, combos, Fever charge or mission progress.
  useHammer(x, y) {
    if (this.status !== "playing" || this.shop.hammers < 1 ||
        !Number.isInteger(x) || !Number.isInteger(y) ||
        x < 0 || y < 0 || x >= this.board.size || y >= this.board.size) return false;
    const cellIndex = y * this.board.size + x;
    if (!this.board.cells[cellIndex]) return false;
    if (!this.shop.consume("hammer")) return false;
    this.board.cells[cellIndex] = 0;
    this.board.specials[cellIndex] = 0;
    this.board.targets[cellIndex] = 0;
    this.hammersUsed++;
    this.boardRevision++;
    this.feedback?.tone("hammer");
    this.feedback?.vibrate(25);
    this.onPower({ type: "hammer", x, y });
    this.onNotify("Block removed with Magic Hammer!");
    if (this.mode !== "endless") {
      this.targetsRemaining = this.board.countTargets();
      if (this.targetsRemaining === 0) {
        this._completeBlueprint();
        return true;
      }
    }
    this.onChange();
    return true;
  }

  useShuffle() {
    if (this.status !== "playing" || this.shop.shuffles < 1 || this.available === 0) return false;
    const oldPieces = this.pieces.slice();
    // Only replace unplayed tray slots; previously placed slots remain empty.
    for (let attempt = 0; attempt < 20; attempt++) {
      for (let i = 0; i < this.pieces.length; i++) {
        if (oldPieces[i] !== null) this.pieces[i] = makeSet(this.random, { allowSpecial: false })[0];
      }
      if (this.board.hasMove(this.pieces)) break;
    }
    if (!this.board.hasMove(this.pieces)) {
      // Guarantee a helpful shuffle if there is any empty cell on the board.
      if (!this.board.cells.includes(0)) {
        this.pieces = oldPieces;
        return false;
      }
      const first = oldPieces.findIndex((piece) => piece !== null);
      this.pieces[first] = { points: CONFIG.shapes[0], w: 1, h: 1, color: 1 };
    }
    if (!this.shop.consume("shuffle")) {
      this.pieces = oldPieces;
      return false;
    }
    this.feedback?.tone("shuffle");
    this.feedback?.vibrate(22);
    this.onPower({ type: "shuffle" });
    this.onNotify("Available shapes refreshed!");
    this.onChange();
    return true;
  }

  grantAdTool(item) {
    if (this.adToolsThisRun >= 2) return false;
    if (!this.shop.grantAdTool(item)) return false;
    this.adToolsThisRun++;
    this.feedback?.tone("purchase");
    this.onNotify(item === "hammer" ? "+1 Magic Hammer from ad!" : "+1 Shape Shuffle from ad!");
    this.onChange();
    return true;
  }

  revive() {
    if (this.status !== "over" || this.revivedThisRun) return false;
    const preserveTargets = this.mode !== "endless";
    this.board.clearDensestRows(2, { preserveTargets });
    if (preserveTargets) {
      this.targetsRemaining = this.board.countTargets();
      if (this.movesLeft <= 0) this.movesLeft = 5;
    }
    if (!this.board.hasMove(this.pieces)) {
      if (!this.board.cells.includes(0)) return false;
      const slot = this.pieces.findIndex((p) => p !== null);
      const targetSlot = slot >= 0 ? slot : 0;
      if (this.pieces[targetSlot] === null) this.available++;
      this.pieces[targetSlot] = { points: CONFIG.shapes[0], w: 1, h: 1, color: 1 };
    }
    this.revivedThisRun = true;
    this.status = "playing";
    this.boardRevision++;
    this.feedback?.tone("revive");
    this.feedback?.vibrate(45);
    this.onPower({ type: "revive" });
    this.onNotify("Second Chance! Board cleared.");
    this.onChange();
    return true;
  }

  buyItem(item) {
    const result = this.shop.buy(item);
    if (result.ok) this.onChange();
    return result;
  }

  equipTheme(theme) {
    if (!this.shop.equip(theme)) return false;
    this.onChange();
    return true;
  }

  place(index, x, y) {
    if (this.status !== "playing" || !Number.isInteger(index) || index < 0 || index >= this.pieces.length) return false;
    const piece = this.pieces[index];
    if (!this.board.canPlace(piece, x, y)) {
      this.feedback?.tone("error");
      this.feedback?.vibrate(18);
      this.onNotify("That block won't fit there");
      return false;
    }

    // The original base score and combo math stay unchanged outside Fever and Runes.
    const activeFever = this.feverMoves > 0;
    const multiplier = activeFever ? CONFIG.feverMultiplier : 1;
    const result = this.board.placeAndResolve(piece, x, y);
    this.boardRevision++;
    const placedPoints = piece.points.length * CONFIG.scorePerCell;
    this.blocksPlaced++;
    this.linesCleared += result.lines;
    this.specialsCleared += result.clearedSpecials.length;
    this.pieces[index] = null;
    this.available--;

    let linePoints = 0;
    if (result.lines) {
      this.combo++;
      linePoints = result.lines * CONFIG.scorePerLine + (this.combo - 1) * CONFIG.comboBonus;
      this.onClear(result.rowBits, result.colBits);
      this.feedback?.tone("clear");
      this.feedback?.vibrate(35);
    } else {
      this.combo = 0;
      this.feedback?.tone("place");
      this.feedback?.vibrate(12);
    }

    const runeMult = result.runeMultiplier || 1;
    const blastPoints = (result.blastedCells || 0) * CONFIG.blastBonusPerCell;
    const pointsEarned = (placedPoints + linePoints) * multiplier * runeMult + blastPoints;
    this.score += pointsEarned;
    this.onPlace({ piece, x, y, pointsEarned, multiplier: multiplier * runeMult, lines: result.lines });

    if (result.bonusStars > 0) {
      this.missions.addStars(result.bonusStars);
      this.feedback?.tone("anvil");
    }
    if (result.blastedCells > 0) {
      this.feedback?.tone("blast");
      this.onPower({ type: "blast", centers: result.blastCenters });
    }

    let feverTriggered = 0;
    if (activeFever) {
      this.feverMoves--;
      if (this.feverMoves === 0) {
        this.feverMeter = 0;
        this.onFever("end");
      }
    } else if (result.lines > 0) {
      this.feverMeter = Math.min(CONFIG.feverThreshold,
        this.feverMeter + result.lines * CONFIG.feverChargePerLine);
      if (this.feverMeter >= CONFIG.feverThreshold) {
        this.feverMoves = CONFIG.feverPlacements;
        feverTriggered = 1;
        this.onFever("start");
        this.feedback?.tone("fever");
        this.feedback?.vibrate(50);
      }
    }

    if (result.bonusStars > 0) {
      this.onNotify(`STAR ANVIL! +${result.bonusStars} Forge Star${result.bonusStars > 1 ? "s" : ""}`);
    } else if (result.blastedCells > 0) {
      this.onNotify(`EMBER BLAST! Cleared ${result.blastedCells} extra block${result.blastedCells > 1 ? "s" : ""}`);
    } else if (this.feverMoves > 0 && !activeFever && this.feverMeter === CONFIG.feverThreshold) {
      this.onNotify("FORGE FEVER READY! Next 3 placements ×2");
    } else if (result.lines > 0) {
      this.onNotify(`${result.lines > 1 ? result.lines + " LINES" : "LINE"} CLEARED! +${pointsEarned}${multiplier * runeMult > 1 ? ` · ×${multiplier * runeMult}` : ""}`);
    } else if (activeFever) {
      this.onNotify(`FEVER ×2! +${pointsEarned}`);
    }

    if (this.mode === "endless" && this.score > this.best) {
      this.best = this.score;
      save(STORAGE_KEYS.best, this.best);
    }
    this.missions.record({
      blocksPlaced: this.blocksPlaced,
      linesCleared: this.linesCleared,
      score: this.score
    });
    const dailyUpdate = this.daily.recordProgress({
      lines: result.lines,
      blocks: 1,
      fever: feverTriggered,
      specials: result.clearedSpecials.length,
      scoreDelta: pointsEarned
    });
    if (dailyUpdate.newlyCompleted.length > 0) {
      this.onNotify(`Daily Order ready to claim: ${dailyUpdate.newlyCompleted[0].title}`);
    }

    if (this.mode !== "endless") {
      this.targetsRemaining = this.board.countTargets();
      this.movesLeft = Math.max(0, this.movesLeft - 1);
      if (this.targetsRemaining === 0) {
        this._completeBlueprint();
        return true;
      }
    }

    if (this.available === 0) {
      this.pieces = makeSet(this.random);
      this.available = CONFIG.piecesPerSet;
      if (!result.lines) this.onNotify("New set of blocks!");
    }
    this.onChange();
    if ((this.mode !== "endless" && this.movesLeft <= 0) || !this.board.hasMove(this.pieces)) {
      this.status = "over";
      this.feedback?.tone("gameOver");
      this.feedback?.vibrate(80);
      this.onEnd();
    }
    return true;
  }

  buildShareText() {
    const snap = this.daily.getSnapshot();
    if (this.mode === "daily" && this.blueprint) {
      const outcome = this.status === "won"
        ? `Solved in ${this.blocksPlaced} moves`
        : `${this.targetsRemaining} targets left`;
      return `Shape Forge · Daily Blueprint (${this.blueprint.dateStr}) · ${outcome} · Score ${this.score} · Streak ${snap.streak}d`;
    }
    if (this.mode === "blueprint" && this.blueprint) {
      const outcome = this.status === "won"
        ? `Cleared in ${this.blocksPlaced} moves`
        : `${this.targetsRemaining} targets left`;
      return `Shape Forge · Blueprint #${this.blueprint.id} (${this.blueprint.name}) · ${outcome} · Score ${this.score}`;
    }
    return `Shape Forge · Score ${this.score} (Best ${this.best}) · ${this.linesCleared} lines cleared · Streak ${snap.streak}d`;
  }
}
