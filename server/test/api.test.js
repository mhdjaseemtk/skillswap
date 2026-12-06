// End-to-end API tests for the four modules. Needs a MongoDB; uses a throwaway database.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
const { createServer } = await import('../src/app.js');

const base = process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017';
let app;
const u = {}; // handle -> { token, id }
const ids = {};

const as = h => ({
  get: p => request(app).get(p).set('Authorization', `Bearer ${u[h].token}`),
  post: p => request(app).post(p).set('Authorization', `Bearer ${u[h].token}`),
  put: p => request(app).put(p).set('Authorization', `Bearer ${u[h].token}`),
  patch: p => request(app).patch(p).set('Authorization', `Bearer ${u[h].token}`),
  del: p => request(app).delete(p).set('Authorization', `Bearer ${u[h].token}`),
});
const pdf = Buffer.from('%PDF-1.4 fake pdf');

async function register(handle) {
  const res = await request(app).post('/api/auth/register')
    .send({ handle, name: handle.toUpperCase(), email: `${handle}@example.com`, password: 'password123' });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  u[handle] = { token: res.body.token, id: res.body.user.id };
}

before(async () => {
  await mongoose.connect(`${base}/skillswap_test_${process.pid}`);
  ({ app } = createServer());
  for (const h of ['asha', 'ben', 'chen', 'dev', 'fiona']) await register(h);
  ids.music = (await as('asha').post('/api/categories').send({ name: 'Music' })).body.id;
});

after(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});

test('accounts: duplicate, bad password, login by email or username, auth required', async () => {
  const dup = await request(app).post('/api/auth/register').send({ handle: 'asha', email: 'x@y.com', password: 'password123' });
  assert.equal(dup.status, 409);
  assert.equal((await request(app).post('/api/auth/login').send({ login: 'asha', password: 'nope' })).status, 401);
  assert.equal((await request(app).post('/api/auth/login').send({ login: 'asha@example.com', password: 'password123' })).status, 200);
  assert.equal((await request(app).get('/api/feed')).status, 401);
});

test('module 1: add a skill with a locked PDF and a public link', async () => {
  const s = await as('asha').post('/api/skills').send({ name: 'Tabla', category: ids.music, level: 'expert' });
  assert.equal(s.status, 201);
  assert.equal(s.body.skill.lineage, null);
  ids.ashaTabla = s.body.skill.id;

  const res = await as('asha').post(`/api/skills/${ids.ashaTabla}/resources`)
    .field('title', 'Rhythms').field('kind', 'pdf').field('access', 'on_request')
    .attach('file', pdf, { filename: 'rhythms.pdf', contentType: 'application/pdf' });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  ids.pdf = res.body.id;

  const link = await as('asha').post(`/api/skills/${ids.ashaTabla}/resources`)
    .field('title', 'Intro').field('kind', 'link').field('url', 'https://example.com/v').field('access', 'public');
  assert.equal(link.body.canOpen, true);

  const wrong = await as('asha').post(`/api/skills/${ids.ashaTabla}/resources`)
    .field('title', 'x').field('kind', 'pdf').attach('file', Buffer.from('x'), { filename: 'x.mp4', contentType: 'video/mp4' });
  assert.equal(wrong.status, 400);
  const notMine = await as('ben').post(`/api/skills/${ids.ashaTabla}/resources`).field('title', 'x').field('kind', 'link').field('url', 'https://x.y');
  assert.equal(notMine.status, 403);
});

