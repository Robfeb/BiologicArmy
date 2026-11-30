import { MathValidator } from '../core/MathValidator.ts';
import {
  BossEntity,
  EnemyGroup,
  GAME_CONFIG,
  GateOption,
  GateRow,
  Hazard,
  SectorPlan,
  VascularSegment,
  WallNode
} from '../types/game.ts';
import { getScenarioForSector } from './ScenarioCatalog.ts';

interface ResolvedTrain {
  startDist: number;
  count: number;
  barrelSide: 'LEFT' | 'RIGHT' | 'BOTH';
}

interface ScenarioLayout {
  wallFreq: number;
  wallSway: number;
  trains: Array<{ ratio: number; count: number; barrelSide: 'LEFT' | 'RIGHT' | 'BOTH' }>;
  hordeStyle: 'BLOCK' | 'WEDGE' | 'PINCER' | 'PHALANX';
}

const SCENARIO_LAYOUTS: readonly ScenarioLayout[] = [
  {
    wallFreq: 0.0042,
    wallSway: 18,
    trains: [
      { ratio: 0.27, count: 4, barrelSide: 'RIGHT' },
      { ratio: 0.66, count: 4, barrelSide: 'RIGHT' }
    ],
    hordeStyle: 'BLOCK'
  },
  {
    wallFreq: 0.0072,
    wallSway: 24,
    trains: [
      { ratio: 0.25, count: 4, barrelSide: 'LEFT' },
      { ratio: 0.64, count: 4, barrelSide: 'RIGHT' }
    ],
    hordeStyle: 'WEDGE'
  },
  {
    wallFreq: 0.0052,
    wallSway: 42,
    trains: [
      { ratio: 0.28, count: 4, barrelSide: 'LEFT' },
      { ratio: 0.68, count: 4, barrelSide: 'LEFT' }
    ],
    hordeStyle: 'PINCER'
  },
  {
    wallFreq: 0.0048,
    wallSway: 30,
    trains: [
      { ratio: 0.26, count: 4, barrelSide: 'RIGHT' },
      { ratio: 0.63, count: 4, barrelSide: 'BOTH' }
    ],
    hordeStyle: 'PHALANX'
  },
  {
    wallFreq: 0.0068,
    wallSway: 46,
    trains: [
      { ratio: 0.23, count: 3, barrelSide: 'LEFT' },
      { ratio: 0.48, count: 3, barrelSide: 'RIGHT' },
      { ratio: 0.73, count: 3, barrelSide: 'LEFT' }
    ],
    hordeStyle: 'PINCER'
  },
  {
    wallFreq: 0.006,
    wallSway: 38,
    trains: [
      { ratio: 0.26, count: 4, barrelSide: 'BOTH' },
      { ratio: 0.65, count: 4, barrelSide: 'BOTH' }
    ],
    hordeStyle: 'PHALANX'
  }
];

const BOSS_NAMES = [
  'Macro-Blight',
  'Lipid Kraken',
  'Toxin Hydra',
  'Septic Goliath',
  'Plaque Behemoth',
  'Viro-Sovereign'
];

export class LevelDirector {
  private readonly validator = new MathValidator();
  private readonly baseSeed: number;

  constructor(seed: number = Date.now()) {
    this.baseSeed = seed >>> 0;
  }

  private createRng(sector: number): () => number {
    let s = (this.baseSeed ^ (sector * 2654435761)) >>> 0;
    if (s === 0) s = 0x9e3779b9;
    return () => {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      return (s >>> 0) / 4294967296;
    };
  }

