import { useRef, useEffect, useCallback } from 'react';
import type { Point, ToolType, CursorInfo, DrawElement } from '../types';
import RemoteCursors from './RemoteCursors';
import './Canvas.css';

interface CanvasProps {
  canvasRef: React.MutableRefObject<HTMLCanvasElement | null>;
  tool: ToolType;
  cursors: Map<string, CursorInfo>;
  selectedImageId: string | null;
  selectedImage: DrawElement | null;
  images: Map<string, HTMLImageElement>;
  onMouseDown: (point: Point) => void;
  onMouseMove: (point: Point) => void;
  onMouseUp: () => void;
  onCanvasClick: (point: Point) => void;
  onImageDrag: (imageId: string, point: Point) => void;
  onImageResize: (imageId: string, point: Point) => void;
  onTextClick: (point: Point) => void;
}

export default function Canvas({
  canvasRef,
  tool,
  cursors,
  selectedImageId,
  selectedImage,
  images,
  onMouseDown,
  onMouseMove,
  onMouseUp,
  onCanvasClick,
  onImageDrag,
  onImageResize,
  onTextClick,
}: CanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);
  const isResizing = useRef(false);

  // Resize canvas to fill container
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      canvas.width = rect.width;
      canvas.height = rect.height;
      // Trigger redraw after resize
      const event = new Event('canvas-resize');
      canvas.dispatchEvent(event);
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    return () => observer.disconnect();
  }, [canvasRef]);

  const getCanvasPoint = useCallback((e: React.MouseEvent | React.Touch): Point => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }, [canvasRef]);

  const getResizeHandle = useCallback((point: Point): boolean => {
    if (!selectedImage) return false;
    const pos = selectedImage.points[0];
    const img = images.get(selectedImage.id);
    if (!img) return false;
    const w = (selectedImage.width ?? img.width) * (selectedImage.scaleX ?? 1);
    const h = (selectedImage.height ?? img.height) * (selectedImage.scaleY ?? 1);
    // Bottom-right corner handle
    const hx = pos.x + w;
    const hy = pos.y + h;
    return Math.abs(point.x - hx) < 12 && Math.abs(point.y - hy) < 12;
  }, [selectedImage, images]);

  const isOnImage = useCallback((point: Point): boolean => {
    if (!selectedImage) return false;
    const pos = selectedImage.points[0];
    const img = images.get(selectedImage.id);
    if (!img) return false;
    const w = (selectedImage.width ?? img.width) * (selectedImage.scaleX ?? 1);
    const h = (selectedImage.height ?? img.height) * (selectedImage.scaleY ?? 1);
    return point.x >= pos.x && point.x <= pos.x + w &&
           point.y >= pos.y && point.y <= pos.y + h;
  }, [selectedImage, images]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    const point = getCanvasPoint(e);

    if (tool === 'select' && selectedImageId) {
      if (getResizeHandle(point)) {
        isResizing.current = true;
        onImageResize(selectedImageId, point);
        return;
      }
      if (isOnImage(point)) {
        isDragging.current = true;
        onImageDrag(selectedImageId, point);
        return;
      }
    }

    if (tool === 'text') {
      onTextClick(point);
      return;
    }

    if (tool === 'select') {
      onCanvasClick(point);
      return;
    }

    onMouseDown(point);
  }, [tool, selectedImageId, getCanvasPoint, getResizeHandle, isOnImage, onMouseDown, onCanvasClick, onImageDrag, onImageResize, onTextClick]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const point = getCanvasPoint(e);

    if (isDragging.current && selectedImageId) {
      onImageDrag(selectedImageId, point);
      return;
    }

    if (isResizing.current && selectedImageId) {
      onImageResize(selectedImageId, point);
      return;
    }

    onMouseMove(point);
  }, [selectedImageId, getCanvasPoint, onMouseMove, onImageDrag, onImageResize]);

  const handleMouseUp = useCallback(() => {
    if (isDragging.current) {
      isDragging.current = false;
      onMouseUp();
      return;
    }
    if (isResizing.current) {
      isResizing.current = false;
      onMouseUp();
      return;
    }
    onMouseUp();
  }, [onMouseUp]);

  // Touch events
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    if (e.touches.length === 0) return;
    const touch = e.touches[0];
    const point = getCanvasPoint(touch);

    if (tool === 'text') {
      onTextClick(point);
      return;
    }

    if (tool === 'select') {
      onCanvasClick(point);
      return;
    }

    onMouseDown(point);
  }, [tool, getCanvasPoint, onMouseDown, onCanvasClick, onTextClick]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    if (e.touches.length === 0) return;
    const point = getCanvasPoint(e.touches[0]);
    onMouseMove(point);
  }, [getCanvasPoint, onMouseMove]);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    e.preventDefault();
    onMouseUp();
  }, [onMouseUp]);

  const getCursorStyle = (): string => {
    switch (tool) {
      case 'pencil': return 'crosshair';
      case 'eraser': return 'cell';
      case 'text': return 'text';
      case 'select': return 'default';
      case 'image': return 'copy';
      default: return 'crosshair';
    }
  };

  return (
    <div className="canvas-container" ref={containerRef}>
      <canvas
        ref={canvasRef}
        className="whiteboard-canvas"
        style={{ cursor: getCursorStyle() }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      />

      {/* Selection handles for images */}
      {tool === 'select' && selectedImage && (() => {
        const img = images.get(selectedImage.id);
        if (!img) return null;
        const pos = selectedImage.points[0];
        const w = (selectedImage.width ?? img.width) * (selectedImage.scaleX ?? 1);
        const h = (selectedImage.height ?? img.height) * (selectedImage.scaleY ?? 1);
        return (
          <div
            className="image-selection-box"
            style={{
              left: pos.x,
              top: pos.y,
              width: w,
              height: h,
            }}
          >
            <div className="resize-handle" />
          </div>
        );
      })()}

      <RemoteCursors cursors={cursors} />
    </div>
  );
}
