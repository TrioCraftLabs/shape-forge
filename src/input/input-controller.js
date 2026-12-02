"use strict";

import { CONFIG } from "../config.js";

const SIZE = CONFIG.gridSize;

// Touch-first controls with multi-touch guard, touch lift offset, and mouse/keyboard fallbacks.
export class InputController {
  constructor(canvas, game, renderer, ui, feedback, actions) {
    this.canvas = canvas;
    this.game = game;
    this.renderer = renderer;
    this.ui = ui;
    this.feedback = feedback;
    this.actions = actions;
    this.selected = -1;
    this.dragging = false;
    this.dragPointerId = null;
    this.pointerType = "mouse";
    this.pointerX = 0;
    this.pointerY = 0;
    this.hovering = false;
    this.hoverX = 0;
    this.hoverY = 0;
    this.keyMode = false;
    this.hammerMode = false;

    canvas.addEventListener("pointerdown", (event) => this.onPointerDown(event), { passive: false });
    canvas.addEventListener("pointermove", (event) => this.onPointerMove(event), { passive: true });
    canvas.addEventListener("pointerup", (event) => this.finishDrag(event));
    canvas.addEventListener("pointercancel", (event) => this.onPointerCancel(event));
    canvas.addEventListener("pointerleave", () => {
      if (!this.dragging && !this.keyMode) {
        this.hovering = false;
        this.renderer.scheduleFrame?.();
      }
    });
    window.addEventListener("keydown", (event) => this.onKeyDown(event));
  }

  reset() {
    this.selected = -1;
    this.dragging = false;
    this.dragPointerId = null;
    this.pointerType = "mouse";
    this.hovering = false;
    this.keyMode = false;
    this.hammerMode = false;
    this.renderer.scheduleFrame?.();
  }

  setHammerMode(active) {
    this.cancelDrag();
    this.selected = -1;
    this.keyMode = false;
    this.hammerMode = Boolean(active);
    this.hovering = this.hammerMode;
    this.hoverX = 3;
    this.hoverY = 3;
    this.ui.setHammerMode(this.hammerMode);
    this.renderer.scheduleFrame?.();
  }

  tryHammer(x, y) {
    if (this.game.useHammer(x, y)) {
      this.setHammerMode(false);
    } else {
      this.ui.notify("Tap a filled block to use Hammer");
    }
  }

  cancelDrag() {
    this.dragging = false;
    this.dragPointerId = null;
    this.hovering = false;
    this.renderer.scheduleFrame?.();
  }

  coords(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointerX = event.clientX - rect.left;
    this.pointerY = event.clientY - rect.top;
  }

  dragLiftY(rawY = this.pointerY) {
    if (!this.dragging || this.pointerType !== "touch") return 0;
    const geo = this.renderer.geo;
    if (rawY >= geo.trayY) return 0;
    const maxLift = Math.round(Math.min(38, Math.max(18, geo.cell * 0.85)));
    return Math.min(maxLift, Math.max(0, (geo.trayY - rawY) * 0.65));
  }

  dragPoint() {
    return { x: this.pointerX, y: this.pointerY - this.dragLiftY(this.pointerY) };
  }

  insideBoard(x, y) {
    const geo = this.renderer.geo;
    return x >= geo.boardX && y >= geo.boardY &&
      x < geo.boardX + geo.boardSize && y < geo.boardY + geo.boardSize;
  }

  trayIndex(x, y) {
    const geo = this.renderer.geo;
    if (y < geo.trayY || y > geo.trayY + geo.trayH) return -1;
    for (let i = 0; i < CONFIG.piecesPerSet; i++) {
      const left = geo.trayX + i * (geo.slotW + geo.slotGap);
      if (x >= left && x <= left + geo.slotW) return i;
    }
    return -1;
  }

  updateHover(x, y) {
    const geo = this.renderer.geo;
    const piece = this.selected >= 0 ? this.game.pieces[this.selected] : null;
    if (!piece) {
      this.hovering = false;
      return;
    }
    const topGrace = this.dragging && this.pointerType === "touch" ? geo.cell * 0.35 : 0;
    const inX = x >= geo.boardX && x < geo.boardX + geo.boardSize;
    const inY = y >= geo.boardY - topGrace && y < geo.boardY + geo.boardSize;
    if (!inX || !inY) {
      this.hovering = false;
      return;
    }
    const candidateX = Math.round((x - geo.boardX) / geo.cell - piece.w / 2);
    const candidateY = Math.round((y - geo.boardY) / geo.cell - piece.h / 2);
    if (y < geo.boardY && candidateY !== 0) {
      this.hovering = false;
      return;
    }
    this.hoverX = candidateX;
    this.hoverY = candidateY;
    this.hovering = true;
    this.keyMode = false;
  }

  attemptPlacement() {
    if (!this.hovering || this.selected < 0) return;
    if (this.game.place(this.selected, this.hoverX, this.hoverY)) {
      this.selected = -1;
      this.hovering = false;
      this.keyMode = false;
    }
    this.renderer.scheduleFrame?.();
  }

