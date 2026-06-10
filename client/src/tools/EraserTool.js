import { BaseTool } from './BaseTool.js';
import { generateId } from '../utils/helpers.js';

export class EraserTool extends BaseTool {
  constructor(canvasManager) {
    super(canvasManager);
    this.points = [];
  }

  getCursor() {
    return 'grab';
  }

  onPointerDown(x, y) {
    this.isDrawing = true;
    this.points = [];
    const n = this.cm.toNormalized(x, y);
    this.points.push(n);
  }

  onPointerMove(x, y) {
    if (!this.isDrawing) return;
    const n = this.cm.toNormalized(x, y);
    this.points.push(n);

    const ctx = this.cm.drawCtx;
    if (this.points.length < 2) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = this.lineWidth + 10;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.strokeStyle = 'rgba(0,0,0,1)';

    const prev = this.cm.toScreen(
      this.points[this.points.length - 2].x,
      this.points[this.points.length - 2].y
    );
    const curr = this.cm.toScreen(n.x, n.y);

    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.stroke();
    ctx.restore();
  }

  onPointerUp(x, y) {
    if (!this.isDrawing) return null;
    this.isDrawing = false;

    if (this.points.length < 2) return null;

    const op = {
      id: generateId('op'),
      type: 'stroke',
      tool: 'eraser',
      points: [...this.points],
      color: '#000000',
      lineWidth: this.lineWidth + 10,
      timestamp: Date.now(),
    };

    this.points = [];
    return op;
  }
}
