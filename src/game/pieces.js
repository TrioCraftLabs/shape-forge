"use strict";

import { CONFIG } from "../config.js";

// Shape references are immutable configuration data, not duplicated per frame.
export function makePiece(random = Math.random) {
  const roll = random();
  const index = roll < 0.40 ? Math.floor(random() * 8)
    : roll < 0.83 ? 8 + Math.floor(random() * 7)
    : 15 + Math.floor(random() * 4);
  const points = CONFIG.shapes[index];
  let width = 0;
  let height = 0;
  for (let i = 0; i < points.length; i++) {
    const point = points[i];
    width = Math.max(width, point[0] + 1);
    height = Math.max(height, point[1] + 1);
  }
  return {
    points,
    w: width,
    h: height,
    color: 1 + Math.floor(random() * CONFIG.colors.pieces.length)
  };
}

export function makeSet(random = Math.random) {
  const pieces = new Array(CONFIG.piecesPerSet);
  for (let i = 0; i < pieces.length; i++) pieces[i] = makePiece(random);
  return pieces;
}
