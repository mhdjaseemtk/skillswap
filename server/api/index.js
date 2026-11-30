// Vercel entry: the whole Express API runs as one serverless function.
// Live sockets are not available on Vercel, so the browser polls /api/events.
import mongoose from 'mongoose';
import { createServer } from '../src/app.js';

const { app } = createServer({ realtime: 'poll' });
let connecting = null;

export default async function handler(req, res) {
  if (mongoose.connection.readyState !== 1) {
    connecting ??= mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 })
      .catch(err => { connecting = null; throw err; });
    try { await connecting; } catch (err) {
      console.error('MongoDB connection failed', err);
      res.statusCode = 503;
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify({ error: 'Database is unreachable' }));
    }
  }
  return app(req, res);
}
