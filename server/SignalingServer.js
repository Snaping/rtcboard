const RoomManager = require('./RoomManager');

class SignalingServer {
  constructor(wss) {
    this.wss = wss;
    this.rooms = new RoomManager();
    this.peers = new Map(); // ws -> peerId

    wss.on('connection', (ws) => this.handleConnection(ws));
  }

  handleConnection(ws) {
    let peerId = null;

    ws.on('message', (raw) => {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }

      switch (msg.type) {
        case 'join':
          peerId = this.generatePeerId();
          this.peers.set(ws, peerId);
          this.handleJoin(ws, peerId, msg.roomId, msg.username);
          break;
        case 'offer':
        case 'answer':
        case 'ice-candidate':
          this.relayToPeer(peerId, msg);
          break;
      }
    });

    ws.on('close', () => {
      if (peerId) {
        this.handleDisconnect(peerId);
        this.peers.delete(ws);
      }
    });
  }

  handleJoin(ws, peerId, roomId, username) {
    const existingMembers = this.rooms.joinRoom(roomId, peerId, username, ws);

    // 告知新用户自己的 peerId 和房间里的其他成员
    this.send(ws, {
      type: 'room-info',
      peerId,
      roomId,
      members: existingMembers,
    });

    // 告知房间里的其他成员有新用户加入
    for (const member of existingMembers) {
      const peer = this.rooms.getPeer(roomId, member.peerId);
      if (peer) {
        this.send(peer.ws, {
          type: 'peer-joined',
          peerId,
          username,
        });
      }
    }
  }

  handleDisconnect(peerId) {
    const { roomId, username, remaining } = this.rooms.removePeer(peerId);
    if (!roomId) return;

    for (const member of remaining) {
      const peer = this.rooms.getPeer(roomId, member.peerId);
      if (peer) {
        this.send(peer.ws, {
          type: 'peer-left',
          peerId,
          username,
        });
      }
    }
  }

  relayToPeer(fromPeerId, msg) {
    const roomId = this.rooms.findPeerRoom(fromPeerId);
    if (!roomId) return;

    const targetPeer = this.rooms.getPeer(roomId, msg.to);
    if (targetPeer) {
      this.send(targetPeer.ws, {
        ...msg,
        from: fromPeerId,
      });
    }
  }

  send(ws, data) {
    if (ws.readyState === 1) {
      ws.send(JSON.stringify(data));
    }
  }

  generatePeerId() {
    return 'peer_' + Date.now().toString(36) + Math.random().toString(36).substr(2, 6);
  }
}

module.exports = SignalingServer;
