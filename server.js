const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(express.static(path.join(__dirname, 'public')));

const players = {};

io.on('connection', (socket) => {
  players[socket.id] = {
    id: socket.id,
    name: 'Bacon_' + socket.id.slice(0, 4),
    x: 0, y: 2.5, z: 0, rotY: 0,
    stage: 1,
    speaking: false,
    avatar: { hair: 'bacon', face: 'smile', skin: '#f3c99f', jacket: '#2d3138', pants: '#1e293b' }
  };

  socket.emit('initPlayers', players);
  socket.broadcast.emit('playerJoined', players[socket.id]);

  socket.on('updateState', (data) => {
    if (!players[socket.id]) return;
    Object.assign(players[socket.id], data);
    socket.broadcast.emit('playerMoved', players[socket.id]);
  });

  socket.on('chatMessage', (msg) => {
    const p = players[socket.id];
    io.emit('chatMessage', { name: p ? p.name : 'Oyuncu', text: String(msg).slice(0, 80) });
  });

  socket.on('voiceData', (audioBlob) => {
    socket.broadcast.emit('voiceData', { id: socket.id, audio: audioBlob });
  });

  socket.on('disconnect', () => {
    delete players[socket.id];
    io.emit('playerLeft', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`BloxVerse sunucusu http://localhost:${PORT} adresinde çalışıyor!`);
});
