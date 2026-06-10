import type { DrawElement, Point } from '../types';

export function drawElement(ctx: CanvasRenderingContext2D, element: DrawElement) {
  ctx.save();
  ctx.strokeStyle = element.color;
  ctx.fillStyle = element.color;
  ctx.lineWidth = element.lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (element.type) {
    case 'pencil':
      drawPencil(ctx, element.points);
      break;
    case 'eraser':
      drawEraser(ctx, element.points, element.lineWidth);
      break;
    case 'rect':
      drawRect(ctx, element.points);
      break;
    case 'circle':
      drawCircle(ctx, element.points);
      break;
    case 'arrow':
      drawArrow(ctx, element.points, element.lineWidth);
      break;
    case 'text':
      drawText(ctx, element);
      break;
    case 'image':
      // Images are drawn separately via Image objects
      break;
  }

  ctx.restore();
}

function drawPencil(ctx: CanvasRenderingContext2D, points: Point[]) {
  if (points.length < 2) return;

  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);

  if (points.length === 2) {
    ctx.lineTo(points[1].x, points[1].y);
  } else {
    for (let i = 1; i < points.length - 1; i++) {
      const midX = (points[i].x + points[i + 1].x) / 2;
      const midY = (points[i].y + points[i + 1].y) / 2;
      ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last.x, last.y);
  }

  ctx.stroke();
}

function drawEraser(ctx: CanvasRenderingContext2D, points: Point[], lineWidth: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.lineWidth = lineWidth * 3;
  ctx.beginPath();

  if (points.length > 0) {
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
  }

  ctx.stroke();
  ctx.restore();
}

function drawRect(ctx: CanvasRenderingContext2D, points: Point[]) {
  if (points.length < 2) return;

  const start = points[0];
  const end = points[points.length - 1];
  const width = end.x - start.x;
  const height = end.y - start.y;

  ctx.strokeRect(start.x, start.y, width, height);
}

function drawCircle(ctx: CanvasRenderingContext2D, points: Point[]) {
  if (points.length < 2) return;

  const start = points[0];
  const end = points[points.length - 1];
  const rx = Math.abs(end.x - start.x) / 2;
  const ry = Math.abs(end.y - start.y) / 2;
  const cx = start.x + (end.x - start.x) / 2;
  const cy = start.y + (end.y - start.y) / 2;

  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawArrow(ctx: CanvasRenderingContext2D, points: Point[], lineWidth: number) {
  if (points.length < 2) return;

  const start = points[0];
  const end = points[points.length - 1];

  // Draw line
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.lineTo(end.x, end.y);
  ctx.stroke();

  // Draw arrowhead
  const angle = Math.atan2(end.y - start.y, end.x - start.x);
  const headLength = Math.max(lineWidth * 4, 15);

  ctx.beginPath();
  ctx.moveTo(end.x, end.y);
  ctx.lineTo(
    end.x - headLength * Math.cos(angle - Math.PI / 6),
    end.y - headLength * Math.sin(angle - Math.PI / 6)
  );
  ctx.moveTo(end.x, end.y);
  ctx.lineTo(
    end.x - headLength * Math.cos(angle + Math.PI / 6),
    end.y - headLength * Math.sin(angle + Math.PI / 6)
  );
  ctx.stroke();
}

function drawText(ctx: CanvasRenderingContext2D, element: DrawElement) {
  if (!element.text || element.points.length === 0) return;

  const fontSize = element.fontSize || 16;
  ctx.font = `${fontSize}px sans-serif`;
  ctx.textBaseline = 'top';
  ctx.fillText(element.text, element.points[0].x, element.points[0].y);
}

export function drawAllElements(ctx: CanvasRenderingContext2D, elements: DrawElement[], images: Map<string, HTMLImageElement>) {
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);

  for (const element of elements) {
    if (element.type === 'image' && element.imageSrc) {
      const img = images.get(element.id);
      if (img) {
        const sx = element.scaleX ?? 1;
        const sy = element.scaleY ?? 1;
        const w = (element.width ?? img.width) * sx;
        const h = (element.height ?? img.height) * sy;
        const pos = element.points[0];
        ctx.drawImage(img, pos.x, pos.y, w, h);
      }
    } else {
      drawElement(ctx, element);
    }
  }
}

export function generateUserColor(): string {
  const colors = [
    '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4',
    '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F',
    '#BB8FCE', '#85C1E9', '#F1948A', '#82E0AA',
  ];
  return colors[Math.floor(Math.random() * colors.length)];
}