  generateSector(sector: number, entryArmyCount: number): SectorPlan {
    const rng = this.createRng(sector);
    const scenario = getScenarioForSector(sector);
    const layout = SCENARIO_LAYOUTS[(Math.max(1, sector) - 1) % SCENARIO_LAYOUTS.length]!;
    const length = GAME_CONFIG.SECTOR_LENGTH;
    const scrollSpeed = Math.min(355, GAME_CONFIG.BASE_SCROLL_SPEED + (sector - 1) * 18);

    const wallSamples = this.buildWallSamples(sector, length, layout, rng);
    const resolvedTrains = this.resolveTrains(length, layout, rng);
    const gates = this.buildGates(sector, length, resolvedTrains, wallSamples, rng);
    const hazards = this.buildHazards(sector, length, resolvedTrains, wallSamples, rng);
    const enemies = this.buildEnemies(sector, length, entryArmyCount, layout, wallSamples, rng);
    const boss = this.buildBoss(sector, entryArmyCount);

    const plan: SectorPlan = {
      sector,
      scenario,
      scrollSpeed,
      length,
      wallSamples,
      gates,
      hazards,
      enemies,
      boss
    };

    this.ensureMathematicalViability(plan, entryArmyCount);
    return plan;
  }

  private ensureMathematicalViability(plan: SectorPlan, entryArmyCount: number): void {
    let attempts = 0;
    let result = this.validator.validateSector(plan, entryArmyCount);

    while (!result.valid && attempts < 14) {
      attempts++;

      // First boost positive gate rewards across the sector
      for (let i = 0; i < plan.gates.length; i++) {
        const row = plan.gates[i]!;
        let bestOpt = row.options[0]!;
        let bestScore = MathValidator.evaluateGateOption(100, bestOpt);
        for (const opt of row.options) {
          const score = MathValidator.evaluateGateOption(100, opt);
          if (score > bestScore) {
            bestScore = score;
            bestOpt = opt;
          }
        }

        if (bestOpt.op === '+') {
          bestOpt.value = Math.ceil(bestOpt.value * 1.28 + 6);
        } else if (bestOpt.op === '×' && attempts % 3 === 0 && bestOpt.value < 4) {
          bestOpt.value += 1;
        } else {
          // Also boost secondary positive additive options so all paths feel meaningful
          for (const opt of row.options) {
            if (opt.op === '+') {
              opt.value = Math.ceil(opt.value * 1.2 + 5);
            }
          }
        }
      }

      // If still short after boosting gates, trim excessive hazard density / enemy DPS
      if (attempts >= 5 && plan.hazards.length > 2) {
        plan.hazards.pop();
      }
      if (attempts >= 8 && plan.enemies.length > 2) {
        plan.enemies.pop();
      }

      result = this.validator.validateSector(plan, entryArmyCount);
    }

    // Final safety clamp if extreme entry count still creates a tiny gap
    if (!result.valid && result.projectedArmyCount > 10) {
      plan.boss.hp = Math.max(60, Math.floor(result.projectedArmyCount / GAME_CONFIG.REQUIRED_BOSS_RATIO));
    }
  }

  private buildWallSamples(
    sector: number,
    length: number,
    layout: ScenarioLayout,
    rng: () => number
  ): WallNode[] {
    const nodes: WallNode[] = [];
    const step = 200;
    const totalDist = length + 1200;
    const maxConstriction =
      sector <= 2 ? 0.22 : sector <= 5 ? 0.36 : 0.44;

    for (let d = -300; d <= totalDist; d += step) {
      // Keep start (d <= 250) and boss arena (d >= length - 200) comfortably wide
      if (d <= 250 || d >= length - 220) {
        nodes.push({
          distance: d,
          leftX: GAME_CONFIG.BASE_WALL_MARGIN,
          rightX: GAME_CONFIG.LOGICAL_WIDTH - GAME_CONFIG.BASE_WALL_MARGIN,
          constrictionFactor: 0
        });
        continue;
      }

      const wave = Math.sin(d * layout.wallFreq + sector * 1.1) * 0.5 + 0.5;
      const pinch = Math.max(0, (wave - 0.35) / 0.65) * maxConstriction;
      const swayWave = Math.sin(d * 0.0028 + sector) * layout.wallSway * 0.5;
      const asymmetry = swayWave + (rng() - 0.5) * layout.wallSway * 0.5;

      const baseMargin = GAME_CONFIG.BASE_WALL_MARGIN;
      const squeezePixels = pinch * 135;

      let leftX = baseMargin + squeezePixels + asymmetry;
      let rightX = GAME_CONFIG.LOGICAL_WIDTH - baseMargin - squeezePixels + asymmetry;

      // Guarantee minimum navigable width
      const minWidth = sector <= 2 ? 255 : 195;
      if (rightX - leftX < minWidth) {
        const mid = (leftX + rightX) * 0.5;
        leftX = mid - minWidth * 0.5;
        rightX = mid + minWidth * 0.5;
      }

      leftX = Math.max(28, Math.min(GAME_CONFIG.LOGICAL_WIDTH * 0.42, leftX));
      rightX = Math.min(GAME_CONFIG.LOGICAL_WIDTH - 28, Math.max(GAME_CONFIG.LOGICAL_WIDTH * 0.58, rightX));

      nodes.push({
        distance: d,
        leftX,
        rightX,
        constrictionFactor: pinch
      });
    }

    return nodes;
  }

