import { BossEntity, EnemyGroup, GAME_CONFIG, Hazard, Projectile } from '../types/game.ts';
import { SwarmSystem } from './SwarmSystem.ts';

export interface WeaponImpactEvent {
  x: number;
  y: number;
  damage: number;
  isBoss: boolean;
  isBarrel?: boolean;
}

export interface WeaponStepResult {
  impacts: WeaponImpactEvent[];
  defeatedEnemies: EnemyGroup[];
  brokenBarrels: Hazard[];
  bossDefeated: boolean;
}

const FIRE_INTERVAL = 0.18;
const PROJECTILE_SPEED = 800;
const MAX_SHOTS_PER_VOLLEY = 28;
const MAX_ACTIVE_PROJECTILES = 180;

export class WeaponSystem {
  projectiles: Projectile[] = [];
  muzzleFlashTimer = 0;
  private fireTimer = 0;
  private nextId = 1;

  reset(): void {
    this.projectiles = [];
    this.muzzleFlashTimer = 0;
    this.fireTimer = 0;
    this.nextId = 1;
  }

  static computeShotsPerVolley(armyCount: number): number {
    if (armyCount <= 0) return 0;
    return Math.min(MAX_SHOTS_PER_VOLLEY, Math.max(1, Math.floor(armyCount)));
  }

  step(
    dt: number,
    swarm: SwarmSystem,
    enemies: EnemyGroup[],
    boss: BossEntity | null,
    canFire: boolean,
    hazards: Hazard[] = []
  ): WeaponStepResult {
    const impacts: WeaponImpactEvent[] = [];
    const defeatedEnemies: EnemyGroup[] = [];
    const brokenBarrels: Hazard[] = [];
    let bossDefeated = false;

    if (this.muzzleFlashTimer > 0) {
      this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt * 10);
    }

    if (canFire && swarm.armyCount > 0) {
      this.fireTimer -= dt;
      while (this.fireTimer <= 0) {
        this.fireTimer += FIRE_INTERVAL;
        this.spawnVolley(swarm);
        this.muzzleFlashTimer = 1;
      }
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i]!;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      if (p.life <= 0 || p.y < -40 || p.x < -20 || p.x > GAME_CONFIG.LOGICAL_WIDTH + 20) {
        this.projectiles.splice(i, 1);
        continue;
      }

      let hit = false;

      // 1. Check boss collision if active
      if (boss && boss.hp > 0) {
        const dx = p.x - boss.x;
        const dy = p.y - boss.y;
        const hitR = boss.radius + p.radius;
        if (dx * dx + dy * dy <= hitR * hitR) {
          boss.hp = Math.max(0, boss.hp - p.damage);
          boss.hitFlash = Math.min(1, boss.hitFlash + 0.35);
          impacts.push({ x: p.x, y: p.y, damage: p.damage, isBoss: true });
          if (boss.hp <= 0) {
            bossDefeated = true;
          }
          hit = true;
        }
      }

      // 2. Check pathogen groups
      if (!hit) {
        for (let j = enemies.length - 1; j >= 0; j--) {
          const enemy = enemies[j]!;
          if (enemy.y < -60 || enemy.hp <= 0) continue;

          const dx = p.x - enemy.x;
          const dy = p.y - enemy.y;
          const hitR = enemy.radius + p.radius;
          if (dx * dx + dy * dy <= hitR * hitR) {
            enemy.hp = Math.max(0, enemy.hp - p.damage);
            enemy.hitFlash = 1;
            impacts.push({ x: p.x, y: p.y, damage: p.damage, isBoss: false });
            if (enemy.hp <= 0) {
              defeatedEnemies.push(enemy);
              enemies.splice(j, 1);
            }
            hit = true;
            break;
          }
        }
      }

      // 3. Check shootable BIO_BARREL capsules
      if (!hit) {
        for (let j = hazards.length - 1; j >= 0; j--) {
          const haz = hazards[j]!;
          if (haz.kind !== 'BIO_BARREL' || haz.y < -60 || (haz.hp ?? 0) <= 0) continue;

          const dx = p.x - haz.x;
          const dy = p.y - haz.y;
          const hitR = haz.radius + p.radius;
          if (dx * dx + dy * dy <= hitR * hitR) {
            haz.hp = Math.max(0, (haz.hp ?? 1) - p.damage);
            haz.hitFlash = 1;
            impacts.push({ x: p.x, y: p.y, damage: p.damage, isBoss: false, isBarrel: true });
            if (haz.hp <= 0) {
              if (haz.rewardCells && haz.rewardCells > 0) {
                swarm.applyGateMath('+', haz.rewardCells);
              }
              brokenBarrels.push(haz);
              hazards.splice(j, 1);
            }
            hit = true;
            break;
          }
        }
      }

      if (hit) {
        this.projectiles.splice(i, 1);
      }
    }

    return { impacts, defeatedEnemies, brokenBarrels, bossDefeated };
  }

  private spawnVolley(swarm: SwarmSystem): void {
    const shotsCount = WeaponSystem.computeShotsPerVolley(swarm.armyCount);
    if (shotsCount <= 0) return;

    const totalVolleyDamage = swarm.armyCount * GAME_CONFIG.BASE_CELL_DPS * FIRE_INTERVAL;
    const damagePerShot = totalVolleyDamage / shotsCount;
    const powerScale = Math.min(1.8, 1 + Math.max(0, swarm.armyCount - MAX_SHOTS_PER_VOLLEY) / 140);
    const radius = 4.2 * powerScale;

    const cellCount = swarm.cells.length;
    for (let i = 0; i < shotsCount; i++) {
      if (this.projectiles.length >= MAX_ACTIVE_PROJECTILES) {
        this.projectiles.shift();
      }

      let spawnX = swarm.centerX;
      let spawnY = swarm.centerY - 12;

      if (cellCount > 0) {
        const cellIdx = Math.floor((i / shotsCount) * cellCount) % cellCount;
        const cell = swarm.cells[cellIdx]!;
        spawnX = swarm.centerX + cell.offsetX * 0.55;
        spawnY = swarm.centerY + cell.offsetY * 0.65 - cell.radius;
      }

      const relX = spawnX - swarm.centerX;
      const vx = -relX * 1.15;

      this.projectiles.push({
        id: `shot-${this.nextId++}`,
        x: spawnX,
        y: spawnY,
        vx,
        vy: -PROJECTILE_SPEED,
        radius,
        damage: damagePerShot,
        life: 1.45
      });
    }
  }
}
