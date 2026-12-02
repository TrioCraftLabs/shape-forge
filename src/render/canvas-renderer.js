"use strict";

import { CONFIG } from "../config.js";

const SIZE = CONFIG.gridSize;

// Single-canvas renderer with cached static board layer and on-demand + effect-driven RAF.
export class CanvasRenderer {
  constructor(canvas, boardWrap, game) {
    this.canvas = canvas;
    this.boardWrap = boardWrap;
    this.game = game;
    this.palette = CONFIG.colors;
    this.themeName = "classic";
    this.ctx = canvas.getContext("2d", { alpha: true });
    this.boardCache = typeof document !== "undefined" ? document.createElement("canvas") : null;
    this.boardCtx = this.boardCache ? this.boardCache.getContext("2d") : null;
    this.cachedRevision = -1;
    this.cachedTheme = "";
    this.cachedBoardSize = -1;
    this.cachedRatio = 0;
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
    this.active = false;
    this.rafHandle = 0;
    this.render = this.render.bind(this);
  }

  setTheme(theme) {
    const entry = Object.hasOwn(CONFIG.themes, theme) ? CONFIG.themes[theme] : CONFIG.themes.classic;
    this.themeName = entry.id;
    this.palette = entry.palette;
    this.cachedRevision = -1;
    this.scheduleFrame();
  }

  scheduleFrame() {
    if (!this.active || !this.ctx) return;
    if (!this.rafHandle) this.rafHandle = requestAnimationFrame(this.render);
  }

  powerEffect(details) {
    if (details.type === "hammer") {
      this.spawnBurst(this.geo.boardX + (details.x + 0.5) * this.geo.cell,
        this.geo.boardY + (details.y + 0.5) * this.geo.cell, "#ffe493", 24);
    } else if (details.type === "shuffle") {
      this.spawnBurst(this.geo.w / 2, this.geo.trayY + this.geo.trayH / 2, "#bcffff", 28);
    } else if (details.type === "blast" && Array.isArray(details.centers)) {
      for (const center of details.centers) {
        this.spawnBurst(this.geo.boardX + (center.x + 0.5) * this.geo.cell,
          this.geo.boardY + (center.y + 0.5) * this.geo.cell, "#ff874f", 26);
      }
    } else if (details.type === "revive") {
      this.spawnBurst(this.geo.boardX + this.geo.boardSize / 2,
        this.geo.boardY + this.geo.boardSize * 0.78, "#88ffd0", 34);
    }
    this.scheduleFrame();
  }

  start() {
    if (!this.ctx) return;
    this.active = true;
    this.resize();
    this.scheduleFrame();
  }

  stop() {
    this.active = false;
    if (this.rafHandle) cancelAnimationFrame(this.rafHandle);
    this.rafHandle = 0;
  }

  reset() {
    this.flashStarted = -9999;
    this.flashRows = this.flashCols = 0;
    this.placementAt = -9999;
    this.cachedRevision = -1;
    for (let i = 0; i < this.particles.length; i++) this.particles[i].start = -9999;
    for (let i = 0; i < this.popups.length; i++) this.popups[i].start = -9999;
    this.scheduleFrame();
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
    this.scheduleFrame();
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
    this.scheduleFrame();
  }

