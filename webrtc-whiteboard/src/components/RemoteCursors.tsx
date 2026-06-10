import type { CursorInfo } from '../types';
import './RemoteCursors.css';

interface RemoteCursorsProps {
  cursors: Map<string, CursorInfo>;
}

export default function RemoteCursors({ cursors }: RemoteCursorsProps) {
  return (
    <div className="remote-cursors-overlay">
      {Array.from(cursors.entries()).map(([userId, cursor]) => (
        <div
          key={userId}
          className="remote-cursor"
          style={{
            left: cursor.x,
            top: cursor.y,
          }}
        >
          <div
            className="cursor-dot"
            style={{ backgroundColor: cursor.color }}
          />
          <div
            className="cursor-label"
            style={{ backgroundColor: cursor.color }}
          >
            {cursor.userName}
          </div>
        </div>
      ))}
    </div>
  );
}