  static sampleBoundsAtDistance(wallSamples: WallNode[], worldDist: number): {
    leftX: number;
    rightX: number;
    constrictionFactor: number;
  } {
    if (wallSamples.length === 0) {
      return {
        leftX: GAME_CONFIG.BASE_WALL_MARGIN,
        rightX: GAME_CONFIG.LOGICAL_WIDTH - GAME_CONFIG.BASE_WALL_MARGIN,
        constrictionFactor: 0
      };
    }

    const first = wallSamples[0]!;
    if (worldDist <= first.distance) {
      return {
        leftX: first.leftX,
        rightX: first.rightX,
        constrictionFactor: first.constrictionFactor
      };
    }

    const last = wallSamples[wallSamples.length - 1]!;
    if (worldDist >= last.distance) {
      return {
        leftX: last.leftX,
        rightX: last.rightX,
        constrictionFactor: last.constrictionFactor
      };
    }

    for (let i = 0; i < wallSamples.length - 1; i++) {
      const a = wallSamples[i]!;
      const b = wallSamples[i + 1]!;
      if (worldDist >= a.distance && worldDist <= b.distance) {
        const span = Math.max(0.0001, b.distance - a.distance);
        const t = (worldDist - a.distance) / span;
        // Smooth cosine interpolation for organic curved vessel walls
        const smooth = (1 - Math.cos(t * Math.PI)) * 0.5;
        return {
          leftX: a.leftX + (b.leftX - a.leftX) * smooth,
          rightX: a.rightX + (b.rightX - a.rightX) * smooth,
          constrictionFactor: a.constrictionFactor + (b.constrictionFactor - a.constrictionFactor) * smooth
        };
      }
    }

    return {
      leftX: last.leftX,
      rightX: last.rightX,
      constrictionFactor: last.constrictionFactor
    };
  }

  static createVascularSegment(wallSamples: WallNode[], sectorProgress: number): VascularSegment {
    return {
      yStart: -40,
      yEnd: GAME_CONFIG.LOGICAL_HEIGHT + 40,
      leftWallX: (y: number) => {
        const worldDist = sectorProgress + (GAME_CONFIG.SWARM_BASE_Y - y);
        return LevelDirector.sampleBoundsAtDistance(wallSamples, worldDist).leftX;
      },
      rightWallX: (y: number) => {
        const worldDist = sectorProgress + (GAME_CONFIG.SWARM_BASE_Y - y);
        return LevelDirector.sampleBoundsAtDistance(wallSamples, worldDist).rightX;
      },
      constrictionFactor: LevelDirector.sampleBoundsAtDistance(wallSamples, sectorProgress).constrictionFactor
    };
  }

  private resolveTrains(
    length: number,
    layout: ScenarioLayout,
    rng: () => number
  ): ResolvedTrain[] {
    return layout.trains.map((win) => {
      const jitter = Math.round((rng() - 0.5) * 70);
      const startDist = Math.round(length * win.ratio) + jitter;
      const barrelSide: ResolvedTrain['barrelSide'] =
        win.barrelSide === 'BOTH' ? 'BOTH' : rng() > 0.5 ? 'LEFT' : 'RIGHT';
      return {
        startDist,
        count: win.count,
        barrelSide
      };
    });
  }

