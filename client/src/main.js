import { CanvasManager } from './canvas/CanvasManager.js';
import { DrawingLayer } from './canvas/DrawingLayer.js';
import { CursorLayer } from './canvas/CursorLayer.js';
import { PencilTool } from './tools/PencilTool.js';
import { EraserTool } from './tools/EraserTool.js';
import { RectangleTool } from './tools/RectangleTool.js';
import { CircleTool } from './tools/CircleTool.js';
import { ArrowTool } from './tools/ArrowTool.js';
import { ImageTool } from './tools/ImageTool.js';
import { Toolbar } from './ui/Toolbar.js';
import { ColorPicker } from './ui/ColorPicker.js';
import { ThicknessSlider } from './ui/ThicknessSlider.js';
import { RoomDialog } from './ui/RoomDialog.js';
import { SignalingClient } from './rtc/SignalingClient.js';
import { PeerManager } from './rtc/PeerManager.js';
import { DataChannelManager } from './rtc/DataChannelManager.js';
import { HistoryManager } from './sync/HistoryManager.js';
import { OperationManager } from './sync/OperationManager.js';
import { ImageTransfer } from './sync/ImageTransfer.js';
import { throttle, showToast } from './utils/helpers.js';
import { CURSOR_THROTTLE_MS } from './utils/constants.js';

class App {
  constructor() {
    this.username = '';
    this.roomId = '';
    this.userId = '';

    // Canvas
    this.canvasManager = null;
    this.drawingLayer = null;
    this.cursorLayer = null;

    // Tools
    this.tools = {};
    this.currentTool = null;

    // UI
    this.toolbar = null;
    this.colorPicker = null;
    this.thicknessSlider = null;

    // RTC
    this.signaling = null;
    this.peerManager = null;
    this.dcm = null;

    // Sync
    this.historyManager = null;
    this.operationManager = null;
    this.imageTransfer = null;

    this.init();
  }

  init() {
    const dialog = new RoomDialog();
    dialog.onJoin = ({ username, roomId }) => {
      this.username = username;
      this.roomId = roomId;
      this.start();
    };
  }

  start() {
    document.getElementById('app').classList.remove('hidden');
    document.getElementById('room-id-display').textContent = `房间: ${this.roomId}`;

    this.initCanvas();
    this.initTools();
    this.initUI();
    this.initSync();
    this.bindCanvasEvents();
    this.bindKeyboard();
    this.connectSignaling();
  }

  initCanvas() {
    const container = document.getElementById('canvas-container');
    this.canvasManager = new CanvasManager(container);
    this.drawingLayer = new DrawingLayer(this.canvasManager);
    this.cursorLayer = new CursorLayer(this.canvasManager);
    this.canvasManager.drawingLayer = this.drawingLayer;
    this.canvasManager.cursorLayer = this.cursorLayer;
  }

  initTools() {
    const cm = this.canvasManager;
    this.tools = {
      pencil: new PencilTool(cm),
      eraser: new EraserTool(cm),
      rectangle: new RectangleTool(cm),
      circle: new CircleTool(cm),
      arrow: new ArrowTool(cm),
      image: new ImageTool(cm),
    };
    this.currentTool = this.tools.pencil;
  }

  initUI() {
    this.toolbar = new Toolbar();
    this.colorPicker = new ColorPicker();
    this.thicknessSlider = new ThicknessSlider();

    this.toolbar.onToolChange = (toolName) => {
      this.currentTool = this.tools[toolName];
      const canvas = this.canvasManager.drawCanvas;
      canvas.style.cursor = this.currentTool.getCursor();
    };

    this.toolbar.onUndo = () => this.operationManager?.undo();
    this.toolbar.onRedo = () => this.operationManager?.redo();
    this.toolbar.onClear = () => this.operationManager?.clear();

    this.toolbar.onImageInsert = (file) => {
      this.tools.image.handleFile(file);
    };

    this.tools.image.onImageInsert = (op, dataUrl, imgElement) => {
      this.drawingLayer.addImage(op.imageId, imgElement);
      this.operationManager.commitLocal(op);
      this.imageTransfer?.sendImage(op.imageId, dataUrl);
    };

    this.colorPicker.onChange = (color) => {
      Object.values(this.tools).forEach(t => t.setColor(color));
    };

    this.thicknessSlider.onChange = (width) => {
      Object.values(this.tools).forEach(t => t.setLineWidth(width));
    };

    // 初始设置光标
    this.canvasManager.drawCanvas.style.cursor = 'crosshair';
  }

