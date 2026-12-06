const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const fs = require('fs');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(express.json());
app.use(express.static(__dirname));
app.use(express.static(path.join(__dirname, 'public')));

const USERS_FILE = path.join(__dirname, 'users.json');
let usersDb = {};
try {
  if (fs.existsSync(USERS_FILE)) usersDb = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
} catch (e) { usersDb = {}; }

function saveUsers() {
  try { fs.writeFileSync(USERS_FILE, JSON.stringify(usersDb, null, 2)); } catch (e) {}
}

app.post('/api/register', (req, res) => {
  const { name, password, gender, avatar } = req.body || {};
  if (!name || !password) return res.status(400).json({ error: 'Eksik bilgi' });
  if (usersDb[name]) return res.status(409).json({ error: 'Kullanıcı adı kayıtlı' });
  usersDb[name] = { name, password, gender: gender || 'Belirtmek İstemiyorum', avatar: avatar || {}, friends: [], coins: 0 };
  saveUsers();
  res.json({ user: usersDb[name] });
});

app.post('/api/login', (req, res) => {
  const { name, password } = req.body || {};
  const u = usersDb[name];
  if (!u || u.password !== password) return res.status(401).json({ error: 'Hatalı giriş' });
  res.json({ user: u });
});

const players = {};

io.on('connection', (socket) => {
  players[socket.id] = {
    id: socket.id,
    name: 'Oyuncu_' + socket.id.slice(0, 4),
    x: 0, y: 2.5, z: 0, rotY: 0,
    stage: 1,
    speaking: false,
    avatar: { hair: 'bacon', face: 'smile', skin: '#f3c99f', jacket: '#2d3138', pants: '#1e293b' }
  };

  socket.emit('initPlayers', players);
  io.emit('onlinePlayersList', Object.values(players));
  socket.broadcast.emit('playerJoined', players[socket.id]);

  socket.on('updateState', (data) => {
    if (!players[socket.id]) return;
    const nameChanged = data.name && players[socket.id].name !== data.name;
    Object.assign(players[socket.id], data);
    socket.broadcast.emit('playerMoved', players[socket.id]);
    if (nameChanged) io.emit('onlinePlayersList', Object.values(players));
  });

  socket.on('chatMessage', (msg) => {
    const p = players[socket.id];
    socket.broadcast.emit('chatMessage', { name: p ? p.name : 'Oyuncu', text: String(msg).slice(0, 80) });
  });

  socket.on('disconnect', () => {
    delete players[socket.id];
    io.emit('playerLeft', socket.id);
    io.emit('onlinePlayersList', Object.values(players));
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`BloxVerse sunucusu port ${PORT} üzerinde çalışıyor`));
