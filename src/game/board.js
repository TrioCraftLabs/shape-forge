"use strict";

import { CONFIG } from "../config.js";

// Pure board rules: separate from pointer input, display and persistence.
export class Board {
  constructor(size = CONFIG.gridSize) {
    this.size = size;
    this.cells = new Uint8Array(size * size);
    this.specials = new Uint8Array(size * size);
    this.targets = new Uint8Array(size * size);
  }

  clear() {
    this.cells.fill(0);
    this.specials.fill(0);
    this.targets.fill(0);
  }

  countTargets() {
    let count = 0;
    for (let i = 0; i < this.targets.length; i++) {
      if (this.targets[i] && this.cells[i]) count++;
    }
    return count;
  }

  canPlace(piece, x, y) {
    const size = this.size;
    if (!piece || !Number.isInteger(x) || !Number.isInteger(y) ||
        x < 0 || y < 0 || x + piece.w > size || y + piece.h > size) return false;
    for (let i = 0; i < piece.points.length; i++) {
      const point = piece.points[i];
      if (this.cells[(y + point[1]) * size + x + point[0]]) return false;
    }
    return true;
  }

  hasMove(pieces) {
    const size = this.size;
    for (let i = 0; i < pieces.length; i++) {
      const piece = pieces[i];
      if (!piece) continue;
      for (let y = 0; y <= size - piece.h; y++) {
        for (let x = 0; x <= size - piece.w; x++) {
          if (this.canPlace(piece, x, y)) return true;
        }
      }
    }
    return false;
  }

  _writePiece(piece, x, y) {
    const size = this.size;
    const specialIndex = piece.special?.index;
    const specialType = piece.special?.type || 0;
    for (let i = 0; i < piece.points.length; i++) {
      const point = piece.points[i];
      const idx = (y + point[1]) * size + x + point[0];
      this.cells[idx] = piece.color;
      if (specialType && i === specialIndex) {
        this.specials[idx] = specialType;
      }
    }
  }

  _detectFullLines() {
    const size = this.size;
    let rowBits = 0;
    let colBits = 0;
    let lines = 0;
    for (let row = 0; row < size; row++) {
      let full = true;
      for (let column = 0; column < size; column++) {
        if (!this.cells[row * size + column]) { full = false; break; }
      }
      if (full) { rowBits |= 1 << row; lines++; }
    }
    for (let column = 0; column < size; column++) {
      let full = true;
      for (let row = 0; row < size; row++) {
        if (!this.cells[row * size + column]) { full = false; break; }
      }
      if (full) { colBits |= 1 << column; lines++; }
    }
    return { rowBits, colBits, lines };
  }

  _clearCell(idx) {
    const wasTarget = this.targets[idx] && this.cells[idx] ? 1 : 0;
    this.cells[idx] = 0;
    this.specials[idx] = 0;
    this.targets[idx] = 0;
    return wasTarget;
  }

  // Call only after canPlace() succeeds. Clears complete rows and columns simultaneously.
  // Keeps exact { rowBits, colBits, lines } shape for existing consumers.
  placeAndClear(piece, x, y) {
    this._writePiece(piece, x, y);
    const { rowBits, colBits, lines } = this._detectFullLines();
    if (lines) {
      const size = this.size;
      for (let row = 0; row < size; row++) {
        for (let column = 0; column < size; column++) {
          if ((rowBits & (1 << row)) || (colBits & (1 << column))) {
            this._clearCell(row * size + column);
          }
        }
      }
    }
    return { rowBits, colBits, lines };
  }

  // Extended placement resolution used by ShapeForgeGame to trigger Forged Specials & Blueprint Targets.
  placeAndResolve(piece, x, y) {
    this._writePiece(piece, x, y);
    const { rowBits, colBits, lines } = this._detectFullLines();
    const size = this.size;
    const clearedSpecials = [];
    const blastCenters = [];
    let blastedCells = 0;
    let clearedTargets = 0;
    let bonusStars = 0;
    let runeMultiplier = 1;

    if (!lines) {
      return { rowBits, colBits, lines, blastedCells, blastCenters, clearedTargets, bonusStars, runeMultiplier, clearedSpecials };
    }

    const marked = new Uint8Array(size * size);
    const emberQueue = [];
    const queuedEmber = new Uint8Array(size * size);

    const markCell = (idx, isBlast) => {
      if (!this.cells[idx]) return;
      if (!marked[idx]) {
        marked[idx] = 1;
        if (isBlast) blastedCells++;
      }
      if (this.specials[idx] === CONFIG.specials.EMBER && !queuedEmber[idx]) {
        queuedEmber[idx] = 1;
        emberQueue.push(idx);
      }
    };

    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        if ((rowBits & (1 << row)) || (colBits & (1 << col))) {
          markCell(row * size + col, false);
        }
      }
    }

    while (emberQueue.length > 0) {
      const centerIdx = emberQueue.shift();
      const cx = centerIdx % size;
      const cy = Math.floor(centerIdx / size);
      blastCenters.push({ x: cx, y: cy });
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
          markCell(ny * size + nx, true);
        }
      }
    }

    for (let idx = 0; idx < marked.length; idx++) {
      if (!marked[idx]) continue;
      const sp = this.specials[idx];
      if (sp > 0) {
        clearedSpecials.push(sp);
        if (sp === CONFIG.specials.ANVIL) bonusStars++;
        else if (sp === CONFIG.specials.RUNE) runeMultiplier = 2;
      }
      clearedTargets += this._clearCell(idx);
    }

    return { rowBits, colBits, lines, blastedCells, blastCenters, clearedTargets, bonusStars, runeMultiplier, clearedSpecials };
  }

  clearDensestRows(count = 2, { preserveTargets = false } = {}) {
    const size = this.size;
    const rows = [];
    for (let row = 0; row < size; row++) {
      let clearable = 0;
      for (let col = 0; col < size; col++) {
        const idx = row * size + col;
        if (this.cells[idx] && (!preserveTargets || !this.targets[idx])) {
          clearable++;
        }
      }
      if (clearable > 0) rows.push({ row, clearable });
    }
    rows.sort((a, b) => (b.clearable - a.clearable) || (b.row - a.row));
    let cleared = 0;
    for (let i = 0; i < Math.min(count, rows.length); i++) {
      const row = rows[i].row;
      for (let col = 0; col < size; col++) {
        const idx = row * size + col;
        if (preserveTargets && this.targets[idx]) continue;
        if (this.cells[idx]) cleared++;
        this._clearCell(idx);
      }
    }
    return cleared;
  }
}
