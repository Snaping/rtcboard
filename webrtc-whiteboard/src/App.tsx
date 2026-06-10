import { useState, useCallback } from 'react';
import { v4 as uuidv4 } from 'uuid';
import JoinRoom from './components/JoinRoom';
import WhiteboardView from './components/WhiteboardView';
import './App.css';

function App() {
  const [screen, setScreen] = useState<'join' | 'whiteboard'>('join');
  const [roomId, setRoomId] = useState('');
  const [userId] = useState(() => uuidv4());
  const [userName, setUserName] = useState('');
  const [userColor, setUserColor] = useState('');

  const handleJoinRoom = useCallback((name: string, room: string, color: string) => {
    setUserName(name);
    setRoomId(room);
    setUserColor(color);
    setScreen('whiteboard');
  }, []);

  const handleLeaveRoom = useCallback(() => {
    setScreen('join');
    setRoomId('');
    setUserName('');
  }, []);

  return (
    <div className="app">
      {screen === 'join' ? (
        <JoinRoom onJoin={handleJoinRoom} />
      ) : (
        <WhiteboardView
          roomId={roomId}
          userId={userId}
          userName={userName}
          userColor={userColor}
          onLeave={handleLeaveRoom}
        />
      )}
    </div>
  );
}

export default App;
