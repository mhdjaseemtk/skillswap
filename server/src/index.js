import 'dotenv/config';
import mongoose from 'mongoose';
import { createServer } from './app.js';

const port = Number(process.env.PORT ?? 4000);
const uri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/skillswap';
if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing. Copy server/.env.example to server/.env and fill it in.');
  process.exit(1);
}

await mongoose.connect(uri);
const { server } = createServer();
server.listen(port, () => console.log(`SkillSwap API on http://localhost:${port}`));
