import { SynthAudio } from '../audio/SynthAudio.ts';
import { bakeComicAssets } from '../graphics/ComicAssetBaker.ts';
import { ComicRenderer } from '../graphics/ComicRenderer.ts';
import { EnemySystem } from '../simulation/EnemySystem.ts';
import { GateSystem } from '../simulation/GateSystem.ts';
import { LevelDirector } from '../simulation/LevelDirector.ts';
import { ObstacleSystem } from '../simulation/ObstacleSystem.ts';
import { getScenarioForSector } from '../simulation/ScenarioCatalog.ts';
import { SwarmSystem } from '../simulation/SwarmSystem.ts';
import { WeaponSystem } from '../simulation/WeaponSystem.ts';
import {
  ComicPopup,
  EnemyGroup,
  GAME_CONFIG,
  GameMode,
  GameState,
  HudSnapshot,
  InkParticle,
  RunStats,
  SectorPlan
} from '../types/game.ts';
import { HudOverlay } from '../ui/HudOverlay.ts';
import { InputManager } from './InputManager.ts';

export class GameEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly renderer: ComicRenderer;
  private readonly input: InputManager;
  private readonly audio: SynthAudio;
  private readonly hud: HudOverlay;

  private readonly swarm = new SwarmSystem();
  private readonly gateSystem = new GateSystem();
  private readonly obstacleSystem = new ObstacleSystem();
  private readonly enemySystem = new EnemySystem();
  private readonly weaponSystem = new WeaponSystem();
  private levelDirector = new LevelDirector();

  private state: GameState = 'MENU';
  private mode: GameMode = 'RUNNER';
  private sectorPlan!: SectorPlan;
  private stats: RunStats = this.createInitialStats();

  private popups: ComicPopup[] = [];
  private particles: InkParticle[] = [];

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private accumulator = 0;
  private elapsedTime = 0;
  private menuScrollDistance = 0;

  private hitStopTimer = 0;
  private shakeTrauma = 0;
  private lastSqueezed = false;

  constructor(canvas: HTMLCanvasElement, hudRoot: HTMLElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = ctx;
    this.configureCanvasResolution();

    const assets = bakeComicAssets(this.ctx);
    this.renderer = new ComicRenderer(this.ctx, assets);
    this.audio = new SynthAudio();

    this.input = new InputManager(this.canvas, {
      onFirstGesture: () => this.audio.unlock(),
      onToggleMute: () => {
        this.audio.toggleMute();
        this.syncHud();
      },
      onPrimaryAction: () => {
        if (this.state === 'MENU' || this.state === 'GAME_OVER') {
          this.startRun();
        }
      }
    });

    this.hud = new HudOverlay(hudRoot, {
      onStartRun: () => {
        this.audio.unlock();
        this.startRun();
      },
      onRestartRun: () => {
        this.audio.unlock();
        this.startRun();
      },
      onToggleMute: () => {
        this.audio.unlock();
        this.audio.toggleMute();
        this.syncHud();
      },
      onToggleMode: () => {
        this.audio.unlock();
        this.mode = this.mode === 'RUNNER' ? 'HOLD_LINE' : 'RUNNER';
        this.syncHud();
      }
    });

    this.sectorPlan = this.levelDirector.generateSector(1, GAME_CONFIG.INITIAL_ARMY_COUNT);
    this.syncHud();
  }

  private configureCanvasResolution(): void {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(GAME_CONFIG.LOGICAL_WIDTH * dpr);
    this.canvas.height = Math.round(GAME_CONFIG.LOGICAL_HEIGHT * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private createInitialStats(): RunStats {
    return {
      sector: 1,
      scenarioName: getScenarioForSector(1).name,
      distance: 0,
      sectorProgress: 0,
      sectorLength: GAME_CONFIG.SECTOR_LENGTH,
      enemiesCleared: 0,
      bossesCleared: 0,
      peakArmyCount: GAME_CONFIG.INITIAL_ARMY_COUNT
    };
  }

  start(): void {
    if (this.rafId !== null) return;
    window.addEventListener('resize', this.handleResize);
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this.handleResize);
    this.input.destroy();
  }

  private handleResize = (): void => {
    this.configureCanvasResolution();
  };

  startRun(): void {
    this.state = 'PLAYING';
    this.levelDirector = new LevelDirector(Date.now());
    this.swarm.reset(GAME_CONFIG.INITIAL_ARMY_COUNT);
    this.weaponSystem.reset();
    this.input.reset();
    this.stats = this.createInitialStats();
    this.popups = [];
    this.particles = [];
    this.hitStopTimer = 0;
    this.shakeTrauma = 0;
    this.lastSqueezed = false;

    this.sectorPlan = this.levelDirector.generateSector(1, this.swarm.armyCount);
    this.stats.scenarioName = this.sectorPlan.scenario.name;
    this.syncHud();
  }

  private loop = (timestamp: number): void => {
    const rawDt = Math.max(0, (timestamp - this.lastTimestamp) / 1000);
    this.lastTimestamp = timestamp;
    const clampedDt = Math.min(rawDt, GAME_CONFIG.MAX_FRAME_DT);

    this.accumulator += clampedDt;
    while (this.accumulator >= GAME_CONFIG.FIXED_DT) {
      this.fixedUpdate(GAME_CONFIG.FIXED_DT);
      this.accumulator -= GAME_CONFIG.FIXED_DT;
    }

    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private fixedUpdate(dt: number): void {
    this.elapsedTime += dt;
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.8);

    this.updateParticlesAndPopups(dt);

    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    if (this.state === 'MENU') {
      this.menuScrollDistance += 110 * dt;
      this.input.step(dt);
      const bounds = LevelDirector.sampleBoundsAtDistance(this.sectorPlan.wallSamples, 0);
      this.swarm.step(dt, 0, 0, bounds.leftX, bounds.rightX);
      return;
    }

    if (this.state === 'GAME_OVER') {
      this.input.step(dt);
      return;
    }

    if (this.state === 'PLAYING') {
      this.stepPlaying(dt);
    } else if (this.state === 'BOSS_ENCOUNTER') {
      this.stepBossEncounter(dt);
    }

    if (this.swarm.armyCount > this.stats.peakArmyCount) {
      this.stats.peakArmyCount = this.swarm.armyCount;
    }

    if (this.swarm.armyCount <= 0 && (this.state === 'PLAYING' || this.state === 'BOSS_ENCOUNTER')) {
      this.triggerGameOver();
      return;
    }

    this.syncHud();
  }

  private stepPlaying(dt: number): void {
    const scrollSpeed = this.sectorPlan.scrollSpeed;
    const stepDist = scrollSpeed * dt;
    this.stats.distance += stepDist;
    this.stats.sectorProgress += stepDist;

    const { deltaX, velocityX } = this.input.step(dt);
    const wallDist = this.mode === 'HOLD_LINE' ? 0 : this.stats.sectorProgress;
    const currentBounds = LevelDirector.sampleBoundsAtDistance(
      this.sectorPlan.wallSamples,
      wallDist
    );

    const swarmResult = this.swarm.step(
      dt,
      deltaX,
      velocityX,
      currentBounds.leftX,
      currentBounds.rightX
    );
    this.lastSqueezed = swarmResult.squeezed;
    if (swarmResult.wallDrainLoss > 0) {
      this.audio.playImpact(0.4);
      this.spawnInkParticles(this.swarm.centerX, this.swarm.centerY, 2, '#29E7CD');
    }

    // Leading edge triggers arithmetic gate rows cleanly once per row
    const triggerY = this.swarm.centerY - Math.min(26, this.swarm.effectiveRadius * 0.45);
    const gateEvents = this.gateSystem.step(
      this.sectorPlan.gates,
      dt,
      scrollSpeed,
      this.swarm,
      triggerY
    );
    for (const ev of gateEvents) {
      if (ev.option.op === '×') {
        this.audio.playGateMultiply(ev.option.value);
        this.spawnPopup(`×${ev.option.value}! SPLIT!`, ev.x, ev.y - 18, '#FFBE0B', 1.12);
        this.spawnInkParticles(ev.x, ev.y, 14, '#FFBE0B');
        this.addShake(0.28);
      } else if (ev.option.op === '+') {
        this.audio.playGateAdd();
        this.spawnPopup(`+${ev.option.value}! POP!`, ev.x, ev.y - 14, '#2CE69B', 1.0);
        this.spawnInkParticles(ev.x, ev.y, 9, '#2CE69B');
      } else {
        this.audio.playImpact(1.0);
        this.spawnPopup(`${ev.option.op}${ev.option.value}! OUCH!`, ev.x, ev.y - 18, '#FF2A5F', 1.12);
        this.spawnInkParticles(ev.x, ev.y, 14, '#FF2A5F');
        this.addShake(0.35);
      }
    }

    const boundsAtY = (y: number) => {
      const worldDist =
        this.mode === 'HOLD_LINE'
          ? 0
          : this.stats.sectorProgress + (GAME_CONFIG.SWARM_BASE_Y - y);
      return LevelDirector.sampleBoundsAtDistance(this.sectorPlan.wallSamples, worldDist);
    };

    const hazardEvents = this.obstacleSystem.step(
      this.sectorPlan.hazards,
      dt,
      scrollSpeed,
      this.swarm,
      boundsAtY
    );
    for (const hit of hazardEvents) {
      this.addShake(0.22);
      if (hit.cellsLost > 0) {
        this.audio.playImpact(0.75);
        this.spawnInkParticles(hit.x, hit.y, 4, '#FF2A5F');
        if (Math.random() < 0.25) {
          this.spawnPopup('ZAP!', hit.x, hit.y - 12, '#FFBE0B', 0.85);
        }
      }
    }

    const weaponResult = this.weaponSystem.step(
      dt,
      this.swarm,
      this.sectorPlan.enemies,
      null,
      true,
      this.sectorPlan.hazards
    );
    if (weaponResult.impacts.length > 0) {
      this.audio.playShotImpact();
      for (const imp of weaponResult.impacts) {
        this.spawnInkParticles(imp.x, imp.y, 2, imp.isBarrel ? '#FFBE0B' : '#29E7CD');
      }
    }
    for (const defeated of weaponResult.defeatedEnemies) {
      this.handleEnemyDefeated(defeated);
    }
    for (const barrel of weaponResult.brokenBarrels) {
      this.audio.playEnemyBurst();
      this.addShake(0.32);
      this.spawnInkParticles(barrel.x, barrel.y, 18, '#FFBE0B');
      const bonus = barrel.rewardCells ? `+${barrel.rewardCells}! ` : '';
      this.spawnPopup(`${bonus}POP!`, barrel.x, barrel.y - 12, '#FFBE0B', 1.12);
    }

    const enemyMarchSpeed = this.mode === 'HOLD_LINE' ? 68 : 48;
    const enemyResult = this.enemySystem.stepEnemies(
      this.sectorPlan.enemies,
      dt,
      scrollSpeed,
      this.swarm,
      boundsAtY,
      enemyMarchSpeed
    );
    if (enemyResult.engaged) {
      this.addShake(0.18);
      if (enemyResult.cellsLost > 0) {
        this.audio.playImpact(0.7);
        this.spawnInkParticles(this.swarm.centerX, this.swarm.centerY - 12, 3, '#FF2A5F');
      }
    }

    for (const defeated of enemyResult.defeatedEnemies) {
      this.handleEnemyDefeated(defeated);
    }

    if (this.swarm.armyCount > 0 && this.stats.sectorProgress >= this.sectorPlan.length) {
      this.state = 'BOSS_ENCOUNTER';
      this.lastSqueezed = false;
      this.spawnPopup(
        `${this.sectorPlan.boss.name.toUpperCase()}!`,
        GAME_CONFIG.LOGICAL_WIDTH * 0.5,
        240,
        '#FFBE0B',
        1.15
      );
    }
  }

  private stepBossEncounter(dt: number): void {
    const { deltaX, velocityX } = this.input.step(dt);
    const arenaBounds = LevelDirector.sampleBoundsAtDistance(
      this.sectorPlan.wallSamples,
      this.sectorPlan.length
    );

    this.swarm.step(dt, deltaX, velocityX, arenaBounds.leftX, arenaBounds.rightX);

    const bossResult = this.enemySystem.stepBoss(
      this.sectorPlan.boss,
      dt,
      this.swarm,
      arenaBounds.leftX,
      arenaBounds.rightX
    );

    const weaponResult = this.weaponSystem.step(
      dt,
      this.swarm,
      this.sectorPlan.enemies,
      this.sectorPlan.boss,
      true
    );
    if (weaponResult.impacts.length > 0) {
      this.audio.playShotImpact();
      for (const imp of weaponResult.impacts) {
        this.spawnInkParticles(imp.x, imp.y, 2, '#29E7CD');
      }
    }

    if (bossResult.telegraphStarted) {
      this.audio.playBossTelegraph();
    }

    if (bossResult.pulseFired) {
      this.audio.playBossPulse();
      this.addShake(0.45);
      if (bossResult.pulseHit) {
        this.hitStopTimer = 0.032;
        this.spawnPopup('ZAP!', this.swarm.centerX, this.swarm.centerY - 24, '#FF2A5F', 1.15);
        this.spawnInkParticles(this.swarm.centerX, this.swarm.centerY, 14, '#FF2A5F');
      }
    }

    if (bossResult.engaged) {
      this.addShake(0.15);
      if (bossResult.cellsLost > 0) {
        this.audio.playImpact(0.65);
        this.spawnInkParticles(
          this.sectorPlan.boss.x,
          this.sectorPlan.boss.y + this.sectorPlan.boss.radius * 0.65,
          2,
          '#29E7CD'
        );
      }
    }

    if ((bossResult.bossDefeated || weaponResult.bossDefeated) && this.swarm.armyCount > 0) {
      this.handleBossDefeated();
    }
  }

  private handleEnemyDefeated(defeated: EnemyGroup): void {
    this.stats.enemiesCleared += 1;
    this.audio.playEnemyBurst();
    this.hitStopTimer = 0.028;
    this.addShake(0.36);
    this.spawnInkParticles(defeated.x, defeated.y, 16, '#FF2A5F');
    this.spawnPopup('CRUNCH!', defeated.x, defeated.y - 10, '#FF6B8B', 1.1);
  }

  private handleBossDefeated(): void {
    this.stats.bossesCleared += 1;
    this.audio.playBossDefeated();
    this.hitStopTimer = 0.045;
    this.addShake(0.65);
    this.spawnInkParticles(this.sectorPlan.boss.x, this.sectorPlan.boss.y, 28, '#FFBE0B');
    this.spawnPopup('BURST!', this.sectorPlan.boss.x, this.sectorPlan.boss.y, '#FFBE0B', 1.35);

    this.stats.sector += 1;
    this.stats.sectorProgress = 0;
    this.swarm.targetY = GAME_CONFIG.SWARM_BASE_Y;
    this.weaponSystem.reset();
    this.sectorPlan = this.levelDirector.generateSector(this.stats.sector, this.swarm.armyCount);
    this.stats.scenarioName = this.sectorPlan.scenario.name;
    this.state = 'PLAYING';
    this.spawnPopup(
      `${this.sectorPlan.scenario.name.toUpperCase()}!`,
      GAME_CONFIG.LOGICAL_WIDTH * 0.5,
      360,
      '#29E7CD',
      1.08
    );
  }

  private triggerGameOver(): void {
    this.swarm.armyCount = 0;
    this.swarm.syncVisibleCells();
    this.state = 'GAME_OVER';
    this.audio.playGameOver();
    this.addShake(0.6);
    this.syncHud();
  }

  private addShake(amount: number): void {
    this.shakeTrauma = Math.min(1, this.shakeTrauma + amount);
  }

  private spawnPopup(
    text: string,
    x: number,
    y: number,
    color: string,
    scale = 1
  ): void {
    this.popups.push({
      text,
      x: Math.max(70, Math.min(GAME_CONFIG.LOGICAL_WIDTH - 70, x)),
      y,
      vy: -65,
      life: 0.72,
      maxLife: 0.72,
      color,
      scale,
      rotation: (Math.random() - 0.5) * 0.22
    });
  }

  private spawnInkParticles(x: number, y: number, count: number, color: string): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 190;
      const maxLife = 0.28 + Math.random() * 0.24;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 3 + Math.random() * 4.5,
        life: maxLife,
        maxLife,
        color,
        strokeColor: '#110C14'
      });
    }
  }

  private updateParticlesAndPopups(dt: number): void {
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i]!;
      pop.y += pop.vy * dt;
      pop.vy *= Math.exp(-3 * dt);
      pop.life -= dt;
      if (pop.life <= 0) {
        this.popups.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.exp(-5 * dt);
      p.vy *= Math.exp(-5 * dt);
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }
  }

  private render(): void {
    const shakeMag = this.shakeTrauma * this.shakeTrauma * 12;
    const shakeOffsetX = (Math.random() * 2 - 1) * shakeMag;
    const shakeOffsetY = (Math.random() * 2 - 1) * shakeMag;

    const activeProgress =
      this.state === 'MENU' || this.mode === 'HOLD_LINE'
        ? 0
        : this.state === 'BOSS_ENCOUNTER'
          ? this.sectorPlan.length
          : this.stats.sectorProgress;

    const segment = LevelDirector.createVascularSegment(
      this.sectorPlan.wallSamples,
      activeProgress
    );

    const scrollVisualDist =
      this.state === 'MENU'
        ? this.menuScrollDistance
        : this.mode === 'HOLD_LINE'
          ? 0
          : this.stats.distance;

    this.renderer.render({
      time: this.elapsedTime,
      distance: scrollVisualDist,
      shakeOffsetX,
      shakeOffsetY,
      scenario: this.sectorPlan.scenario,
      segment,
      swarm: this.swarm,
      gates: this.state === 'MENU' ? [] : this.sectorPlan.gates,
      hazards: this.state === 'MENU' ? [] : this.sectorPlan.hazards,
      enemies: this.state === 'MENU' ? [] : this.sectorPlan.enemies,
      boss: this.state === 'BOSS_ENCOUNTER' ? this.sectorPlan.boss : null,
      projectiles: this.state === 'MENU' ? [] : this.weaponSystem.projectiles,
      muzzleFlash: this.weaponSystem.muzzleFlashTimer,
      particles: this.particles,
      popups: this.popups,
      squeezed: this.lastSqueezed
    });
  }

  private syncHud(): void {
    const boss =
      this.state === 'BOSS_ENCOUNTER'
        ? {
            name: this.sectorPlan.boss.name,
            hp: this.sectorPlan.boss.hp,
            maxHp: this.sectorPlan.boss.maxHp,
            telegraphActive: this.sectorPlan.boss.telegraphActive
          }
        : null;

    const snapshot: HudSnapshot = {
      state: this.state,
      mode: this.mode,
      armyCount: this.swarm.armyCount,
      muted: this.audio.muted,
      stats: { ...this.stats },
      boss
    };
    this.hud.update(snapshot);
  }
}