  initSync() {
    this.historyManager = new HistoryManager();
    this.operationManager = new OperationManager(
      this.historyManager,
      this.drawingLayer,
      null // dcm 在连接后设置
    );
  }

  bindCanvasEvents() {
    const canvas = this.canvasManager.drawCanvas;
    let isPointerDown = false;

    const sendCursor = throttle((x, y) => {
      if (!this.dcm) return;
      const n = this.canvasManager.toNormalized(x, y);
      this.dcm.broadcast({
        type: 'cursor-move',
        userId: this.userId,
        username: this.username,
        x: n.x,
        y: n.y,
        tool: this.toolbar.currentTool,
      });
    }, CURSOR_THROTTLE_MS);

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      isPointerDown = true;
      canvas.setPointerCapture(e.pointerId);
      const pos = this.canvasManager.getPointerPos(e);

      // 更新图片工具的可用操作
      if (this.currentTool === this.tools.image) {
        this.tools.image.setImageOps(this.historyManager.getVisibleOperations());
      }

      this.currentTool.onPointerDown(pos.x, pos.y);
    });

    canvas.addEventListener('pointermove', (e) => {
      const pos = this.canvasManager.getPointerPos(e);
      sendCursor(pos.x, pos.y);

      if (!isPointerDown) return;
      this.currentTool.onPointerMove(pos.x, pos.y);

      // 图形预览
      const preview = this.currentTool.getPreviewOp?.();
      if (preview) {
        this.drawingLayer.drawPreview(preview);
      }
    });

    canvas.addEventListener('pointerup', (e) => {
      if (!isPointerDown) return;
      isPointerDown = false;
      const pos = this.canvasManager.getPointerPos(e);
      const op = this.currentTool.onPointerUp(pos.x, pos.y);

      if (op) {
        this.operationManager.commitLocal(op);
      } else {
        // 没有产生操作时也要重绘（清除预览）
        this.drawingLayer.redraw();
      }
    });

    // 拖拽图片到画布
    canvas.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    });

    canvas.addEventListener('drop', (e) => {
      e.preventDefault();
      const files = e.dataTransfer.files;
      if (files.length > 0 && files[0].type.startsWith('image/')) {
        this.tools.image.handleFile(files[0]);
      }
    });
  }

  bindKeyboard() {
    document.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'z' && !e.shiftKey) {
          e.preventDefault();
          this.operationManager?.undo();
        } else if (e.key === 'y' || (e.key === 'z' && e.shiftKey)) {
          e.preventDefault();
          this.operationManager?.redo();
        }
      }
    });
  }

  async connectSignaling() {
    this.signaling = new SignalingClient();

    // 判断信令服务器地址
    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${location.hostname}:3001`;

    try {
      await this.signaling.connect(wsUrl);
      showToast('已连接到服务器');
    } catch (err) {
      showToast('连接服务器失败，请确认服务已启动');
      console.error(err);
      return;
    }

    this.peerManager = new PeerManager(this.signaling);
    this.dcm = new DataChannelManager(this.peerManager);
    this.operationManager.setDataChannelManager(this.dcm);

    this.imageTransfer = new ImageTransfer(this.dcm, this.drawingLayer);

    // 光标同步
    this.dcm.on('cursor-move', (peerId, data) => {
      this.cursorLayer.updateCursor(peerId, data);
    });

    // DataChannel 打开后请求同步
    this.peerManager.onDataChannelOpen = (peerId) => {
      this.updatePeerCount();
      const username = this.peerManager.getPeerUsername(peerId) || peerId;
      showToast(`${username} 已连接`);

      // 如果我们有数据，不需要请求。如果没有，请求同步
      if (this.historyManager.getOperations().length === 0) {
        setTimeout(() => {
          this.dcm.sendTo(peerId, { type: 'sync-request' });
        }, 500);
      }
    };

    this.peerManager.onDataChannelClose = (peerId, username) => {
      this.cursorLayer.removeCursor(peerId);
      this.updatePeerCount();
      showToast(`${username || peerId} 已离开`);
    };

    // 加入房间
    this.signaling.joinRoom(this.roomId, this.username);

    // 获取分配的 peerId
    this.signaling.on('room-info', (msg) => {
      this.userId = msg.peerId;
      this.operationManager.setUserId(this.userId);
      this.updatePeerCount();
    });

    this.signaling.on('peer-joined', () => this.updatePeerCount());
    this.signaling.on('peer-left', () => this.updatePeerCount());
  }

  updatePeerCount() {
    const count = this.peerManager ? this.peerManager.getPeerCount() + 1 : 1;
    document.getElementById('peer-count').textContent = `${count} 人在线`;
  }
}

// 启动
new App();
