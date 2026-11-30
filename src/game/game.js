"use strict";

import { CONFIG } from "../config.js";
import { Board } from "./board.js";
import { makeSet, makePiece } from "./pieces.js";
import { MiniMissions } from "../systems/mini-missions.js";
import { ForgeShop } from "../systems/forge-shop.js";
import { readNumber, save, STORAGE_KEYS } from "../utils/storage.js";

// Game state and scoring. Events let UI/renderer react without depending on the DOM.
export class ShapeForgeGame {
  constructor({ random = Math.random, feedback = null, onChange = () => {},
                onNotify = () => {}, onClear = () => {}, onEnd = () => {},
                onPlace = () => {}, onFever = () => {}, onMission = () => {}, onPower = () => {} } = {}) {
    this.board = new Board();
    this.pieces = new Array(CONFIG.piecesPerSet).fill(null);
    this.random = random;
    this.feedback = feedback;
    this.onChange = onChange;
    this.onNotify = onNotify;
    this.onClear = onClear;
    this.onEnd = onEnd;
    this.onPlace = onPlace;
    this.onFever = onFever;
    this.onMission = onMission;
    this.onPower = onPower;
    this.missions = new MiniMissions({ onComplete: (mission) => {
      this.onMission(mission);
      this.feedback?.tone("mission");
    } });
    this.shop = new ForgeShop(this.missions);
    this.score = 0;
    this.best = readNumber(STORAGE_KEYS.best, 0);
    this.available = 0;
    this.combo = 0;
    this.feverMeter = 0;
    this.feverMoves = 0;
    this.blocksPlaced = 0;
    this.linesCleared = 0;
    this.boardRevision = 0;
    this.status = "menu";
  }

  start() {
    this.board.clear();
    this.boardRevision++;
    this.score = 0;
    this.combo = 0;
    this.feverMeter = 0;
    this.feverMoves = 0;
    this.blocksPlaced = 0;
    this.linesCleared = 0;
    this.missions.reset();
    this.pieces = makeSet(this.random);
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

  // Power-ups never award scores, lines, combos, Fever charge or mission progress.
  useHammer(x, y) {
    if (this.status !== "playing" || this.shop.hammers < 1 ||
        !Number.isInteger(x) || !Number.isInteger(y) ||
        x < 0 || y < 0 || x >= this.board.size || y >= this.board.size) return false;
    const cellIndex = y * this.board.size + x;
    if (!this.board.cells[cellIndex]) return false;
    if (!this.shop.consume("hammer")) return false;
    this.board.cells[cellIndex] = 0;
    this.boardRevision++;
    this.feedback?.tone("hammer");
    this.feedback?.vibrate(25);
    this.onPower({ type: "hammer", x, y });
    this.onNotify("Block removed with Magic Hammer!");
    this.onChange();
    return true;
  }

  useShuffle() {
    if (this.status !== "playing" || this.shop.shuffles < 1 || this.available === 0) return false;
    const oldPieces = this.pieces.slice();
    // Only replace unplayed tray slots; previously placed slots remain empty.
    for (let attempt = 0; attempt < 20; attempt++) {
      for (let i = 0; i < this.pieces.length; i++) {
        if (oldPieces[i] !== null) this.pieces[i] = makePiece(this.random);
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

    // The original base score and combo math stay unchanged outside Fever.
    // Fever starts AFTER the charging placement and lasts for three later placements.
    const activeFever = this.feverMoves > 0;
    const multiplier = activeFever ? CONFIG.feverMultiplier : 1;
    const result = this.board.placeAndClear(piece, x, y);
    this.boardRevision++;
    const placedPoints = piece.points.length * CONFIG.scorePerCell;
    this.blocksPlaced++;
    this.linesCleared += result.lines;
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
    const pointsEarned = (placedPoints + linePoints) * multiplier;
    this.score += pointsEarned;
    this.onPlace({ piece, x, y, pointsEarned, multiplier, lines: result.lines });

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
        this.onFever("start");
        this.feedback?.tone("fever");
        this.feedback?.vibrate(50);
      }
    }
    if (this.feverMoves > 0 && !activeFever && this.feverMeter === CONFIG.feverThreshold) {
      this.onNotify("FORGE FEVER READY! Next 3 placements ×2");
    } else if (result.lines > 0) {
      this.onNotify(`${result.lines > 1 ? result.lines + " LINES" : "LINE"} CLEARED! +${pointsEarned}${activeFever ? " · ×2 FEVER" : ""}`);
    } else if (activeFever) {
      this.onNotify(`FEVER ×2! +${pointsEarned}`);
    }

    if (this.score > this.best) {
      this.best = this.score;
      save(STORAGE_KEYS.best, this.best);
    }
    this.missions.record({
      blocksPlaced: this.blocksPlaced,
      linesCleared: this.linesCleared,
      score: this.score
    });
    if (this.available === 0) {
      this.pieces = makeSet(this.random);
      this.available = CONFIG.piecesPerSet;
      if (!result.lines) this.onNotify("New set of blocks!");
    }
    this.onChange();
    if (!this.board.hasMove(this.pieces)) {
      this.status = "over";
      this.feedback?.tone("gameOver");
      this.feedback?.vibrate(80);
      this.onEnd();
    }
    return true;
  }
}
