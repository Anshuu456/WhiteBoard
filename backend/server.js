require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const mongoose = require('mongoose');

// Routes
const authRoutes = require('./routes/auth');
const boardRoutes = require('./routes/boards');

const app = express();
const server = http.createServer(app);

// Allow frontend origin — set FRONTEND_URL env var to your Vercel URL
const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  process.env.FRONTEND_URL,
].filter(Boolean);

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: '5mb' })); // Strokes can be large

// Health check + keep-alive ping (used by UptimeRobot to prevent cold starts)
app.get('/', (req, res) => {
  res.send('Whiteboard server is running 🎨');
});

app.get('/ping', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ------------- API Routes -------------
app.use('/api/auth', authRoutes);
app.use('/api/boards', boardRoutes);

// ------------- Room State (in-memory) -------------
// rooms: { roomId: { strokes: [...], users: Set(socketId) } }
const rooms = {};

function getRoom(roomId) {
  if (!rooms[roomId]) {
    rooms[roomId] = { strokes: [], users: new Set() };
  }
  return rooms[roomId];
}

// ------------- Socket.io Events -------------
io.on('connection', (socket) => {
  console.log(`✅ User connected: ${socket.id}`);

  // --- Join Room ---
  socket.on('join-room', ({ roomId, username }) => {
    socket.join(roomId);
    const room = getRoom(roomId);
    room.users.add(socket.id);
    socket.data.roomId = roomId;
    socket.data.username = username || 'Guest';

    console.log(`📌 ${socket.id} joined room: ${roomId}`);

    // Send full stroke history to the new user
    socket.emit('stroke-history', room.strokes);

    // Broadcast user count to everyone in room
    io.to(roomId).emit('user-count', room.users.size);

    // Notify others someone joined
    socket.to(roomId).emit('user-joined', {
      userId: socket.id,
      username: socket.data.username,
    });
  });

  // --- Draw Stroke ---
  socket.on('draw-stroke', ({ roomId, stroke }) => {
    const room = getRoom(roomId);
    room.strokes.push(stroke);
    socket.to(roomId).emit('draw-stroke', stroke);
  });

  // --- Cursor Move ---
  socket.on('cursor-move', ({ roomId, x, y }) => {
    socket.to(roomId).emit('cursor-move', {
      userId: socket.id,
      x,
      y,
    });
  });

  // --- Clear Board ---
  socket.on('clear-board', ({ roomId }) => {
    const room = getRoom(roomId);
    room.strokes = [];
    io.to(roomId).emit('clear-board');
    console.log(`🗑️  Board cleared in room: ${roomId}`);
  });

  // --- Load Saved Board (load strokes from a DB board into room) ---
  socket.on('load-board', ({ roomId, strokes }) => {
    const room = getRoom(roomId);
    room.strokes = strokes; // Replace room strokes with loaded board
    io.to(roomId).emit('stroke-history', strokes); // Send to all in room
    console.log(`📂 Board loaded into room: ${roomId}`);
  });

  // --- Disconnect ---
  socket.on('disconnect', () => {
    const { roomId } = socket.data;
    if (roomId && rooms[roomId]) {
      rooms[roomId].users.delete(socket.id);
      socket.to(roomId).emit('user-left', { userId: socket.id });
      io.to(roomId).emit('user-count', rooms[roomId].users.size);

      if (rooms[roomId].users.size === 0) {
        delete rooms[roomId];
        console.log(`🧹 Room ${roomId} deleted (empty)`);
      }
    }
    console.log(`❌ User disconnected: ${socket.id}`);
  });
});

// ------------- Connect to MongoDB & Start Server -------------
const PORT = process.env.PORT || 4000;

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('✅ Connected to MongoDB Atlas');
    server.listen(PORT, () => {
      console.log(`\n🚀 Whiteboard server running on http://localhost:${PORT}\n`);
    });
  })
  .catch((err) => {
    console.error('❌ MongoDB connection failed:', err.message);
    process.exit(1);
  });
