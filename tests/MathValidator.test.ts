import { describe, expect, it } from 'vitest';
import { MathValidator } from '../src/core/MathValidator.ts';
import { getScenarioForSector } from '../src/simulation/ScenarioCatalog.ts';
import { GAME_CONFIG, SectorPlan } from '../src/types/game.ts';

function makePlan(bossHp: number, gateValues: Array<['+' | '×', number]>): SectorPlan {
  return {
    sector: 1,
    scenario: getScenarioForSector(1),
    scrollSpeed: 240,
    length: GAME_CONFIG.SECTOR_LENGTH,
    wallSamples: [],
    hazards: [],
    enemies: [],
    gates: gateValues.map(([op, value], idx) => ({
      id: `row-${idx}`,
      y: GAME_CONFIG.SWARM_BASE_Y - (idx + 1) * 500,
      height: 46,
      speedX: 0,
      minX: 50,
      maxX: 490,
      triggered: false,
      options: [{ id: `opt-${idx}`, x: 50, width: 400, op, value, consumed: false }]
    })),
    boss: {
      id: 'boss-1',
      name: 'Test Boss',
      sector: 1,
      x: 270,
      y: -100,
      radius: 56,
      hp: bossHp,
      maxHp: bossHp,
      vx: 60,
      dps: 15,
      pulseTimer: 3,
      telegraphActive: false,
      pulseCooldown: 3,
      pulseRadius: 168,
      pulseX: 270,
      pulseY: 665,
      pulseWaveTimer: 0,
      hitFlash: 0
    }
  };
}

describe('MathValidator', () => {
  it('marks a sector valid when optimal routing meets REQUIRED_BOSS_RATIO * boss.hp', () => {
    const validator = new MathValidator();
    // 5 -> +25 (30) -> *2 (60) -> *3 (180) >= 1.15 * 120 (138)
    const plan = makePlan(120, [
      ['+', 25],
      ['×', 2],
      ['×', 3]
    ]);

    const res = validator.validateSector(plan, 5);
    expect(res.valid).toBe(true);
    expect(res.projectedArmyCount).toBe(180);
    expect(res.requiredArmyCount).toBe(138);
    expect(res.deficit).toBe(0);
  });

  it('detects mathematically impossible sectors and reports exact deficit', () => {
    const validator = new MathValidator();
    // 5 -> +10 (15) -> +15 (30) < 1.15 * 100 (115)
    const plan = makePlan(100, [
      ['+', 10],
      ['+', 15]
    ]);

    const res = validator.validateSector(plan, 5);
    expect(res.valid).toBe(false);
    expect(res.projectedArmyCount).toBe(30);
    expect(res.requiredArmyCount).toBe(115);
    expect(res.deficit).toBe(85);
  });
});
