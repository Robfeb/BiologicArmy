import { CellVisual, GAME_CONFIG, GateOp } from '../types/game.ts';

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export class SwarmSystem {
  armyCount: number = GAME_CONFIG.INITIAL_ARMY_COUNT;
  centerX: number = GAME_CONFIG.LOGICAL_WIDTH * 0.5;
  centerY: number = GAME_CONFIG.SWARM_BASE_Y;
  targetY: number = GAME_CONFIG.SWARM_BASE_Y;
  cells: CellVisual[] = [];
  lateralVelocity = 0;

  private lossAccumulator = 0;
  private elapsedTime = 0;

  constructor(initialCount: number = GAME_CONFIG.INITIAL_ARMY_COUNT) {
    this.reset(initialCount);
  }

  reset(initialCount: number = GAME_CONFIG.INITIAL_ARMY_COUNT): void {
    this.armyCount = Math.max(0, Math.floor(initialCount));
    this.centerX = GAME_CONFIG.LOGICAL_WIDTH * 0.5;
    this.centerY = GAME_CONFIG.SWARM_BASE_Y;
    this.targetY = GAME_CONFIG.SWARM_BASE_Y;
    this.lateralVelocity = 0;
    this.lossAccumulator = 0;
    this.elapsedTime = 0;
    this.cells = [];
    this.syncVisibleCells();
  }

  get visibleCount(): number {
    return Math.min(this.armyCount, GAME_CONFIG.MAX_VISIBLE_CELLS);
  }

  get cellRadiusScale(): number {
    if (this.armyCount <= GAME_CONFIG.MAX_VISIBLE_CELLS) return 1;
    const ratio = this.armyCount / GAME_CONFIG.MAX_VISIBLE_CELLS;
    return 1 + Math.min(0.48, Math.log10(ratio + 1) * 0.42);
  }

  get effectiveRadius(): number {
    const visible = Math.max(1, this.visibleCount);
    const baseCellR = 9 * this.cellRadiusScale;
    return Math.min(132, Math.max(18, Math.sqrt(visible) * baseCellR * 1.12));
  }

  applyGateMath(op: GateOp, value: number): number {
    const before = this.armyCount;
    switch (op) {
      case '+':
        this.armyCount = Math.max(0, Math.floor(this.armyCount + value));
        break;
      case '×':
        this.armyCount = Math.max(0, Math.floor(this.armyCount * value));
        break;
      case '-':
        this.armyCount = Math.max(0, Math.floor(this.armyCount - value));
        break;
      case '÷':
        this.armyCount = Math.max(0, Math.floor(this.armyCount / Math.max(1, value)));
        break;
    }
    this.syncVisibleCells();
    return this.armyCount - before;
  }

  applyLoss(amount: number): number {
    if (amount <= 0 || this.armyCount <= 0) return 0;
    this.lossAccumulator += amount;
    const wholeLoss = Math.floor(this.lossAccumulator);
    if (wholeLoss <= 0) return 0;

    this.lossAccumulator -= wholeLoss;
    const actualLoss = Math.min(this.armyCount, wholeLoss);
    this.armyCount = Math.max(0, this.armyCount - actualLoss);
    if (this.armyCount === 0) {
      this.lossAccumulator = 0;
    }
    this.syncVisibleCells();
    return actualLoss;
  }

  syncVisibleCells(): void {
    const targetCount = this.visibleCount;
    while (this.cells.length < targetCount) {
      const i = this.cells.length;
      const angle = i * GOLDEN_ANGLE;
      const dist = Math.sqrt(i) * 11;
      this.cells.push({
        offsetX: Math.cos(angle) * dist,
        offsetY: Math.sin(angle) * dist * 0.88,
        vx: 0,
        vy: 0,
        radius: 8.5 + (i % 3) * 0.7,
        phase: (i * 0.73) % (Math.PI * 2),
        squash: 0
      });
    }
    if (this.cells.length > targetCount) {
      this.cells.length = targetCount;
    }
  }

  step(
    dt: number,
    deltaX: number,
    lateralVelocity: number,
    leftWallX: number,
    rightWallX: number
  ): { wallDrainLoss: number; squeezed: boolean } {
    this.elapsedTime += dt;
    this.lateralVelocity = lateralVelocity;

    // Smooth vertical transition (used when surging into boss skirmish)
    const yBlend = 1 - Math.exp(-10 * dt);
    this.centerY += (this.targetY - this.centerY) * yBlend;

    // Constrain swarm center inside vascular channel
    const channelWidth = Math.max(36, rightWallX - leftWallX);
    const centerPad = Math.min(channelWidth * 0.34, Math.max(18, this.effectiveRadius * 0.45));
    const minCenterX = leftWallX + centerPad;
    const maxCenterX = rightWallX - centerPad;

    this.centerX += deltaX;
    let scrapedWall = false;
    if (this.centerX < minCenterX) {
      this.centerX = minCenterX;
      scrapedWall = true;
    } else if (this.centerX > maxCenterX) {
      this.centerX = maxCenterX;
      scrapedWall = true;
    }

    // Check constriction squeeze
    const swarmDiameter = this.effectiveRadius * 2;
    const overflow = swarmDiameter - channelWidth;
    let wallDrainLoss = 0;
    const squeezed = overflow > 14 && this.armyCount > 8;
    if (squeezed) {
      const squeezeRate = Math.min(18, 2.5 + overflow * 0.085);
      wallDrainLoss = this.applyLoss(squeezeRate * dt);
    } else if (scrapedWall && Math.abs(deltaX) > 2.5 && this.armyCount > 6) {
      wallDrainLoss = this.applyLoss(1.2 * dt);
    }

    this.updateCellFormation(dt, leftWallX, rightWallX);
    return { wallDrainLoss, squeezed };
  }

  private updateCellFormation(dt: number, leftWallX: number, rightWallX: number): void {
    const count = this.cells.length;
    if (count === 0) return;

    const rScale = this.cellRadiusScale;
    const channelHalf = Math.max(16, (rightWallX - leftWallX) * 0.5);
    const desiredRadius = this.effectiveRadius;
    // Compress horizontal spread when channel is tighter than formation
    const xCompression = Math.min(1, (channelHalf - 10) / Math.max(16, desiredRadius));
    const spacing = 11.2 * rScale;

    const leftRel = leftWallX - this.centerX + 10 * rScale;
    const rightRel = rightWallX - this.centerX - 10 * rScale;

    // 1. Fermat spiral attraction + organic wobble
    for (let i = 0; i < count; i++) {
      const cell = this.cells[i]!;
      const angle = i * GOLDEN_ANGLE + this.elapsedTime * 0.32;
      const dist = Math.sqrt(i + 0.35) * spacing;
      const wobble = Math.sin(this.elapsedTime * 3.8 + cell.phase) * 2.2;
      const targetX = Math.cos(angle) * dist * xCompression + wobble;
      const targetY = Math.sin(angle) * dist * (1 + (1 - xCompression) * 0.35) * 0.9;

      const ax = (targetX - cell.offsetX) * 34 - this.lateralVelocity * 0.04;
      const ay = (targetY - cell.offsetY) * 34;

      cell.vx = (cell.vx + ax * dt) * Math.exp(-8.5 * dt);
      cell.vy = (cell.vy + ay * dt) * Math.exp(-8.5 * dt);
    }

    // 2. Local neighbor separation (spatial neighborhood check in spiral index band for O(N) speed)
    const minSep = 15.5 * rScale;
    const minSepSq = minSep * minSep;
    const windowSize = Math.min(count - 1, 18);
    for (let i = 0; i < count; i++) {
      const a = this.cells[i]!;
      const end = Math.min(count, i + 1 + windowSize);
      for (let j = i + 1; j < end; j++) {
        const b = this.cells[j]!;
        const dx = b.offsetX - a.offsetX;
        const dy = b.offsetY - a.offsetY;
        const dSq = dx * dx + dy * dy;
        if (dSq > 0.0001 && dSq < minSepSq) {
          const d = Math.sqrt(dSq);
          const push = ((minSep - d) / minSep) * 180 * dt;
          const nx = dx / d;
          const ny = dy / d;
          a.vx -= nx * push;
          a.vy -= ny * push;
          b.vx += nx * push;
          b.vy += ny * push;
        }
      }
    }

    // 3. Integrate & clamp inside vascular walls + compute velocity squash
    for (let i = 0; i < count; i++) {
      const cell = this.cells[i]!;
      cell.offsetX += cell.vx * dt;
      cell.offsetY += cell.vy * dt;

      if (cell.offsetX < leftRel) {
        cell.offsetX = leftRel;
        cell.vx = Math.max(0, cell.vx * -0.3);
      } else if (cell.offsetX > rightRel) {
        cell.offsetX = rightRel;
        cell.vx = Math.min(0, cell.vx * -0.3);
      }

      const speed = Math.hypot(cell.vx + this.lateralVelocity * 0.45, cell.vy);
      const targetSquash = Math.min(0.28, speed / 950);
      cell.squash += (targetSquash - cell.squash) * (1 - Math.exp(-14 * dt));
    }
  }
}