  private buildGates(
    sector: number,
    length: number,
    trains: ResolvedTrain[],
    wallSamples: WallNode[],
    rng: () => number
  ): GateRow[] {
    const rows: GateRow[] = [];
    const addBase = 10 + (sector - 1) * 14;

    // 1. Opening, mid & finale choice gates with randomized positions & option ordering
    const fullChoiceRatios =
      sector <= 2 ? [0.13, 0.56, 0.88] : [0.125, 0.54, 0.87];

    fullChoiceRatios.forEach((ratio, idx) => {
      const distJitter = Math.round((rng() - 0.5) * 55);
      const dist = Math.round(length * ratio) + distJitter;
      const bounds = LevelDirector.sampleBoundsAtDistance(wallSamples, dist);
      const minX = bounds.leftX + 10;
      const maxX = bounds.rightX - 10;
      const availWidth = maxX - minX;

      const options: GateOption[] = [];

      if (sector <= 2) {
        // Vary horizontal placement across 3 split patterns while keeping AFK center (270) unrewarded
        const pattern = Math.floor(rng() * 3);
        const w0 = Math.round(availWidth * (0.28 + rng() * 0.08));
        const w1 = Math.round(availWidth * (0.28 + rng() * 0.08));
        const centerX = (bounds.leftX + bounds.rightX) * 0.5;

        let x0: number;
        let x1: number;
        if (pattern === 0) {
          x0 = minX;
          x1 = maxX - w1;
        } else if (pattern === 1) {
          x0 = minX + Math.round(rng() * 14);
          x1 = Math.max(centerX + 32, maxX - w1 - 24);
        } else {
          x0 = Math.min(centerX - 32 - w0, minX + 24);
          x1 = maxX - w1 - Math.round(rng() * 14);
        }

        const posPair = [
          { x: x0, w: w0 },
          { x: x1, w: w1 }
        ];
        const multIndex = idx >= 1 ? Math.floor(rng() * 2) : -1;

        for (let i = 0; i < 2; i++) {
          const op: GateOption['op'] = i === multIndex ? '×' : '+';
          const value =
            op === '×'
              ? 2
              : addBase + idx * 8 + Math.floor(rng() * 12);

          options.push({
            id: `g-${sector}-${idx}-${i}`,
            x: posPair[i]!.x,
            width: posPair[i]!.w,
            op,
            value,
            consumed: false
          });
        }

        rows.push({
          id: `row-${sector}-${idx}`,
          y: GAME_CONFIG.SWARM_BASE_Y - dist,
          height: 46,
          speedX: idx === 2 && rng() > 0.45 ? (rng() > 0.5 ? 1 : -1) * 44 : 0,
          minX,
          maxX,
          options,
          triggered: false
        });
        return;
      }

      // Sectors 3+: 3-lane tactical choice with randomized trap/multiplier lanes
      const optionCount = 3;
      const isMoving = idx === 2 || (sector >= 5 && idx === 1) || rng() > 0.65;
      const rowSpanWidth = isMoving ? availWidth * 0.8 : availWidth;
      const gap = 10;
      const optWidth = (rowSpanWidth - gap * (optionCount - 1)) / optionCount;
      const trapIndex = idx === 0 && rng() > 0.4 ? 1 : Math.floor(rng() * 3);
      const goodIndices = [0, 1, 2].filter((i) => i !== trapIndex);
      const multIndex = idx >= 1 ? goodIndices[Math.floor(rng() * goodIndices.length)]! : -1;

      for (let i = 0; i < optionCount; i++) {
        const startX = minX + (isMoving ? (availWidth - rowSpanWidth) * 0.5 : 0);
        const x = startX + i * (optWidth + gap);

        let op: GateOption['op'];
        let value: number;
        if (i === trapIndex) {
          op = idx === 2 && sector >= 4 ? '÷' : '-';
          value = op === '÷' ? 2 : Math.round(12 + sector * 8);
        } else if (i === multIndex) {
          op = '×';
          value = sector >= 5 && rng() > 0.5 ? 3 : 2;
        } else {
          op = '+';
          const variance = Math.floor(rng() * (12 + sector * 5));
          value = addBase + idx * (7 + sector * 2) + variance;
        }

        options.push({
          id: `g-${sector}-${idx}-${i}`,
          x,
          width: optWidth,
          op,
          value,
          consumed: false
        });
      }

      rows.push({
        id: `row-${sector}-${idx}`,
        y: GAME_CONFIG.SWARM_BASE_Y - dist,
        height: 46,
        speedX: isMoving ? (rng() > 0.5 ? 1 : -1) * (58 + sector * 8) : 0,
        minX,
        maxX,
        options,
        triggered: false
      });
    });

    // 2. Scenario-specific side-lane gate trains with randomized guarded side & slight lane offset
    trains.forEach((win, wIdx) => {
      for (let k = 0; k < win.count; k++) {
        const dist = win.startDist + k * 92;
        const bounds = LevelDirector.sampleBoundsAtDistance(wallSamples, dist);
        const laneW = Math.min(126, (bounds.rightX - bounds.leftX) * 0.27);
        const leftX = bounds.leftX + 10;
        const rightX = bounds.rightX - 10 - laneW;

        const leftGuarded = win.barrelSide === 'LEFT' || win.barrelSide === 'BOTH';
        const rightGuarded = win.barrelSide === 'RIGHT' || win.barrelSide === 'BOTH';

        const isLast = k === win.count - 1;
        const makeVal = (guarded: boolean): { op: GateOption['op']; value: number } => {
          if (guarded) {
            if (isLast && (wIdx > 0 || sector >= 3)) {
              return { op: '×', value: sector >= 6 ? 3 : 2 };
            }
            return { op: '+', value: Math.round(8 + sector * 6 + k * 4) };
          }
          return { op: '+', value: Math.max(2, Math.round(3 + sector * 2)) };
        };

        const leftCfg = makeVal(leftGuarded);
        const rightCfg = makeVal(rightGuarded);

        rows.push({
          id: `train-${sector}-${wIdx}-${k}`,
          y: GAME_CONFIG.SWARM_BASE_Y - dist,
          height: 38,
          speedX: 0,
          minX: bounds.leftX + 10,
          maxX: bounds.rightX - 10,
          triggered: false,
          options: [
            {
              id: `tg-${sector}-${wIdx}-${k}-L`,
              x: leftX,
              width: laneW,
              op: leftCfg.op,
              value: leftCfg.value,
              consumed: false
            },
            {
              id: `tg-${sector}-${wIdx}-${k}-R`,
              x: rightX,
              width: laneW,
              op: rightCfg.op,
              value: rightCfg.value,
              consumed: false
            }
          ]
        });
      }
    });

    return rows;
  }

