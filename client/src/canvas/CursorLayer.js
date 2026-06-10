import { userColor } from '../utils/helpers.js';
import { CURSOR_FADE_MS } from '../utils/constants.js';

export class CursorLayer {
  constructor(canvasManager) {
    this.cm = canvasManager;
    this.ctx = canvasManager.cursorCtx;
    this.cursors = new Map(); // peerId -> {x, y, username, tool, lastUpdate, color}
    this.animFrameId = null;
    this.startAnimation();
  }

  updateCursor(peerId, data) {
    const existing = this.cursors.get(peerId) || {};
    this.cursors.set(peerId, {
      ...existing,
      x: data.x,
      y: data.y,
      username: data.username,
      tool: data.tool,
      lastUpdate: Date.now(),
      color: existing.color || userColor(peerId),
    });
  }

  removeCursor(peerId) {
    this.cursors.delete(peerId);
  }

  startAnimation() {
    const render = () => {
      this.redraw();
      this.animFrameId = requestAnimationFrame(render);
    };
    this.animFrameId = requestAnimationFrame(render);
  }

  redraw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.cm.width, this.cm.height);

    const now = Date.now();

    for (const [peerId, cursor] of this.cursors) {
      const age = now - cursor.lastUpdate;
      if (age > CURSOR_FADE_MS * 2) {
        this.cursors.delete(peerId);
        continue;
      }

      const alpha = age > CURSOR_FADE_MS
        ? 1 - (age - CURSOR_FADE_MS) / CURSOR_FADE_MS
        : 1;

      const pos = this.cm.toScreen(cursor.x, cursor.y);

      ctx.save();
      ctx.globalAlpha = alpha;

      // 光标三角形
      ctx.fillStyle = cursor.color;
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
      ctx.lineTo(pos.x + 4, pos.y + 14);
      ctx.lineTo(pos.x + 10, pos.y + 10);
      ctx.closePath();
      ctx.fill();

      // 用户名标签
      ctx.font = '11px "Microsoft YaHei", sans-serif';
      const label = cursor.username || peerId.slice(0, 6);
      const metrics = ctx.measureText(label);
      const lx = pos.x + 14;
      const ly = pos.y + 4;
      const pad = 4;

      ctx.fillStyle = cursor.color;
      ctx.beginPath();
      ctx.roundRect(
        lx - pad, ly - 12,
        metrics.width + pad * 2, 16,
        3
      );
      ctx.fill();

      ctx.fillStyle = '#fff';
      ctx.fillText(label, lx, ly);

      ctx.restore();
    }
  }

  destroy() {
    if (this.animFrameId) {
      cancelAnimationFrame(this.animFrameId);
    }
  }
}