test('module 2: a locked file opens only after approval', async () => {
  assert.equal((await as('ben').get(`/api/resources/${ids.pdf}/open`)).status, 403);
  const req = await as('ben').post(`/api/resources/${ids.pdf}/requests`).send({ message: 'Please!' });
  assert.equal(req.status, 201);
  ids.benReq = req.body.id;
  assert.equal((await as('ben').post(`/api/resources/${ids.pdf}/requests`).send({})).status, 409);
  assert.equal((await as('ben').post(`/api/requests/${ids.benReq}/decide`).send({ decision: 'approve' })).status, 403);
  assert.equal((await as('asha').get('/api/requests')).body.incoming.length, 1);

  const ok = await as('asha').post(`/api/requests/${ids.benReq}/decide`).send({ decision: 'approve' });
  assert.equal(ok.body.status, 'approved');
  const open = await as('ben').get(`/api/resources/${ids.pdf}/open`);
  assert.equal(open.status, 200);
  const file = await request(app).get(open.body.url).buffer(true).parse((res, cb) => {
    const chunks = []; res.on('data', c => chunks.push(c)); res.on('end', () => cb(null, Buffer.concat(chunks)));
  });
  assert.equal(file.status, 200);
  assert.equal(file.body.toString(), pdf.toString());
  assert.equal((await request(app).get(open.body.url.replace(/t=.*/, 't=bad'))).status, 403);
});

test('module 2: decline, ask again, approve, revoke', async () => {
  const r1 = await as('dev').post(`/api/resources/${ids.pdf}/requests`).send({});
  await as('asha').post(`/api/requests/${r1.body.id}/decide`).send({ decision: 'decline' });
  const r2 = await as('dev').post(`/api/resources/${ids.pdf}/requests`).send({});
  assert.equal(r2.status, 201);
  await as('asha').post(`/api/requests/${r2.body.id}/decide`).send({ decision: 'approve' });
  assert.equal((await as('dev').get(`/api/resources/${ids.pdf}/open`)).status, 200);
  await as('asha').post(`/api/requests/${r2.body.id}/decide`).send({ decision: 'revoke' });
  assert.equal((await as('dev').get(`/api/resources/${ids.pdf}/open`)).status, 403);
  assert.equal((await as('asha').post(`/api/requests/${r2.body.id}/decide`).send({ decision: 'approve' })).status, 409);
});

test('module 4: an acquired skill credits the instructor automatically', async () => {
  const s = await as('ben').post('/api/skills').send({ name: 'tabla', category: ids.music });
  ids.benTabla = s.body.skill.id;
  const l = s.body.skill.lineage;
  assert.equal(l.instructor.handle, 'asha');
  assert.equal(l.rootInstructor.handle, 'asha');
  assert.equal(l.depth, 1);
  assert.equal(l.verified, true);
});

test('module 4: second generation credits instructor and root; tree and ancestors', async () => {
  const res = await as('ben').post(`/api/skills/${ids.benTabla}/resources`).field('title', 'Practice').field('kind', 'audio')
    .attach('file', Buffer.from([1, 2, 3]), { filename: 'p.webm', contentType: 'audio/webm' });
  const req = await as('chen').post(`/api/resources/${res.body.id}/requests`).send({});
  await as('ben').post(`/api/requests/${req.body.id}/decide`).send({ decision: 'approve' });
  const s = await as('chen').post('/api/skills').send({ name: 'Tabla', category: ids.music });
  ids.chenTabla = s.body.skill.id;
  assert.equal(s.body.skill.lineage.instructor.handle, 'ben');
  assert.equal(s.body.skill.lineage.rootInstructor.handle, 'asha');
  assert.equal(s.body.skill.lineage.depth, 2);

  const root = await as('asha').get(`/api/skills/${ids.ashaTabla}`);
  assert.equal(root.body.learnerCount, 2);
  assert.equal(root.body.learners[0].owner.handle, 'ben');
  assert.equal(root.body.learners[0].learners[0].owner.handle, 'chen');
  const leaf = await as('chen').get(`/api/skills/${ids.chenTabla}`);
  assert.deepEqual(leaf.body.ancestors.map(a => a.owner.handle), ['ben', 'asha']);
});

