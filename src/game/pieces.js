"use strict";

import { CONFIG } from "../config.js";

function rollSpecialType(random) {
  const roll = random();
  if (roll < 0.45) return CONFIG.specials.EMBER;
  if (roll < 0.75) return CONFIG.specials.ANVIL;
  return CONFIG.specials.RUNE;
}

export function attachSpecial(piece, random = Math.random, forcedType = 0) {
  if (!piece || !piece.points?.length) return piece;
  const type = forcedType || rollSpecialType(random);
  const index = Math.min(piece.points.length - 1, Math.floor(random() * piece.points.length));
  return { ...piece, special: { index, type } };
}

// Shape references are immutable configuration data, not duplicated per frame.
export function makePiece(random = Math.random, options = {}) {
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
  const piece = {
    points,
    w: width,
    h: height,
    color: 1 + Math.floor(random() * CONFIG.colors.pieces.length)
  };
  if (options.specialType) {
    return attachSpecial(piece, random, options.specialType);
  }
  if (options.allowSpecial && random() < (options.specialChance ?? 0.25)) {
    return attachSpecial(piece, random);
  }
  return piece;
}

export function makeSet(random = Math.random, options = {}) {
  const pieces = new Array(CONFIG.piecesPerSet);
  for (let i = 0; i < pieces.length; i++) {
    pieces[i] = makePiece(random, { allowSpecial: false });
  }
  if (options.allowSpecial !== false && random() < (options.specialChance ?? 0.28)) {
    const slot = Math.min(pieces.length - 1, Math.floor(random() * pieces.length));
    pieces[slot] = attachSpecial(pieces[slot], random, options.specialType || 0);
  }
  return pieces;
}
