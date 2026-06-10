export class DrawingLayer {
  constructor(canvasManager) {
    this.cm = canvasManager;
    this.ctx = canvasManager.drawCtx;
    this.operations = [];
    this.imageCache = new Map(); // imageId -> HTMLImageElement
  }

  setOperations(ops) {
    this.operations = ops;
    this.redraw();
  }

  redraw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.cm.width, this.cm.height);

    for (const op of this.operations) {
      if (op._undone) continue;
      this.renderOp(op);
    }
  }

  renderOp(op) {
    switch (op.type) {
      case 'stroke': this.renderStroke(op); break;
      case 'shape': this.renderShape(op); break;
      case 'image': this.renderImage(op); break;
      case 'clear': break; // clear 通过过滤 operations 实现
    }
  }

  renderStroke(op) {
    const ctx = this.ctx;
    if (op.points.length < 2) return;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = op.lineWidth;

    if (op.tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = op.color;
    }

    ctx.beginPath();
    const first = this.cm.toScreen(op.points[0].x, op.points[0].y);
    ctx.moveTo(first.x, first.y);

    for (let i = 1; i < op.points.length; i++) {
      const p = this.cm.toScreen(op.points[i].x, op.points[i].y);
      ctx.lineTo(p.x, p.y);
    }

    ctx.stroke();
    ctx.restore();
  }

  renderShape(op) {
    const ctx = this.ctx;
    ctx.save();
    ctx.strokeStyle = op.color;
    ctx.lineWidth = op.lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const start = this.cm.toScreen(op.startX, op.startY);
    const end = this.cm.toScreen(op.endX, op.endY);

    switch (op.shape) {
      case 'rectangle':
        ctx.strokeRect(start.x, start.y, end.x - start.x, end.y - start.y);
        break;

      case 'circle': {
        const cx = (start.x + end.x) / 2;
        const cy = (start.y + end.y) / 2;
        const rx = Math.abs(end.x - start.x) / 2;
        const ry = Math.abs(end.y - start.y) / 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }

      case 'arrow': {
        // 线段
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();

        // 箭头
        const angle = Math.atan2(end.y - start.y, end.x - start.x);
        const headLen = Math.max(12, op.lineWidth * 4);
        ctx.beginPath();
        ctx.moveTo(end.x, end.y);
        ctx.lineTo(
          end.x - headLen * Math.cos(angle - Math.PI / 6),
          end.y - headLen * Math.sin(angle - Math.PI / 6)
        );
        ctx.moveTo(end.x, end.y);
        ctx.lineTo(
          end.x - headLen * Math.cos(angle + Math.PI / 6),
          end.y - headLen * Math.sin(angle + Math.PI / 6)
        );
        ctx.stroke();
        break;
      }
    }

    ctx.restore();
  }

  renderImage(op) {
    const img = this.imageCache.get(op.imageId);
    if (!img) return;

    const pos = this.cm.toScreen(op.x, op.y);
    const size = {
      x: op.width * this.cm.width,
      y: op.height * this.cm.height,
    };

    this.ctx.drawImage(img, pos.x, pos.y, size.x, size.y);
  }

  drawPreview(op) {
    this.redraw();
    if (op) this.renderOp(op);
  }

  addImage(imageId, imgElement) {
    this.imageCache.set(imageId, imgElement);
  }

  getImageCache() {
    return this.imageCache;
  }
}
