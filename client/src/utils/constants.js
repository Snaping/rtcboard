export const RTC_CONFIG = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export const CURSOR_THROTTLE_MS = 20;
export const IMAGE_CHUNK_SIZE = 16384; // 16KB
export const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
export const CURSOR_FADE_MS = 5000;

export const COLORS = [
  '#000000', '#e74c3c', '#3498db',
  '#2ecc71', '#f39c12', '#9b59b6',
];

export const DEFAULT_LINE_WIDTH = 3;
export const MIN_LINE_WIDTH = 1;
export const MAX_LINE_WIDTH = 20;
