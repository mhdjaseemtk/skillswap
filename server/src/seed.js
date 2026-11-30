// Adds demo data (see demo.js). Run with: npm run seed
import 'dotenv/config';
import mongoose from 'mongoose';
import { seedDemo } from './demo.js';
import { createServer } from './app.js';

const uri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/skillswap';
process.env.JWT_SECRET ||= 'seed-only-secret';
await mongoose.connect(uri);
if (await mongoose.connection.db.collection('users').countDocuments()) {
  console.log('The database already has users, so nothing was seeded.');
  process.exit(0);
}
await seedDemo(createServer().app);
await mongoose.disconnect();
console.log('Demo data added. Log in as asha, ben or chen with password: password123');
