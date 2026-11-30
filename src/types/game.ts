export type GameState = 'MENU' | 'PLAYING' | 'BOSS_ENCOUNTER' | 'GAME_OVER';
export type GameMode = 'RUNNER' | 'HOLD_LINE';

export const GAME_CONFIG = {
  LOGICAL_WIDTH: 540,
  LOGICAL_HEIGHT: 960,
  FIXED_DT: 1 / 60,
  MAX_FRAME_DT: 0.05,
  INITIAL_ARMY_COUNT: 5,
  MAX_VISIBLE_CELLS: 240,
  SECTOR_LENGTH: 3200,
  BASE_SCROLL_SPEED: 235,
  SWARM_BASE_Y: 735,
  BASE_CELL_DPS: 0.24,
  REQUIRED_BOSS_RATIO: 1.15,
  BASE_WALL_MARGIN: 44
} as const;

export interface CellVisual {
  offsetX: number;
  offsetY: number;
  vx: number;
  vy: number;
  radius: number;
  phase: number;
  squash: number;
}

export type GateOp = '+' | '×' | '-' | '÷';

export interface GateOption {
  id: string;
  x: number;
  width: number;
  op: GateOp;
  value: number;
  consumed: boolean;
}

export interface GateRow {
  id: string;
  y: number;
  height: number;
  speedX: number;
  minX: number;
  maxX: number;
  options: GateOption[];
  triggered: boolean;
}

export interface VascularSegment {
  yStart: number;
  yEnd: number;
  leftWallX: (y: number) => number;
  rightWallX: (y: number) => number;
  constrictionFactor: number;
}

export interface Hazard {
  id: string;
  kind: 'CHOLESTEROL' | 'TOXIN_SPINNER' | 'BIO_BARREL';
  x: number;
  y: number;
  radius: number;
  vx: number;
  patrolMinX: number;
  patrolMaxX: number;
  dpsLoss: number;
  rotation: number;
  hp?: number;
  maxHp?: number;
  hitFlash?: number;
  rewardCells?: number;
}

export interface EnemyGroup {
  id: string;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  vx: number;
  patrolMinX: number;
  patrolMaxX: number;
  dps: number;
  hitFlash?: number;
}

export interface BossEntity {
  id: string;
  name: string;
  sector: number;
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  vx: number;
  dps: number;
  pulseTimer: number;
  telegraphActive: boolean;
  pulseCooldown: number;
  pulseRadius: number;
  pulseX: number;
  pulseY: number;
  pulseWaveTimer: number;
  hitFlash: number;
}

export interface Projectile {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
}

export interface ComicPopup {
  text: string;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  scale: number;
  rotation: number;
}

export interface InkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
  strokeColor: string;
}

export type ScenarioAccent =
  | 'CAPILLARY'
  | 'CARTILAGE'
  | 'LYMPH'
  | 'ACID'
  | 'SYNAPSE'
  | 'MARROW';

export interface ScenarioTheme {
  id: string;
  name: string;
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  floorTop: string;
  floorMid: string;
  floorBottom: string;
  wallDark: string;
  wallMid: string;
  wallEdge: string;
  wallRim: string;
  laneGuide: string;
  fogColor: string;
  accentDetail: ScenarioAccent;
}

export interface SectorPlan {
  sector: number;
  scenario: ScenarioTheme;
  scrollSpeed: number;
  length: number;
  wallSamples: WallNode[];
  gates: GateRow[];
  hazards: Hazard[];
  enemies: EnemyGroup[];
  boss: BossEntity;
}

export interface WallNode {
  distance: number;
  leftX: number;
  rightX: number;
  constrictionFactor: number;
}

export interface RunStats {
  sector: number;
  scenarioName: string;
  distance: number;
  sectorProgress: number;
  sectorLength: number;
  enemiesCleared: number;
  bossesCleared: number;
  peakArmyCount: number;
}

export interface HudSnapshot {
  state: GameState;
  mode: GameMode;
  armyCount: number;
  muted: boolean;
  stats: RunStats;
  boss: {
    name: string;
    hp: number;
    maxHp: number;
    telegraphActive: boolean;
  } | null;
}

export interface ValidationResult {
  valid: boolean;
  projectedArmyCount: number;
  requiredArmyCount: number;
  deficit: number;
}
