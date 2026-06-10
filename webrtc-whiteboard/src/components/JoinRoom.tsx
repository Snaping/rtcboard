import { useState, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { generateUserColor } from '../utils/drawUtils';
import './JoinRoom.css';

interface JoinRoomProps {
  onJoin: (userName: string, roomId: string, color: string) => void;
}

export default function JoinRoom({ onJoin }: JoinRoomProps) {
  const [userName, setUserName] = useState('');
  const [roomId, setRoomId] = useState(() => uuidv4().slice(0, 8));
  const [color] = useState(() => generateUserColor());

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!userName.trim()) return;
    onJoin(userName.trim(), roomId.trim() || uuidv4().slice(0, 8), color);
  };

  return (
    <div className="join-room">
      <div className="join-room-card">
        <div className="join-room-header">
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
            <rect x="4" y="8" width="40" height="32" rx="4" stroke={color} strokeWidth="3" />
            <line x1="12" y1="18" x2="36" y2="18" stroke={color} strokeWidth="2" strokeLinecap="round" />
            <line x1="12" y1="24" x2="28" y2="24" stroke={color} strokeWidth="2" strokeLinecap="round" />
            <circle cx="34" cy="32" r="4" fill={color} opacity="0.6" />
          </svg>
          <h1>WebRTC Whiteboard</h1>
          <p>Real-time collaborative drawing with peer-to-peer sync</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="userName">Your Name</label>
            <input
              id="userName"
              type="text"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              placeholder="Enter your name..."
              maxLength={20}
              autoFocus
            />
          </div>

          <div className="form-group">
            <label htmlFor="roomId">Room ID</label>
            <div className="room-input-row">
              <input
                id="roomId"
                type="text"
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                placeholder="Enter or create a room ID"
                maxLength={20}
              />
              <button
                type="button"
                className="btn-random"
                onClick={() => setRoomId(uuidv4().slice(0, 8))}
                title="Generate new room ID"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
                  <path d="M8 1a.5.5 0 0 1 .5.5v6h6a.5.5 0 0 1 0 1h-6v6a.5.5 0 0 1-1 0v-6h-6a.5.5 0 0 1 0-1h6v-6A.5.5 0 0 1 8 1z" />
                </svg>
              </button>
            </div>
            <p className="hint">Share this ID with others to collaborate</p>
          </div>

          <div className="form-group">
            <label>Your Color</label>
            <div className="color-preview" style={{ backgroundColor: color }}>
              {userName ? userName.charAt(0).toUpperCase() : '?'}
            </div>
          </div>

          <button
            type="submit"
            className="btn-join"
            disabled={!userName.trim()}
            style={{ backgroundColor: color }}
          >
            Join Whiteboard
          </button>
        </form>
      </div>
    </div>
  );
}