  feverPulse(state) {
    if (state === "start") {
      const geo = this.geo;
      this.spawnBurst(geo.boardX + geo.boardSize / 2,
        geo.boardY + geo.boardSize / 2, "#ffe09a", 30);
    }
    this.scheduleFrame();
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
          geo.boardY + (row + 0.5) * geo.cell, "#b7ffe0", 9);
      }
    }
    for (let col = 0; col < SIZE; col++) {
      if (colBits & (1 << col)) {
        this.spawnBurst(geo.boardX + (col + 0.5) * geo.cell,
          geo.boardY + geo.boardSize / 2, "#ffd986", 9);
      }
    }
    this.scheduleFrame();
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
    this.cachedRevision = -1;
    this.scheduleFrame();
  }

  roundedPath(ctx, x, y, width, height, radius) {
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

  tile(ctx, x, y, size, colorIndex, opacity = 1, invalid = false, { special = 0, target = false } = {}) {
    const inset = Math.max(1, Math.min(CONFIG.tileInset, size * 0.085));
    const px = x + inset;
    const py = y + inset;
    const tileSize = Math.max(1, size - 2 * inset);
    const radius = Math.max(2, size * 0.19);
    const colors = this.palette.pieces[colorIndex - 1] || this.palette.pieces[0];
    ctx.globalAlpha = opacity;
    ctx.fillStyle = invalid ? this.palette.invalid : colors.main;
    this.roundedPath(ctx, px, py, tileSize, tileSize, radius);
    ctx.fill();

    if (size >= 11) {
      if (!invalid) {
        // Forged 3D bevel: crisp top specular highlight + subtle bottom depth + inner jewel facet
        ctx.fillStyle = colors.shine;
        this.roundedPath(ctx, px + tileSize * 0.11, py + tileSize * 0.09,
          tileSize * 0.78, Math.max(2, tileSize * 0.14), tileSize * 0.06);
        ctx.fill();

        ctx.fillStyle = "rgba(8, 17, 42, 0.2)";
        this.roundedPath(ctx, px + tileSize * 0.08, py + tileSize * 0.77,
          tileSize * 0.84, Math.max(2, tileSize * 0.14), tileSize * 0.05);
        ctx.fill();

        ctx.strokeStyle = target ? "#ffe074" : "rgba(255, 255, 255, 0.24)";
        ctx.lineWidth = target ? Math.max(1.8, size * 0.07) : Math.max(0.8, size * 0.032);
        this.roundedPath(ctx, px + 0.5, py + 0.5, tileSize - 1, tileSize - 1, Math.max(1.5, radius - 0.5));
        ctx.stroke();

        if (target && size >= 16) {
          const mark = Math.max(3, tileSize * 0.22);
          ctx.strokeStyle = "#2b1b04";
          ctx.lineWidth = Math.max(1.4, size * 0.055);
          ctx.beginPath();
          ctx.moveTo(px + tileSize * 0.5 - mark, py + tileSize * 0.5);
          ctx.lineTo(px + tileSize * 0.5, py + tileSize * 0.5 - mark);
          ctx.lineTo(px + tileSize * 0.5 + mark, py + tileSize * 0.5);
          ctx.lineTo(px + tileSize * 0.5, py + tileSize * 0.5 + mark);
          ctx.closePath();
          ctx.fillStyle = "rgba(255, 232, 140, 0.85)";
          ctx.fill();
          ctx.stroke();
        }

        if (special > 0 && size >= 14) {
          this.drawSpecialEmblem(ctx, px + tileSize / 2, py + tileSize / 2, tileSize, special);
        }
      } else {
        ctx.strokeStyle = "rgba(255, 224, 232, 0.75)";
        ctx.lineWidth = Math.max(1, size * 0.045);
        this.roundedPath(ctx, px + 0.5, py + 0.5, tileSize - 1, tileSize - 1, Math.max(1.5, radius - 0.5));
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  }

  drawSpecialEmblem(ctx, cx, cy, tileSize, special) {
    const r = Math.max(4, tileSize * 0.31);
    ctx.save();
    if (special === CONFIG.specials.EMBER) {
      ctx.fillStyle = "#231214";
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ff8547";
      ctx.lineWidth = Math.max(1.3, tileSize * 0.055);
      ctx.stroke();
      ctx.fillStyle = "#ffd96b";
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.48, 0, Math.PI * 2);
      ctx.fill();
    } else if (special === CONFIG.specials.ANVIL) {
      ctx.fillStyle = "#221b38";
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffe07d";
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4 - Math.PI / 2;
        const rad = i % 2 === 0 ? r * 0.72 : r * 0.3;
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    } else if (special === CONFIG.specials.RUNE) {
      ctx.fillStyle = "#0e223d";
      this.roundedPath(ctx, cx - r * 1.05, cy - r * 0.78, r * 2.1, r * 1.56, r * 0.45);
      ctx.fill();
      ctx.strokeStyle = "#8ff3ff";
      ctx.lineWidth = Math.max(1.1, tileSize * 0.045);
      ctx.stroke();
      ctx.fillStyle = "#d9fbff";
      ctx.font = `900 ${Math.max(8, Math.round(tileSize * 0.33))}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("2x", cx, cy + 0.5);
    }
    ctx.restore();
  }

  ensureBoardCache() {
    const geo = this.geo;
    const ratio = Math.min(window.devicePixelRatio || 1, CONFIG.maxPixelRatio);
    const revision = this.game.boardRevision ?? 0;
    if (!this.boardCache || !this.boardCtx) return false;
    if (this.cachedRevision === revision &&
        this.cachedTheme === this.themeName &&
        this.cachedBoardSize === geo.boardSize &&
        this.cachedRatio === ratio) {
      return true;
    }

    const pad = 10;
    const cacheCssSize = geo.boardSize + pad * 2;
    this.boardCache.width = Math.max(1, Math.round(cacheCssSize * ratio));
    this.boardCache.height = Math.max(1, Math.round(cacheCssSize * ratio));
    const bctx = this.boardCtx;
    bctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    bctx.clearRect(0, 0, cacheCssSize, cacheCssSize);

    // Outer recessed forge chassis
    bctx.fillStyle = this.palette.board;
    this.roundedPath(bctx, 2, 2, geo.boardSize + 16, geo.boardSize + 16, 18);
    bctx.fill();
    bctx.strokeStyle = this.palette.border;
    bctx.lineWidth = 1.6;
    bctx.stroke();

    const cell = geo.cell;
    for (let row = 0; row < SIZE; row++) {
      for (let column = 0; column < SIZE; column++) {
        const px = pad + column * cell;
        const py = pad + row * cell;
        bctx.fillStyle = (column + row) % 2 ? this.palette.grid : this.palette.gridAlt;
        this.roundedPath(bctx, px + 1.5, py + 1.5, cell - 3, cell - 3, Math.max(2, cell * 0.14));
        bctx.fill();
        // Subtle recessed inner bevel at top of empty grid cell
        if (cell >= 18) {
          bctx.fillStyle = "rgba(5, 10, 24, 0.24)";
          this.roundedPath(bctx, px + 2.5, py + 2, cell - 5, Math.max(1.5, cell * 0.08), Math.max(1, cell * 0.06));
          bctx.fill();
        }
        const idx = row * SIZE + column;
        const id = this.game.board.cells[idx];
        if (id) {
          this.tile(bctx, px, py, cell, id, 1, false, {
            special: this.game.board.specials?.[idx] || 0,
            target: Boolean(this.game.board.targets?.[idx])
          });
        }
      }
    }

    this.cachedRevision = revision;
    this.cachedTheme = this.themeName;
    this.cachedBoardSize = geo.boardSize;
    this.cachedRatio = ratio;
    return true;
  }

  previewClears(piece, px, py) {
    let rowBits = 0;
    let colBits = 0;
    const cells = this.game.board.cells;
    for (let row = 0; row < SIZE; row++) {
      let full = true;
      for (let col = 0; col < SIZE; col++) {
        if (cells[row * SIZE + col]) continue;
        let covered = false;
        for (let k = 0; k < piece.points.length; k++) {
          if (px + piece.points[k][0] === col && py + piece.points[k][1] === row) {
            covered = true;
            break;
          }
        }
        if (!covered) { full = false; break; }
      }
      if (full) rowBits |= 1 << row;
    }
    for (let col = 0; col < SIZE; col++) {
      let full = true;
      for (let row = 0; row < SIZE; row++) {
        if (cells[row * SIZE + col]) continue;
        let covered = false;
        for (let k = 0; k < piece.points.length; k++) {
          if (px + piece.points[k][0] === col && py + piece.points[k][1] === row) {
            covered = true;
            break;
          }
        }
        if (!covered) { full = false; break; }
      }
      if (full) colBits |= 1 << col;
    }
    return { rowBits, colBits };
  }

  drawBoard(now) {
    const ctx = this.ctx;
    const geo = this.geo;
    const input = this.input;
    const x = geo.boardX;
    const y = geo.boardY;
    const cell = geo.cell;
    const size = geo.boardSize;

    if (this.ensureBoardCache()) {
      ctx.drawImage(this.boardCache, x - 10, y - 10, size + 20, size + 20);
    }

    if (this.game.feverMoves > 0) {
      ctx.strokeStyle = "#ffce7a";
      ctx.lineWidth = 2.6;
      ctx.globalAlpha = 0.65 + 0.22 * Math.sin(now * 0.006);
      this.roundedPath(ctx, x - 9, y - 9, size + 18, size + 18, 19);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (input && input.selected >= 0 && input.hovering && this.game.status === "playing") {
      const piece = this.game.pieces[input.selected];
      if (piece) {
        const valid = this.game.canPlace(piece, input.hoverX, input.hoverY);
        if (valid) {
          const preview = this.previewClears(piece, input.hoverX, input.hoverY);
          if (preview.rowBits || preview.colBits) {
            ctx.fillStyle = "rgba(115, 241, 197, 0.16)";
            ctx.strokeStyle = "rgba(255, 224, 134, 0.78)";
            ctx.lineWidth = 1.8;
            for (let r = 0; r < SIZE; r++) {
              if (preview.rowBits & (1 << r)) {
                this.roundedPath(ctx, x + 1, y + r * cell + 1, size - 2, cell - 2, Math.max(3, cell * 0.15));
                ctx.fill();
                ctx.stroke();
              }
            }
            for (let c = 0; c < SIZE; c++) {
              if (preview.colBits & (1 << c)) {
                this.roundedPath(ctx, x + c * cell + 1, y + 1, cell - 2, size - 2, Math.max(3, cell * 0.15));
                ctx.fill();
                ctx.stroke();
              }
            }
          }
        }
        for (let i = 0; i < piece.points.length; i++) {
          const xx = input.hoverX + piece.points[i][0];
          const yy = input.hoverY + piece.points[i][1];
          if (xx >= 0 && xx < SIZE && yy >= 0 && yy < SIZE) {
            const sp = piece.special?.index === i ? piece.special.type : 0;
            this.tile(ctx, x + xx * cell, y + yy * cell, cell, piece.color, valid ? 0.72 : 0.62, !valid, { special: sp });
          }
        }
      }
    }

    if (input?.hammerMode && input.hovering && this.game.status === "playing" &&
        input.hoverX >= 0 && input.hoverX < SIZE && input.hoverY >= 0 && input.hoverY < SIZE) {
      const px = x + input.hoverX * cell;
      const py = y + input.hoverY * cell;
      const occupied = Boolean(this.game.board.cells[input.hoverY * SIZE + input.hoverX]);
      ctx.fillStyle = occupied ? "rgba(255, 219, 128, 0.34)" : "rgba(255, 109, 138, 0.22)";
      this.roundedPath(ctx, px + 2, py + 2, cell - 4, cell - 4, Math.max(2, cell * 0.15));
      ctx.fill();
      ctx.strokeStyle = occupied ? "#ffe096" : "#ff8da4";
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }

    const duration = (now - this.flashStarted) / CONFIG.lineFlashDuration;
    if (duration >= 0 && duration < 1) {
      ctx.fillStyle = `rgba(191, 255, 223, ${(1 - duration) * 0.38})`;
      for (let row = 0; row < SIZE; row++) {
        if (this.flashRows & (1 << row)) ctx.fillRect(x, y + row * cell, size, cell);
      }
      for (let column = 0; column < SIZE; column++) {
        if (this.flashCols & (1 << column)) ctx.fillRect(x + column * cell, y, cell, size);
      }
    }
  }

  hasActiveEffects(now) {
    if (this.game.feverMoves > 0) return true;
    if (now - this.flashStarted < CONFIG.lineFlashDuration) return true;
    if (!this.reducedMotion) {
      if (now - this.placementAt < CONFIG.placementGlowDuration) return true;
      for (let i = 0; i < this.particles.length; i++) {
        if (now - this.particles[i].start < CONFIG.particleLifetime) return true;
      }
    }
    for (let i = 0; i < this.popups.length; i++) {
      if (now - this.popups[i].start < CONFIG.popupLifetime) return true;
    }
    return false;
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
        this.roundedPath(ctx, x + 1 - scale, y + 1 - scale,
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
          item.size * (1 - t * 0.5), item.size * (1 - t * 0.5));
      }
      ctx.globalAlpha = 1;
    }
    for (let i = 0; i < this.popups.length; i++) {
      const item = this.popups[i];
      t = (now - item.start) / CONFIG.popupLifetime;
      if (t < 0 || t >= 1) continue;
      ctx.globalAlpha = t > 0.65 ? (1 - t) / 0.35 : 1;
      ctx.font = `900 ${Math.min(19, Math.max(13, geo.cell * 0.47))}px system-ui, sans-serif`;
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
      ctx.fillStyle = active ? "rgba(38, 57, 89, 0.94)" : "rgba(23, 35, 65, 0.92)";
      this.roundedPath(ctx, x, y, geo.slotW, geo.trayH, 16);
      ctx.fill();
      ctx.strokeStyle = active ? this.palette.valid : this.palette.border;
      ctx.lineWidth = active ? 2 : 1.2;
      ctx.stroke();

      ctx.font = `800 ${Math.max(9.5, Math.min(11, geo.w * 0.027))}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = active ? "#b6ffe2" : "#9db0d4";
      ctx.fillText(piece ? `BLOCK ${i + 1}` : "PLACED", x + geo.slotW / 2, y + 17);

      if (!piece) {
        const cx = x + geo.slotW / 2;
        const cy = y + geo.trayH * 0.58;
        ctx.strokeStyle = "#5f759c";
        ctx.lineWidth = 2.6;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(cx - 8, cy);
        ctx.lineTo(cx - 2, cy + 6);
        ctx.lineTo(cx + 9, cy - 6);
        ctx.stroke();
        continue;
      }

      const previewTile = Math.max(7, Math.floor(Math.min(
        28, (geo.slotW - 17) / piece.w, (geo.trayH - 33) / piece.h
      )));
      const startX = x + (geo.slotW - piece.w * previewTile) / 2;
      const startY = y + 24 + Math.max(0, (geo.trayH - 32 - piece.h * previewTile) / 2);
      for (let j = 0; j < piece.points.length; j++) {
        const sp = piece.special?.index === j ? piece.special.type : 0;
        this.tile(ctx, startX + piece.points[j][0] * previewTile,
          startY + piece.points[j][1] * previewTile,
          previewTile, piece.color,
          input?.dragging && input.selected === i ? 0.52 : 1, false, { special: sp });
      }
    }
  }

  drawDraggingPiece() {
    const input = this.input;
    if (!input?.dragging || input.hovering || input.selected < 0 || this.game.status !== "playing") return;
    const piece = this.game.pieces[input.selected];
    if (!piece) return;
    const size = Math.min(this.geo.cell, 37);
    const pt = typeof input.dragPoint === "function" ? input.dragPoint() : { x: input.pointerX, y: input.pointerY };
    const x = pt.x - piece.w * size / 2;
    const y = pt.y - piece.h * size / 2;
    for (let i = 0; i < piece.points.length; i++) {
      const sp = piece.special?.index === i ? piece.special.type : 0;
      this.tile(this.ctx, x + piece.points[i][0] * size,
        y + piece.points[i][1] * size, size, piece.color, 0.88, false, { special: sp });
    }
  }

  render(now) {
    this.rafHandle = 0;
    if (!this.active || !this.canvas.isConnected || !this.ctx) return;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.geo.w, this.geo.h);
    if (this.geo.cell > 0) {
      this.drawBoard(now);
      this.drawTray();
      this.drawEffects(now);
      this.drawDraggingPiece();
    }
    if (this.input?.dragging || this.hasActiveEffects(now)) {
      this.rafHandle = requestAnimationFrame(this.render);
    }
  }
}
