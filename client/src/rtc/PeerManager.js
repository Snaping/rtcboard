import { RTC_CONFIG } from '../utils/constants.js';

export class PeerManager {
  constructor(signalingClient) {
    this.signaling = signalingClient;
    this.peers = new Map(); // peerId -> { pc, dc, username }
    this.localPeerId = null;

    this.onDataChannelOpen = null;   // (peerId) => void
    this.onDataChannelMessage = null; // (peerId, data) => void
    this.onDataChannelClose = null;  // (peerId) => void

    this.bindSignaling();
  }

  bindSignaling() {
    this.signaling.on('room-info', (msg) => {
      this.localPeerId = msg.peerId;
      console.log(`[RTC] 本地 peerId: ${this.localPeerId}`);

      // 向已有成员发起连接
      for (const member of msg.members) {
        this.createPeerConnection(member.peerId, member.username, true);
      }
    });

    this.signaling.on('peer-joined', (msg) => {
      console.log(`[RTC] 新用户加入: ${msg.username} (${msg.peerId})`);
      // 等待新成员主动发 offer（由 room-info 中的成员发起）
    });

    this.signaling.on('offer', async (msg) => {
      console.log(`[RTC] 收到 offer from ${msg.from}`);
      const peer = this.createPeerConnection(msg.from, msg.username, false);
      await peer.pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
      const answer = await peer.pc.createAnswer();
      await peer.pc.setLocalDescription(answer);
      this.signaling.sendAnswer(msg.from, answer);
    });

    this.signaling.on('answer', async (msg) => {
      console.log(`[RTC] 收到 answer from ${msg.from}`);
      const peer = this.peers.get(msg.from);
      if (peer) {
        await peer.pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
      }
    });

    this.signaling.on('ice-candidate', async (msg) => {
      const peer = this.peers.get(msg.from);
      if (peer && msg.candidate) {
        try {
          await peer.pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
        } catch (e) {
          console.error('[RTC] ICE candidate 添加失败', e);
        }
      }
    });

    this.signaling.on('peer-left', (msg) => {
      console.log(`[RTC] 用户离开: ${msg.peerId}`);
      this.removePeer(msg.peerId);
      this.onDataChannelClose?.(msg.peerId, msg.username);
    });
  }

  createPeerConnection(peerId, username, isInitiator) {
    if (this.peers.has(peerId)) {
      return this.peers.get(peerId);
    }

    const pc = new RTCPeerConnection(RTC_CONFIG);
    const peerInfo = { pc, dc: null, username };
    this.peers.set(peerId, peerInfo);

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        this.signaling.sendIceCandidate(peerId, e.candidate);
      }
    };

    pc.onconnectionstatechange = () => {
      console.log(`[RTC] 连接状态 ${peerId}: ${pc.connectionState}`);
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.removePeer(peerId);
      }
    };

    if (isInitiator) {
      const dc = pc.createDataChannel('whiteboard', { ordered: true });
      peerInfo.dc = dc;
      this.setupDataChannel(peerId, dc);

      pc.createOffer()
        .then(offer => pc.setLocalDescription(offer))
        .then(() => {
          this.signaling.sendOffer(peerId, pc.localDescription);
        });
    } else {
      pc.ondatachannel = (e) => {
        peerInfo.dc = e.channel;
        this.setupDataChannel(peerId, e.channel);
      };
    }

    return peerInfo;
  }

  setupDataChannel(peerId, dc) {
    dc.onopen = () => {
      console.log(`[DataChannel] 已打开: ${peerId}`);
      this.onDataChannelOpen?.(peerId);
    };

    dc.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        this.onDataChannelMessage?.(peerId, data);
      } catch (err) {
        console.error('[DataChannel] 消息解析失败', err);
      }
    };

    dc.onclose = () => {
      console.log(`[DataChannel] 已关闭: ${peerId}`);
      this.onDataChannelClose?.(peerId);
    };
  }

  removePeer(peerId) {
    const peer = this.peers.get(peerId);
    if (peer) {
      if (peer.dc) peer.dc.close();
      peer.pc.close();
      this.peers.delete(peerId);
    }
  }

  getPeerCount() {
    return this.peers.size;
  }

  getPeerUsername(peerId) {
    return this.peers.get(peerId)?.username;
  }
}
