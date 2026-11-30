import { GAME_CONFIG } from '../types/game.ts';
import { createHalftonePatterns, HalftoneSet } from './HalftonePattern.ts';

export interface BakedAssets {
  halftones: HalftoneSet;
  alliedCells: HTMLCanvasElement[];
  cholesterol: HTMLCanvasElement;
  toxinSpinner: HTMLCanvasElement;
  bioBarrel: HTMLCanvasElement;
  pathogens: HTMLCanvasElement[];
  bosses: HTMLCanvasElement[];
  deepTissueTile: HTMLCanvasElement;
}

function makeCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function traceOrganicBlob(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  lobes: number,
  amp: number,
  phase: number
): void {
  const steps = 40;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const mod = 1 + Math.sin(t * lobes + phase) * amp + Math.cos(t * (lobes + 2) - phase) * (amp * 0.45);
    const x = cx + Math.cos(t) * rx * mod;
    const y = cy + Math.sin(t) * ry * mod;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function strokeOrganicInk(ctx: CanvasRenderingContext2D, width: number, color = '#110C14'): void {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.restore();
}

function bakeAlliedCell(variant: number, halftones: HalftoneSet): HTMLCanvasElement {
  const size = 48;
  const { canvas, ctx } = makeCanvas(size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = 15.5;

  ctx.save();
  traceOrganicBlob(ctx, cx, cy, r, r * 0.96, 4 + (variant % 2), 0.055, variant * 1.4);

  // Base cyan-teal fill
  ctx.fillStyle = '#29E7CD';
  ctx.fill();

  // Cel-shaded deep teal shadow clipped inside silhouette
  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#0E6BA8';
  ctx.beginPath();
  ctx.arc(cx + 5, cy + 6, r * 1.05, 0, Math.PI * 2);
  ctx.fill();

  // Re-cut bright lit upper-left region
  ctx.fillStyle = '#29E7CD';
  ctx.beginPath();
  ctx.arc(cx - 3.5, cy - 4.5, r * 0.88, 0, Math.PI * 2);
  ctx.fill();

  // Halftone dots in shadow zone
  if (halftones.inkDots) {
    ctx.fillStyle = halftones.inkDots;
    ctx.beginPath();
    ctx.arc(cx + 8, cy + 8, r * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Inner nucleus detail
  ctx.fillStyle = 'rgba(14, 107, 168, 0.45)';
  ctx.beginPath();
  ctx.arc(cx - 1, cy + 1, 5.2, 0, Math.PI * 2);
  ctx.fill();

  // Specular highlight crescent
  ctx.fillStyle = '#E6FFFF';
  ctx.beginPath();
  ctx.ellipse(cx - 5.5, cy - 6, 4.8, 2.3, -0.65, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Thick organic ink border
  strokeOrganicInk(ctx, 3.6);
  ctx.restore();

  return canvas;
}

function bakeCholesterol(halftones: HalftoneSet): HTMLCanvasElement {
  const size = 96;
  const { canvas, ctx } = makeCanvas(size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = 34;

  traceOrganicBlob(ctx, cx, cy, r, r * 0.92, 7, 0.12, 0.6);
  ctx.fillStyle = '#F59E0B';
  ctx.fill();

  ctx.save();
  ctx.clip();
  // Shadow rim
  ctx.fillStyle = '#B45309';
  ctx.beginPath();
  ctx.arc(cx + 9, cy + 10, r * 1.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFBE0B';
  ctx.beginPath();
  ctx.arc(cx - 6, cy - 7, r * 0.86, 0, Math.PI * 2);
  ctx.fill();

  if (halftones.inkDenseDots) {
    ctx.fillStyle = halftones.inkDenseDots;
    ctx.beginPath();
    ctx.arc(cx + 12, cy + 12, r * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  // Waxy lipid nodules
  const nodules = [
    [-11, -9, 7],
    [10, -8, 6],
    [-8, 11, 6.5],
    [9, 9, 8]
  ] as const;
  for (const [nx, ny, nr] of nodules) {
    ctx.fillStyle = '#FFE066';
    ctx.beginPath();
    ctx.arc(cx + nx, cy + ny, nr, 0, Math.PI * 2);
    ctx.fill();
    strokeOrganicInk(ctx, 2.4);
  }
  ctx.restore();

  strokeOrganicInk(ctx, 4.5);
  return canvas;
}

function bakeToxinSpinner(halftones: HalftoneSet): HTMLCanvasElement {
  const size = 96;
  const { canvas, ctx } = makeCanvas(size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const spikes = 8;
  const outerR = 39;
  const innerR = 23;

  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const angle = (i / (spikes * 2)) * Math.PI * 2;
    const rad = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * rad;
    const y = cy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  ctx.fillStyle = '#8B2FC9';
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#4C107A';
  ctx.beginPath();
  ctx.arc(cx + 8, cy + 8, outerR, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#A855F7';
  ctx.beginPath();
  ctx.arc(cx - 5, cy - 6, outerR * 0.72, 0, Math.PI * 2);
  ctx.fill();

  if (halftones.inkDenseDots) {
    ctx.fillStyle = halftones.inkDenseDots;
    ctx.fillRect(0, 0, size, size);
  }
  ctx.restore();

  strokeOrganicInk(ctx, 4.4);

  // Toxic crimson core eye
  ctx.beginPath();
  ctx.arc(cx, cy, 12, 0, Math.PI * 2);
  ctx.fillStyle = '#FF2A5F';
  ctx.fill();
  strokeOrganicInk(ctx, 3.2);

  ctx.beginPath();
  ctx.arc(cx - 3.5, cy - 3.5, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#FFD166';
  ctx.fill();

  return canvas;
}

function bakePathogen(variant: number, halftones: HalftoneSet): HTMLCanvasElement {
  const size = 104;
  const { canvas, ctx } = makeCanvas(size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const bodyR = 32;
  const ciliaCount = 10 + variant * 2;

  // Outer viral spikes
  for (let i = 0; i < ciliaCount; i++) {
    const a = (i / ciliaCount) * Math.PI * 2 + variant * 0.3;
    const x1 = cx + Math.cos(a) * (bodyR - 4);
    const y1 = cy + Math.sin(a) * (bodyR - 4);
    const x2 = cx + Math.cos(a) * (bodyR + 11);
    const y2 = cy + Math.sin(a) * (bodyR + 11);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    strokeOrganicInk(ctx, 6.2);

    ctx.beginPath();
    ctx.arc(x2, y2, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = variant === 0 ? '#FF2A5F' : '#8B2FC9';
    ctx.fill();
    strokeOrganicInk(ctx, 2.8);
  }

  // Spiky organic body
  traceOrganicBlob(ctx, cx, cy, bodyR, bodyR * 0.95, 6, 0.08, variant * 1.2);
  ctx.fillStyle = variant === 0 ? '#FF2A5F' : '#D9267B';
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = '#7A0D32';
  ctx.beginPath();
  ctx.arc(cx + 8, cy + 9, bodyR * 1.04, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = variant === 0 ? '#FF4778' : '#E83E8C';
  ctx.beginPath();
  ctx.arc(cx - 5, cy - 6, bodyR * 0.85, 0, Math.PI * 2);
  ctx.fill();

  if (halftones.inkDenseDots) {
    ctx.fillStyle = halftones.inkDenseDots;
    ctx.beginPath();
    ctx.arc(cx + 10, cy + 10, bodyR * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }

  // Highlight arc
  ctx.fillStyle = '#FFB3C6';
  ctx.beginPath();
  ctx.ellipse(cx - 10, cy - 12, 8, 3.6, -0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  strokeOrganicInk(ctx, 4.4);

  // Comic angry eyes
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(cx + side * 10, cy + 1, 5.5, 6.5, side * -0.2, 0, Math.PI * 2);
    ctx.fillStyle = '#FFE66D';
    ctx.fill();
    strokeOrganicInk(ctx, 2.4);

    ctx.beginPath();
    ctx.arc(cx + side * 9.5, cy + 2, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = '#110C14';
    ctx.fill();
  }

  return canvas;
}

function bakeBoss(variant: number, halftones: HalftoneSet): HTMLCanvasElement {
  const size = 200;
  const { canvas, ctx } = makeCanvas(size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = 64;

  const palettes = [
    { base: '#FF2A5F', shadow: '#7D0B30', accent: '#FFBE0B', eye: '#FFF07C' },
    { base: '#8B2FC9', shadow: '#3D0E66', accent: '#FF2A5F', eye: '#72F1B8' },
    { base: '#E11D48', shadow: '#5C0720', accent: '#FB923C', eye: '#FEF08A' }
  ];
  const pal = palettes[variant % palettes.length]!;

  // Armored radial horn/flagella crown
  const horns = 12;
  for (let i = 0; i < horns; i++) {
    const a = (i / horns) * Math.PI * 2;
    const tipR = r + (i % 2 === 0 ? 25 : 17);
    const spread = 0.16;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a - spread) * (r - 8), cy + Math.sin(a - spread) * (r - 8));
    ctx.lineTo(cx + Math.cos(a) * tipR, cy + Math.sin(a) * tipR);
    ctx.lineTo(cx + Math.cos(a + spread) * (r - 8), cy + Math.sin(a + spread) * (r - 8));
    ctx.closePath();
    ctx.fillStyle = pal.accent;
    ctx.fill();
    strokeOrganicInk(ctx, 4.2);
  }

  // Main organic carapace
  traceOrganicBlob(ctx, cx, cy, r, r * 0.94, 6 + variant, 0.08, variant * 0.9);
  ctx.fillStyle = pal.base;
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = pal.shadow;
  ctx.beginPath();
  ctx.arc(cx + 16, cy + 18, r * 1.05, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.base;
  ctx.beginPath();
  ctx.arc(cx - 10, cy - 12, r * 0.88, 0, Math.PI * 2);
  ctx.fill();

  if (halftones.inkDenseDots) {
    ctx.fillStyle = halftones.inkDenseDots;
    ctx.beginPath();
    ctx.arc(cx + 22, cy + 20, r * 0.95, 0, Math.PI * 2);
    ctx.fill();
  }

  // Specular comic slash highlight
  ctx.fillStyle = 'rgba(255, 240, 245, 0.65)';
  ctx.beginPath();
  ctx.ellipse(cx - 22, cy - 26, 17, 6.5, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  strokeOrganicInk(ctx, 5.6);

  // Inner core crest
  traceOrganicBlob(ctx, cx, cy - 4, 28, 22, 4, 0.1, 0.5);
  ctx.fillStyle = pal.shadow;
  ctx.fill();
  strokeOrganicInk(ctx, 3.6);

  // Triad menacing eyes
  const eyes = [
    [-20, 8, 9],
    [20, 8, 9],
    [0, -10, 11]
  ] as const;
  for (const [ex, ey, er] of eyes) {
    ctx.beginPath();
    ctx.arc(cx + ex, cy + ey, er, 0, Math.PI * 2);
    ctx.fillStyle = pal.eye;
    ctx.fill();
    strokeOrganicInk(ctx, 3.2);

    ctx.beginPath();
    ctx.arc(cx + ex, cy + ey + 1.5, er * 0.42, 0, Math.PI * 2);
    ctx.fillStyle = '#110C14';
    ctx.fill();
  }

  return canvas;
}

function bakeDeepTissueTile(): HTMLCanvasElement {
  const w = GAME_CONFIG.LOGICAL_WIDTH;
  const h = 480;
  const { canvas, ctx } = makeCanvas(w, h);

  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, '#240711');
  grad.addColorStop(0.5, '#430C1E');
  grad.addColorStop(1, '#240711');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Faint background capillary ribbons (tiled seamlessly vertically)
  ctx.save();
  ctx.strokeStyle = 'rgba(130, 22, 56, 0.35)';
  ctx.lineWidth = 18;
  ctx.lineCap = 'round';
  for (const xBase of [130, 290, 410]) {
    ctx.beginPath();
    for (let y = 0; y <= h; y += 20) {
      const wave = Math.sin((y / h) * Math.PI * 2 + xBase * 0.03) * 26;
      const x = xBase + wave;
      if (y === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();

  // Subtle organic stippling
  ctx.fillStyle = 'rgba(17, 12, 20, 0.22)';
  for (let i = 0; i < 90; i++) {
    const x = (i * 97 + 23) % w;
    const y = (i * 131 + 17) % h;
    const r = 1.5 + (i % 4) * 0.9;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

function bakeBioBarrel(halftones: HalftoneSet): HTMLCanvasElement {
  const size = 104;
  const { canvas, ctx } = makeCanvas(size, size);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const w = 52;
  const h = 68;
  const x = cx - w * 0.5;
  const y = cy - h * 0.5;
  const r = 16;

  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = '#FFF7EA';
  ctx.fill();

  ctx.save();
  ctx.clip();

  ctx.fillStyle = '#FF2A5F';
  ctx.fillRect(x, y + 12, w, 14);
  ctx.fillStyle = '#0E6BA8';
  ctx.fillRect(x, y + 40, w, 14);

  ctx.fillStyle = 'rgba(17, 12, 20, 0.24)';
  ctx.fillRect(cx + 4, y, w * 0.5, h);

  if (halftones.inkDots) {
    ctx.fillStyle = halftones.inkDots;
    ctx.fillRect(cx + 2, y, w * 0.5, h);
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.fillRect(x + 7, y + 6, 7, h - 12);
  ctx.restore();

  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  strokeOrganicInk(ctx, 4.8);

  for (const ry of [y + 26, y + 40]) {
    ctx.beginPath();
    ctx.moveTo(x + 2, ry);
    ctx.lineTo(x + w - 2, ry);
    strokeOrganicInk(ctx, 2.8);
  }

  return canvas;
}

export function bakeComicAssets(targetCtx: CanvasRenderingContext2D): BakedAssets {
  const halftones = createHalftonePatterns(targetCtx);
  return {
    halftones,
    alliedCells: [
      bakeAlliedCell(0, halftones),
      bakeAlliedCell(1, halftones),
      bakeAlliedCell(2, halftones)
    ],
    cholesterol: bakeCholesterol(halftones),
    toxinSpinner: bakeToxinSpinner(halftones),
    bioBarrel: bakeBioBarrel(halftones),
    pathogens: [bakePathogen(0, halftones), bakePathogen(1, halftones)],
    bosses: [bakeBoss(0, halftones), bakeBoss(1, halftones), bakeBoss(2, halftones)],
    deepTissueTile: bakeDeepTissueTile()
  };
}
