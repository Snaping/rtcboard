import { useState, useCallback, useRef, useEffect } from 'react';
import { useWebRTC } from '../hooks/useWebRTC';
import { useWhiteboard } from '../hooks/useWhiteboard';
import type { DataMessage, UserInfo, Point } from '../types';
import Toolbar from './Toolbar';
import Canvas from './Canvas';
import UserList from './UserList';
import './WhiteboardView.css';

interface WhiteboardViewProps {
  roomId: string;
  userId: string;
  userName: string;
  userColor: string;
  onLeave: () => void;
}

export default function WhiteboardView({
  roomId,
  userId,
  userName,
  userColor,
  onLeave,
}: WhiteboardViewProps) {
  const [peers, setPeers] = useState<UserInfo[]>([]);
  const [pendingImage, setPendingImage] = useState<File | null>(null);
  const [textInput, setTextInput] = useState<{ point: Point; visible: boolean }>({ point: { x: 0, y: 0 }, visible: false });
  const [textValue, setTextValue] = useState('');
  const textInputRef = useRef<HTMLInputElement>(null);

  const handleUserJoined = useCallback((user: UserInfo) => {
    setPeers(prev => {
      if (prev.some(p => p.userId === user.userId)) return prev;
      return [...prev, { ...user, color: user.color || '#4ECDC4' }];
    });
  }, []);

  const handleUserLeft = useCallback((leftUserId: string) => {
    setPeers(prev => prev.filter(p => p.userId !== leftUserId));
  }, []);

  // The whiteboard hook needs sendMessage, but sendMessage comes from useWebRTC
  // We use a ref to bridge them
  const sendMessageRef = useRef<(msg: DataMessage) => void>(() => {});

  const whiteboard = useWhiteboard({
    userId,
    userName,
    userColor,
    sendMessage: (msg: DataMessage) => sendMessageRef.current(msg),
  });

  const handleMessage = useCallback((message: DataMessage, fromUserId: string) => {
    whiteboard.processMessage(message, fromUserId);
  }, [whiteboard.processMessage]);

  const { sendMessage, connectedPeers } = useWebRTC({
    roomId,
    userId,
    userName,
    userColor,
    onMessage: handleMessage,
    onUserJoined: handleUserJoined,
    onUserLeft: handleUserLeft,
  });

  // Bridge sendMessage
  sendMessageRef.current = sendMessage;

  // Update peers from WebRTC
  useEffect(() => {
    if (connectedPeers.length > 0) {
      setPeers(prev => {
        const merged = [...prev];
        for (const cp of connectedPeers) {
          if (!merged.some(p => p.userId === cp.userId)) {
            merged.push(cp);
          }
        }
        return merged;
      });
    }
  }, [connectedPeers]);

  // Send history sync when a new peer connects and we have elements
  useEffect(() => {
    if (connectedPeers.length > 0 && whiteboard.elements.length > 0) {
      const timer = setTimeout(() => {
        whiteboard.sendHistorySync();
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [connectedPeers.length]);

  // Redraw canvas when elements change
  useEffect(() => {
    const timer = requestAnimationFrame(() => whiteboard.redraw());
    return () => cancelAnimationFrame(timer);
  }, [whiteboard.elements, whiteboard.currentElement]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (textInput.visible) return;
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 'z') {
          e.preventDefault();
          whiteboard.handleUndo();
        } else if (e.key === 'y') {
          e.preventDefault();
          whiteboard.handleRedo();
        }
      }
      // Tool shortcuts
      switch (e.key) {
        case 'p': whiteboard.setTool('pencil'); break;
        case 'e': whiteboard.setTool('eraser'); break;
        case 'r': whiteboard.setTool('rect'); break;
        case 'c': if (!e.ctrlKey) whiteboard.setTool('circle'); break;
        case 'a': if (!e.ctrlKey) whiteboard.setTool('arrow'); break;
        case 't': whiteboard.setTool('text'); break;
        case 'v': whiteboard.setTool('select'); break;
        case 'Escape': whiteboard.setSelectedImageId(null); break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [whiteboard, textInput.visible]);

  // Handle text tool click
  const handleTextClick = useCallback((point: Point) => {
    setTextInput({ point, visible: true });
    setTextValue('');
    setTimeout(() => textInputRef.current?.focus(), 50);
  }, []);

  const handleTextSubmit = useCallback(() => {
    if (textValue.trim()) {
      whiteboard.handleTextSubmit(textInput.point, textValue, 18);
    }
    setTextInput(prev => ({ ...prev, visible: false }));
    setTextValue('');
  }, [textValue, textInput.point, whiteboard.handleTextSubmit]);

  const handleTextKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleTextSubmit();
    } else if (e.key === 'Escape') {
      setTextInput(prev => ({ ...prev, visible: false }));
      setTextValue('');
    }
  }, [handleTextSubmit]);

  // Handle image selection from toolbar
  const handleImageSelect = useCallback((file: File) => {
    setPendingImage(file);
    whiteboard.setTool('select');
    // Insert at center of canvas
    const canvas = whiteboard.canvasRef.current;
    if (canvas) {
      const centerX = canvas.width / 2 - 100;
      const centerY = canvas.height / 2 - 100;
      whiteboard.handleImageInsert(file, { x: centerX, y: centerY });
    }
    setPendingImage(null);
  }, [whiteboard]);

  // Handle clear with confirmation
  const handleClear = useCallback(() => {
    if (window.confirm('Clear the entire canvas? This cannot be undone.')) {
      whiteboard.handleClear();
    }
  }, [whiteboard.handleClear]);

  const localUser: UserInfo = {
    userId,
    userName,
    color: userColor,
  };

  return (
    <div className="whiteboard-view">
      <Toolbar
        tool={whiteboard.tool}
        color={whiteboard.color}
        lineWidth={whiteboard.lineWidth}
        canUndo={whiteboard.undoStack.length > 0 || whiteboard.elements.some(e => e.userId === userId)}
        canRedo={whiteboard.undoStack.length > 0}
        onToolChange={whiteboard.setTool}
        onColorChange={whiteboard.setColor}
        onLineWidthChange={whiteboard.setLineWidth}
        onUndo={whiteboard.handleUndo}
        onRedo={whiteboard.handleRedo}
        onClear={handleClear}
        onImageSelect={handleImageSelect}
      />

      <Canvas
        canvasRef={whiteboard.canvasRef}
        tool={whiteboard.tool}
        cursors={whiteboard.cursors}
        selectedImageId={whiteboard.selectedImageId}
        selectedImage={whiteboard.getSelectedImage()}
        images={whiteboard.images}
        onMouseDown={whiteboard.handleMouseDown}
        onMouseMove={whiteboard.handleMouseMove}
        onMouseUp={whiteboard.handleMouseUp}
        onCanvasClick={whiteboard.handleCanvasClick}
        onImageDrag={whiteboard.startImageDrag}
        onImageResize={whiteboard.startImageResize}
        onTextClick={handleTextClick}
      />

      {/* Text input overlay */}
      {textInput.visible && (() => {
        const canvas = whiteboard.canvasRef.current;
        const rect = canvas?.getBoundingClientRect();
        return (
          <div
            className="text-input-overlay"
            style={{
              left: (rect?.left ?? 0) + textInput.point.x,
              top: (rect?.top ?? 0) + textInput.point.y,
            }}
          >
            <input
              ref={textInputRef}
              type="text"
              className="text-input-field"
              value={textValue}
              onChange={(e) => setTextValue(e.target.value)}
              onKeyDown={handleTextKeyDown}
              onBlur={handleTextSubmit}
              placeholder="Type text..."
              style={{ color: whiteboard.color }}
            />
          </div>
        );
      })()}

      <UserList
        localUser={localUser}
        peers={peers}
        roomId={roomId}
        onLeave={onLeave}
      />
    </div>
  );
}
