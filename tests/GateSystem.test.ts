import { describe, expect, it } from 'vitest';
import { GateSystem } from '../src/simulation/GateSystem.ts';
import { SwarmSystem } from '../src/simulation/SwarmSystem.ts';
import { GateRow } from '../src/types/game.ts';

describe('GateSystem', () => {
  it('triggers aligned option once and marks row triggered', () => {
    const gateSystem = new GateSystem();
    const swarm = new SwarmSystem(10);
    swarm.centerX = 360;

    const row: GateRow = {
      id: 'row-1',
      y: 680,
      height: 46,
      speedX: 0,
      minX: 50,
      maxX: 490,
      triggered: false,
      options: [
        { id: 'opt-left', x: 50, width: 200, op: '+', value: 15, consumed: false },
        { id: 'opt-right', x: 270, width: 200, op: '×', value: 2, consumed: false }
      ]
    };

    const events1 = gateSystem.step([row], 0.1, 200, swarm, 700);
    expect(events1).toHaveLength(1);
    expect(events1[0]!.option.id).toBe('opt-right');
    expect(swarm.armyCount).toBe(20);
    expect(row.triggered).toBe(true);
    expect(row.options[1]!.consumed).toBe(true);
    expect(row.options[0]!.consumed).toBe(false);

    // Subsequent ticks must never double-trigger the same row
    const events2 = gateSystem.step([row], 0.1, 200, swarm, 700);
    expect(events2).toHaveLength(0);
    expect(swarm.armyCount).toBe(20);
  });

  it('oscillates moving gate rows strictly within [minX, maxX]', () => {
    const gateSystem = new GateSystem();
    const swarm = new SwarmSystem(10);

    const row: GateRow = {
      id: 'moving-row',
      y: 200,
      height: 46,
      speedX: 120,
      minX: 60,
      maxX: 480,
      triggered: false,
      options: [
        { id: 'opt-1', x: 100, width: 120, op: '+', value: 10, consumed: false },
        { id: 'opt-2', x: 230, width: 120, op: '×', value: 2, consumed: false }
      ]
    };

    for (let i = 0; i < 60; i++) {
      gateSystem.step([row], 0.05, 0, swarm, 700);
      expect(row.options[0]!.x).toBeGreaterThanOrEqual(row.minX - 0.001);
      expect(row.options[1]!.x + row.options[1]!.width).toBeLessThanOrEqual(row.maxX + 0.001);
    }
  });

  it('does not trigger side-lane gates when swarm marches through the open center lane', () => {
    const gateSystem = new GateSystem();
    const swarm = new SwarmSystem(15);
    swarm.centerX = 270;

    const row: GateRow = {
      id: 'train-row',
      y: 680,
      height: 38,
      speedX: 0,
      minX: 54,
      maxX: 486,
      triggered: false,
      options: [
        { id: 'left-lane', x: 54, width: 120, op: '+', value: 5, consumed: false },
        { id: 'right-lane', x: 366, width: 120, op: '+', value: 25, consumed: false }
      ]
    };

    const events = gateSystem.step([row], 0.1, 200, swarm, 700);
    expect(events).toHaveLength(0);
    expect(row.triggered).toBe(false);
    expect(swarm.armyCount).toBe(15);
  });
});
