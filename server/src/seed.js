// Demo data: three people, skills, a resource, an approved request with lineage,
// a pending request, posts and a chat. Run with: npm run seed
// Every demo account uses the password: password123
import 'dotenv/config';
import mongoose from 'mongoose';
import request from 'supertest';
import { createServer } from './app.js';

const uri = process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/skillswap';
process.env.JWT_SECRET ||= 'seed-only-secret';
await mongoose.connect(uri);
if (await mongoose.connection.db.collection('users').countDocuments()) {
  console.log('The database already has users, so nothing was seeded.');
  process.exit(0);
}
const { app } = createServer();
const tok = {};
const call = (who, method, path) => request(app)[method](path).set('Authorization', `Bearer ${tok[who]}`);
const ok = res => { if (res.status >= 400) throw new Error(`${res.req.path}: ${res.body.error}`); return res.body; };

for (const [handle, name, bio] of [
  ['asha', 'Asha Rao', 'Tabla player and teacher for 20 years.'],
  ['ben', 'Ben Okafor', 'Learning music, teaching JavaScript.'],
  ['chen', 'Chen Wei', 'Backend developer who loves to cook.'],
]) {
  const body = ok(await request(app).post('/api/auth/register').send({ handle, name, email: `${handle}@example.com`, password: 'password123' }));
  tok[handle] = body.token;
  ok(await call(handle, 'patch', '/api/me').send({ bio }));
}
const cat = {};
for (const name of ['Music', 'Programming', 'Cooking', 'Languages', 'Design']) {
  cat[name] = ok(await call('asha', 'post', '/api/categories').send({ name })).id;
}

const pdf = text => Buffer.from(`%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 144]/Contents 4 0 R/Resources<</Font<</F1<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>>>>>>>endobj 4 0 obj<</Length ${text.length + 30}>>stream\nBT /F1 16 Tf 20 70 Td (${text}) Tj ET\nendstream endobj\ntrailer<</Root 1 0 R>>\n%%EOF`);

const tabla = ok(await call('asha', 'post', '/api/skills').send({ name: 'Tabla', category: cat.Music, level: 'expert', description: 'Hindustani hand percussion: bols, taals and practice routines.' })).skill;
const notes = ok(await call('asha', 'post', `/api/skills/${tabla.id}/resources`).field('title', 'Teen taal notation').field('kind', 'pdf').field('access', 'on_request')
  .attach('file', pdf('Teen taal: dha dhin dhin dha'), { filename: 'teen-taal.pdf', contentType: 'application/pdf' }));
ok(await call('asha', 'post', `/api/skills/${tabla.id}/resources`).field('title', 'Hand positions video').field('kind', 'link').field('access', 'public').field('url', 'https://example.com/tabla-hands'));

const js = ok(await call('ben', 'post', '/api/skills').send({ name: 'JavaScript', category: cat.Programming, level: 'expert', description: 'Modern JS, async code and the DOM.' })).skill;
ok(await call('ben', 'post', `/api/skills/${js.id}/resources`).field('title', 'Async cheatsheet').field('kind', 'pdf').field('access', 'on_request')
  .attach('file', pdf('async / await cheatsheet'), { filename: 'async.pdf', contentType: 'application/pdf' }));
ok(await call('chen', 'post', '/api/skills').send({ name: 'Dumplings', category: cat.Cooking, level: 'intermediate', description: 'Folding, fillings and steaming.' }));

const req = ok(await call('ben', 'post', `/api/resources/${notes.id}/requests`).send({ message: 'Starting tabla this month, may I use your notes?' }));
ok(await call('asha', 'post', `/api/requests/${req.id}/decide`).send({ decision: 'approve' }));
ok(await call('ben', 'post', '/api/skills').send({ name: 'Tabla', category: cat.Music, level: 'beginner' }));
ok(await call('chen', 'post', `/api/resources/${notes.id}/requests`).send({ message: 'Curious about tabla!' }));

ok(await call('ben', 'post', '/api/posts').send({ body: 'First week of tabla done. Thank you @asha for the notation sheets!' }));
const ids = Object.fromEntries((ok(await call('asha', 'get', '/api/users'))).map(x => [x.handle, x.id]));
ok(await call('ben', 'post', `/api/messages/${ids.asha}`).send({ body: 'Your notation PDF is great. Any tips for dhin?' }));
ok(await call('asha', 'post', `/api/messages/${ids.ben}`).send({ body: 'Keep the wrist loose and let the ring finger bounce.' }));

await mongoose.disconnect();
console.log('Demo data added. Log in as asha, ben or chen with password: password123');
