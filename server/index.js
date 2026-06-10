const http = require('http');
const { WebSocketServer } = require('ws');
const SignalingServer = require('./SignalingServer');

const PORT = 3001;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain' });
  res.end('RTCBoard Signaling Server');
});

const wss = new WebSocketServer({ server });
new SignalingServer(wss);

server.listen(PORT, () => {
  console.log(`[Signaling] 信令服务器运行在 ws://localhost:${PORT}`);
});
