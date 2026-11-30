import { Hazard } from '../types/game.ts';
import { SwarmSystem } from './SwarmSystem.ts';

export interface HazardHitEvent {
  hazard: Hazard;
  cellsLost: number;
  x: number;
  y: number;
}

export class ObstacleSystem {
  step(
    hazards: Hazard[],
    dt: number,
    scrollSpeed: number,
    swarm: SwarmSystem,
    getBoundsAtY: (y: number) => { leftX: number; rightX: number }
  ): HazardHitEvent[] {
    const events: HazardHitEvent[] = [];
    const swarmHitRadius = Math.min(52, Math.max(16, swarm.effectiveRadius * 0.72));

    for (const hazard of hazards) {
      hazard.y += scrollSpeed * dt;
      if (hazard.hitFlash && hazard.hitFlash > 0) {
        hazard.hitFlash = Math.max(0, hazard.hitFlash - dt * 10);
      }
      if (hazard.kind === 'TOXIN_SPINNER') {
        hazard.rotation += dt * 4.2;
      } else if (hazard.kind === 'CHOLESTEROL') {
        hazard.rotation += dt * 0.4;
      }

      if (hazard.vx !== 0) {
        const bounds = getBoundsAtY(hazard.y);
        const minX = Math.max(hazard.patrolMinX, bounds.leftX + hazard.radius + 8);
        const maxX = Math.min(hazard.patrolMaxX, bounds.rightX - hazard.radius - 8);
        hazard.x += hazard.vx * dt;
        if (minX <= maxX) {
          if (hazard.x <= minX) {
            hazard.x = minX;
            hazard.vx = Math.abs(hazard.vx);
          } else if (hazard.x >= maxX) {
            hazard.x = maxX;
            hazard.vx = -Math.abs(hazard.vx);
          }
        }
      }

      const dx = swarm.centerX - hazard.x;
      const dy = swarm.centerY - hazard.y;
      const hitDist = swarmHitRadius + hazard.radius;
      const distSq = dx * dx + dy * dy;

      if (distSq < hitDist * hitDist && swarm.armyCount > 0) {
        const dist = Math.sqrt(distSq);
        const overlapRatio = Math.min(1, Math.max(0.35, (hitDist - dist) / Math.max(12, hazard.radius)));
        const cellsLost = swarm.applyLoss(hazard.dpsLoss * overlapRatio * dt);
        events.push({
          hazard,
          cellsLost,
          x: (swarm.centerX + hazard.x) * 0.5,
          y: (swarm.centerY + hazard.y) * 0.5
        });
      }
    }

    return events;
  }
}
