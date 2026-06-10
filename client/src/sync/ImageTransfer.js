import { IMAGE_CHUNK_SIZE } from '../utils/constants.js';
import { generateId } from '../utils/helpers.js';

export class ImageTransfer {
  constructor(dataChannelManager, drawingLayer) {
    this.dcm = dataChannelManager;
    this.drawing = drawingLayer;
    this.pendingImages = new Map(); // imageId -> { meta, chunks[] }
    this.onImageReady = null; // (imageId, op) => void

    if (this.dcm) {
      this.bindEvents();
    }
  }

  setDataChannelManager(dcm) {
    this.dcm = dcm;
    this.bindEvents();
  }

  bindEvents() {
    this.dcm.on('image-meta', (peerId, msg) => {
      this.pendingImages.set(msg.imageId, {
        meta: msg,
        chunks: new Array(msg.totalChunks),
        received: 0,
      });
    });

    this.dcm.on('image-chunk', (peerId, msg) => {
      const pending = this.pendingImages.get(msg.imageId);
      if (!pending) return;
      pending.chunks[msg.chunkIndex] = msg.data;
      pending.received++;
    });

    this.dcm.on('image-complete', (peerId, msg) => {
      const pending = this.pendingImages.get(msg.imageId);
      if (!pending) return;

      const fullData = pending.chunks.join('');
      const dataUrl = `data:${pending.meta.mimeType};base64,${fullData}`;

      const img = new Image();
      img.onload = () => {
        this.drawing.addImage(msg.imageId, img);
        this.onImageReady?.(msg.imageId, img);
      };
      img.src = dataUrl;

      this.pendingImages.delete(msg.imageId);
    });
  }

  // 发送图片给所有 peer
  async sendImage(imageId, dataUrl) {
    // 提取 base64 部分和 mimeType
    const match = dataUrl.match(/^data:(.+?);base64,(.+)$/);
    if (!match) return;

    const mimeType = match[1];
    const base64Data = match[2];
    const totalChunks = Math.ceil(base64Data.length / IMAGE_CHUNK_SIZE);

    // 发送元数据
    this.dcm.broadcast({
      type: 'image-meta',
      imageId,
      totalChunks,
      totalSize: base64Data.length,
      mimeType,
    });

    // 分块发送
    for (let i = 0; i < totalChunks; i++) {
      const chunk = base64Data.substring(i * IMAGE_CHUNK_SIZE, (i + 1) * IMAGE_CHUNK_SIZE);
      this.dcm.broadcast({
        type: 'image-chunk',
        imageId,
        chunkIndex: i,
        data: chunk,
      });
      // 避免阻塞事件循环
      if (i % 10 === 0) {
        await new Promise(r => setTimeout(r, 0));
      }
    }

    // 发送完成信号
    this.dcm.broadcast({
      type: 'image-complete',
      imageId,
    });
  }
}