test('module 4: no proof, unverified manual link, loops refused', async () => {
  const s = await as('dev').post('/api/skills').send({ name: 'Sitar', category: ids.music });
  assert.equal(s.body.skill.lineage, null);
  const manual = await as('dev').put(`/api/skills/${s.body.skill.id}/lineage`).send({ sourceSkill: ids.chenTabla });
  assert.equal(manual.status, 200);
  assert.equal(manual.body.lineage.verified, false);
  const loop = await as('asha').put(`/api/skills/${ids.ashaTabla}/lineage`).send({ sourceSkill: ids.chenTabla });
  assert.equal(loop.status, 400);
  assert.match(loop.body.error, /loop/);
});

test('module 4: several proven sources means the user picks', async () => {
  const res = await as('chen').post(`/api/skills/${ids.chenTabla}/resources`).field('title', 'Solo').field('kind', 'video')
    .attach('file', Buffer.from([9]), { filename: 's.mp4', contentType: 'video/mp4' });
  const r1 = await as('fiona').post(`/api/resources/${res.body.id}/requests`).send({});
  await as('chen').post(`/api/requests/${r1.body.id}/decide`).send({ decision: 'approve' });
  const r2 = await as('fiona').post(`/api/resources/${ids.pdf}/requests`).send({});
  await as('asha').post(`/api/requests/${r2.body.id}/decide`).send({ decision: 'approve' });
  const s = await as('fiona').post('/api/skills').send({ name: 'Tabla', category: ids.music });
  assert.equal(s.body.skill.lineage, null);
  assert.deepEqual(s.body.lineageCandidates.map(c => c.instructor.handle).sort(), ['asha', 'chen']);
  const picked = await as('fiona').put(`/api/skills/${s.body.skill.id}/lineage`).send({ sourceSkill: ids.chenTabla });
  assert.equal(picked.body.lineage.verified, true);
  assert.equal(picked.body.lineage.depth, 3);
  assert.equal(picked.body.lineage.rootInstructor.handle, 'asha');
});

test('module 3: feed records activity and posts', async () => {
  await as('ben').post('/api/posts').send({ body: 'Day 3 of practice' });
  const feed = (await as('ben').get('/api/feed')).body;
  assert.equal(feed[0].body, 'Day 3 of practice');
  assert.ok(feed.some(p => p.kind === 'lineage' && p.body === '@chen learned Tabla from @ben (originally from @asha)'));
});

test('module 3: text and voice messages with transcript, private to the pair', async () => {
  assert.equal((await as('ben').post(`/api/messages/${u.asha.id}`).send({ body: 'Thank you!' })).status, 201);
  const v = await as('asha').post(`/api/messages/${u.ben.id}`).field('transcript', 'Practice the teen taal')
    .attach('audio', Buffer.from([7, 7]), { filename: 'v.webm', contentType: 'audio/webm' });
  assert.equal(v.status, 201);
  assert.equal(v.body.transcript, 'Practice the teen taal');
  const thread = (await as('ben').get(`/api/messages/${u.asha.id}`)).body;
  assert.deepEqual(thread.map(m => m.hasAudio), [false, true]);
  assert.equal((await as('ben').get(`/api/messages/${v.body.id}/audio-link`)).status, 200);
  assert.equal((await as('chen').get(`/api/messages/${v.body.id}/audio-link`)).status, 403);
  const convos = (await as('ben').get('/api/conversations')).body;
  assert.equal(convos[0].user.handle, 'asha');
});

test('chat: delete your own text and voice messages only', async () => {
  const t = (await as('chen').post(`/api/messages/${u.dev.id}`).send({ body: 'typo' })).body;
  const v = (await as('chen').post(`/api/messages/${u.dev.id}`)
    .attach('audio', Buffer.from([1, 2]), { filename: 'v.webm', contentType: 'audio/webm' })).body;
  assert.equal((await as('dev').del(`/api/messages/${t.id}`)).status, 403);
  assert.equal((await as('chen').del(`/api/messages/${t.id}`)).status, 204);
  assert.equal((await as('chen').del(`/api/messages/${v.id}`)).status, 204);
  assert.equal((await as('chen').del(`/api/messages/${v.id}`)).status, 404);
  assert.equal((await as('dev').get(`/api/messages/${u.chen.id}`)).body.length, 0);
});

