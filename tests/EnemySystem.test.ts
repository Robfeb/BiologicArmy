import { describe, expect, it } from 'vitest';
import { EnemySystem } from '../src/simulation/EnemySystem.ts';
import { SwarmSystem } from '../src/simulation/SwarmSystem.ts';
import { BossEntity, EnemyGroup } from '../src/types/game.ts';

describe('EnemySystem', () => {
  it('exchanges concurrent DPS with enemy groups and removes defeated pathogens', () => {
    const enemySystem = new EnemySystem();
    const swarm = new SwarmSystem(80);
    swarm.centerX = 270;
    swarm.centerY = 735;

    const enemy: EnemyGroup = {
      id: 'en-1',
      x: 270,
      y: 735,
      radius: 28,
      hp: 10,
      maxHp: 10,
      vx: 0,
      patrolMinX: 60,
      patrolMaxX: 480,
      dps: 12
    };

    const enemies = [enemy];
    const result = enemySystem.stepEnemies(
      enemies,
      1.0,
      0,
      swarm,
      () => ({ leftX: 44, rightX: 496 })
    );

    expect(result.engaged).toBe(true);
    expect(result.defeatedEnemies).toHaveLength(1);
    expect(enemies).toHaveLength(0);
    expect(result.cellsLost).toBeGreaterThan(0);
    expect(swarm.armyCount).toBeLessThan(80);
  });

  it('telegraphs boss pulse and damages swarm inside pulse radius while sparing dodgers', () => {
    const enemySystem = new EnemySystem();

    const makeBoss = (): BossEntity => ({
      id: 'boss-test',
      name: 'Macro-Blight',
      sector: 1,
      x: 270,
      y: 325,
      radius: 56,
      hp: 500,
      maxHp: 500,
      vx: 0,
      dps: 20,
      pulseTimer: 0.05,
      telegraphActive: true,
      pulseCooldown: 3.0,
      pulseRadius: 130,
      pulseX: 270,
      pulseY: 665,
      pulseWaveTimer: 0,
      hitFlash: 0
    });

    // Swarm inside telegraphed pulse zone gets hit
    const swarmHit = new SwarmSystem(100);
    swarmHit.centerX = 270;
    swarmHit.centerY = 665;
    const hitRes = enemySystem.stepBoss(makeBoss(), 0.1, swarmHit, 44, 496);
    expect(hitRes.pulseFired).toBe(true);
    expect(hitRes.pulseHit).toBe(true);
    expect(swarmHit.armyCount).toBeLessThan(100);

    // Swarm dodged laterally outside danger zone avoids pulse hit
    const swarmDodged = new SwarmSystem(100);
    swarmDodged.centerX = 60;
    swarmDodged.centerY = 665;
    const dodgeRes = enemySystem.stepBoss(makeBoss(), 0.1, swarmDodged, 44, 496);
    expect(dodgeRes.pulseFired).toBe(true);
    expect(dodgeRes.pulseHit).toBe(false);
    expect(swarmDodged.armyCount).toBe(100);
  });
});