  private buildHazards(
    sector: number,
    length: number,
    trains: ResolvedTrain[],
    wallSamples: WallNode[],
    rng: () => number
  ): Hazard[] {
    const hazards: Hazard[] = [];

    // Shootable Bio-Barrels matching each resolved train's guarded side
    trains.forEach((win, idx) => {
      const dist = win.startDist - 90;
      const bounds = LevelDirector.sampleBoundsAtDistance(wallSamples, dist);
      const laneW = Math.min(126, (bounds.rightX - bounds.leftX) * 0.27);
      const barrelHp = Math.round((8 + sector * 12) * (idx > 0 ? 1.45 : 1));

      const sides: Array<'LEFT' | 'RIGHT'> =
        win.barrelSide === 'BOTH' ? ['LEFT', 'RIGHT'] : [win.barrelSide];

      for (const side of sides) {
        const barrelX =
          side === 'LEFT'
            ? bounds.leftX + 10 + laneW * 0.5
            : bounds.rightX - 10 - laneW * 0.5;
        hazards.push({
          id: `barrel-${sector}-${idx}-${side}`,
          kind: 'BIO_BARREL',
          x: barrelX,
          y: GAME_CONFIG.SWARM_BASE_Y - dist,
          radius: 30,
          vx: 0,
          patrolMinX: barrelX,
          patrolMaxX: barrelX,
          dpsLoss: 18 + sector * 5,
          rotation: 0,
          hp: barrelHp,
          maxHp: barrelHp,
          hitFlash: 0,
          rewardCells: 6 + sector * 4
        });
      }
    });

    // Cholesterol plaques & toxin spinners
    const hazardCount = Math.min(6, 2 + sector);
    const startDist = 660;
    const endDist = length - 340;
    const spacing = (endDist - startDist) / Math.max(1, hazardCount);

    for (let i = 0; i < hazardCount; i++) {
      const dist = startDist + i * spacing + (rng() - 0.5) * 65;
      const bounds = LevelDirector.sampleBoundsAtDistance(wallSamples, dist);
      const radius = sector <= 2 ? 21 : 23 + (i % 2) * 3;
      const kind: Hazard['kind'] =
        sector >= 2 && (sector >= 3 || i % 2 === 1) ? 'TOXIN_SPINNER' : 'CHOLESTEROL';

      const minX = bounds.leftX + radius + 16;
      const maxX = bounds.rightX - radius - 16;
      const x = minX + rng() * Math.max(10, maxX - minX);
      const patrols = sector >= 2 && kind === 'TOXIN_SPINNER';

      hazards.push({
        id: `haz-${sector}-${i}`,
        kind,
        x,
        y: GAME_CONFIG.SWARM_BASE_Y - dist,
        radius,
        vx: patrols ? (rng() > 0.5 ? 1 : -1) * (58 + sector * 9) : 0,
        patrolMinX: bounds.leftX + radius + 10,
        patrolMaxX: bounds.rightX - radius - 10,
        dpsLoss: 14 + sector * 4.5,
        rotation: rng() * Math.PI * 2
      });
    }

    return hazards;
  }

