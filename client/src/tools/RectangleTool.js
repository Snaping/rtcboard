import { BaseTool } from './BaseTool.js';
import { generateId } from '../utils/helpers.js';

export class RectangleTool extends BaseTool {
  constructor(canvasManager) {
    super(canvasManager);
    this.startX = 0;
    this.startY = 0;
  }

  onPointerDown(x, y) {
    this.isDrawing = true;
    this.startX = x;
    this.startY = y;
    this.endX = x;
    this.endY = y;
  }

  onPointerMove(x, y) {
    if (!this.isDrawing) return;
    this.endX = x;
    this.endY = y;
  }

  getPreviewOp() {
    if (!this.isDrawing) return null;
    const start = this.cm.toNormalized(this.startX, this.startY);
    const end = this.cm.toNormalized(this.endX, this.endY);
    return {
      type: 'shape',
      shape: 'rectangle',
      startX: start.x, startY: start.y,
      endX: end.x, endY: end.y,
      color: this.color,
      lineWidth: this.lineWidth,
    };
  }

  onPointerUp(x, y) {
    if (!this.isDrawing) return null;
    this.isDrawing = false;

    const start = this.cm.toNormalized(this.startX, this.startY);
    const end = this.cm.toNormalized(x, y);

    if (Math.abs(end.x - start.x) < 0.005 && Math.abs(end.y - start.y) < 0.005) {
      return null;
    }

    return {
      id: generateId('op'),
      type: 'shape',
      shape: 'rectangle',
      startX: start.x, startY: start.y,
      endX: end.x, endY: end.y,
      color: this.color,
      lineWidth: this.lineWidth,
      timestamp: Date.now(),
    };
  }
}
