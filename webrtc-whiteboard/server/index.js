import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';

const app = express();
app.use(cors());

const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

// roomId -> Map<socketId, { userId, userName, color }>
const rooms = new Map();

io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);

  socket.on('join-room', ({ roomId, userId, userName, color }) => {
    socket.join(roomId);
    socket.data.roomId = roomId;
    socket.data.userId = userId;
    socket.data.userName = userName;
    socket.data.color = color || '#4ECDC4';

    if (!rooms.has(roomId)) {
      rooms.set(roomId, new Map());
    }
    const room = rooms.get(roomId);
    room.set(socket.id, { userId, userName, color: color || '#4ECDC4' });

    // Notify existing users about the new user
    socket.to(roomId).emit('user-joined', {
      userId,
      userName,
      socketId: socket.id,
      color: color || '#4ECDC4',
    });

    // Send existing users list to the new user
    const existingUsers = Array.from(room.entries())
      .filter(([sid]) => sid !== socket.id)
      .map(([sid, user]) => ({ ...user, socketId: sid }));
    socket.emit('room-users', { users: existingUsers });

    console.log(`User ${userName} (${userId}) joined room ${roomId}`);
  });

  socket.on('signal', ({ to, signal }) => {
    io.to(to).emit('signal', {
      from: socket.id,
      signal,
    });
  });

  socket.on('leave-room', () => {
    handleDisconnect(socket);
  });

  socket.on('disconnect', () => {
    handleDisconnect(socket);
  });
});

function handleDisconnect(socket) {
  const { roomId, userId, userName } = socket.data;
  if (!roomId) return;

  socket.leave(roomId);
  const room = rooms.get(roomId);
  if (room) {
    room.delete(socket.id);
    socket.to(roomId).emit('user-left', { userId, userName, socketId: socket.id });

    if (room.size === 0) {
      rooms.delete(roomId);
    }
  }
  console.log(`User ${userName} (${userId}) left room ${roomId}`);
}

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`Signaling server running on port ${PORT}`);
});
