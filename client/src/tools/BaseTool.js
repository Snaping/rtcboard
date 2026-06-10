export class BaseTool {
  constructor(canvasManager) {
    this.cm = canvasManager;
    this.isDrawing = false;
    this.color = '#000000';
    this.lineWidth = 3;
  }

  setColor(color) { this.color = color; }
  setLineWidth(w) { this.lineWidth = w; }
  getCursor() { return 'crosshair'; }

  onPointerDown(x, y) {}
  onPointerMove(x, y) {}
  onPointerUp(x, y) { return null; } // 返回 operation 或 null

  // 在绘制过程中提供预览操作（用于图形工具）
  getPreviewOp() { return null; }
}