  onPointerDown(event) {
    if (this.game.status !== "playing") return;
    event.preventDefault();
    if (this.dragging && event.pointerId !== this.dragPointerId) return;
    this.feedback.unlockAudio();
    this.coords(event);
    this.pointerType = event.pointerType || "mouse";
    if (this.hammerMode) {
      if (this.insideBoard(this.pointerX, this.pointerY)) {
        const geo = this.renderer.geo;
        const x = Math.floor((this.pointerX - geo.boardX) / geo.cell);
        const y = Math.floor((this.pointerY - geo.boardY) / geo.cell);
        this.tryHammer(x, y);
      }
      return;
    }
    const index = this.trayIndex(this.pointerX, this.pointerY);
    if (index >= 0 && this.game.pieces[index]) {
      this.selected = index;
      this.dragging = true;
      this.dragPointerId = event.pointerId;
      this.hovering = false;
      this.keyMode = false;
      try { this.canvas.setPointerCapture(event.pointerId); } catch (_) { /* Optional. */ }
      this.feedback.tone("place");
      this.renderer.scheduleFrame?.();
    } else if (this.selected >= 0 && this.insideBoard(this.pointerX, this.pointerY)) {
      this.updateHover(this.pointerX, this.pointerY);
      this.attemptPlacement();
    }
  }

  onPointerMove(event) {
    if (this.game.status !== "playing") return;
    if (this.hammerMode) {
      this.coords(event);
      if (this.insideBoard(this.pointerX, this.pointerY)) {
        const geo = this.renderer.geo;
        this.hoverX = Math.floor((this.pointerX - geo.boardX) / geo.cell);
        this.hoverY = Math.floor((this.pointerY - geo.boardY) / geo.cell);
        this.hovering = true;
      } else {
        this.hovering = false;
      }
      this.renderer.scheduleFrame?.();
      return;
    }
    if (this.selected < 0) return;
    if (this.dragging && this.dragPointerId !== event.pointerId) return;
    this.coords(event);
    const pt = this.dragPoint();
    this.updateHover(pt.x, pt.y);
    this.renderer.scheduleFrame?.();
  }

  finishDrag(event) {
    if (!this.dragging || this.dragPointerId !== event.pointerId) return;
    this.coords(event);
    const pt = this.dragPoint();
    this.updateHover(pt.x, pt.y);
    this.dragging = false;
    this.dragPointerId = null;
    if (this.hovering) this.attemptPlacement();
    try { this.canvas.releasePointerCapture(event.pointerId); } catch (_) { /* Optional. */ }
    this.renderer.scheduleFrame?.();
  }

  onPointerCancel(event) {
    if (this.dragPointerId !== event.pointerId) return;
    this.cancelDrag();
  }

  onKeyDown(event) {
    if (this.ui.screen !== "game" || this.ui.privacyOpen || this.ui.dailyOpen || this.ui.blueprintsOpen) return;
    const key = event.key;
    if (this.game.status === "playing" && key.toLowerCase() === "h") {
      event.preventDefault();
      this.actions.hammer();
      return;
    }
    if (key === "Escape" && this.hammerMode && this.game.status === "playing") {
      event.preventDefault();
      this.setHammerMode(false);
      return;
    }
    if (this.hammerMode && this.game.status === "playing") {
      const steps = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (steps[key]) {
        event.preventDefault();
        this.hoverX = Math.max(0, Math.min(SIZE - 1, this.hoverX + steps[key][0]));
        this.hoverY = Math.max(0, Math.min(SIZE - 1, this.hoverY + steps[key][1]));
        this.hovering = true;
        this.renderer.scheduleFrame?.();
        return;
      }
      if (key === "Enter" || key === " ") {
        event.preventDefault();
        this.tryHammer(this.hoverX, this.hoverY);
        return;
      }
    }
    if (key === "Escape" || key.toLowerCase() === "p") {
      if (this.game.status === "playing") {
        event.preventDefault();
        this.actions.pause();
      } else if (this.game.status === "paused") {
        event.preventDefault();
        if (this.ui.missionsOpen) this.actions.closeMissions();
        else this.actions.resume();
      }
      return;
    }
    if (this.game.status !== "playing") return;
    const digit = Number(key);
    if (key.length === 1 && digit >= 1 && digit <= CONFIG.piecesPerSet) {
      event.preventDefault();
      if (!this.game.pieces[digit - 1]) return;
      this.selected = digit - 1;
      this.dragging = false;
      this.hovering = true;
      this.keyMode = true;
      this.hoverX = Math.max(0, Math.min(SIZE - this.game.pieces[this.selected].w, 3));
      this.hoverY = Math.max(0, Math.min(SIZE - this.game.pieces[this.selected].h, 3));
      this.renderer.scheduleFrame?.();
      return;
    }
    if (this.selected < 0) return;
    const piece = this.game.pieces[this.selected];
    if (!piece) return;
    let dx = 0;
    let dy = 0;
    if (key === "ArrowLeft") dx = -1;
    else if (key === "ArrowRight") dx = 1;
    else if (key === "ArrowUp") dy = -1;
    else if (key === "ArrowDown") dy = 1;
    else if (key === "Enter" || key === " ") {
      event.preventDefault();
      if (!this.hovering) {
        this.hovering = true;
        this.hoverX = Math.max(0, Math.min(SIZE - piece.w, 3));
        this.hoverY = Math.max(0, Math.min(SIZE - piece.h, 3));
      }
      this.attemptPlacement();
      return;
    } else return;
    event.preventDefault();
    if (!this.hovering) {
      this.hoverX = 3;
      this.hoverY = 3;
      this.hovering = true;
    }
    this.hoverX = Math.max(0, Math.min(SIZE - piece.w, this.hoverX + dx));
    this.hoverY = Math.max(0, Math.min(SIZE - piece.h, this.hoverY + dy));
    this.keyMode = true;
    this.renderer.scheduleFrame?.();
  }
}
