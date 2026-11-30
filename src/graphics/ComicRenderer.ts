import { SwarmSystem } from '../simulation/SwarmSystem.ts';
import {
  BossEntity,
  ComicPopup,
  EnemyGroup,
  GAME_CONFIG,
  GateRow,
  Hazard,
  InkParticle,
  Projectile,
  ScenarioTheme,
  VascularSegment
} from '../types/game.ts';
import { BakedAssets } from './ComicAssetBaker.ts';

export interface RenderFrameData {
  time: number;
  distance: number;
  shakeOffsetX: number;
  shakeOffsetY: number;
  scenario: ScenarioTheme;
  segment: VascularSegment;
  swarm: SwarmSystem;
  gates: GateRow[];
  hazards: Hazard[];
  enemies: EnemyGroup[];
  boss: BossEntity | null;
  projectiles: Projectile[];
  muzzleFlash: number;
  particles: InkParticle[];
  popups: ComicPopup[];
  squeezed: boolean;
}

const HORIZON_Y = 82;

export class ComicRenderer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly assets: BakedAssets;

  constructor(ctx: CanvasRenderingContext2D, assets: BakedAssets) {
    this.ctx = ctx;
    this.assets = assets;
  }

  private project(worldX: number, worldY: number): { x: number; y: number; scale: number } {
    const cx = GAME_CONFIG.LOGICAL_WIDTH * 0.5;
    const h = GAME_CONFIG.LOGICAL_HEIGHT;
    const t = worldY / h;
    const clampedT = Math.max(0, t);
    const scale = Math.max(0.36, 0.42 + 0.64 * t);
    const y =
      t >= 0
        ? HORIZON_Y + Math.pow(clampedT, 1.12) * (h - HORIZON_Y)
        : HORIZON_Y + t * (h - HORIZON_Y);
    const x = cx + (worldX - cx) * scale;
    return { x, y, scale };
  }

  render(frame: RenderFrameData): void {
    const ctx = this.ctx;
    const w = GAME_CONFIG.LOGICAL_WIDTH;
    const h = GAME_CONFIG.LOGICAL_HEIGHT;

    ctx.save();
    ctx.clearRect(0, 0, w, h);
    ctx.translate(frame.shakeOffsetX, frame.shakeOffsetY);

    this.drawDeepTissue(frame.distance, frame.scenario, frame.time);
    this.drawVascularWalls(frame.segment, frame.distance, frame.scenario);
    this.drawGates(frame.gates, frame.time);
    this.drawHazards(frame.hazards);
    this.drawEnemies(frame.enemies, frame.time);
    if (frame.boss) {
      this.drawBoss(frame.boss, frame.time);
    }
    this.drawProjectiles(frame.projectiles);
    this.drawSwarm(frame.swarm, frame.time, frame.squeezed, frame.muzzleFlash);
    this.drawParticles(frame.particles);
    this.drawPopups(frame.popups);

    ctx.restore();
  }

  private drawDeepTissue(distance: number, scenario: ScenarioTheme, time: number): void {
    const ctx = this.ctx;
    const w = GAME_CONFIG.LOGICAL_WIDTH;
    const h = GAME_CONFIG.LOGICAL_HEIGHT;

    const bgGrad = ctx.createLinearGradient(0, 0, w, 0);
    bgGrad.addColorStop(0, scenario.bgTop);
    bgGrad.addColorStop(0.5, scenario.bgMid);
    bgGrad.addColorStop(1, scenario.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Overlay pre-baked organic tissue stipple texture at low alpha
    ctx.save();
    ctx.globalAlpha = 0.28;
    const tile = this.assets.deepTissueTile;
    const tileH = tile.height;
    const offset = ((distance * 0.4) % tileH + tileH) % tileH;
    ctx.drawImage(tile, 0, offset - tileH);
    ctx.drawImage(tile, 0, offset);
    if (offset + tileH < h) {
      ctx.drawImage(tile, 0, offset + tileH);
    }
    ctx.restore();

    this.drawScenarioBackdropAccents(distance, scenario, time);

    // Subtle atmospheric horizon fog at the top of the vessel bridge
    const fogGrad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 95);
    fogGrad.addColorStop(0, scenario.fogColor);
    fogGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = fogGrad;
    ctx.fillRect(0, 0, w, HORIZON_Y + 95);
  }

  private drawScenarioBackdropAccents(
    distance: number,
    scenario: ScenarioTheme,
    time: number
  ): void {
    const ctx = this.ctx;
    const w = GAME_CONFIG.LOGICAL_WIDTH;
    const h = GAME_CONFIG.LOGICAL_HEIGHT;
    const scroll = distance * 0.35;

    ctx.save();
    switch (scenario.accentDetail) {
      case 'CAPILLARY': {
        ctx.strokeStyle = 'rgba(255, 71, 120, 0.16)';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        for (const xBase of [70, w - 70]) {
          ctx.beginPath();
          for (let y = 0; y <= h; y += 28) {
            const x = xBase + Math.sin((y - scroll) * 0.018 + xBase) * 24;
            if (y === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        break;
      }
      case 'CARTILAGE': {
        ctx.strokeStyle = 'rgba(154, 178, 255, 0.14)';
        ctx.lineWidth = 10;
        for (let i = 0; i < 8; i++) {
          const y = ((i * 135 + scroll) % (h + 120)) - 60;
          ctx.beginPath();
          ctx.ellipse(w * 0.5, y, 225, 22, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      }
      case 'LYMPH': {
        for (let i = 0; i < 10; i++) {
          const x = i % 2 === 0 ? 46 + (i % 3) * 18 : w - 46 - (i % 3) * 18;
          const y = ((i * 110 + scroll) % (h + 100)) - 50;
          const r = 14 + (i % 3) * 6;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(44, 230, 155, 0.16)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(111, 247, 192, 0.24)';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
        break;
      }
      case 'ACID': {
        for (let i = 0; i < 12; i++) {
          const x = i % 2 === 0 ? 38 + (i * 13) % 52 : w - 38 - (i * 13) % 52;
          const y = ((i * 95 + scroll * 1.15) % (h + 80)) - 40;
          const r = 9 + Math.sin(time * 4 + i) * 3 + (i % 3) * 4;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 190, 11, 0.18)';
          ctx.fill();
        }
        break;
      }
      case 'SYNAPSE': {
        ctx.strokeStyle = 'rgba(109, 244, 255, 0.22)';
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 7; i++) {
          const y = ((i * 150 + scroll) % (h + 120)) - 60;
          const sideX = i % 2 === 0 ? 18 : w - 18;
          const targetX = i % 2 === 0 ? 110 : w - 110;
          ctx.beginPath();
          ctx.moveTo(sideX, y - 30);
          ctx.lineTo(targetX, y);
          ctx.lineTo(sideX + (i % 2 === 0 ? 30 : -30), y + 40);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(targetX, y, 4 + Math.sin(time * 6 + i) * 1.5, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(109, 244, 255, 0.35)';
          ctx.fill();
        }
        break;
      }
      case 'MARROW': {
        ctx.strokeStyle = 'rgba(255, 190, 11, 0.14)';
        ctx.lineWidth = 7;
        for (let i = 0; i < 8; i++) {
          const y = ((i * 130 + scroll) % (h + 100)) - 50;
          const left = i % 2 === 0;
          ctx.beginPath();
          ctx.arc(left ? 10 : w - 10, y, 58, 0, Math.PI * 2);
          ctx.stroke();
        }
        break;
      }
    }
    ctx.restore();
  }

  private drawVascularWalls(
    segment: VascularSegment,
    distance: number,
    scenario: ScenarioTheme
  ): void {
    const ctx = this.ctx;
    const w = GAME_CONFIG.LOGICAL_WIDTH;
    const h = GAME_CONFIG.LOGICAL_HEIGHT;
    const step = 22;

    const leftPts: Array<{ x: number; y: number }> = [];
    const rightPts: Array<{ x: number; y: number }> = [];

    for (let wy = 0; wy <= h + 22; wy += step) {
      const worldY = wy - distance;
      const organicRipple =
        Math.sin(worldY * 0.032) * 4.5 + Math.cos(worldY * 0.071) * 2.0;
      const pl = this.project(segment.leftWallX(wy) + organicRipple, wy);
      const pr = this.project(segment.rightWallX(wy) - organicRipple, wy);
      leftPts.push({ x: pl.x, y: pl.y });
      rightPts.push({ x: pr.x, y: pr.y });
    }

    // Vessel bridge floor surface inside the walls
    if (leftPts.length > 1 && rightPts.length > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(leftPts[0]!.x, leftPts[0]!.y);
      for (const p of leftPts) ctx.lineTo(p.x, p.y);
      for (let i = rightPts.length - 1; i >= 0; i--) {
        ctx.lineTo(rightPts[i]!.x, rightPts[i]!.y);
      }
      ctx.closePath();

      const floorGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, h);
      floorGrad.addColorStop(0, scenario.floorTop);
      floorGrad.addColorStop(0.5, scenario.floorMid);
      floorGrad.addColorStop(1, scenario.floorBottom);
      ctx.fillStyle = floorGrad;
      ctx.fill();

      ctx.clip();

      // Bronchial cartilage floor ribs
      if (scenario.accentDetail === 'CARTILAGE') {
        ctx.strokeStyle = 'rgba(154, 178, 255, 0.16)';
        ctx.lineWidth = 6;
        for (let wy = ((distance % 140) - 140); wy <= h + 40; wy += 140) {
          const pl = this.project(segment.leftWallX(wy), wy);
          const pr = this.project(segment.rightWallX(wy), wy);
          ctx.beginPath();
          ctx.moveTo(pl.x, pl.y);
          ctx.quadraticCurveTo((pl.x + pr.x) * 0.5, pl.y + 16, pr.x, pr.y);
          ctx.stroke();
        }
      }

      // Subtle receding 3-lane guide tracks along the biological bridge
      for (const laneFrac of [0.34, 0.66]) {
        const laneX = w * laneFrac;
        ctx.beginPath();
        for (let wy = 0; wy <= h; wy += 40) {
          const worldLaneX =
            segment.leftWallX(wy) + (segment.rightWallX(wy) - segment.leftWallX(wy)) * laneFrac;
          const p = this.project(worldLaneX || laneX, wy);
          if (wy === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = scenario.laneGuide;
        ctx.lineWidth = 3;
        ctx.setLineDash([16, 18]);
        ctx.lineDashOffset = -(distance * 0.9);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Left muscular vascular wall
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-20, HORIZON_Y - 12);
    for (const p of leftPts) ctx.lineTo(p.x, p.y);
    ctx.lineTo(-20, h + 24);
    ctx.closePath();

    const leftGrad = ctx.createLinearGradient(0, 0, 170, 0);
    leftGrad.addColorStop(0, scenario.wallDark);
    leftGrad.addColorStop(0.75, scenario.wallMid);
    leftGrad.addColorStop(1, scenario.wallEdge);
    ctx.fillStyle = leftGrad;
    ctx.fill();

    ctx.save();
    ctx.clip();
    if (this.assets.halftones.tissueGrain) {
      ctx.translate(0, distance % 96);
      ctx.fillStyle = this.assets.halftones.tissueGrain;
      ctx.fillRect(-20, -120, 290, h + 260);
    }
    ctx.restore();

    if (this.assets.halftones.inkDots) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = this.assets.halftones.inkDots;
      ctx.fillRect(-20, 0, 120, h + 48);
      ctx.restore();
    }

    ctx.beginPath();
    leftPts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x - 4, p.y);
      else ctx.lineTo(p.x - 4, p.y);
    });
    ctx.strokeStyle = scenario.wallRim;
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.beginPath();
    leftPts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = '#110C14';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    // Right muscular vascular wall
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(w + 20, HORIZON_Y - 12);
    for (const p of rightPts) ctx.lineTo(p.x, p.y);
    ctx.lineTo(w + 20, h + 24);
    ctx.closePath();

    const rightGrad = ctx.createLinearGradient(w - 170, 0, w, 0);
    rightGrad.addColorStop(0, scenario.wallEdge);
    rightGrad.addColorStop(0.25, scenario.wallMid);
    rightGrad.addColorStop(1, scenario.wallDark);
    ctx.fillStyle = rightGrad;
    ctx.fill();

    ctx.save();
    ctx.clip();
    if (this.assets.halftones.tissueGrain) {
      ctx.translate(0, distance % 96);
      ctx.fillStyle = this.assets.halftones.tissueGrain;
      ctx.fillRect(w - 270, -120, 290, h + 260);
    }
    ctx.restore();

    if (this.assets.halftones.inkDots) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = this.assets.halftones.inkDots;
      ctx.fillRect(w - 100, 0, 120, h + 48);
      ctx.restore();
    }

    ctx.beginPath();
    rightPts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x + 4, p.y);
      else ctx.lineTo(p.x + 4, p.y);
    });
    ctx.strokeStyle = scenario.wallRim;
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.beginPath();
    rightPts.forEach((p, idx) => {
      if (idx === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.strokeStyle = '#110C14';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }

  private drawGates(gates: GateRow[], time: number): void {
    const ctx = this.ctx;
    // Draw back-to-front so closer stacked gates overlap farther ones cleanly
    const sorted = [...gates].sort((a, b) => a.y - b.y);

    for (const row of sorted) {
      if (row.y < -80 || row.y > GAME_CONFIG.LOGICAL_HEIGHT + 80) continue;
      const centerProj = this.project(GAME_CONFIG.LOGICAL_WIDTH * 0.5, row.y + row.height * 0.5);

      for (const opt of row.options) {
        const isNegative = opt.op === '-' || opt.op === '÷';
        const isGolden = !isNegative && (opt.op === '×' || opt.value >= 20);
        const alpha = row.triggered ? (opt.consumed ? 0.18 : 0.32) : 0.96;

        const leftProj = this.project(opt.x, row.y + row.height * 0.5);
        const width = opt.width * centerProj.scale;
        const height = row.height * centerProj.scale;
        const x = leftProj.x;
        const y = leftProj.y - height * 0.72;
        const r = Math.max(4, 9 * centerProj.scale);

        ctx.save();
        ctx.globalAlpha = alpha;

        // Hard comic drop shadow
        ctx.fillStyle = '#110C14';
        this.roundRect(ctx, x + 3 * centerProj.scale, y + 4 * centerProj.scale, width, height, r);
        ctx.fill();

        const grad = ctx.createLinearGradient(x, y, x, y + height);
        if (isNegative) {
          grad.addColorStop(0, '#FF4778');
          grad.addColorStop(1, '#C81E4A');
        } else if (isGolden) {
          grad.addColorStop(0, '#FFE66D');
          grad.addColorStop(1, '#FFBE0B');
        } else {
          grad.addColorStop(0, '#6DF4FF');
          grad.addColorStop(1, '#19B5FE');
        }
        ctx.fillStyle = grad;
        this.roundRect(ctx, x, y, width, height, r);
        ctx.fill();

        ctx.save();
        this.roundRect(ctx, x, y, width, height, r);
        ctx.clip();

        const dotPat = isNegative
          ? this.assets.halftones.crimsonDots
          : isGolden
            ? this.assets.halftones.amberDots
            : this.assets.halftones.cyanDots;
        if (dotPat) {
          ctx.fillStyle = dotPat;
          ctx.fillRect(x, y + height * 0.45, width, height * 0.6);
        }

        if (isGolden && !row.triggered) {
          const sheenOffset = ((time * 90) % (width + 60)) - 30;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
          ctx.beginPath();
          ctx.moveTo(x + sheenOffset, y);
          ctx.lineTo(x + sheenOffset + 16 * centerProj.scale, y);
          ctx.lineTo(x + sheenOffset + 4 * centerProj.scale, y + height);
          ctx.lineTo(x + sheenOffset - 12 * centerProj.scale, y + height);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        this.roundRect(ctx, x, y, width, height, r);
        ctx.strokeStyle = '#110C14';
        ctx.lineWidth = Math.max(2, 3.6 * centerProj.scale);
        ctx.stroke();

        const label = `${opt.op}${opt.value}`;
        const fontSize = Math.max(11, Math.round(23 * centerProj.scale));
        ctx.font = `900 ${fontSize}px "Trebuchet MS", Impact, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(3, 5.5 * centerProj.scale);
        ctx.strokeStyle = '#110C14';
        ctx.strokeText(label, x + width * 0.5, y + height * 0.52);
        ctx.fillStyle = '#FFFDF7';
        ctx.fillText(label, x + width * 0.5, y + height * 0.52);

        if (row.speedX !== 0 && !row.triggered) {
          ctx.fillStyle = '#110C14';
          ctx.font = `900 ${Math.max(8, Math.round(11 * centerProj.scale))}px sans-serif`;
          ctx.fillText(row.speedX > 0 ? '▶' : '◀', x + width - 10 * centerProj.scale, y + 10 * centerProj.scale);
        }

        ctx.restore();
      }
    }
  }

  private drawHazards(hazards: Hazard[]): void {
    const ctx = this.ctx;
    const sorted = [...hazards].sort((a, b) => a.y - b.y);

    for (const h of sorted) {
      if (h.y < -80 || h.y > GAME_CONFIG.LOGICAL_HEIGHT + 80) continue;

      const p = this.project(h.x, h.y);
      const sprite =
        h.kind === 'BIO_BARREL'
          ? this.assets.bioBarrel
          : h.kind === 'TOXIN_SPINNER'
            ? this.assets.toxinSpinner
            : this.assets.cholesterol;
      const drawSize = h.radius * 2.55 * p.scale;

      ctx.save();
      ctx.translate(p.x, p.y);

      ctx.fillStyle = 'rgba(17, 12, 20, 0.36)';
      ctx.beginPath();
      ctx.ellipse(
        4 * p.scale,
        6 * p.scale,
        h.radius * 0.95 * p.scale,
        h.radius * 0.72 * p.scale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.save();
      ctx.rotate(h.rotation);
      ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
      ctx.restore();

      if (h.hitFlash && h.hitFlash > 0) {
        ctx.save();
        ctx.globalAlpha = h.hitFlash * 0.65;
        ctx.beginPath();
        ctx.arc(0, 0, h.radius * p.scale, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.restore();
      }

      if (h.kind === 'BIO_BARREL' && h.hp !== undefined) {
        const hpVal = Math.max(1, Math.ceil(h.hp));
        ctx.font = `900 ${Math.max(11, Math.round(15 * p.scale))}px "Trebuchet MS", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.lineWidth = Math.max(3, 4.5 * p.scale);
        ctx.strokeStyle = '#110C14';
        ctx.strokeText(`${hpVal}`, 0, -h.radius * p.scale - 6 * p.scale);
        ctx.fillStyle = '#FFE66D';
        ctx.fillText(`${hpVal}`, 0, -h.radius * p.scale - 6 * p.scale);
      }

      ctx.restore();
    }
  }

  private drawEnemies(enemies: EnemyGroup[], time: number): void {
    const ctx = this.ctx;
    const indexed = enemies.map((e, idx) => ({ e, idx })).sort((a, b) => a.e.y - b.e.y);

    for (const { e, idx } of indexed) {
      if (e.y < -90 || e.y > GAME_CONFIG.LOGICAL_HEIGHT + 90) continue;

      const p = this.project(e.x, e.y);
      const sprite = this.assets.pathogens[idx % this.assets.pathogens.length]!;
      const pulse = 1 + Math.sin(time * 7 + idx) * 0.04;
      const drawSize = e.radius * 2.75 * pulse * p.scale;

      ctx.save();
      ctx.translate(p.x, p.y);

      ctx.fillStyle = 'rgba(17, 12, 20, 0.38)';
      ctx.beginPath();
      ctx.ellipse(
        3 * p.scale,
        6 * p.scale,
        e.radius * 0.92 * p.scale,
        e.radius * 0.72 * p.scale,
        0,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);

      // Total Battle style crisp white hit-flash when struck by bullets
      if (e.hitFlash && e.hitFlash > 0) {
        ctx.save();
        ctx.globalAlpha = e.hitFlash * 0.72;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius * 1.04 * p.scale, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.restore();
      }

      // Show HP bar for larger pathogen clusters or damaged units
      if (e.maxHp >= 10 || e.hp < e.maxHp) {
        const hpVal = Math.max(1, Math.ceil(e.hp));
        const hpPct = Math.max(0, Math.min(1, e.hp / e.maxHp));
        const barW = Math.max(26, e.radius * 1.45 * p.scale);
        const barH = Math.max(4, 6.5 * p.scale);
        const barY = -e.radius * p.scale - 12 * p.scale;

        ctx.fillStyle = '#110C14';
        this.roundRect(ctx, -barW * 0.5 - 1.5, barY - 1.5, barW + 3, barH + 3, 3);
        ctx.fill();

        ctx.fillStyle = '#3B0D1E';
        ctx.fillRect(-barW * 0.5, barY, barW, barH);
        ctx.fillStyle = '#FF2A5F';
        ctx.fillRect(-barW * 0.5, barY, barW * hpPct, barH);

        if (e.radius >= 22) {
          ctx.font = `900 ${Math.max(10, Math.round(13 * p.scale))}px "Trebuchet MS", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.lineWidth = Math.max(2.5, 3.8 * p.scale);
          ctx.strokeStyle = '#110C14';
          ctx.strokeText(`${hpVal}`, 0, barY - 2);
          ctx.fillStyle = '#FFE66D';
          ctx.fillText(`${hpVal}`, 0, barY - 2);
        }
      }

      ctx.restore();
    }
  }

  private drawBoss(boss: BossEntity, time: number): void {
    const ctx = this.ctx;
    const bossProj = this.project(boss.x, boss.y);
    const pulseProj = this.project(boss.pulseX, boss.pulseY);

    if (boss.telegraphActive) {
      const progress = Math.max(0, Math.min(1, 1 - boss.pulseTimer / 1.15));
      const r = boss.pulseRadius * pulseProj.scale;
      ctx.save();

      ctx.beginPath();
      ctx.moveTo(bossProj.x, bossProj.y);
      ctx.lineTo(pulseProj.x, pulseProj.y);
      ctx.strokeStyle = 'rgba(255, 190, 11, 0.42)';
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 8]);
      ctx.stroke();

      ctx.translate(pulseProj.x, pulseProj.y);
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.85, 0, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 42, 95, ${0.14 + progress * 0.18})`;
      ctx.fill();

      if (this.assets.halftones.crimsonDots) {
        ctx.fillStyle = this.assets.halftones.crimsonDots;
        ctx.fill();
      }

      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.strokeStyle = '#FFBE0B';
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.beginPath();
      const innerR = Math.max(12, r * progress);
      ctx.ellipse(0, 0, innerR, innerR * 0.85, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#FF2A5F';
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.restore();
    }

    if (boss.pulseWaveTimer > 0) {
      const wavePct = 1 - boss.pulseWaveTimer / 0.42;
      const waveR = Math.max(18, boss.pulseRadius * pulseProj.scale * (0.4 + 0.65 * wavePct));
      ctx.save();
      ctx.translate(pulseProj.x, pulseProj.y);
      ctx.globalAlpha = 1 - wavePct;
      ctx.beginPath();
      ctx.ellipse(0, 0, waveR, waveR * 0.85, 0, 0, Math.PI * 2);
      ctx.strokeStyle = '#FFBE0B';
      ctx.lineWidth = 10 * (1 - wavePct * 0.6);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(bossProj.x, bossProj.y);

    const sprite = this.assets.bosses[(boss.sector - 1) % this.assets.bosses.length]!;
    const breathe = 1 + Math.sin(time * 4.5) * 0.035;
    const drawSize = boss.radius * 2.85 * breathe * bossProj.scale;

    ctx.fillStyle = 'rgba(17, 12, 20, 0.45)';
    ctx.beginPath();
    ctx.ellipse(
      6 * bossProj.scale,
      10 * bossProj.scale,
      boss.radius * 1.05 * bossProj.scale,
      boss.radius * 0.8 * bossProj.scale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);

    if (boss.hitFlash > 0) {
      ctx.save();
      ctx.globalAlpha = boss.hitFlash * 0.55;
      ctx.beginPath();
      ctx.arc(0, 0, boss.radius * 1.05 * bossProj.scale, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawProjectiles(projectiles: Projectile[]): void {
    const ctx = this.ctx;
    for (const p of projectiles) {
      const proj = this.project(p.x, p.y);
      const r = p.radius * proj.scale;

      ctx.save();
      ctx.translate(proj.x, proj.y);

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-p.vx * 0.02 * proj.scale, 16 * proj.scale);
      ctx.strokeStyle = 'rgba(41, 231, 205, 0.55)';
      ctx.lineWidth = r * 1.15;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.9, r * 1.65, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#29E7CD';
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, 2.4 * proj.scale);
      ctx.strokeStyle = '#110C14';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, -r * 0.35, r * 0.45, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFDF7';
      ctx.fill();

      ctx.restore();
    }
  }

  private drawSwarm(
    swarm: SwarmSystem,
    time: number,
    squeezed: boolean,
    muzzleFlash: number
  ): void {
    if (swarm.armyCount <= 0) return;

    const ctx = this.ctx;
    const scale = swarm.cellRadiusScale;
    const centerProj = this.project(swarm.centerX, swarm.centerY);

    if (swarm.armyCount > GAME_CONFIG.MAX_VISIBLE_CELLS) {
      ctx.save();
      ctx.translate(centerProj.x, centerProj.y);
      const haloR = (swarm.effectiveRadius + 10 + Math.sin(time * 6) * 3) * centerProj.scale;
      ctx.beginPath();
      ctx.ellipse(0, 0, haloR, haloR * 0.88, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(41, 231, 205, 0.14)';
      ctx.fill();
      ctx.setLineDash([10, 7]);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#FFBE0B';
      ctx.stroke();
      ctx.restore();
    }

    const indexedCells = swarm.cells
      .map((cell, idx) => ({ cell, idx }))
      .sort((a, b) => a.cell.offsetY - b.cell.offsetY);

    for (const { cell, idx } of indexedCells) {
      const sprite = this.assets.alliedCells[idx % this.assets.alliedCells.length]!;
      const p = this.project(swarm.centerX + cell.offsetX, swarm.centerY + cell.offsetY);
      const size = cell.radius * 2.55 * scale * p.scale;
      const stretchX = 1 + cell.squash;
      const stretchY = 1 - cell.squash * 0.45;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(stretchX, stretchY);
      ctx.drawImage(sprite, -size * 0.5, -size * 0.5, size, size);

      // Comic muzzle flash bursts on leading shooters
      if (muzzleFlash > 0.25 && idx < 24) {
        ctx.globalAlpha = muzzleFlash * 0.9;
        ctx.fillStyle = '#FFE66D';
        ctx.beginPath();
        ctx.arc(0, -size * 0.42, 4.2 * p.scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(0, -size * 0.44, 2.2 * p.scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    const badgeY = Math.min(
      GAME_CONFIG.LOGICAL_HEIGHT - 36,
      centerProj.y + Math.min(82, swarm.effectiveRadius + 24) * centerProj.scale
    );
    const label = `${swarm.armyCount}`;

    ctx.save();
    ctx.font = '900 20px "Trebuchet MS", Impact, sans-serif';
    const textW = ctx.measureText(label).width;
    const pillW = Math.max(46, textW + 22);
    const pillH = 28;
    const pillX = centerProj.x - pillW * 0.5;
    const pillY = badgeY - pillH * 0.5;

    ctx.fillStyle = '#110C14';
    this.roundRect(ctx, pillX + 3, pillY + 3, pillW, pillH, 14);
    ctx.fill();

    ctx.fillStyle = squeezed ? '#FF2A5F' : '#102A38';
    this.roundRect(ctx, pillX, pillY, pillW, pillH, 14);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#110C14';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = squeezed ? '#FFF7EA' : '#29E7CD';
    ctx.fillText(label, centerProj.x, badgeY + 1);
    ctx.restore();
  }

  private drawParticles(particles: InkParticle[]): void {
    const ctx = this.ctx;
    for (const part of particles) {
      const p = this.project(part.x, part.y);
      const t = Math.max(0, part.life / part.maxLife);
      ctx.save();
      ctx.globalAlpha = t;
      ctx.beginPath();
      ctx.arc(p.x, p.y, part.radius * (0.4 + 0.6 * t) * p.scale, 0, Math.PI * 2);
      ctx.fillStyle = part.color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = part.strokeColor;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawPopups(popups: ComicPopup[]): void {
    const ctx = this.ctx;
    for (const pop of popups) {
      const p = this.project(pop.x, pop.y);
      const progress = 1 - pop.life / pop.maxLife;
      const popIn = progress < 0.18 ? 0.6 + (progress / 0.18) * 0.55 : 1.15 - progress * 0.2;
      const alpha = progress > 0.72 ? Math.max(0, (1 - progress) / 0.28) : 1;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(pop.rotation);
      const s = pop.scale * popIn * Math.max(0.7, p.scale);
      ctx.scale(s, s);

      ctx.font = '900 26px Impact, "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';

      ctx.fillStyle = '#110C14';
      ctx.fillText(pop.text, 3, 3);

      ctx.lineWidth = 6;
      ctx.strokeStyle = '#110C14';
      ctx.strokeText(pop.text, 0, 0);

      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, 0, 0);
      ctx.restore();
    }
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    const radius = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }
}
