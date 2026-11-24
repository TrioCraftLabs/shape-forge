"use strict";

import { CONFIG } from "../config.js";

const SIZE = CONFIG.gridSize;

// One canvas and one requestAnimationFrame loop; no per-frame sprites or arrays.
export class CanvasRenderer {
  constructor(canvas, boardWrap, game) {
    this.canvas = canvas;
    this.boardWrap = boardWrap;
    this.game = game;
    this.palette = CONFIG.colors;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.input = null;
    this.geo = {
      w: 0, h: 0, boardX: 0, boardY: 0, cell: 0,
      boardSize: 0, trayY: 0, trayH: 0, trayX: 0,
      slotW: 0, slotGap: 10
    };
    this.flashStarted = -9999;
    this.flashRows = 0;
    this.flashCols = 0;
    this.placementAt = -9999;
    this.placementCount = 0;
    this.placementX = new Int8Array(8);
    this.placementY = new Int8Array(8);
    this.placementColor = 1;
    this.particleCursor = 0;
    // Fixed pools: particles and floating text never allocate during the animation loop.
    this.particles = Array.from({ length: 72 }, () => ({
      x: 0, y: 0, vx: 0, vy: 0, start: -9999, size: 0, color: "#fff"
    }));
    this.popups = Array.from({ length: 5 }, () => ({
      x: 0, y: 0, start: -9999, label: "", color: "#fff"
    }));
    this.popupCursor = 0;
    this.reducedMotion = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);
    this.rafHandle = 0;
    this.render = this.render.bind(this);
  }

  setTheme(theme) {
    this.palette = theme === "crystal" ? CONFIG.crystalColors : CONFIG.colors;
  }

  powerEffect(details) {
    if (details.type === "hammer") {
      this.spawnBurst(this.geo.boardX + (details.x + .5) * this.geo.cell,
        this.geo.boardY + (details.y + .5) * this.geo.cell, "#ffe493", 24);
    } else if (details.type === "shuffle") {
      this.spawnBurst(this.geo.w / 2, this.geo.trayY + this.geo.trayH / 2, "#bcffff", 32);
    }
  }

  start() {
    if (!this.ctx) return;
    this.resize();
    if (!this.rafHandle) this.rafHandle = requestAnimationFrame(this.render);
  }

  stop() {
    if (this.rafHandle) cancelAnimationFrame(this.rafHandle);
    this.rafHandle = 0;
  }

  reset() {
    this.flashStarted = -9999;
    this.flashRows = this.flashCols = 0;
    this.placementAt = -9999;
    for (let i = 0; i < this.particles.length; i++) this.particles[i].start = -9999;
    for (let i = 0; i < this.popups.length; i++) this.popups[i].start = -9999;
  }

  spawnBurst(x, y, color, count = 10) {
    if (this.reducedMotion || this.geo.cell < 8) return;
    const start = performance.now();
    for (let i = 0; i < count; i++) {
      const item = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      const angle = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * 110;
      item.x = x;
      item.y = y;
      item.vx = Math.cos(angle) * speed;
      item.vy = Math.sin(angle) * speed - 23;
      item.start = start;
      item.size = 2 + Math.random() * 3.5;
      item.color = color;
    }
  }

  impact({ piece, x, y, pointsEarned, multiplier }) {
    const geo = this.geo;
    this.placementAt = performance.now();
    this.placementColor = piece.color;
    this.placementCount = Math.min(this.placementX.length, piece.points.length);
    for (let i = 0; i < this.placementCount; i++) {
      this.placementX[i] = x + piece.points[i][0];
      this.placementY[i] = y + piece.points[i][1];
    }
    const cx = geo.boardX + (x + piece.w / 2) * geo.cell;
    const cy = geo.boardY + (y + piece.h / 2) * geo.cell;
    const color = this.palette.pieces[piece.color - 1].shine;
    this.spawnBurst(cx, cy, color, multiplier > 1 ? 14 : 8);
    const popup = this.popups[this.popupCursor];
    this.popupCursor = (this.popupCursor + 1) % this.popups.length;
    popup.x = Math.max(40, Math.min(geo.w - 40, cx));
    popup.y = cy;
    popup.start = performance.now();
    popup.label = `+${pointsEarned}${multiplier > 1 ? " ×2" : ""}`;
    popup.color = multiplier > 1 ? "#ffdd87" : "#d2ffe9";
  }

  feverPulse(state) {
    if (state === "start") {
      const geo = this.geo;
      this.spawnBurst(geo.boardX + geo.boardSize / 2,
        geo.boardY + geo.boardSize / 2, "#ffe09a", 30);
    }
  }

  missionBurst() {
    this.spawnBurst(this.geo.w / 2, Math.max(20, this.geo.boardY), "#ffde8c", 20);
  }

  flash(rowBits, colBits) {
    this.flashRows = rowBits;
    this.flashCols = colBits;
    this.flashStarted = performance.now();
    const geo = this.geo;
    for (let row = 0; row < SIZE; row++) {
      if (rowBits & (1 << row)) {
        this.spawnBurst(geo.boardX + geo.boardSize / 2,
          geo.boardY + (row + .5) * geo.cell, "#b7ffe0", 9);
      }
    }
    for (let col = 0; col < SIZE; col++) {
      if (colBits & (1 << col)) {
        this.spawnBurst(geo.boardX + (col + .5) * geo.cell,
          geo.boardY + geo.boardSize / 2, "#ffd986", 9);
      }
    }
  }

  resize() {
    if (!this.ctx) return;
    const rect = this.boardWrap.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return;
    const geo = this.geo;
    geo.w = rect.width;
    geo.h = rect.height;
    const ratio = Math.min(window.devicePixelRatio || 1, CONFIG.maxPixelRatio);
    this.canvas.width = Math.max(1, Math.round(geo.w * ratio));
    this.canvas.height = Math.max(1, Math.round(geo.h * ratio));
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const trayH = Math.min(132, Math.max(88, geo.h * 0.24));
    geo.cell = Math.max(8, Math.floor(Math.min(
      (geo.w - 34) / SIZE,
      (geo.h - trayH - CONFIG.gapBelowBoard - 25) / SIZE
    )));
    geo.boardSize = geo.cell * SIZE;
    geo.boardX = Math.round((geo.w - geo.boardSize) / 2);
    geo.boardY = Math.max(8, Math.round((geo.h - geo.boardSize - trayH - CONFIG.gapBelowBoard) * 0.47));
    geo.trayY = geo.boardY + geo.boardSize + CONFIG.gapBelowBoard;
    geo.trayH = Math.max(70, Math.min(trayH, geo.h - geo.trayY - 4));
    geo.trayX = 16;
    geo.slotW = (geo.w - 32 - 2 * geo.slotGap) / CONFIG.piecesPerSet;
  }

  rounded(x, y, width, height, radius) {
    const ctx = this.ctx;
    const r = Math.max(0, Math.min(radius, width / 2, height / 2));
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  tile(x, y, size, colorIndex, opacity = 1, invalid = false) {
    const ctx = this.ctx;
    const inset = Math.max(1, Math.min(CONFIG.tileInset, size * 0.09));
    const px = x + inset;
    const py = y + inset;
    const tileSize = Math.max(1, size - 2 * inset);
    const colors = this.palette.pieces[colorIndex - 1];
    ctx.globalAlpha = opacity;
    ctx.fillStyle = invalid ? this.palette.invalid : colors.main;
    this.rounded(px, py, tileSize, tileSize, Math.max(2, size * 0.18));
    ctx.fill();
    if (!invalid && size >= 11) {
      ctx.fillStyle = colors.shine;
      this.rounded(px + tileSize * 0.12, py + tileSize * 0.1,
        tileSize * 0.76, Math.max(2, tileSize * 0.12), tileSize * 0.05);
      ctx.fill();
      ctx.fillStyle = "#08132b18";
      this.rounded(px + tileSize * 0.12, py + tileSize * 0.77,
        tileSize * 0.76, Math.max(2, tileSize * 0.08), tileSize * 0.04);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawBoard(now) {
    const ctx = this.ctx;
    const geo = this.geo;
    const input = this.input;
    const x = geo.boardX;
    const y = geo.boardY;
    const cell = geo.cell;
    const size = geo.boardSize;
    ctx.fillStyle = this.palette.board;
    this.rounded(x - 7, y - 7, size + 14, size + 14, 17);
    ctx.fill();
    ctx.strokeStyle = this.palette.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (this.game.feverMoves > 0) {
      ctx.strokeStyle = "#ffce7a";
      ctx.lineWidth = 2.4;
      ctx.globalAlpha = .65 + .20 * Math.sin(now * .006);
      this.rounded(x - 8.5, y - 8.5, size + 17, size + 17, 18);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    for (let row = 0; row < SIZE; row++) {
      for (let column = 0; column < SIZE; column++) {
        const px = x + column * cell;
        const py = y + row * cell;
        ctx.fillStyle = (column + row) % 2 ? this.palette.grid : this.palette.gridAlt;
        this.rounded(px + 1.5, py + 1.5, cell - 3, cell - 3, Math.max(2, cell * 0.13));
        ctx.fill();
        const id = this.game.board.cells[row * SIZE + column];
        if (id) this.tile(px, py, cell, id);
      }
    }
    if (input && input.selected >= 0 && input.hovering && this.game.status === "playing") {
      const piece = this.game.pieces[input.selected];
      if (piece) {
        const valid = this.game.canPlace(piece, input.hoverX, input.hoverY);
        for (let i = 0; i < piece.points.length; i++) {
          const xx = input.hoverX + piece.points[i][0];
          const yy = input.hoverY + piece.points[i][1];
          if (xx >= 0 && xx < SIZE && yy >= 0 && yy < SIZE) {
            this.tile(x + xx * cell, y + yy * cell, cell, piece.color, 0.72, !valid);
          }
        }
      }
    }
    if (input?.hammerMode && input.hovering && this.game.status === "playing" &&
        input.hoverX >= 0 && input.hoverX < SIZE && input.hoverY >= 0 && input.hoverY < SIZE) {
      const px = x + input.hoverX * cell;
      const py = y + input.hoverY * cell;
      ctx.fillStyle = this.game.board.cells[input.hoverY * SIZE + input.hoverX] ? "#ffdb8055" : "#ff6d8a33";
      ctx.fillRect(px + 2, py + 2, cell - 4, cell - 4);
      ctx.strokeStyle = "#ffe096";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(px + 2, py + 2, cell - 4, cell - 4);
    }
    const duration = (now - this.flashStarted) / CONFIG.lineFlashDuration;
    if (duration >= 0 && duration < 1) {
      ctx.fillStyle = `rgba(191,255,223,${(1 - duration) * 0.34})`;
      for (let row = 0; row < SIZE; row++) {
        if (this.flashRows & (1 << row)) ctx.fillRect(x, y + row * cell, size, cell);
      }
      for (let column = 0; column < SIZE; column++) {
        if (this.flashCols & (1 << column)) ctx.fillRect(x + column * cell, y, cell, size);
      }
    }
  }

  drawEffects(now) {
    const ctx = this.ctx;
    const geo = this.geo;
    let t = (now - this.placementAt) / CONFIG.placementGlowDuration;
    if (!this.reducedMotion && t >= 0 && t < 1) {
      ctx.strokeStyle = this.palette.pieces[this.placementColor - 1].shine;
      ctx.lineWidth = Math.max(1.5, (1 - t) * 3);
      ctx.globalAlpha = (1 - t) * 0.8;
      for (let i = 0; i < this.placementCount; i++) {
        const x = geo.boardX + this.placementX[i] * geo.cell;
        const y = geo.boardY + this.placementY[i] * geo.cell;
        const scale = t * 3;
        this.rounded(x + 1 - scale, y + 1 - scale,
          geo.cell - 2 + scale * 2, geo.cell - 2 + scale * 2, geo.cell * 0.18);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    if (!this.reducedMotion) {
      for (let i = 0; i < this.particles.length; i++) {
        const item = this.particles[i];
        t = (now - item.start) / CONFIG.particleLifetime;
        if (t < 0 || t >= 1) continue;
        const elapsed = t * CONFIG.particleLifetime / 1000;
        ctx.globalAlpha = (1 - t) * (1 - t);
        ctx.fillStyle = item.color;
        ctx.fillRect(item.x + item.vx * elapsed, item.y + item.vy * elapsed + 80 * elapsed * elapsed,
          item.size * (1 - t * .5), item.size * (1 - t * .5));
      }
      ctx.globalAlpha = 1;
    }
    for (let i = 0; i < this.popups.length; i++) {
      const item = this.popups[i];
      t = (now - item.start) / CONFIG.popupLifetime;
      if (t < 0 || t >= 1) continue;
      ctx.globalAlpha = t > .65 ? (1 - t) / .35 : 1;
      ctx.font = `900 ${Math.min(19, Math.max(13, geo.cell * .47))}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#0b1228";
      ctx.strokeText(item.label, item.x, item.y - t * 43);
      ctx.fillStyle = item.color;
      ctx.fillText(item.label, item.x, item.y - t * 43);
    }
    ctx.globalAlpha = 1;
  }

  drawTray() {
    const ctx = this.ctx;
    const geo = this.geo;
    const input = this.input;
    for (let i = 0; i < CONFIG.piecesPerSet; i++) {
      const x = geo.trayX + i * (geo.slotW + geo.slotGap);
      const y = geo.trayY;
      const piece = this.game.pieces[i];
      const active = input?.selected === i && this.game.status === "playing";
      ctx.fillStyle = active ? "#263955" : "#192541";
      this.rounded(x, y, geo.slotW, geo.trayH, 15);
      ctx.fill();
      ctx.strokeStyle = active ? this.palette.valid : "#344361";
      ctx.lineWidth = active ? 2 : 1;
      ctx.stroke();
      ctx.font = `800 ${Math.max(9, Math.min(11, geo.w * 0.027))}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = active ? "#a9ffdc" : "#8899bc";
      ctx.fillText(piece ? `BLOCK ${i + 1}` : "PLACED", x + geo.slotW / 2, y + 17);
      if (!piece) {
        ctx.font = "bold 21px system-ui";
        ctx.fillStyle = "#526385";
        ctx.fillText("✓", x + geo.slotW / 2, y + geo.trayH * 0.65);
        continue;
      }
      const previewTile = Math.max(7, Math.floor(Math.min(
        28, (geo.slotW - 17) / piece.w, (geo.trayH - 33) / piece.h
      )));
      const startX = x + (geo.slotW - piece.w * previewTile) / 2;
      const startY = y + 24 + Math.max(0, (geo.trayH - 32 - piece.h * previewTile) / 2);
      for (let j = 0; j < piece.points.length; j++) {
        this.tile(startX + piece.points[j][0] * previewTile,
          startY + piece.points[j][1] * previewTile,
          previewTile, piece.color,
          input?.dragging && input.selected === i ? 0.65 : 1);
      }
    }
  }

  drawDraggingPiece() {
    const input = this.input;
    if (!input?.dragging || input.hovering || input.selected < 0 || this.game.status !== "playing") return;
    const piece = this.game.pieces[input.selected];
    if (!piece) return;
    const size = Math.min(this.geo.cell, 37);
    const x = input.pointerX - piece.w * size / 2;
    const y = input.pointerY - piece.h * size / 2;
    for (let i = 0; i < piece.points.length; i++) {
      this.tile(x + piece.points[i][0] * size,
        y + piece.points[i][1] * size, size, piece.color, 0.86);
    }
  }

  render(now) {
    this.rafHandle = 0;
    if (!this.canvas.isConnected || !this.ctx) return;
    const ctx = this.ctx;
    ctx.fillStyle = this.game.shop.activeTheme === "crystal" ? "#0d253b" : "#0e162b";
    ctx.fillRect(0, 0, this.geo.w, this.geo.h);
    if (this.geo.cell > 0) {
      this.drawBoard(now);
      this.drawTray();
      this.drawEffects(now);
      this.drawDraggingPiece();
    }
    this.rafHandle = requestAnimationFrame(this.render);
  }
}
