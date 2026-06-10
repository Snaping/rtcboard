import { generateId } from '../utils/helpers.js';

export class OperationManager {
  constructor(historyManager, drawingLayer, dataChannelManager) {
    this.history = historyManager;
    this.drawing = drawingLayer;
    this.dcm = dataChannelManager;
    this.userId = null;

    this.history.onChange = () => {
      this.drawing.setOperations(this.history.getVisibleOperations());
    };

    if (this.dcm) {
      this.bindDataChannel();
    }
  }

  setDataChannelManager(dcm) {
    this.dcm = dcm;
    this.bindDataChannel();
  }

  setUserId(userId) {
    this.userId = userId;
  }

  bindDataChannel() {
    this.dcm.on('draw-op', (peerId, msg) => {
      this.applyRemote(msg.op);
    });

    this.dcm.on('undo', (peerId, msg) => {
      this.history.applyRemoteUndo(msg.operationId);
    });

    this.dcm.on('redo', (peerId, msg) => {
      this.history.applyRemoteRedo(msg.operationId);
    });

    this.dcm.on('clear', (peerId, msg) => {
      // 远程清屏：直接加载清屏操作
      this.applyRemote(msg.op);
      if (msg.op.clearedOps) {
        for (const id of msg.op.clearedOps) {
          if (!this.history.undoneOps.includes(id)) {
            this.history.undoneOps.push(id);
          }
        }
        this.history.onChange?.();
      }
    });

    this.dcm.on('sync-request', (peerId) => {
      this.sendSyncState(peerId);
    });

    this.dcm.on('sync-state', (peerId, msg) => {
      this.loadSyncState(msg);
    });
  }

  // 本地操作提交
  commitLocal(op) {
    op.userId = this.userId;
    this.history.addOperation(op);
    this.dcm?.broadcast({
      type: 'draw-op',
      op,
    });
  }

  // 应用远程操作
  applyRemote(op) {
    this.history.addOperation(op);
  }

  // 本地撤销
  undo() {
    const opId = this.history.undo(this.userId);
    if (opId) {
      this.dcm?.broadcast({
        type: 'undo',
        operationId: opId,
        userId: this.userId,
      });
    }
  }

  // 本地重做
  redo() {
    const opId = this.history.redo(this.userId);
    if (opId) {
      this.dcm?.broadcast({
        type: 'redo',
        operationId: opId,
        userId: this.userId,
      });
    }
  }

  // 本地清屏
  clear() {
    const clearOp = this.history.clearAll(this.userId);
    this.dcm?.broadcast({
      type: 'clear',
      op: clearOp,
    });
  }

  // 发送完整状态给新加入的 peer
  sendSyncState(peerId) {
    const state = this.history.getState();
    // 同步图片缓存
    const imageData = {};
    const cache = this.drawing.getImageCache();
    for (const [imageId, img] of cache) {
      // 把 img 转回 base64
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      canvas.getContext('2d').drawImage(img, 0, 0);
      imageData[imageId] = canvas.toDataURL();
    }

    this.dcm.sendTo(peerId, {
      type: 'sync-state',
      operations: state.operations,
      undoneOps: state.undoneOps,
      images: imageData,
    });
  }

  // 加载同步状态
  loadSyncState(msg) {
    // 先加载图片
    if (msg.images) {
      for (const [imageId, dataUrl] of Object.entries(msg.images)) {
        const img = new Image();
        img.onload = () => {
          this.drawing.addImage(imageId, img);
          this.drawing.redraw();
        };
        img.src = dataUrl;
      }
    }

    this.history.loadState(msg.operations, msg.undoneOps);
  }

  requestSync() {
    this.dcm?.broadcast({ type: 'sync-request' });
  }
}
