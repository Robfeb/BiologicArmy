import { GateOption, GateRow } from '../types/game.ts';
import { SwarmSystem } from './SwarmSystem.ts';

export interface GateTriggerEvent {
  row: GateRow;
  option: GateOption;
  delta: number;
  x: number;
  y: number;
}

export class GateSystem {
  step(
    rows: GateRow[],
    dt: number,
    scrollSpeed: number,
    swarm: SwarmSystem,
    triggerY: number
  ): GateTriggerEvent[] {
    const events: GateTriggerEvent[] = [];

    for (const row of rows) {
      row.y += scrollSpeed * dt;

      if (row.speedX !== 0 && !row.triggered && row.options.length > 0) {
        const firstOpt = row.options[0]!;
        const lastOpt = row.options[row.options.length - 1]!;
        const spanLeft = firstOpt.x;
        const spanRight = lastOpt.x + lastOpt.width;

        let shift = row.speedX * dt;
        if (spanLeft + shift < row.minX) {
          shift = row.minX - spanLeft;
          row.speedX = Math.abs(row.speedX);
        } else if (spanRight + shift > row.maxX) {
          shift = row.maxX - spanRight;
          row.speedX = -Math.abs(row.speedX);
        }

        for (const opt of row.options) {
          opt.x += shift;
        }
      }

      if (!row.triggered && row.options.length > 0) {
        const rowCenterY = row.y + row.height * 0.5;
        if (rowCenterY >= triggerY && row.y - row.height <= triggerY + 36) {
          const chosen = this.pickOptionForX(row.options, swarm.centerX);
          if (chosen) {
            row.triggered = true;
            chosen.consumed = true;
            const delta = swarm.applyGateMath(chosen.op, chosen.value);
            events.push({
              row,
              option: chosen,
              delta,
              x: chosen.x + chosen.width * 0.5,
              y: rowCenterY
            });
          }
        }
      }
    }

    return events;
  }

  pickOptionForX(options: GateOption[], x: number): GateOption | null {
    const margin = 10;
    let best: GateOption | null = null;
    let bestDist = Infinity;

    for (const opt of options) {
      if (x >= opt.x && x <= opt.x + opt.width) {
        return opt;
      }
      if (x >= opt.x - margin && x <= opt.x + opt.width + margin) {
        const center = opt.x + opt.width * 0.5;
        const dist = Math.abs(x - center);
        if (dist < bestDist) {
          bestDist = dist;
          best = opt;
        }
      }
    }

    return best;
  }
}
