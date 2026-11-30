import { describe, expect, it } from 'vitest';
import { SwarmSystem } from '../src/simulation/SwarmSystem.ts';
import { GAME_CONFIG } from '../src/types/game.ts';

describe('SwarmSystem', () => {
  it('starts at INITIAL_ARMY_COUNT and applies + and × gate math accurately', () => {
    const swarm = new SwarmSystem();
    expect(swarm.armyCount).toBe(GAME_CONFIG.INITIAL_ARMY_COUNT);
    expect(swarm.visibleCount).toBe(GAME_CONFIG.INITIAL_ARMY_COUNT);

    swarm.applyGateMath('+', 15);
    expect(swarm.armyCount).toBe(20);

    swarm.applyGateMath('×', 3);
    expect(swarm.armyCount).toBe(60);
  });

  it('caps visible cells at MAX_VISIBLE_CELLS and scales radius above cap', () => {
    const swarm = new SwarmSystem(5);
    swarm.applyGateMath('+', 495);

    expect(swarm.armyCount).toBe(500);
    expect(swarm.visibleCount).toBe(GAME_CONFIG.MAX_VISIBLE_CELLS);
    expect(swarm.cells.length).toBe(GAME_CONFIG.MAX_VISIBLE_CELLS);
    expect(swarm.cellRadiusScale).toBeGreaterThan(1);
  });

  it('accumulates fractional losses cleanly and clamps at zero', () => {
    const swarm = new SwarmSystem(3);
    expect(swarm.applyLoss(0.4)).toBe(0);
    expect(swarm.armyCount).toBe(3);

    expect(swarm.applyLoss(0.7)).toBe(1);
    expect(swarm.armyCount).toBe(2);

    expect(swarm.applyLoss(10)).toBe(2);
    expect(swarm.armyCount).toBe(0);
  });

  it('constrains swarm center and cells within vascular walls and drains when tightly squeezed', () => {
    const swarm = new SwarmSystem(180);
    swarm.centerX = 40;

    // Narrow channel [200 .. 310] -> width 110 < swarm diameter
    const res = swarm.step(0.5, -100, -200, 200, 310);

    expect(swarm.centerX).toBeGreaterThanOrEqual(200);
    expect(swarm.centerX).toBeLessThanOrEqual(310);
    expect(res.squeezed).toBe(true);
    expect(res.wallDrainLoss).toBeGreaterThan(0);

    for (const cell of swarm.cells) {
      const worldX = swarm.centerX + cell.offsetX;
      expect(worldX).toBeGreaterThanOrEqual(200);
      expect(worldX).toBeLessThanOrEqual(310);
    }
  });
});
