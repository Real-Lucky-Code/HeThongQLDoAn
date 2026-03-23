const express = require('express');
const cors = require('cors'); 
const app = express();

require('dotenv').config();
const { connectDB } = require('./db');
const http = require('http');
const server = http.createServer(app);
const { Server } = require('socket.io');

const io = new Server(server, {
  cors: {
    origin: '*' 
  }
});


app.set('io', io);

app.use(cors()); 
app.use(express.json());

const PORT = process.env.PORT || 3000;

// Kết nối DB
connectDB();

// Router
app.use('/api/auth', require('./routes/auth'));
app.use('/api/classes', require('./routes/classes'));
app.use('/api/group', require('./routes/group'));
app.use('/api/assignment', require('./routes/assignment'));
app.use('/api/import', require('./routes/import'));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/users', require('./routes/users'));


app.get('/', (req, res) => {
  res.send('🎉 Server đang hoạt động!');
});

// Sự kiện kết nối Socket.IO
io.on('connection', (socket) => {
  console.log('🟢 Client connected:', socket.id);

  socket.on('disconnect', () => {
    console.log('🔌 Client disconnected:', socket.id);
  });
});

// Khởi động server
server.listen(PORT, () => {
  console.log(`🚀 Server chạy tại http://localhost:${PORT}`);
});
