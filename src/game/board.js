"use strict";

import { CONFIG } from "../config.js";

// Pure board rules: separate from pointer input, display and persistence.
export class Board {
  constructor(size = CONFIG.gridSize) {
    this.size = size;
    this.cells = new Uint8Array(size * size);
  }

  clear() {
    this.cells.fill(0);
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

  // Call only after canPlace() succeeds. Clears complete rows and columns simultaneously.
  placeAndClear(piece, x, y) {
    const size = this.size;
    for (let i = 0; i < piece.points.length; i++) {
      const point = piece.points[i];
      this.cells[(y + point[1]) * size + x + point[0]] = piece.color;
    }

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
    if (lines) {
      for (let row = 0; row < size; row++) {
        for (let column = 0; column < size; column++) {
          if ((rowBits & (1 << row)) || (colBits & (1 << column))) {
            this.cells[row * size + column] = 0;
          }
        }
      }
    }
    return { rowBits, colBits, lines };
  }
}
