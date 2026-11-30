// Vercel entry: the whole Express API runs as one serverless function.
// Live sockets are not available on Vercel, so the browser polls /api/events.
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { createServer } from '../src/app.js';

// Without a JWT_SECRET env var, keep a random one in the database so logins
// survive cold starts and every function instance signs with the same key.
async function ensureJwtSecret() {
  if (process.env.JWT_SECRET) return;
  const settings = mongoose.connection.db.collection('settings');
  await settings.updateOne({ _id: 'jwt' }, { $setOnInsert: { secret: crypto.randomBytes(48).toString('hex') } }, { upsert: true });
  process.env.JWT_SECRET = (await settings.findOne({ _id: 'jwt' })).secret;
}

const { app } = createServer({ realtime: 'poll' });
let connecting = null;

export default async function handler(req, res) {
  if (mongoose.connection.readyState !== 1) {
    if (!process.env.MONGODB_URI) {
      res.statusCode = 503;
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify({ error: 'MONGODB_URI is not set on this deployment' }));
    }
    connecting ??= mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 })
      .then(ensureJwtSecret)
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
