import 'dotenv/config';
import http from 'node:http';
import { createApp } from './app.js';
import { initRealtimeServer } from './services/realtimeService.js';

const PORT = Number(process.env.PORT) || 5000;
const { app } = createApp();
const server = http.createServer(app);
initRealtimeServer(server);

server.listen(PORT, () => {
  console.log(`MANDISETU API & WebSocket server running on http://localhost:${PORT}`);
});
