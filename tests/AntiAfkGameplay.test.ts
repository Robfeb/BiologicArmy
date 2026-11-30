import { describe, expect, it } from 'vitest';
import { MathValidator } from '../src/core/MathValidator.ts';
import { EnemySystem } from '../src/simulation/EnemySystem.ts';
import { GateSystem } from '../src/simulation/GateSystem.ts';
import { LevelDirector } from '../src/simulation/LevelDirector.ts';
import { ObstacleSystem } from '../src/simulation/ObstacleSystem.ts';
import { SwarmSystem } from '../src/simulation/SwarmSystem.ts';
import { WeaponSystem } from '../src/simulation/WeaponSystem.ts';
import { GAME_CONFIG, SectorPlan } from '../src/types/game.ts';

function simulateSector1(
  chooseTargetX?: (plan: SectorPlan, swarm: SwarmSystem, progress: number, bossActive: boolean) => number
) {
  const director = new LevelDirector(12345);
  const plan = director.generateSector(1, GAME_CONFIG.INITIAL_ARMY_COUNT);
  const swarm = new SwarmSystem(GAME_CONFIG.INITIAL_ARMY_COUNT);
  const gateSystem = new GateSystem();
  const obstacleSystem = new ObstacleSystem();
  const enemySystem = new EnemySystem();
  const weaponSystem = new WeaponSystem();

  const dt = GAME_CONFIG.FIXED_DT;
  let progress = 0;
  let bossDefeated = false;

  // Phase 1: PLAYING
  for (let tick = 0; tick < 60 * 30; tick++) {
    if (swarm.armyCount <= 0 || progress >= plan.length) break;

    progress += plan.scrollSpeed * dt;
    const bounds = LevelDirector.sampleBoundsAtDistance(plan.wallSamples, progress);
    const desiredX = chooseTargetX
      ? chooseTargetX(plan, swarm, progress, false)
      : swarm.centerX;
    const deltaX = Math.max(-7, Math.min(7, desiredX - swarm.centerX));

    swarm.step(dt, deltaX, deltaX / dt, bounds.leftX, bounds.rightX);
    expect(swarm.centerY).toBe(GAME_CONFIG.SWARM_BASE_Y);

    const triggerY = swarm.centerY - Math.min(26, swarm.effectiveRadius * 0.45);
    gateSystem.step(plan.gates, dt, plan.scrollSpeed, swarm, triggerY);

    const boundsAtY = (y: number) =>
      LevelDirector.sampleBoundsAtDistance(plan.wallSamples, progress + (GAME_CONFIG.SWARM_BASE_Y - y));

    obstacleSystem.step(plan.hazards, dt, plan.scrollSpeed, swarm, boundsAtY);
    weaponSystem.step(dt, swarm, plan.enemies, null, true, plan.hazards);
    enemySystem.stepEnemies(plan.enemies, dt, plan.scrollSpeed, swarm, boundsAtY, 48);
  }

  // Phase 2: BOSS_ENCOUNTER
  if (swarm.armyCount > 0 && progress >= plan.length) {
    const arenaBounds = LevelDirector.sampleBoundsAtDistance(plan.wallSamples, plan.length);
    for (let tick = 0; tick < 60 * 25; tick++) {
      if (swarm.armyCount <= 0 || bossDefeated) break;

      const desiredX = chooseTargetX
        ? chooseTargetX(plan, swarm, progress, true)
        : swarm.centerX;
      const deltaX = Math.max(-7, Math.min(7, desiredX - swarm.centerX));

      swarm.step(dt, deltaX, deltaX / dt, arenaBounds.leftX, arenaBounds.rightX);
      expect(swarm.centerY).toBe(GAME_CONFIG.SWARM_BASE_Y);
      const bRes = enemySystem.stepBoss(plan.boss, dt, swarm, arenaBounds.leftX, arenaBounds.rightX);
      const wRes = weaponSystem.step(dt, swarm, plan.enemies, plan.boss, true);

      if (bRes.bossDefeated || wRes.bossDefeated) {
        bossDefeated = true;
      }
    }
  }

  return {
    armyCount: swarm.armyCount,
    reachedBoss: progress >= plan.length,
    bossDefeated
  };
}

describe('Anti-AFK & Active Play Balance', () => {
  it('causes an AFK player (zero steering) to lose instead of winning passively', () => {
    const outcome = simulateSector1();
    expect(outcome.bossDefeated).toBe(false);
    expect(outcome.armyCount).toBe(0);
  });

  it('allows an actively steering player at fixed Y to defeat advancing pathogens and Sector 1 boss', () => {
    const outcome = simulateSector1((plan, swarm, _progress, bossActive) => {
      if (bossActive) {
        if (plan.boss.telegraphActive) {
          return plan.boss.pulseX > 270 ? 110 : 430;
        }
        return plan.boss.x;
      }

      // Steer dynamically toward the next untriggered gate row's highest-value option
      const upcoming = plan.gates
        .filter((g) => !g.triggered && g.y <= swarm.centerY)
        .sort((a, b) => b.y - a.y)[0];

      if (upcoming && upcoming.options.length > 0) {
        let bestOpt = upcoming.options[0]!;
        let bestVal = MathValidator.evaluateGateOption(swarm.armyCount, bestOpt);
        for (const opt of upcoming.options) {
          const v = MathValidator.evaluateGateOption(swarm.armyCount, opt);
          if (v > bestVal) {
            bestVal = v;
            bestOpt = opt;
          }
        }
        return bestOpt.x + bestOpt.width * 0.5;
      }

      return swarm.centerX;
    });

    expect(outcome.reachedBoss).toBe(true);
    expect(outcome.bossDefeated).toBe(true);
    expect(outcome.armyCount).toBeGreaterThan(0);
  });
});
