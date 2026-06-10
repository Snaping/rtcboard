export class DataChannelManager {
  constructor(peerManager) {
    this.pm = peerManager;
    this.handlers = {};

    this.pm.onDataChannelMessage = (peerId, data) => {
      this.emit(data.type, peerId, data);
    };
  }

  broadcast(message) {
    const raw = JSON.stringify(message);
    for (const [peerId, peer] of this.pm.peers) {
      if (peer.dc && peer.dc.readyState === 'open') {
        try {
          peer.dc.send(raw);
        } catch (e) {
          console.error(`[DataChannel] 发送失败 ${peerId}`, e);
        }
      }
    }
  }

  sendTo(peerId, message) {
    const peer = this.pm.peers.get(peerId);
    if (peer?.dc?.readyState === 'open') {
      peer.dc.send(JSON.stringify(message));
    }
  }

  on(event, handler) {
    if (!this.handlers[event]) this.handlers[event] = [];
    this.handlers[event].push(handler);
  }

  emit(event, peerId, data) {
    const handlers = this.handlers[event];
    if (handlers) {
      handlers.forEach(h => h(peerId, data));
    }
  }
}
