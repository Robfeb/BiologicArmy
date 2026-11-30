import { BossEntity, EnemyGroup, GAME_CONFIG } from '../types/game.ts';
import { SwarmSystem } from './SwarmSystem.ts';

export interface EnemyStepResult {
  engaged: boolean;
  defeatedEnemies: EnemyGroup[];
  cellsLost: number;
}

export interface BossStepResult {
  engaged: boolean;
  telegraphStarted: boolean;
  pulseFired: boolean;
  pulseHit: boolean;
  bossDefeated: boolean;
  cellsLost: number;
}

const TELEGRAPH_DURATION = 1.15;

export class EnemySystem {
  stepEnemies(
    enemies: EnemyGroup[],
    dt: number,
    scrollSpeed: number,
    swarm: SwarmSystem,
    getBoundsAtY: (y: number) => { leftX: number; rightX: number },
    marchSpeed = 0
  ): EnemyStepResult {
    const defeatedEnemies: EnemyGroup[] = [];
    let engaged = false;
    let totalCellsLost = 0;

    const swarmEngageRadius = Math.min(62, Math.max(22, swarm.effectiveRadius * 0.86));

    for (let i = enemies.length - 1; i >= 0; i--) {
      const enemy = enemies[i]!;
      enemy.y += (scrollSpeed + marchSpeed) * dt;
      if (enemy.hitFlash && enemy.hitFlash > 0) {
        enemy.hitFlash = Math.max(0, enemy.hitFlash - dt * 10);
      }

      if (enemy.vx !== 0) {
        const bounds = getBoundsAtY(enemy.y);
        const minX = Math.max(enemy.patrolMinX, bounds.leftX + enemy.radius + 8);
        const maxX = Math.min(enemy.patrolMaxX, bounds.rightX - enemy.radius - 8);
        enemy.x += enemy.vx * dt;
        if (minX <= maxX) {
          if (enemy.x <= minX) {
            enemy.x = minX;
            enemy.vx = Math.abs(enemy.vx);
          } else if (enemy.x >= maxX) {
            enemy.x = maxX;
            enemy.vx = -Math.abs(enemy.vx);
          }
        }
      }

      if (enemy.hp <= 0 || swarm.armyCount <= 0) {
        if (enemy.hp <= 0) {
          defeatedEnemies.push(enemy);
          enemies.splice(i, 1);
        }
        continue;
      }

      const dx = swarm.centerX - enemy.x;
      const dy = swarm.centerY - enemy.y;
      const engageDist = swarmEngageRadius + enemy.radius;
      if (dx * dx + dy * dy <= engageDist * engageDist) {
        engaged = true;
        const playerDps = swarm.armyCount * GAME_CONFIG.BASE_CELL_DPS;
        const activeEnemyDps = enemy.dps * (enemy.hp / enemy.maxHp);

        enemy.hp = Math.max(0, enemy.hp - playerDps * dt);
        totalCellsLost += swarm.applyLoss(activeEnemyDps * dt);

        if (enemy.hp <= 0) {
          defeatedEnemies.push(enemy);
          enemies.splice(i, 1);
        }
      }
    }

    return {
      engaged,
      defeatedEnemies,
      cellsLost: totalCellsLost
    };
  }

  stepBoss(
    boss: BossEntity,
    dt: number,
    swarm: SwarmSystem,
    leftWallX: number,
    rightWallX: number
  ): BossStepResult {
    let engaged = false;
    let telegraphStarted = false;
    let pulseFired = false;
    let pulseHit = false;
    let cellsLost = 0;

    // Descend smoothly into the upper-mid arena
    const targetBossY = 265;
    boss.y += (targetBossY - boss.y) * (1 - Math.exp(-5 * dt));

    // Lateral patrol inside vascular channel
    const minX = leftWallX + boss.radius + 18;
    const maxX = rightWallX - boss.radius - 18;
    boss.x += boss.vx * dt;
    if (minX <= maxX) {
      if (boss.x <= minX) {
        boss.x = minX;
        boss.vx = Math.abs(boss.vx);
      } else if (boss.x >= maxX) {
        boss.x = maxX;
        boss.vx = -Math.abs(boss.vx);
      }
    }

    if (boss.hitFlash > 0) {
      boss.hitFlash = Math.max(0, boss.hitFlash - dt * 5);
    }
    if (boss.pulseWaveTimer > 0) {
      boss.pulseWaveTimer = Math.max(0, boss.pulseWaveTimer - dt);
    }

    // Player remains at fixed vertical position, steering left and right only
    swarm.targetY = GAME_CONFIG.SWARM_BASE_Y;

    // Pulse / shockwave telegraph & detonation cycle aimed at swarm's lane
    const pulseDangerRadius = boss.radius + 74;
    boss.pulseRadius = pulseDangerRadius;

    boss.pulseTimer -= dt;
    if (!boss.telegraphActive && boss.pulseTimer <= TELEGRAPH_DURATION) {
      boss.telegraphActive = true;
      boss.pulseX = Math.max(
        leftWallX + pulseDangerRadius * 0.55,
        Math.min(rightWallX - pulseDangerRadius * 0.55, swarm.centerX)
      );
      boss.pulseY = swarm.centerY;
      telegraphStarted = true;
    }

    if (boss.pulseTimer <= 0) {
      boss.telegraphActive = false;
      boss.pulseTimer = boss.pulseCooldown;
      boss.pulseWaveTimer = 0.42;
      pulseFired = true;

      const distToSwarm = Math.hypot(swarm.centerX - boss.pulseX, swarm.centerY - boss.pulseY);
      if (distToSwarm <= pulseDangerRadius + Math.min(26, swarm.effectiveRadius * 0.35)) {
        pulseHit = true;
        const burstLoss = Math.max(10, Math.round(boss.dps * 1.15 + swarm.armyCount * 0.22));
        cellsLost += swarm.applyLoss(burstLoss);
      }
    }

    // Direct contact damage exchange
    const swarmEngageRadius = Math.min(62, Math.max(24, swarm.effectiveRadius * 0.85));
    const contactDist = boss.radius + swarmEngageRadius + 24;
    const dist = Math.hypot(swarm.centerX - boss.x, swarm.centerY - boss.y);

    if (dist <= contactDist && boss.hp > 0 && swarm.armyCount > 0) {
      engaged = true;
      boss.hitFlash = Math.min(1, boss.hitFlash + dt * 4);
      const playerDps = swarm.armyCount * GAME_CONFIG.BASE_CELL_DPS;
      const bossDps = boss.dps * (boss.hp / boss.maxHp);

      boss.hp = Math.max(0, boss.hp - playerDps * dt);
      cellsLost += swarm.applyLoss(bossDps * dt);
    }

    return {
      engaged,
      telegraphStarted,
      pulseFired,
      pulseHit,
      bossDefeated: boss.hp <= 0,
      cellsLost
    };
  }
}
