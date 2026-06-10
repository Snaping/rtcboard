import type { DataMessage, MessageType } from '../types';

export function createMessage(type: MessageType, payload: unknown, userId: string): DataMessage {
  return {
    type,
    payload,
    userId,
    timestamp: Date.now(),
  };
}

export function encodeMessage(message: DataMessage): string {
  return JSON.stringify(message);
}

export function decodeMessage(data: string): DataMessage | null {
  try {
    return JSON.parse(data) as DataMessage;
  } catch {
    console.error('Failed to decode message:', data);
    return null;
  }
}

// For large images, split into chunks
const CHUNK_SIZE = 16 * 1024; // 16KB per chunk

export function chunkMessage(message: DataMessage): string[] {
  const encoded = encodeMessage(message);
  if (encoded.length <= CHUNK_SIZE) {
    return [encoded];
  }

  const chunks: string[] = [];
  const totalChunks = Math.ceil(encoded.length / CHUNK_SIZE);
  const messageId = `${message.userId}-${message.timestamp}`;

  for (let i = 0; i < totalChunks; i++) {
    const chunk = encoded.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
    chunks.push(JSON.stringify({
      __chunk: true,
      messageId,
      chunkIndex: i,
      totalChunks,
      data: chunk,
    }));
  }

  return chunks;
}

// Reassemble chunks
const pendingChunks = new Map<string, { chunks: string[]; received: number; totalChunks: number }>();

export function reassembleChunk(chunkMsg: {
  __chunk: boolean;
  messageId: string;
  chunkIndex: number;
  totalChunks: number;
  data: string;
}): DataMessage | null {
  const { messageId, chunkIndex, totalChunks, data } = chunkMsg;

  if (!pendingChunks.has(messageId)) {
    pendingChunks.set(messageId, {
      chunks: new Array(totalChunks),
      received: 0,
      totalChunks,
    });
  }

  const pending = pendingChunks.get(messageId)!;
  pending.chunks[chunkIndex] = data;
  pending.received++;

  if (pending.received === pending.totalChunks) {
    const fullData = pending.chunks.join('');
    pendingChunks.delete(messageId);
    return decodeMessage(fullData);
  }

  return null;
}

export function isChunkMessage(data: string): boolean {
  try {
    const parsed = JSON.parse(data);
    return parsed.__chunk === true;
  } catch {
    return false;
  }
}

export function parseChunk(data: string) {
  return JSON.parse(data);
}
