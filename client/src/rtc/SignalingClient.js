export class SignalingClient {
  constructor() {
    this.ws = null;
    this.handlers = {};
  }

  connect(url) {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        console.log('[Signaling] 已连接到信令服务器');
        resolve();
      };

      this.ws.onerror = (err) => {
        console.error('[Signaling] 连接错误', err);
        reject(err);
      };

      this.ws.onclose = () => {
        console.log('[Signaling] 连接已关闭');
        this.emit('disconnected');
      };

      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          this.emit(msg.type, msg);
        } catch (e) {
          console.error('[Signaling] 消息解析失败', e);
        }
      };
    });
  }

  send(data) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    }
  }

  joinRoom(roomId, username) {
    this.send({ type: 'join', roomId, username });
  }

  sendOffer(to, sdp) {
    this.send({ type: 'offer', to, sdp });
  }

  sendAnswer(to, sdp) {
    this.send({ type: 'answer', to, sdp });
  }

  sendIceCandidate(to, candidate) {
    this.send({ type: 'ice-candidate', to, candidate });
  }

  on(event, handler) {
    if (!this.handlers[event]) this.handlers[event] = [];
    this.handlers[event].push(handler);
  }

  off(event, handler) {
    if (!this.handlers[event]) return;
    this.handlers[event] = this.handlers[event].filter(h => h !== handler);
  }

  emit(event, data) {
    const handlers = this.handlers[event];
    if (handlers) {
      handlers.forEach(h => h(data));
    }
  }

  close() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}
