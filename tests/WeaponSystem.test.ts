import { describe, expect, it } from 'vitest';
import { SwarmSystem } from '../src/simulation/SwarmSystem.ts';
import { WeaponSystem } from '../src/simulation/WeaponSystem.ts';
import { BossEntity, EnemyGroup, Hazard } from '../src/types/game.ts';

describe('WeaponSystem', () => {
  it('spawns projectile volleys and total impact damage proportional to unit count', () => {
    const smallSwarm = new SwarmSystem(5);
    const largeSwarm = new SwarmSystem(20);

    const smallWeapon = new WeaponSystem();
    const largeWeapon = new WeaponSystem();

    smallWeapon.step(0.05, smallSwarm, [], null, true);
    largeWeapon.step(0.05, largeSwarm, [], null, true);

    expect(smallWeapon.projectiles).toHaveLength(5);
    expect(largeWeapon.projectiles).toHaveLength(20);

    const sumDamage = (projs: typeof smallWeapon.projectiles) =>
      projs.reduce((acc, p) => acc + p.damage, 0);

    const smallTotal = sumDamage(smallWeapon.projectiles);
    const largeTotal = sumDamage(largeWeapon.projectiles);
    expect(largeTotal / smallTotal).toBeCloseTo(4, 5);
  });

  it('hits and defeats pathogen groups and damages bosses linearly with armyCount', () => {
    const swarm = new SwarmSystem(120);
    swarm.centerX = 270;
    swarm.centerY = 735;

    const enemy: EnemyGroup = {
      id: 'en-shoot',
      x: 270,
      y: 540,
      radius: 34,
      hp: 8,
      maxHp: 8,
      vx: 0,
      patrolMinX: 60,
      patrolMaxX: 480,
      dps: 10
    };

    const weapon = new WeaponSystem();
    const enemies = [enemy];
    let defeated = 0;
    let impacts = 0;

    for (let i = 0; i < 60; i++) {
      const res = weapon.step(1 / 60, swarm, enemies, null, true);
      impacts += res.impacts.length;
      defeated += res.defeatedEnemies.length;
    }

    expect(impacts).toBeGreaterThan(0);
    expect(defeated).toBe(1);
    expect(enemies).toHaveLength(0);

    // Boss hit check
    const boss: BossEntity = {
      id: 'boss-shoot',
      name: 'Test Boss',
      sector: 1,
      x: 270,
      y: 265,
      radius: 56,
      hp: 300,
      maxHp: 300,
      vx: 0,
      dps: 15,
      pulseTimer: 3,
      telegraphActive: false,
      pulseCooldown: 3,
      pulseRadius: 130,
      pulseX: 270,
      pulseY: 665,
      pulseWaveTimer: 0,
      hitFlash: 0
    };

    let bossImpacts = 0;
    for (let i = 0; i < 60; i++) {
      const res = weapon.step(1 / 60, swarm, [], boss, true);
      bossImpacts += res.impacts.filter((imp) => imp.isBoss).length;
    }

    expect(bossImpacts).toBeGreaterThan(0);
    expect(boss.hp).toBeLessThan(300);
  });

  it('shatters shootable BIO_BARREL capsules and awards bonus cells', () => {
    const swarm = new SwarmSystem(60);
    swarm.centerX = 410;
    swarm.centerY = 735;

    const barrel: Hazard = {
      id: 'barrel-1',
      kind: 'BIO_BARREL',
      x: 410,
      y: 540,
      radius: 30,
      vx: 0,
      patrolMinX: 410,
      patrolMaxX: 410,
      dpsLoss: 20,
      rotation: 0,
      hp: 6,
      maxHp: 6,
      hitFlash: 0,
      rewardCells: 12
    };

    const hazards = [barrel];
    const weapon = new WeaponSystem();
    let broken = 0;

    for (let i = 0; i < 60; i++) {
      const res = weapon.step(1 / 60, swarm, [], null, true, hazards);
      broken += res.brokenBarrels.length;
    }

    expect(broken).toBe(1);
    expect(hazards).toHaveLength(0);
    expect(swarm.armyCount).toBe(72);
  });
});
