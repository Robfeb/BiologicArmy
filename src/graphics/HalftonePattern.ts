export interface HalftoneSet {
  inkDots: CanvasPattern | null;
  inkDenseDots: CanvasPattern | null;
  cyanDots: CanvasPattern | null;
  crimsonDots: CanvasPattern | null;
  amberDots: CanvasPattern | null;
  tissueGrain: CanvasPattern | null;
}

function createDotTile(
  size: number,
  dotRadius: number,
  dotColor: string,
  bgColor?: string
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  if (bgColor) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, size, size);
  }

  ctx.fillStyle = dotColor;
  const drawDot = (x: number, y: number) => {
    ctx.beginPath();
    ctx.arc(x, y, dotRadius, 0, Math.PI * 2);
    ctx.fill();
  };

  // Staggered Ben-Day grid
  drawDot(size * 0.25, size * 0.25);
  drawDot(size * 0.75, size * 0.75);
  return canvas;
}

function createTissueGrainTile(): HTMLCanvasElement {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.strokeStyle = 'rgba(17, 12, 20, 0.26)';
  ctx.lineWidth = 1.4;
  ctx.lineCap = 'round';

  // Organic comic hatching strokes
  for (let i = 0; i < 18; i++) {
    const x = ((i * 37) % size);
    const y = ((i * 53) % size);
    const len = 10 + (i % 4) * 4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len * 0.5, y - 3, x + len, y + 2);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255, 118, 152, 0.08)';
  for (let i = 0; i < 12; i++) {
    const x = ((i * 29 + 11) % size);
    const y = ((i * 43 + 7) % size);
    ctx.beginPath();
    ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas;
}

export function createHalftonePatterns(targetCtx: CanvasRenderingContext2D): HalftoneSet {
  return {
    inkDots: targetCtx.createPattern(createDotTile(10, 1.8, 'rgba(17, 12, 20, 0.34)'), 'repeat'),
    inkDenseDots: targetCtx.createPattern(createDotTile(8, 1.9, 'rgba(17, 12, 20, 0.45)'), 'repeat'),
    cyanDots: targetCtx.createPattern(createDotTile(10, 1.7, 'rgba(41, 231, 205, 0.28)'), 'repeat'),
    crimsonDots: targetCtx.createPattern(createDotTile(10, 1.8, 'rgba(255, 42, 95, 0.3)'), 'repeat'),
    amberDots: targetCtx.createPattern(createDotTile(10, 1.8, 'rgba(255, 190, 11, 0.34)'), 'repeat'),
    tissueGrain: targetCtx.createPattern(createTissueGrainTile(), 'repeat')
  };
}
