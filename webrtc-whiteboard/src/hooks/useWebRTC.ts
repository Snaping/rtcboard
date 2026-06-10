import { useEffect, useRef, useCallback, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import type { DataMessage, UserInfo } from '../types';
import {
  encodeMessage,
  decodeMessage,
  chunkMessage,
  isChunkMessage,
  parseChunk,
  reassembleChunk,
} from '../utils/dataChannel';

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

interface PeerConnection {
  socketId: string;
  userId: string;
  userName: string;
  color: string;
  pc: RTCPeerConnection;
  dc: RTCDataChannel | null;
  connected: boolean;
}

interface UseWebRTCProps {
  roomId: string;
  userId: string;
  userName: string;
  userColor: string;
  onMessage: (message: DataMessage, fromUserId: string) => void;
  onUserJoined: (user: UserInfo) => void;
  onUserLeft: (userId: string) => void;
}

export function useWebRTC({
  roomId,
  userId,
  userName,
  userColor,
  onMessage,
  onUserJoined,
  onUserLeft,
}: UseWebRTCProps) {
  const socketRef = useRef<Socket | null>(null);
  const peersRef = useRef<Map<string, PeerConnection>>(new Map());
  const [connectedPeers, setConnectedPeers] = useState<UserInfo[]>([]);
  const onMessageRef = useRef(onMessage);
  const onUserJoinedRef = useRef(onUserJoined);
  const onUserLeftRef = useRef(onUserLeft);

  // Keep refs up to date
  onMessageRef.current = onMessage;
  onUserJoinedRef.current = onUserJoined;
  onUserLeftRef.current = onUserLeft;

  const updateConnectedPeers = useCallback(() => {
    const peers: UserInfo[] = [];
    peersRef.current.forEach((peer) => {
      if (peer.connected) {
        peers.push({
          userId: peer.userId,
          userName: peer.userName,
          color: peer.color,
        });
      }
    });
    setConnectedPeers(peers);
  }, []);

  const createDataChannel = useCallback(
    (peer: PeerConnection): RTCDataChannel => {
      const dc = peer.pc.createDataChannel('whiteboard', {
        ordered: true,
      });

      dc.onopen = () => {
        peer.dc = dc;
        peer.connected = true;
        updateConnectedPeers();
        console.log(`DataChannel opened with ${peer.userName}`);
      };

      dc.onclose = () => {
        peer.connected = false;
        updateConnectedPeers();
      };

      dc.onmessage = (event) => {
        handleIncomingMessage(event.data, peer.userId);
      };

      return dc;
    },
    [updateConnectedPeers]
  );

  const handleIncomingMessage = (data: string, fromUserId: string) => {
    if (isChunkMessage(data)) {
      const chunk = parseChunk(data);
      const message = reassembleChunk(chunk);
      if (message) {
        onMessageRef.current(message, message.userId);
      }
    } else {
      const message = decodeMessage(data);
      if (message) {
        onMessageRef.current(message, fromUserId);
      }
    }
  };

  const setupPeerConnection = useCallback(
    (socketId: string, peerUserId: string, peerUserName: string, isInitiator: boolean, peerColor: string = '#4ECDC4'): PeerConnection => {
      const pc = new RTCPeerConnection(ICE_SERVERS);

      const peer: PeerConnection = {
        socketId,
        userId: peerUserId,
        userName: peerUserName,
        color: peerColor,
        pc,
        dc: null,
        connected: false,
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socketRef.current?.emit('signal', {
            to: socketId,
            signal: { type: 'ice-candidate', candidate: event.candidate },
          });
        }
      };

      pc.ondatachannel = (event) => {
        const dc = event.channel;
        peer.dc = dc;

        dc.onopen = () => {
          peer.connected = true;
          updateConnectedPeers();
          console.log(`DataChannel received from ${peerUserName}`);
        };

        dc.onclose = () => {
          peer.connected = false;
          updateConnectedPeers();
        };

        dc.onmessage = (msgEvent) => {
          handleIncomingMessage(msgEvent.data, peerUserId);
        };
      };

      if (isInitiator) {
        createDataChannel(peer);
      }

      peersRef.current.set(socketId, peer);
      return peer;
    },
    [createDataChannel, updateConnectedPeers]
  );

  const sendMessage = useCallback((message: DataMessage) => {
    const encoded = encodeMessage(message);
    const chunks = chunkMessage(message);

    peersRef.current.forEach((peer) => {
      if (peer.dc && peer.dc.readyState === 'open') {
        if (chunks.length === 1) {
          peer.dc.send(encoded);
        } else {
          chunks.forEach((chunk) => peer.dc!.send(chunk));
        }
      }
    });
  }, []);

  useEffect(() => {
    if (!roomId) return;

    const socket = io(window.location.origin, {
      path: '/socket.io',
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('Connected to signaling server');
      socket.emit('join-room', { roomId, userId, userName, color: userColor });
    });

    socket.on('room-users', async ({ users }: { users: Array<{ userId: string; userName: string; socketId: string; color: string }> }) => {
      // Create offers for all existing users
      for (const user of users) {
        const peer = setupPeerConnection(user.socketId, user.userId, user.userName, true, user.color);

        const offer = await peer.pc.createOffer();
        await peer.pc.setLocalDescription(offer);

        socket.emit('signal', {
          to: user.socketId,
          signal: { type: 'offer', sdp: offer },
        });

        onUserJoinedRef.current({
          userId: user.userId,
          userName: user.userName,
          color: user.color || '#4ECDC4',
          socketId: user.socketId,
        });
      }
    });

    socket.on('user-joined', async ({ userId: peerUserId, userName: peerUserName, socketId, color: peerColor }: {
      userId: string;
      userName: string;
      socketId: string;
      color: string;
    }) => {
      // Don't connect to self
      if (peerUserId === userId) return;

      // If we don't already have a connection, set one up (non-initiator)
      if (!peersRef.current.has(socketId)) {
        setupPeerConnection(socketId, peerUserId, peerUserName, false, peerColor);

        onUserJoinedRef.current({
          userId: peerUserId,
          userName: peerUserName,
          color: peerColor || '#4ECDC4',
          socketId,
        });
      }
    });

    socket.on('signal', async ({ from, signal }: { from: string; signal: { type: string; sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit } }) => {
      const peer = peersRef.current.get(from);
      if (!peer) return;

      if (signal.type === 'offer') {
        await peer.pc.setRemoteDescription(new RTCSessionDescription(signal.sdp!));
        const answer = await peer.pc.createAnswer();
        await peer.pc.setLocalDescription(answer);

        socket.emit('signal', {
          to: from,
          signal: { type: 'answer', sdp: answer },
        });
      } else if (signal.type === 'answer') {
        await peer.pc.setRemoteDescription(new RTCSessionDescription(signal.sdp!));
      } else if (signal.type === 'ice-candidate') {
        try {
          await peer.pc.addIceCandidate(new RTCIceCandidate(signal.candidate!));
        } catch (e) {
          console.error('Error adding ICE candidate:', e);
        }
      }
    });

    socket.on('user-left', ({ userId: peerUserId, socketId }: { userId: string; socketId: string }) => {
      const peer = peersRef.current.get(socketId);
      if (peer) {
        peer.pc.close();
        peersRef.current.delete(socketId);
        updateConnectedPeers();
        onUserLeftRef.current(peerUserId);
      }
    });

    return () => {
      // Cleanup
      peersRef.current.forEach((peer) => {
        peer.pc.close();
      });
      peersRef.current.clear();
      socket.disconnect();
      socketRef.current = null;
    };
  }, [roomId, userId, userName, userColor, setupPeerConnection, updateConnectedPeers]);

  return {
    sendMessage,
    connectedPeers,
    localPeerId: userId,
  };
}
