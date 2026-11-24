"use strict";

// All tweakable gameplay, scoring and appearance values are here.
export const CONFIG = Object.freeze({
      gridSize: 8,
      audio: Object.freeze({ musicVolume: 0.21 }),
      piecesPerSet: 3,
      scorePerCell: 10,
      scorePerLine: 120,
      comboBonus: 30,
      lineFlashDuration: 340,
      // Forge Fever charges only outside Fever, then doubles the NEXT 3 placements.
      feverChargePerLine: 20,
      feverThreshold: 100,
      feverPlacements: 3,
      feverMultiplier: 2,
      placementGlowDuration: 270,
      particleLifetime: 540,
      popupLifetime: 800,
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
        crystalCost: 30
      }),
      crystalColors: {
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
      },
      tileInset: 2,
      gapBelowBoard: 15,
      maxPixelRatio: 2,
      colors: {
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
      },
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
