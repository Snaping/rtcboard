export class CanvasManager {
  constructor(container) {
    this.container = container;
    this.bgCanvas = document.getElementById('canvas-bg');
    this.drawCanvas = document.getElementById('canvas-drawing');
    this.cursorCanvas = document.getElementById('canvas-cursor');

    this.bgCtx = this.bgCanvas.getContext('2d');
    this.drawCtx = this.drawCanvas.getContext('2d');
    this.cursorCtx = this.cursorCanvas.getContext('2d');

    this.width = 0;
    this.height = 0;

    this.drawingLayer = null;
    this.cursorLayer = null;

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const rect = this.container.getBoundingClientRect();
    this.width = rect.width;
    this.height = rect.height;

    const dpr = window.devicePixelRatio || 1;

    for (const canvas of [this.bgCanvas, this.drawCanvas, this.cursorCanvas]) {
      canvas.width = this.width * dpr;
      canvas.height = this.height * dpr;
      canvas.style.width = this.width + 'px';
      canvas.style.height = this.height + 'px';
      canvas.getContext('2d').scale(dpr, dpr);
    }

    this.drawBackground();
    if (this.drawingLayer) this.drawingLayer.redraw();
    if (this.cursorLayer) this.cursorLayer.redraw();
  }

  drawBackground() {
    const ctx = this.bgCtx;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, this.width, this.height);

    // 网格点
    ctx.fillStyle = '#e0e0e0';
    const gap = 20;
    for (let x = gap; x < this.width; x += gap) {
      for (let y = gap; y < this.height; y += gap) {
        ctx.beginPath();
        ctx.arc(x, y, 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 归一化坐标 → 屏幕坐标
  toScreen(nx, ny) {
    return { x: nx * this.width, y: ny * this.height };
  }

  // 屏幕坐标 → 归一化坐标
  toNormalized(x, y) {
    return { x: x / this.width, y: y / this.height };
  }

  getPointerPos(e) {
    const rect = this.drawCanvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }
}
