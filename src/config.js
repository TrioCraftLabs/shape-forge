"use strict";

const CLASSIC_COLORS = Object.freeze({
  grid: "#202d4c", gridAlt: "#263452", board: "#101a32",
  border: "#435476", text: "#b5c3df", valid: "#78ffcd", invalid: "#ff8498",
  pieces: [
    { main: "#75e7c1", shine: "#b0ffdf" },
    { main: "#ffd174", shine: "#ffebae" },
    { main: "#ab97fc", shine: "#d5caff" },
    { main: "#ff88a9", shine: "#ffc4d7" },
    { main: "#72c7fa", shine: "#b7e8ff" },
    { main: "#f8a36e", shine: "#ffcf9e" }
  ]
});

const CRYSTAL_COLORS = Object.freeze({
  grid: "#203c59", gridAlt: "#254663", board: "#10243b",
  border: "#7ed7e9", text: "#d1efff", valid: "#a2fff0", invalid: "#ff97b2",
  pieces: [
    { main: "#75eff0", shine: "#d3ffff" },
    { main: "#a6c9ff", shine: "#e1edff" },
    { main: "#c3b7ff", shine: "#eeeaff" },
    { main: "#f3a7e5", shine: "#ffdbf8" },
    { main: "#74c2ff", shine: "#d8f0ff" },
    { main: "#a5e7df", shine: "#e7fffb" }
  ]
});

const MOLTEN_COLORS = Object.freeze({
  grid: "#351d1a", gridAlt: "#3f2420", board: "#1e0e0d",
  border: "#c46542", text: "#ffd7c2", valid: "#ffbe6b", invalid: "#ff5c77",
  pieces: [
    { main: "#ff7e47", shine: "#ffd2a8" },
    { main: "#ffb84d", shine: "#fff0b5" },
    { main: "#f2576b", shine: "#ffb3be" },
    { main: "#d982ff", shine: "#f2d1ff" },
    { main: "#ff9966", shine: "#ffe0cc" },
    { main: "#6ee0c8", shine: "#c4fff1" }
  ]
});

const CYBER_COLORS = Object.freeze({
  grid: "#181d42", gridAlt: "#1e2450", board: "#0b0f26",
  border: "#5d5cff", text: "#cfe5ff", valid: "#47ffd9", invalid: "#ff4f9a",
  pieces: [
    { main: "#3cf2ff", shine: "#bdffff" },
    { main: "#ff56c8", shine: "#ffc4ee" },
    { main: "#8b6eff", shine: "#d8ccff" },
    { main: "#52ffa8", shine: "#c7ffe2" },
    { main: "#ffd84d", shine: "#fff4b8" },
    { main: "#ff7b54", shine: "#ffd0c2" }
  ]
});

const OBSIDIAN_COLORS = Object.freeze({
  grid: "#1c1f24", gridAlt: "#23272e", board: "#0d0f13",
  border: "#bfa054", text: "#f2e3bc", valid: "#ffe082", invalid: "#ff7b8a",
  pieces: [
    { main: "#e6be5a", shine: "#fff1be" },
    { main: "#5ad4a4", shine: "#bff7df" },
    { main: "#d97b54", shine: "#ffcab3" },
    { main: "#7aa8e8", shine: "#cce2ff" },
    { main: "#c78ce8", shine: "#edd4ff" },
    { main: "#c4ccd9", shine: "#f2f6fc" }
  ]
});

// All tweakable gameplay, scoring and appearance values are here.
export const CONFIG = Object.freeze({
      gridSize: 8,
      audio: Object.freeze({ musicVolume: 0.21 }),
      piecesPerSet: 3,
      scorePerCell: 10,
      scorePerLine: 120,
      comboBonus: 30,
      blastBonusPerCell: 25,
      lineFlashDuration: 340,
      // Forge Fever charges only outside Fever, then doubles the NEXT 3 placements.
      feverChargePerLine: 20,
      feverThreshold: 100,
      feverPlacements: 3,
      feverMultiplier: 2,
      placementGlowDuration: 270,
      particleLifetime: 540,
      popupLifetime: 800,
      specials: Object.freeze({ NONE: 0, EMBER: 1, ANVIL: 2, RUNE: 3 }),
      specialMeta: Object.freeze({
        1: { id: "ember", name: "Ember Bomb", color: "#ff7c4d", badge: "B" },
        2: { id: "anvil", name: "Star Anvil", color: "#ffd86b", badge: "+" },
        3: { id: "rune", name: "Rune 2x", color: "#9ce8ff", badge: "2x" }
      }),
      // Three per-run mini-missions; each completion earns one persistent Forge Star.
      miniMissions: [
        { id: "builder", title: "Block Builder", detail: "Place 8 shapes", metric: "blocksPlaced", target: 8 },
        { id: "lines", title: "Line Smith", detail: "Clear 4 lines", metric: "linesCleared", target: 4 },
        { id: "score", title: "Score Seeker", detail: "Earn 900 points", metric: "score", target: 900 }
      ],
      // Offline Forge Shop: costs in the Forge Stars earned from mini-missions.
      shop: Object.freeze({
        hammerCost: 5,
        shuffleCost: 8,
        crystalCost: 30,
        moltenCost: 45,
        cyberCost: 60,
        obsidianCost: 80
      }),
      themes: Object.freeze({
        classic: Object.freeze({ id: "classic", name: "Classic Forge", cost: 0, palette: CLASSIC_COLORS }),
        crystal: Object.freeze({ id: "crystal", name: "Crystal Theme", cost: 30, palette: CRYSTAL_COLORS }),
        molten: Object.freeze({ id: "molten", name: "Molten Core", cost: 45, palette: MOLTEN_COLORS }),
        cyber: Object.freeze({ id: "cyber", name: "Neon Forge", cost: 60, palette: CYBER_COLORS }),
        obsidian: Object.freeze({ id: "obsidian", name: "Gilded Obsidian", cost: 80, palette: OBSIDIAN_COLORS })
      }),
      crystalColors: CRYSTAL_COLORS,
      tileInset: 2,
      gapBelowBoard: 15,
      maxPixelRatio: 2,
      colors: CLASSIC_COLORS,
      shapes: [
        [[0,0]],
        [[0,0],[1,0]],
        [[0,0],[0,1]],
        [[0,0],[1,0],[2,0]],
        [[0,0],[0,1],[0,2]],
        [[0,0],[1,0],[0,1]],
        [[0,0],[0,1],[1,1]],
        [[0,0],[1,0],[0,1],[1,1]],
        [[0,0],[1,0],[2,0],[3,0]],
        [[0,0],[0,1],[0,2],[0,3]],
        [[0,0],[1,0],[2,0],[1,1]],
        [[0,0],[1,0],[1,1],[2,1]],
        [[0,1],[1,1],[1,0],[2,0]],
        [[0,0],[0,1],[0,2],[1,2]],
        [[0,0],[1,0],[2,0],[2,1]],
        [[0,0],[1,0],[2,0],[3,0],[4,0]],
        [[0,0],[0,1],[0,2],[0,3],[0,4]],
        [[1,0],[0,1],[1,1],[2,1],[1,2]],
        [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]]
      ]
    });