test('posts: a photo post shows its image, and deleting it removes the photo', async () => {
  const png = Buffer.from('89504e470d0a1a0a', 'hex');
  assert.equal((await as('chen').post('/api/posts').send({ body: '' })).status, 400);
  const p = await as('chen').post('/api/posts').field('body', 'My setup').attach('image', png, { filename: 'p.png', contentType: 'image/png' });
  assert.equal(p.status, 201);
  assert.match(p.body.imageUrl, /^\/api\/files\/post\//);
  assert.equal((await request(app).get(p.body.imageUrl)).status, 200);
  const onlyPhoto = await as('chen').post('/api/posts').attach('image', png, { filename: 'p.png', contentType: 'image/png' });
  assert.equal(onlyPhoto.status, 201);
  assert.equal((await as('chen').del(`/api/posts/${p.body.id}`)).status, 204);
  assert.equal((await request(app).get(p.body.imageUrl)).status, 404);
});

test('posts: edit, like, comment, and delete your own post only', async () => {
  const p = (await as('ben').post('/api/posts').send({ body: 'First try' })).body;
  assert.equal((await as('chen').patch(`/api/posts/${p.id}`).send({ body: 'hacked' })).status, 403);
  const edited = await as('ben').patch(`/api/posts/${p.id}`).send({ body: 'First try, edited' });
  assert.equal(edited.status, 200);
  assert.ok(edited.body.editedAt);

  const liked = await as('chen').put(`/api/posts/${p.id}/like`);
  assert.equal(liked.body.likeCount, 1);
  assert.equal(liked.body.liked, true);
  assert.equal((await as('chen').put(`/api/posts/${p.id}/like`)).body.likeCount, 1);
  assert.equal((await as('chen').del(`/api/posts/${p.id}/like`)).body.likeCount, 0);

  const c = await as('chen').post(`/api/posts/${p.id}/comments`).send({ body: 'Nice' });
  assert.equal(c.status, 201);
  assert.equal(c.body.author.handle, 'chen');
  assert.equal((await as('chen').patch(`/api/comments/${c.body.id}`).send({ body: 'Very nice' })).body.body, 'Very nice');
  assert.equal((await as('dev').del(`/api/comments/${c.body.id}`)).status, 403);
  const c2 = await as('dev').post(`/api/posts/${p.id}/comments`).send({ body: 'spam' });
  assert.equal((await as('ben').del(`/api/comments/${c2.body.id}`)).status, 204); // post author can remove
  const list = (await as('ben').get(`/api/posts/${p.id}/comments`)).body;
  assert.deepEqual(list.map(x => x.body), ['Very nice']);
  assert.equal((await as('ben').get('/api/feed')).body.find(x => x.id === p.id).commentCount, 1);

  assert.equal((await as('chen').del(`/api/posts/${p.id}`)).status, 403);
  assert.equal((await as('ben').del(`/api/posts/${p.id}`)).status, 204);
  assert.ok(!(await as('ben').get('/api/feed')).body.some(x => x.id === p.id));
  assert.equal((await as('ben').get(`/api/posts/${p.id}/comments`)).body.length, 0);
});

test('settings: profile, email, photo and password', async () => {
  const me = await as('dev').patch('/api/me').send({ name: 'Dev Patel', bio: 'Sitar', email: 'dev2@example.com' });
  assert.equal(me.body.name, 'Dev Patel');
  assert.equal(me.body.email, 'dev2@example.com');
  assert.equal((await as('dev').patch('/api/me').send({ email: 'asha@example.com' })).status, 409);

  const png = Buffer.from('89504e470d0a1a0a', 'hex');
  const bad = await as('dev').put('/api/me/avatar').attach('avatar', pdf, { filename: 'a.pdf', contentType: 'application/pdf' });
  assert.equal(bad.status, 400);
  const withPhoto = await as('dev').put('/api/me/avatar').attach('avatar', png, { filename: 'a.png', contentType: 'image/png' });
  assert.equal(withPhoto.status, 200);
  assert.match(withPhoto.body.avatarUrl, /^\/api\/files\/avatar\//);
  const img = await request(app).get(withPhoto.body.avatarUrl);
  assert.equal(img.status, 200);
  assert.equal(img.headers['content-type'], 'image/png');
  assert.equal((await as('dev').del('/api/me/avatar')).body.avatarUrl, null);
  const withBanner = await as('dev').put('/api/me/banner').attach('banner', png, { filename: 'b.png', contentType: 'image/png' });
  assert.match(withBanner.body.bannerUrl, /^\/api\/files\/banner\//);
  assert.equal((await request(app).get(withBanner.body.bannerUrl)).status, 200);
  assert.equal((await as('ben').get('/api/users/dev')).body.bannerUrl, withBanner.body.bannerUrl);
  assert.equal((await as('dev').del('/api/me/banner')).body.bannerUrl, null);

  assert.equal((await as('dev').post('/api/me/password').send({ current: 'wrong', next: 'newpassword1' })).status, 400);
  assert.equal((await as('dev').post('/api/me/password').send({ current: 'password123', next: 'newpassword1' })).status, 204);
  assert.equal((await request(app).post('/api/auth/login').send({ login: 'dev', password: 'newpassword1' })).status, 200);
});

test('skills: rename and delete removes its activity posts', async () => {
  const s = (await as('fiona').post('/api/skills').send({ name: 'Origami', category: ids.music })).body.skill;
  assert.equal((await as('fiona').patch(`/api/skills/${s.id}`).send({ name: 'Paper folding', level: 'expert' })).body.name, 'Paper folding');
  assert.equal((await as('fiona').del(`/api/skills/${s.id}`)).status, 204);
  assert.ok(!(await as('fiona').get('/api/feed')).body.some(p => p.skill === s.id));
});

test('settings: delete account removes its content and keeps others working', async () => {
  await register('gone');
  const p = (await as('gone').post('/api/posts').send({ body: 'bye' })).body;
  await as('gone').post(`/api/messages/${u.asha.id}`).send({ body: 'hi' });
  await as('gone').post(`/api/posts/${(await as('asha').post('/api/posts').send({ body: 'hello' })).body.id}/comments`).send({ body: 'x' });
  assert.equal((await as('gone').del('/api/me').send({ password: 'nope' })).status, 400);
  assert.equal((await as('gone').del('/api/me').send({ password: 'password123' })).status, 204);
  const feed = (await as('asha').get('/api/feed')).body;
  assert.ok(!feed.some(x => x.id === p.id || x.author.handle === 'gone'));
  assert.equal(feed.find(x => x.body === 'hello').commentCount, 0);
  assert.ok(!(await as('asha').get('/api/conversations')).body.some(c => c.user.handle === 'gone'));
  assert.equal((await request(app).post('/api/auth/login').send({ login: 'gone', password: 'password123' })).status, 401);
});

test('presence: active users show online, hidden users show nothing', async () => {
  await as('chen').post('/api/presence');
  const list = (await as('asha').get('/api/users')).body;
  assert.equal(list.find(x => x.handle === 'chen').online, true);
  assert.ok(list.find(x => x.handle === 'chen').lastSeenAt);
  const p = (await as('asha').get(`/api/presence?ids=${u.chen.id},${u.ben.id}`)).body;
  assert.equal(p[u.chen.id].online, true);
  assert.equal((await as('chen').patch('/api/me').send({ showPresence: false })).body.showPresence, false);
  const hidden = (await as('asha').get('/api/users/chen')).body;
  assert.equal(hidden.online, null);
  assert.equal(hidden.lastSeenAt, null);
  await as('chen').patch('/api/me').send({ showPresence: true });
});
