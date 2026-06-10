import type { UserInfo } from '../types';
import './UserList.css';

interface UserListProps {
  localUser: UserInfo;
  peers: UserInfo[];
  roomId: string;
  onLeave: () => void;
}

export default function UserList({ localUser, peers, roomId, onLeave }: UserListProps) {
  return (
    <div className="user-list">
      <div className="user-list-header">
        <h3>Room</h3>
        <div className="room-id" title={roomId}>
          <span className="room-id-label">ID:</span>
          <span className="room-id-value">{roomId}</span>
        </div>
      </div>

      <div className="user-list-section">
        <div className="user-list-label">Online ({peers.length + 1})</div>

        <div className="user-item local">
          <div className="user-dot" style={{ backgroundColor: localUser.color }} />
          <span className="user-name">{localUser.userName}</span>
          <span className="user-badge">You</span>
        </div>

        {peers.map((peer) => (
          <div key={peer.userId} className="user-item">
            <div className="user-dot" style={{ backgroundColor: peer.color }} />
            <span className="user-name">{peer.userName}</span>
          </div>
        ))}
      </div>

      {peers.length === 0 && (
        <div className="user-list-empty">
          <p>Share the room ID to invite others</p>
        </div>
      )}

      <button className="btn-leave" onClick={onLeave}>
        Leave Room
      </button>
    </div>
  );
}
