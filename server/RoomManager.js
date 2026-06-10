class RoomManager {
  constructor() {
    this.rooms = new Map(); // roomId -> Map<peerId, {ws, username}>
  }

  joinRoom(roomId, peerId, username, ws) {
    if (!this.rooms.has(roomId)) {
      this.rooms.set(roomId, new Map());
    }
    const room = this.rooms.get(roomId);
    room.set(peerId, { ws, username });
    return this.getRoomMembers(roomId, peerId);
  }

  leaveRoom(roomId, peerId) {
    const room = this.rooms.get(roomId);
    if (!room) return [];
    room.delete(peerId);
    if (room.size === 0) {
      this.rooms.delete(roomId);
      return [];
    }
    return this.getRoomMembers(roomId);
  }

  getRoomMembers(roomId, excludePeerId) {
    const room = this.rooms.get(roomId);
    if (!room) return [];
    const members = [];
    for (const [id, { username }] of room) {
      if (id !== excludePeerId) {
        members.push({ peerId: id, username });
      }
    }
    return members;
  }

  getPeer(roomId, peerId) {
    const room = this.rooms.get(roomId);
    if (!room) return null;
    return room.get(peerId) || null;
  }

  findPeerRoom(peerId) {
    for (const [roomId, room] of this.rooms) {
      if (room.has(peerId)) return roomId;
    }
    return null;
  }

  removePeer(peerId) {
    const roomId = this.findPeerRoom(peerId);
    if (!roomId) return { roomId: null, remaining: [] };
    const room = this.rooms.get(roomId);
    const peerInfo = room.get(peerId);
    room.delete(peerId);
    if (room.size === 0) {
      this.rooms.delete(roomId);
    }
    return {
      roomId,
      username: peerInfo?.username,
      remaining: this.getRoomMembers(roomId),
    };
  }
}

module.exports = RoomManager;
