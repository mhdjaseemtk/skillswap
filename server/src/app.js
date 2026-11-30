import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import multer from 'multer';
import api from './routes/api.js';
import { HttpError, MAX_UPLOAD_MB, setIo, useEventStore } from './lib/core.js';

export function createServer({ realtime = 'socket' } = {}) {
  const origins = (process.env.CLIENT_ORIGIN ?? 'http://localhost:3000').split(',').map(s => s.trim());
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: origins }));
  app.use(express.json({ limit: '1mb' }));
  if (process.env.NODE_ENV !== 'test') {
    app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 50 }));
  }

  app.get('/health', (req, res) => res.json({ ok: true }));
  app.use('/api', api);
  app.use((req, res) => res.status(404).json({ error: 'Not found' }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
      return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400)
        .json({ error: err.code === 'LIMIT_FILE_SIZE' ? `Files can be at most ${MAX_UPLOAD_MB} MB` : err.message });
    }
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err?.name === 'ValidationError') return res.status(400).json({ error: Object.values(err.errors)[0]?.message ?? 'Invalid input' });
    if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  });

  if (realtime !== 'socket') {
    setIo(null);
    useEventStore(true);
    return { app, server: null, io: null };
  }
  useEventStore(false);
  const server = http.createServer(app);
  const io = new Server(server, { cors: { origin: origins } });
  io.use((socket, next) => {
    try {
      socket.data.userId = jwt.verify(socket.handshake.auth?.token ?? '', process.env.JWT_SECRET).sub;
      next();
    } catch { next(new Error('unauthorized')); }
  });
  io.on('connection', socket => {
    socket.join(`user:${socket.data.userId}`);
    socket.on('typing', ({ to } = {}) => {
      if (typeof to === 'string') io.to(`user:${to}`).emit('typing', { from: socket.data.userId });
    });
  });
  setIo(io);
  return { app, server, io };
}
