const http = require('http');
const crypto = require('crypto');

const PORT = Number(process.env.IMAGE_TO_FIGMA_PORT || 4876);
const clients = new Set();
const server = http.createServer((request, response) => { response.writeHead(200, { 'Content-Type': 'text/plain' }); response.end('Image to Figma bridge is running.'); });

server.on('upgrade', (request, socket) => {
  if (request.headers.upgrade?.toLowerCase() !== 'websocket') return socket.destroy();
  const key = request.headers['sec-websocket-key'];
  const accept = crypto.createHash('sha1').update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
  const client = { socket, role: null, buffer: Buffer.alloc(0) }; clients.add(client);
  socket.on('data', (chunk) => readFrames(client, chunk)); socket.on('close', () => clients.delete(client)); socket.on('error', () => clients.delete(client));
});

function readFrames(client, chunk) {
  client.buffer = Buffer.concat([client.buffer, chunk]);
  while (client.buffer.length >= 2) {
    const first = client.buffer[0]; const second = client.buffer[1]; const opcode = first & 0x0f; const masked = (second & 0x80) !== 0; let length = second & 0x7f; let offset = 2;
    if (length === 126) { if (client.buffer.length < 4) return; length = client.buffer.readUInt16BE(2); offset = 4; } else if (length === 127) { if (client.buffer.length < 10) return; length = Number(client.buffer.readBigUInt64BE(2)); offset = 10; }
    const maskEnd = offset + (masked ? 4 : 0); if (client.buffer.length < maskEnd + length) return; const mask = masked ? client.buffer.subarray(offset, maskEnd) : null; const start = maskEnd; const payload = Buffer.from(client.buffer.subarray(start, start + length)); client.buffer = client.buffer.subarray(start + length);
    if (mask) for (let i = 0; i < payload.length; i++) payload[i] ^= mask[i % 4];
    if (opcode === 0x8) { client.socket.end(); return; } if (opcode === 0x9) { sendFrame(client, payload, 0xA); continue; } if (opcode === 0x1) handleMessage(client, payload.toString());
  }
}
function handleMessage(sender, raw) { try { const message = JSON.parse(raw); if (message.role === 'figma-plugin') sender.role = 'figma-plugin'; else if (message.type === 'import-structure') broadcast(sender, raw); } catch (_) {} }
function broadcast(sender, message) { for (const client of clients) if (client !== sender && client.role === 'figma-plugin') sendFrame(client, Buffer.from(message)); }
function sendFrame(client, payload, opcode = 0x1) { const length = payload.length; let header; if (length < 126) header = Buffer.from([0x80 | opcode, length]); else if (length < 65536) { header = Buffer.alloc(4); header[0] = 0x80 | opcode; header[1] = 126; header.writeUInt16BE(length, 2); } else { header = Buffer.alloc(10); header[0] = 0x80 | opcode; header[1] = 127; header.writeBigUInt64BE(BigInt(length), 2); } client.socket.write(Buffer.concat([header, payload])); }
server.listen(PORT, '127.0.0.1', () => console.log(`Image to Figma bridge listening on ws://127.0.0.1:${PORT}`));

