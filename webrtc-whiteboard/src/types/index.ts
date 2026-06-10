export interface Point {
  x: number;
  y: number;
}

export type ToolType =
  | 'pencil'
  | 'eraser'
  | 'rect'
  | 'circle'
  | 'arrow'
  | 'text'
  | 'select'
  | 'image';

export interface DrawElement {
  id: string;
  type: ToolType;
  points: Point[];
  color: string;
  lineWidth: number;
  userId: string;
  timestamp: number;
  // text-specific
  text?: string;
  fontSize?: number;
  // image-specific
  imageSrc?: string;
  width?: number;
  height?: number;
  scaleX?: number;
  scaleY?: number;
}

export interface UserInfo {
  userId: string;
  userName: string;
  color: string;
  socketId?: string;
}

export interface CursorInfo {
  userId: string;
  userName: string;
  color: string;
  x: number;
  y: number;
}

export type MessageType =
  | 'draw-progress'
  | 'draw-complete'
  | 'undo'
  | 'redo'
  | 'clear'
  | 'cursor'
  | 'history-sync'
  | 'image'
  | 'user-info'
  | 'text-element';

export interface DataMessage {
  type: MessageType;
  payload: unknown;
  userId: string;
  timestamp: number;
}

export interface DrawProgressPayload {
  element: Partial<DrawElement>;
}

export interface DrawCompletePayload {
  element: DrawElement;
}

export interface UndoPayload {
  elementId: string;
}

export interface RedoPayload {
  element: DrawElement;
}

export interface ClearPayload {
  // empty
}

export interface CursorPayload {
  x: number;
  y: number;
  userName: string;
  color: string;
}

export interface HistorySyncPayload {
  elements: DrawElement[];
}

export interface UserInfoPayload {
  userName: string;
  color: string;
}