  private buildEnemies(
    sector: number,
    length: number,
    entryArmyCount: number,
    layout: ScenarioLayout,
    wallSamples: WallNode[],
    rng: () => number
  ): EnemyGroup[] {
    const enemies: EnemyGroup[] = [];

    // Early center-lane pathogen vanguard in opening corridor (punishes AFK idle play)
    const vanguardDist = Math.round(length * 0.165);
    const vBounds = LevelDirector.sampleBoundsAtDistance(wallSamples, vanguardDist);
    const vMidX = (vBounds.leftX + vBounds.rightX) * 0.5;
    const vanguardHp = Math.max(18, Math.round(entryArmyCount * 0.4 + 14 + sector * 12));
    enemies.push({
      id: `vanguard-${sector}`,
      x: vMidX,
      y: GAME_CONFIG.SWARM_BASE_Y - vanguardDist,
      radius: 28,
      hp: vanguardHp,
      maxHp: vanguardHp,
      vx: 0,
      patrolMinX: vMidX - 40,
      patrolMaxX: vMidX + 40,
      dps: 18 + sector * 5,
      hitFlash: 0
    });

    // Scenario-specific marching pathogen regiment formations
    const regimentDists = [
      Math.round(length * 0.34),
      Math.round(length * 0.72)
    ];

    regimentDists.forEach((baseDist, rIdx) => {
      const rows = layout.hordeStyle === 'PHALANX' ? 4 : 4;
      const laneShift = (Math.floor(rng() * 3) - 1) * 34;
      for (let r = 0; r < rows; r++) {
        const dist = baseDist + r * 46;
        const bounds = LevelDirector.sampleBoundsAtDistance(wallSamples, dist);
        const midX = Math.max(
          bounds.leftX + 70,
          Math.min(bounds.rightX - 70, (bounds.leftX + bounds.rightX) * 0.5 + laneShift)
        );

        let colsOffsets: number[];
        if (layout.hordeStyle === 'WEDGE') {
          // V-wedge widening toward the rear
          const half = r;
          colsOffsets = [];
          for (let c = -half; c <= half; c++) {
            if (Math.abs(c) <= 2) colsOffsets.push(c * 34);
          }
        } else if (layout.hordeStyle === 'PINCER') {
          // Twin flanking columns with central spearhead
          colsOffsets = r % 2 === 0 ? [-62, 0, 62] : [-52, 52];
        } else if (layout.hordeStyle === 'PHALANX') {
          colsOffsets = [-54, -18, 18, 54];
        } else {
          colsOffsets = [-40 + (r % 2 === 0 ? -6 : 6), (r % 2 === 0 ? -6 : 6), 40 + (r % 2 === 0 ? -6 : 6)];
        }

        colsOffsets.forEach((offsetX, cIdx) => {
          const droneHp = Math.max(8, Math.round(entryArmyCount * 0.16 + sector * 6 + rIdx * 4));
          enemies.push({
            id: `horde-${sector}-${rIdx}-${r}-${cIdx}`,
            x: midX + offsetX,
            y: GAME_CONFIG.SWARM_BASE_Y - dist,
            radius: 18,
            hp: droneHp,
            maxHp: droneHp,
            vx: 0,
            patrolMinX: midX - 75,
            patrolMaxX: midX + 75,
            dps: 11 + sector * 3.5,
            hitFlash: 0
          });
        });
      }
    });

    // Additional patrolling / heavy pathogen clusters
    const count = Math.min(5, 1 + sector);
    const startDist = 720;
    const endDist = length - 300;
    const step = (endDist - startDist) / Math.max(1, count);

    for (let i = 0; i < count; i++) {
      const dist = startDist + i * step + (rng() - 0.5) * 55;
      const bounds = LevelDirector.sampleBoundsAtDistance(wallSamples, dist);
      const radius = 25 + Math.min(10, sector * 2);
      const minX = bounds.leftX + radius + 16;
      const maxX = bounds.rightX - radius - 16;
      const x = minX + rng() * Math.max(10, maxX - minX);

      const scaleFactor = 1 + (i / count) * 1.25;
      const baseHp = Math.max(10, Math.round((entryArmyCount * 0.3 + sector * 14) * scaleFactor));
      const patrols = sector >= 3 && i % 2 === 0;

      enemies.push({
        id: `en-${sector}-${i}`,
        x,
        y: GAME_CONFIG.SWARM_BASE_Y - dist,
        radius,
        hp: baseHp,
        maxHp: baseHp,
        vx: patrols ? (rng() > 0.5 ? 1 : -1) * (50 + sector * 8) : 0,
        patrolMinX: bounds.leftX + radius + 10,
        patrolMaxX: bounds.rightX - radius - 10,
        dps: 11 + sector * 4,
        hitFlash: 0
      });
    }

    return enemies;
  }

  private buildBoss(sector: number, entryArmyCount: number): BossEntity {
    const name = BOSS_NAMES[(sector - 1) % BOSS_NAMES.length] ?? 'Vascular Leviathan';
    const baseTargetHp = Math.round(
      Math.max(115 * Math.pow(1.42, sector - 1), entryArmyCount * 1.9 + sector * 65)
    );
    const pulseCooldown = Math.max(2.1, 3.6 - (sector - 1) * 0.22);

    return {
      id: `boss-${sector}`,
      name,
      sector,
      x: GAME_CONFIG.LOGICAL_WIDTH * 0.5,
      y: -110,
      radius: 56 + Math.min(14, sector * 2),
      hp: baseTargetHp,
      maxHp: baseTargetHp,
      vx: (sector % 2 === 0 ? -1 : 1) * (62 + sector * 11),
      dps: 14 + sector * 6.5,
      pulseTimer: pulseCooldown,
      telegraphActive: false,
      pulseCooldown,
      pulseRadius: 130,
      pulseX: GAME_CONFIG.LOGICAL_WIDTH * 0.5,
      pulseY: 665,
      pulseWaveTimer: 0,
      hitFlash: 0
    };
  }
}
