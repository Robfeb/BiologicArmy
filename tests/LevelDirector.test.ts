import { describe, expect, it } from 'vitest';
import { MathValidator } from '../src/core/MathValidator.ts';
import { LevelDirector } from '../src/simulation/LevelDirector.ts';
import { GAME_CONFIG } from '../src/types/game.ts';

describe('LevelDirector', () => {
  it('guarantees mathematical viability across escalating sectors', () => {
    const director = new LevelDirector(424242);
    const validator = new MathValidator();

    let currentArmy: number = GAME_CONFIG.INITIAL_ARMY_COUNT;
    for (let sector = 1; sector <= 8; sector++) {
      const plan = director.generateSector(sector, currentArmy);
      const validation = validator.validateSector(plan, currentArmy);

      expect(validation.valid).toBe(true);
      expect(validation.projectedArmyCount).toBeGreaterThanOrEqual(
        Math.ceil(GAME_CONFIG.REQUIRED_BOSS_RATIO * plan.boss.hp)
      );

      // Simulate advancing with conservative post-boss survival count
      currentArmy = Math.max(25, Math.floor(validation.projectedArmyCount * 0.55));
    }
  });

  it('escalates gate options, scroll speed, and boss HP from early to mid sectors', () => {
    const director = new LevelDirector(1337);
    const s1 = director.generateSector(1, 5);
    const s4 = director.generateSector(4, 180);

    expect(s4.scrollSpeed).toBeGreaterThan(s1.scrollSpeed);
    expect(s4.boss.hp).toBeGreaterThan(s1.boss.hp);
    expect(s1.gates.every((g) => g.options.length === 2)).toBe(true);
    expect(s4.gates.some((g) => g.options.length === 3)).toBe(true);
    expect(s4.gates.some((g) => g.speedX !== 0)).toBe(true);
  });

  it('assigns distinct biological scenarios and layouts across sectors 1 through 6', () => {
    const director = new LevelDirector(777);
    const names = new Set<string>();
    const accents = new Set<string>();
    const floorColors = new Set<string>();

    let army: number = GAME_CONFIG.INITIAL_ARMY_COUNT;
    for (let sector = 1; sector <= 6; sector++) {
      const plan = director.generateSector(sector, army);
      names.add(plan.scenario.name);
      accents.add(plan.scenario.accentDetail);
      floorColors.add(plan.scenario.floorMid);
      army = Math.max(40, army * 2);
    }

    expect(names.size).toBe(6);
    expect(accents.size).toBe(6);
    expect(floorColors.size).toBe(6);
  });

  it('varies gate option positions across different run seeds', () => {
    const sigs = new Set<string>();
    for (const seed of [101, 202, 303, 404, 505]) {
      const director = new LevelDirector(seed);
      const plan = director.generateSector(1, 5);
      const signature = plan.gates
        .map((g) => g.options.map((o) => `${Math.round(o.x)}:${o.op}`).join(','))
        .join('|');
      sigs.add(signature);
    }
    expect(sigs.size).toBeGreaterThan(2);
  });
});
