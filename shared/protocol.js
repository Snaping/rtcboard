// 信令消息类型 (WebSocket)
export const SignalType = {
  JOIN: 'join',
  PEER_JOINED: 'peer-joined',
  PEER_LEFT: 'peer-left',
  OFFER: 'offer',
  ANSWER: 'answer',
  ICE_CANDIDATE: 'ice-candidate',
  ROOM_INFO: 'room-info',
};

// 数据通道消息类型 (RTCDataChannel)
export const DataType = {
  DRAW_OP: 'draw-op',
  DRAW_PREVIEW: 'draw-preview',
  CURSOR_MOVE: 'cursor-move',
  UNDO: 'undo',
  REDO: 'redo',
  CLEAR: 'clear',
  SYNC_REQUEST: 'sync-request',
  SYNC_STATE: 'sync-state',
  IMAGE_META: 'image-meta',
  IMAGE_CHUNK: 'image-chunk',
  IMAGE_COMPLETE: 'image-complete',
};

// 操作类型
export const OpType = {
  STROKE: 'stroke',
  SHAPE: 'shape',
  IMAGE: 'image',
  CLEAR: 'clear',
};

// 工具类型
export const ToolType = {
  PENCIL: 'pencil',
  ERASER: 'eraser',
  RECTANGLE: 'rectangle',
  CIRCLE: 'circle',
  ARROW: 'arrow',
  IMAGE: 'image',
};

// 图形类型
export const ShapeType = {
  RECTANGLE: 'rectangle',
  CIRCLE: 'circle',
  ARROW: 'arrow',
};
