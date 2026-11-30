import { GAME_CONFIG, GateOption, SectorPlan, ValidationResult } from '../types/game.ts';

export class MathValidator {
  static evaluateGateOption(currentCount: number, option: GateOption): number {
    switch (option.op) {
      case '+':
        return Math.max(0, Math.floor(currentCount + option.value));
      case '×':
        return Math.max(0, Math.floor(currentCount * option.value));
      case '-':
        return Math.max(0, Math.floor(currentCount - option.value));
      case '÷':
        return Math.max(0, Math.floor(currentCount / Math.max(1, option.value)));
    }
  }

  static pickBestGateValue(currentCount: number, options: GateOption[]): number {
    let best = currentCount;
    for (const opt of options) {
      const candidate = MathValidator.evaluateGateOption(currentCount, opt);
      if (candidate > best) {
        best = candidate;
      }
    }
    return best;
  }

  validateSector(plan: SectorPlan, startArmyCount: number): ValidationResult {
    interface TimelineEvent {
      dist: number;
      kind: 'gate' | 'enemy' | 'hazard';
      gateOptions?: GateOption[];
      enemyHp?: number;
      enemyDps?: number;
      enemyRadius?: number;
      hazardLoss?: number;
      hazardRadius?: number;
    }

    const events: TimelineEvent[] = [];

    for (const row of plan.gates) {
      events.push({
        dist: GAME_CONFIG.SWARM_BASE_Y - row.y,
        kind: 'gate',
        gateOptions: row.options
      });
    }

    for (const enemy of plan.enemies) {
      events.push({
        dist: GAME_CONFIG.SWARM_BASE_Y - enemy.y,
        kind: 'enemy',
        enemyHp: enemy.hp,
        enemyDps: enemy.dps,
        enemyRadius: enemy.radius
      });
    }

    for (const hazard of plan.hazards) {
      if (hazard.kind === 'BIO_BARREL') continue;
      events.push({
        dist: GAME_CONFIG.SWARM_BASE_Y - hazard.y,
        kind: 'hazard',
        hazardLoss: hazard.dpsLoss,
        hazardRadius: hazard.radius
      });
    }

    events.sort((a, b) => a.dist - b.dist);

    let count = Math.max(0, Math.floor(startArmyCount));

    for (const ev of events) {
      if (ev.kind === 'gate' && ev.gateOptions && ev.gateOptions.length > 0) {
        count = MathValidator.pickBestGateValue(count, ev.gateOptions);
      } else if (ev.kind === 'enemy' && ev.enemyHp !== undefined && ev.enemyDps !== undefined) {
        // Baseline attrition: skilled routing avoids narrow patrols, but engages unavoidable/wide clusters
        const radius = ev.enemyRadius ?? 28;
        const engageFactor = radius >= 34 ? 0.85 : 0.45;
        const playerDps = Math.max(1, count * GAME_CONFIG.BASE_CELL_DPS);
        const fightDuration = ev.enemyHp / playerDps;
        const loss = ev.enemyDps * 0.55 * fightDuration * engageFactor;
        count = Math.max(1, Math.floor(count - loss));
      } else if (ev.kind === 'hazard' && ev.hazardLoss !== undefined) {
        // Skilled routing grazes ~20% of baseline hazard contact
        const grazeSeconds = 0.16;
        const loss = ev.hazardLoss * grazeSeconds;
        count = Math.max(1, Math.floor(count - loss));
      }
    }

    const requiredArmyCount = Math.ceil(GAME_CONFIG.REQUIRED_BOSS_RATIO * plan.boss.hp);
    const deficit = Math.max(0, requiredArmyCount - count);

    return {
      valid: count >= requiredArmyCount,
      projectedArmyCount: count,
      requiredArmyCount,
      deficit
    };
  }
}
