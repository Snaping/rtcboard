import { useState, useCallback, useRef, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type { DrawElement, ToolType, Point, CursorInfo, DataMessage } from '../types';
import { createMessage } from '../utils/dataChannel';
import { drawElement, drawAllElements } from '../utils/drawUtils';

interface UseWhiteboardProps {
  userId: string;
  userName: string;
  userColor: string;
  sendMessage: (msg: DataMessage) => void;
}

export function useWhiteboard({ userId, userName, userColor, sendMessage }: UseWhiteboardProps) {
  const [elements, setElements] = useState<DrawElement[]>([]);
  const [undoStack, setUndoStack] = useState<DrawElement[]>([]);
  const [currentElement, setCurrentElement] = useState<DrawElement | null>(null);
  const [remoteCurrentElement, setRemoteCurrentElement] = useState<Map<string, Partial<DrawElement>>>(new Map());
  const remoteCurrentRef = useRef(remoteCurrentElement);
  useEffect(() => { remoteCurrentRef.current = remoteCurrentElement; }, [remoteCurrentElement]);
  const [tool, setTool] = useState<ToolType>('pencil');
  const [color, setColor] = useState('#333333');
  const [lineWidth, setLineWidth] = useState(3);
  const [cursors, setCursors] = useState<Map<string, CursorInfo>>(new Map());
  const [images, setImages] = useState<Map<string, HTMLImageElement>>(new Map());
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const elementsRef = useRef(elements);
  const undoStackRef = useRef(undoStack);
  const currentElementRef = useRef(currentElement);
  const imagesRef = useRef(images);
  const dragState = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const resizeState = useRef<{ startX: number; startY: number; origSX: number; origSY: number } | null>(null);
  const isDrawing = useRef(false);
  const cursorThrottleRef = useRef(0);

  // Keep refs in sync
  useEffect(() => { elementsRef.current = elements; }, [elements]);
  useEffect(() => { undoStackRef.current = undoStack; }, [undoStack]);
  useEffect(() => { currentElementRef.current = currentElement; }, [currentElement]);
  useEffect(() => { imagesRef.current = images; }, [images]);

  const redraw = useCallback((extraElements?: Partial<DrawElement>[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    drawAllElements(ctx, elementsRef.current, imagesRef.current);

    // Draw remote in-progress elements
    remoteCurrentRef.current.forEach((el) => {
      if (el.type && el.points && el.color && el.lineWidth) {
        drawElement(ctx, el as DrawElement);
      }
    });

    // Draw local current element
    const cur = currentElementRef.current;
    if (cur) {
      if (cur.type === 'image' && cur.imageSrc) {
        const img = imagesRef.current.get(cur.id);
        if (img) {
          const sx = cur.scaleX ?? 1;
          const sy = cur.scaleY ?? 1;
          const w = (cur.width ?? img.width) * sx;
          const h = (cur.height ?? img.height) * sy;
          ctx.drawImage(img, cur.points[0].x, cur.points[0].y, w, h);
        }
      } else {
        drawElement(ctx, cur);
      }
    }

    // Draw extra elements (remote in-progress)
    if (extraElements) {
      for (const el of extraElements) {
        if (el.type && el.points && el.color && el.lineWidth) {
          drawElement(ctx, el as DrawElement);
        }
      }
    }
  }, []);

  const handleMouseDown = useCallback((point: Point) => {
    if (tool === 'text' || tool === 'select' || tool === 'image') return;

    isDrawing.current = true;
    setSelectedImageId(null);

    const newElement: DrawElement = {
      id: uuidv4(),
      type: tool,
      points: [point],
      color: tool === 'eraser' ? '#ffffff' : color,
      lineWidth,
      userId,
      timestamp: Date.now(),
    };

    setCurrentElement(newElement);
    currentElementRef.current = newElement;
  }, [tool, color, lineWidth, userId]);

  const handleMouseMove = useCallback((point: Point) => {
    // Send cursor position (throttled)
    const now = Date.now();
    if (now - cursorThrottleRef.current > 33) {
      cursorThrottleRef.current = now;
      sendMessage(createMessage('cursor', {
        x: point.x,
        y: point.y,
        userName,
        color: userColor,
      }, userId));
    }

    // Handle image dragging
    if (dragState.current && selectedImageId) {
      const el = elementsRef.current.find(e => e.id === selectedImageId);
      if (el) {
        const dx = point.x - dragState.current.startX;
        const dy = point.y - dragState.current.startY;
        setElements(prev => prev.map(e =>
          e.id === selectedImageId
            ? { ...e, points: [{ x: dragState.current!.origX + dx, y: dragState.current!.origY + dy }] }
            : e
        ));
        redraw();
        return;
      }
    }

    // Handle image resizing
    if (resizeState.current && selectedImageId) {
      const el = elementsRef.current.find(e => e.id === selectedImageId);
      if (el) {
        const dx = point.x - resizeState.current.startX;
        const dy = point.y - resizeState.current.startY;
        const newSX = Math.max(0.1, resizeState.current.origSX + dx / (el.width ?? 100));
        const newSY = Math.max(0.1, resizeState.current.origSY + dy / (el.height ?? 100));
        setElements(prev => prev.map(e =>
          e.id === selectedImageId ? { ...e, scaleX: newSX, scaleY: newSY } : e
        ));
        redraw();
        return;
      }
    }

    if (!isDrawing.current) return;

    const cur = currentElementRef.current;
    if (!cur) return;

    const updated = { ...cur, points: [...cur.points, point] };
    setCurrentElement(updated);
    currentElementRef.current = updated;

    // Send draw-progress
    sendMessage(createMessage('draw-progress', {
      element: { ...updated, userId: undefined, timestamp: undefined },
    }, userId));

    redraw();
  }, [userId, userName, userColor, sendMessage, selectedImageId, redraw]);

  const handleMouseUp = useCallback(() => {
    // Handle image drag end
    if (dragState.current && selectedImageId) {
      const el = elementsRef.current.find(e => e.id === selectedImageId);
      if (el) {
        sendMessage(createMessage('draw-complete', { element: el }, userId));
      }
      dragState.current = null;
      return;
    }

    // Handle image resize end
    if (resizeState.current && selectedImageId) {
      const el = elementsRef.current.find(e => e.id === selectedImageId);
      if (el) {
        sendMessage(createMessage('draw-complete', { element: el }, userId));
      }
      resizeState.current = null;
      return;
    }

    if (!isDrawing.current) return;
    isDrawing.current = false;

    const cur = currentElementRef.current;
    if (!cur) return;

    setCurrentElement(null);
    currentElementRef.current = null;

    setElements(prev => {
      const next = [...prev, cur];
      elementsRef.current = next;
      redraw();
      return next;
    });
    setUndoStack([]);
    undoStackRef.current = [];

    // Send draw-complete
    sendMessage(createMessage('draw-complete', { element: cur }, userId));
  }, [userId, sendMessage, selectedImageId, redraw]);

  const handleCanvasClick = useCallback((point: Point) => {
    if (tool === 'select') {
      // Check if clicked on an image
      const clickedImage = [...elementsRef.current].reverse().find(el => {
        if (el.type !== 'image') return false;
        const pos = el.points[0];
        const img = imagesRef.current.get(el.id);
        if (!img) return false;
        const w = (el.width ?? img.width) * (el.scaleX ?? 1);
        const h = (el.height ?? img.height) * (el.scaleY ?? 1);
        return point.x >= pos.x && point.x <= pos.x + w &&
               point.y >= pos.y && point.y <= pos.y + h;
      });
      setSelectedImageId(clickedImage?.id ?? null);
      redraw();
      return;
    }

    if (tool === 'text') {
      // Text tool is handled by overlay input in WhiteboardView
      return;
    }
  }, [tool, redraw]);

  const startImageDrag = useCallback((imageId: string, point: Point) => {
    const el = elementsRef.current.find(e => e.id === imageId);
    if (!el) return;
    dragState.current = {
      startX: point.x,
      startY: point.y,
      origX: el.points[0].x,
      origY: el.points[0].y,
    };
  }, []);

  const startImageResize = useCallback((imageId: string, point: Point) => {
    const el = elementsRef.current.find(e => e.id === imageId);
    if (!el) return;
    resizeState.current = {
      startX: point.x,
      startY: point.y,
      origSX: el.scaleX ?? 1,
      origSY: el.scaleY ?? 1,
    };
  }, []);

  const handleUndo = useCallback(() => {
    setElements(prev => {
      if (prev.length === 0) return prev;
      // Find last element by this user
      const lastIdx = [...prev].reverse().findIndex(e => e.userId === userId);
      if (lastIdx === -1) return prev;
      const actualIdx = prev.length - 1 - lastIdx;
      const removed = prev[actualIdx];
      const next = [...prev.slice(0, actualIdx), ...prev.slice(actualIdx + 1)];
      elementsRef.current = next;

      setUndoStack(u => {
        const nextUndo = [...u, removed];
        undoStackRef.current = nextUndo;
        return nextUndo;
      });

      sendMessage(createMessage('undo', { elementId: removed.id }, userId));
      redraw();
      return next;
    });
  }, [userId, sendMessage, redraw]);

  const handleRedo = useCallback(() => {
    if (undoStackRef.current.length === 0) return;

    setUndoStack(prev => {
      if (prev.length === 0) return prev;
      const restored = prev[prev.length - 1];
      const next = prev.slice(0, -1);
      undoStackRef.current = next;

      setElements(els => {
        const nextEls = [...els, restored];
        elementsRef.current = nextEls;
        sendMessage(createMessage('redo', { element: restored }, userId));
        redraw();
        return nextEls;
      });

      return next;
    });
  }, [userId, sendMessage, redraw]);

  const handleClear = useCallback(() => {
    setElements([]);
    setUndoStack([]);
    elementsRef.current = [];
    undoStackRef.current = [];
    setSelectedImageId(null);
    sendMessage(createMessage('clear', {}, userId));
    redraw();
  }, [userId, sendMessage, redraw]);

  const handleTextSubmit = useCallback((point: Point, text: string, fontSize: number) => {
    if (!text.trim()) return;
    const newElement: DrawElement = {
      id: uuidv4(),
      type: 'text',
      points: [point],
      color,
      lineWidth,
      userId,
      timestamp: Date.now(),
      text,
      fontSize,
    };

    setElements(prev => {
      const next = [...prev, newElement];
      elementsRef.current = next;
      redraw();
      return next;
    });
    setUndoStack([]);
    sendMessage(createMessage('draw-complete', { element: newElement }, userId));
  }, [color, lineWidth, userId, sendMessage, redraw]);

  const handleImageInsert = useCallback((file: File, position: Point) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const imageSrc = e.target?.result as string;
      const img = new Image();
      img.onload = () => {
        const maxDim = 300;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const ratio = Math.min(maxDim / w, maxDim / h);
          w *= ratio;
          h *= ratio;
        }

        const newElement: DrawElement = {
          id: uuidv4(),
          type: 'image',
          points: [position],
          color: '#000000',
          lineWidth: 1,
          userId,
          timestamp: Date.now(),
          imageSrc,
          width: w,
          height: h,
          scaleX: 1,
          scaleY: 1,
        };

        setImages(prev => {
          const next = new Map(prev);
          next.set(newElement.id, img);
          imagesRef.current = next;
          return next;
        });

        setElements(prev => {
          const next = [...prev, newElement];
          elementsRef.current = next;
          redraw();
          return next;
        });
        setUndoStack([]);

        sendMessage(createMessage('draw-complete', { element: newElement }, userId));
      };
      img.src = imageSrc;
    };
    reader.readAsDataURL(file);
  }, [userId, sendMessage, redraw]);

  const loadImage = useCallback((element: DrawElement) => {
    if (element.type !== 'image' || !element.imageSrc) return;
    if (imagesRef.current.has(element.id)) return;

    const img = new Image();
    img.onload = () => {
      setImages(prev => {
        const next = new Map(prev);
        next.set(element.id, img);
        imagesRef.current = next;
        redraw();
        return next;
      });
    };
    img.src = element.imageSrc;
  }, [redraw]);

  const processMessage = useCallback((message: DataMessage, fromUserId: string) => {
    if (fromUserId === userId) return;

    switch (message.type) {
      case 'draw-progress': {
        const { element } = message.payload as { element: Partial<DrawElement> };
        setRemoteCurrentElement(prev => {
          const next = new Map(prev);
          next.set(fromUserId, element);
          return next;
        });
        // Trigger redraw with remote elements
        setTimeout(() => redraw(), 0);
        break;
      }

      case 'draw-complete': {
        const { element } = message.payload as { element: DrawElement };
        setRemoteCurrentElement(prev => {
          const next = new Map(prev);
          next.delete(fromUserId);
          return next;
        });

        if (element.type === 'image' && element.imageSrc) {
          loadImage(element);
        }

        setElements(prev => {
          const next = [...prev, element];
          elementsRef.current = next;
          setTimeout(() => redraw(), 0);
          return next;
        });
        setUndoStack([]);
        break;
      }

      case 'undo': {
        const { elementId } = message.payload as { elementId: string };
        setElements(prev => {
          const next = prev.filter(e => e.id !== elementId);
          elementsRef.current = next;
          setTimeout(() => redraw(), 0);
          return next;
        });
        break;
      }

      case 'redo': {
        const { element } = message.payload as { element: DrawElement };
        if (element.type === 'image' && element.imageSrc) {
          loadImage(element);
        }
        setElements(prev => {
          const next = [...prev, element];
          elementsRef.current = next;
          setTimeout(() => redraw(), 0);
          return next;
        });
        break;
      }

      case 'clear': {
        setElements([]);
        setUndoStack([]);
        elementsRef.current = [];
        undoStackRef.current = [];
        setSelectedImageId(null);
        setTimeout(() => redraw(), 0);
        break;
      }

      case 'cursor': {
        const { x, y, userName: name, color: cursorColor } = message.payload as {
          x: number; y: number; userName: string; color: string;
        };
        setCursors(prev => {
          const next = new Map(prev);
          next.set(fromUserId, { userId: fromUserId, userName: name, color: cursorColor, x, y });
          return next;
        });
        break;
      }

      case 'history-sync': {
        const { elements: syncElements } = message.payload as { elements: DrawElement[] };
        // Load all images from synced elements
        syncElements.forEach(el => {
          if (el.type === 'image' && el.imageSrc) {
            loadImage(el);
          }
        });
        setElements(syncElements);
        elementsRef.current = syncElements;
        setUndoStack([]);
        setTimeout(() => redraw(), 0);
        break;
      }
    }
  }, [userId, redraw, loadImage]);

  const sendHistorySync = useCallback(() => {
    if (elementsRef.current.length === 0) return;
    sendMessage(createMessage('history-sync', {
      elements: elementsRef.current,
    }, userId));
  }, [userId, sendMessage]);

  const getSelectedImage = useCallback(() => {
    if (!selectedImageId) return null;
    return elementsRef.current.find(e => e.id === selectedImageId) ?? null;
  }, [selectedImageId]);

  return {
    // State
    elements,
    undoStack,
    currentElement,
    tool,
    color,
    lineWidth,
    cursors,
    images,
    selectedImageId,
    canvasRef,

    // Setters
    setTool,
    setColor,
    setLineWidth,
    setSelectedImageId,

    // Handlers
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    handleCanvasClick,
    handleUndo,
    handleRedo,
    handleClear,
    handleTextSubmit,
    handleImageInsert,
    startImageDrag,
    startImageResize,
    processMessage,
    sendHistorySync,
    getSelectedImage,
    redraw,
  };
}
