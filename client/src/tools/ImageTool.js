import { BaseTool } from './BaseTool.js';
import { generateId } from '../utils/helpers.js';
import { MAX_IMAGE_SIZE } from '../utils/constants.js';

export class ImageTool extends BaseTool {
  constructor(canvasManager) {
    super(canvasManager);
    this.onImageInsert = null; // (op, dataUrl) => void
    this.selectedImage = null;
    this.dragState = null;
    this.imageOps = [];       // 当前画板上的所有图片操作引用
  }

  getCursor() { return 'default'; }

  handleFile(file) {
    if (file.size > MAX_IMAGE_SIZE) {
      alert('图片大小不能超过5MB');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target.result;
      const img = new Image();
      img.onload = () => {
        const imageId = generateId('img');

        // 计算合适的初始大小（最大占画布50%）
        let w = img.naturalWidth;
        let h = img.naturalHeight;
        const maxW = this.cm.width * 0.5;
        const maxH = this.cm.height * 0.5;

        if (w > maxW || h > maxH) {
          const scale = Math.min(maxW / w, maxH / h);
          w *= scale;
          h *= scale;
        }

        const nw = w / this.cm.width;
        const nh = h / this.cm.height;

        // 居中放置
        const nx = (1 - nw) / 2;
        const ny = (1 - nh) / 2;

        const op = {
          id: generateId('op'),
          type: 'image',
          imageId,
          x: nx,
          y: ny,
          width: nw,
          height: nh,
          timestamp: Date.now(),
        };

        this.onImageInsert?.(op, dataUrl, img);
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  }

  // 图片拖拽移动
  onPointerDown(x, y) {
    const n = this.cm.toNormalized(x, y);
    // 检查是否点击了已有图片
    const hitOp = this.findImageAt(n.x, n.y);
    if (hitOp) {
      this.isDrawing = true;
      this.selectedImage = hitOp;
      this.dragState = {
        startX: n.x,
        startY: n.y,
        origX: hitOp.x,
        origY: hitOp.y,
        origW: hitOp.width,
        origH: hitOp.height,
        handle: this.getResizeHandle(hitOp, n.x, n.y),
      };
    }
  }

  onPointerMove(x, y) {
    if (!this.isDrawing || !this.dragState) return;
    const n = this.cm.toNormalized(x, y);
    const dx = n.x - this.dragState.startX;
    const dy = n.y - this.dragState.startY;

    if (this.dragState.handle) {
      // 调整大小
      const h = this.dragState.handle;
      if (h.includes('e')) this.selectedImage.width = Math.max(0.02, this.dragState.origW + dx);
      if (h.includes('s')) this.selectedImage.height = Math.max(0.02, this.dragState.origH + dy);
      if (h.includes('w')) {
        this.selectedImage.x = this.dragState.origX + dx;
        this.selectedImage.width = Math.max(0.02, this.dragState.origW - dx);
      }
      if (h.includes('n')) {
        this.selectedImage.y = this.dragState.origY + dy;
        this.selectedImage.height = Math.max(0.02, this.dragState.origH - dy);
      }
    } else {
      // 移动
      this.selectedImage.x = this.dragState.origX + dx;
      this.selectedImage.y = this.dragState.origY + dy;
    }
  }

  onPointerUp(x, y) {
    if (!this.isDrawing) return null;
    this.isDrawing = false;
    const op = this.selectedImage;
    this.dragState = null;

    if (op) {
      return {
        ...op,
        id: generateId('op'),
        timestamp: Date.now(),
      };
    }
    return null;
  }

  findImageAt(nx, ny) {
    // 从后往前查找（后绘制的在上面）
    for (let i = this.imageOps.length - 1; i >= 0; i--) {
      const op = this.imageOps[i];
      if (nx >= op.x && nx <= op.x + op.width &&
          ny >= op.y && ny <= op.y + op.height) {
        return op;
      }
    }
    return null;
  }

  getResizeHandle(op, nx, ny) {
    const margin = 0.015; // 手柄范围
    const right = nx > op.x + op.width - margin;
    const bottom = ny > op.y + op.height - margin;
    const left = nx < op.x + margin;
    const top = ny < op.y + margin;

    if (right && bottom) return 'se';
    if (left && top) return 'nw';
    if (right && top) return 'ne';
    if (left && bottom) return 'sw';
    if (right) return 'e';
    if (bottom) return 's';
    if (left) return 'w';
    if (top) return 'n';
    return null;
  }

  setImageOps(ops) {
    this.imageOps = ops.filter(op => op.type === 'image');
  }
}
