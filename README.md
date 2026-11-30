# Biologic Army

**Biologic Army** is a 2.5D top-down biological crowd-clash & math-runner inspired by classic bridge math-runners, built with TypeScript, HTML5 Canvas 2D, and the native Web Audio API.

Steer an immune-cell swarm left and right across a receding biological vessel bridge, multiply your numbers through arithmetic gates, shatter mutagen bio-barrels, fire antibody volleys proportional to your unit count, and defeat escalating sector bosses across distinct anatomical scenarios.

---

## Quick Start

```bash
npm install
npm run dev
```

### Scripts

- `npm run dev` — Start the Vite development server
- `npm run typecheck` — Run strict TypeScript typechecking (`tsc --noEmit`)
- `npm test` — Run the Vitest suite (`tests/`)
- `npm run build` — Typecheck and build the production bundle into `docs/` (ready for GitHub Pages)

---

## Core Design & Gameplay

### Modes & Controls
- **Two Playable Modes** (selectable on the start menu):
  - **Bridge Run (`RUNNER`)**: The vascular channel scrolls beneath your squad while you steer left and right through gates, hazards, and incoming pathogen waves.
  - **Hold Position (`HOLD_LINE`)**: Your bridge position remains stationary while arithmetic gate trains, bio-barrels, and pathogen waves march down toward you.
- **One-Axis Steering (`InputManager`)**:
  - **Pointer / Touch**: Drag horizontally anywhere on the canvas (`touch-action: none`).
  - **Keyboard**: `A` / `D` or `ArrowLeft` / `ArrowRight` to steer, `M` to toggle audio mute, `Space` / `Enter` to start or restart.
  - Your swarm stays locked vertically at `SWARM_BASE_Y = 735` across both regular waves and boss encounters.

### Combat, Gates & Barrels
- **Proportional Ranged Shooting (`WeaponSystem`)**:
  - Your swarm automatically fires cyan-teal antibody bolts up-lane every `0.18s`.
  - Both projectile count (1 bolt per unit up to `28` bolts per volley) and total volley damage (`armyCount * BASE_CELL_DPS`, `0.24` DPS/cell) scale linearly with `armyCount`.
  - Struck pathogens, bio-barrels, and bosses flash bright white on impact.
- **Arithmetic Gates (`GateSystem`)**:
  - **Positive Gates**: Blue/cyan (`+N`) and golden (`×M`) gates grow your swarm (`Math.floor(armyCount + value)` / `Math.floor(armyCount * value)`).
  - **Trap Gates**: Crimson (`-N` and `÷N`) gates introduced in Sectors 3+ punish poor routing.
  - **Side-Lane Gate Trains & Split Choice Rows**: Choice rows vary their lane placements and order across runs, while side-lane gate trains leave the center combat lane open so gates only trigger when you steer into them.
- **Shootable Mutagen Bio-Barrels (`BIO_BARREL`) & Hazards (`ObstacleSystem`)**:
  - Reinforced bio-barrels guard high-value gate trains; shooting them open bursts them for bonus cells (`rewardCells`) and clears access to the golden gates behind them.
  - Cholesterol plaques (`CHOLESTEROL`) and patrolling `TOXIN_SPINNER` hazards drain cells on contact.
- **Pathogen Hordes & Sector Bosses (`EnemySystem`)**:
  - Center-lane pathogen vanguards and staggered marching regiments (`BLOCK`, `WEDGE`, `PINCER`, `PHALANX`) advance faster than the bridge scroll speed, overwhelming an idle/AFK starter squad unless you actively steer into positive gates.
  - At `SECTOR_LENGTH = 3200`, a **Sector Boss** enters `BOSS_ENCOUNTER`, patrolling laterally and telegraphing targeted pulse zones (`telegraphActive`) before detonating. Dodging outside the dashed warning ring avoids pulse damage while keeping up fire.
  - Reaching `armyCount <= 0` transitions immediately to `GAME_OVER` with zero carry-over meta-progression.

### 6 Biological Scenarios (`ScenarioCatalog`)
Each sector transitions into a distinct anatomical biome with its own palette, receding background anatomy, wall profile, barrel placement, and pathogen formation:
1. **Sector 1 — Arterial Highway** (`CAPILLARY`)
2. **Sector 2 — Bronchial Airway** (`CARTILAGE`)
3. **Sector 3 — Lymphatic Duct** (`LYMPH`)
4. **Sector 4 — Gastric Acid Tract** (`ACID`)
5. **Sector 5 — Neural Synapse** (`SYNAPSE`)
6. **Sector 6+ — Bone Marrow Core** (`MARROW`)

Before committing each sector, `MathValidator` runs a deterministic optimal-path viability check to verify projected arrival strength meets `REQUIRED_BOSS_RATIO * boss.hp` (`1.15x`), boosting gate values or trimming excess hazard density if needed.

---

## Project Structure

```text
BiologicArmy/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── src/
│   ├── main.ts
│   ├── style.css
│   ├── types/
│   │   └── game.ts
│   ├── core/
│   │   ├── GameEngine.ts
│   │   ├── InputManager.ts
│   │   └── MathValidator.ts
│   ├── graphics/
│   │   ├── ComicAssetBaker.ts
│   │   ├── HalftonePattern.ts
│   │   └── ComicRenderer.ts
│   ├── simulation/
│   │   ├── SwarmSystem.ts
│   │   ├── GateSystem.ts
│   │   ├── ObstacleSystem.ts
│   │   ├── EnemySystem.ts
│   │   ├── WeaponSystem.ts
│   │   ├── ScenarioCatalog.ts
│   │   └── LevelDirector.ts
│   ├── audio/
│   │   └── SynthAudio.ts
│   └── ui/
│       └── HudOverlay.ts
└── tests/
    ├── AntiAfkGameplay.test.ts
    ├── EnemySystem.test.ts
    ├── GateSystem.test.ts
    ├── LevelDirector.test.ts
    ├── MathValidator.test.ts
    ├── SwarmSystem.test.ts
    └── WeaponSystem.test.ts
```

---

## Technical Highlights
- **Fixed-Timestep Loop**: `GameEngine` runs a `requestAnimationFrame` accumulator at `FIXED_DT = 1 / 60` with `MAX_FRAME_DT = 0.05`, hit-stop accents, and trauma-based screen shake.
- **Swarm Simulation (`SwarmSystem`)**: `armyCount` (starting at `5`) is authoritative; up to `MAX_VISIBLE_CELLS = 240` cells are rendered in a Fermat-spiral cluster with neighbor separation, squash & stretch, vascular wall clamping/constriction drain, and high-count density halo scaling.
- **Comic 2.5D Canvas Rendering (`ComicAssetBaker`, `HalftonePattern`, `ComicRenderer`)**: Pre-bakes inked sprites with Ben-Day halftone shading onto offscreen canvases and projects the 3-lane vascular bridge (`540x960`, 9:16 portrait framing, DPR-scaled) with muzzle flashes, white impact flashes, ink particles, and comic popups (`POP!`, `SPLIT!`, `CRUNCH!`, `ZAP!`, `BURST!`).
- **Procedural Web Audio (`SynthAudio`)**: Zero-asset Web Audio synthesizer for `+`/`×` gate chimes, shot impacts, hazard/enemy bursts, boss telegraphs/pulses, sector clears, and game-over sweeps.
