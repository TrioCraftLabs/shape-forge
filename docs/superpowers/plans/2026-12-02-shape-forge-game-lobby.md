# Shape Forge Game Lobby Redesign Plan

**Goal:** Redesign the Shape Forge main menu into a polished Play Store arcade game lobby (inspired by the Bounce Bash layout): top utility/currency bar, centered logo + living forged block showcase flanked by left/right glossy icon-tile rails, and a bottom segmented mode pill (`ENDLESS | DAILY | TRIALS`) above a 3D beveled Play CTA.

**Constraints:**
- Preserve all existing element IDs (`#playButton`, `#dailyBlueprintButton`, `#blueprintsButton`, `#shopButton`, `#dailyButton`, `#settingsButton`, `#menuBest`, `#menuStars`, `#dailyBadge`, `#dailyBlueprintMeta`, `#blueprintsMeta`) and zero raw Unicode emojis.
- Fit cleanly without scrolling or overlap across `320×568`, `375×667`, `390×844`, and `412×924` viewports, keeping touch targets `>= 44–48px`.
- Respect `prefers-reduced-motion` and all 5 theme overrides (`classic`, `crystal`, `molten`, `cyber`, `obsidian`).
