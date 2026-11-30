// Every REST endpoint, grouped by module.
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { AccessRequest, Category, Message, Post, Resource, Skill, User } from '../models/index.js';
import * as lineage from '../lib/lineage.js';
import {
  addPost, pollEvents, canOpen, deleteFile, emitTo, fail, h, isId, messageView, postView, readFileLink, requestView,
  requireAuth, resourceView, saveFile, signFileLink, signToken, skillView, streamFile, upload,
} from '../lib/core.js';

const r = Router();
const str = (v, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const needId = (v, what) => { if (!isId(v)) fail(400, `Invalid ${what}`); return v; };
const KIND_MIME = { pdf: m => m === 'application/pdf', video: m => m.startsWith('video/'), audio: m => m.startsWith('audio/') };

// ======================= Accounts =======================
r.post('/auth/register', h(async (req, res) => {
  const handle = str(req.body.handle, 30).toLowerCase();
  const name = str(req.body.name, 60) || handle;
  const email = str(req.body.email, 200).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (!/^[a-z0-9_]{3,30}$/.test(handle)) fail(400, 'Username must be 3 to 30 letters, numbers or _');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail(400, 'Enter a valid email address');
  if (password.length < 8) fail(400, 'Password must be at least 8 characters');
  if (await User.exists({ $or: [{ handle }, { email }] })) fail(409, 'That username or email is already registered');
  const user = await User.create({ handle, name, email, passwordHash: await bcrypt.hash(password, 10) });
  await addPost(user._id, 'joined', `@${handle} joined SkillSwap`);
  res.status(201).json({ token: signToken(user), user: user.toPublic() });
}));

r.post('/auth/login', h(async (req, res) => {
  const login = str(req.body.login, 200).toLowerCase();
  const user = await User.findOne({ $or: [{ email: login }, { handle: login }] }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(String(req.body.password ?? ''), user.passwordHash))) {
    fail(401, 'Wrong username/email or password');
  }
  res.json({ token: signToken(user), user: user.toPublic() });
}));

// Opening files uses a signed link instead of the Authorization header.
r.get('/files/resource/:id', h(async (req, res) => {
  const userId = readFileLink(String(req.query.t ?? ''), 'resource', req.params.id);
  const resource = await Resource.findById(needId(req.params.id, 'resource')) ?? fail(404, 'Resource not found');
  if (!resource.fileId) fail(404, 'This resource is a link');
  if (!(await canOpen(resource, new mongoose.Types.ObjectId(userId)))) fail(403, 'Request access to open this resource');
  await streamFile(res, resource.fileId, resource.mime);
}));
r.get('/files/message/:id', h(async (req, res) => {
  const userId = readFileLink(String(req.query.t ?? ''), 'message', req.params.id);
  const m = await Message.findById(needId(req.params.id, 'message')) ?? fail(404, 'Message not found');
  if (String(m.from) !== userId && String(m.to) !== userId) fail(403, 'Not your conversation');
  if (!m.audio?.fileId) fail(404, 'No audio on this message');
  await streamFile(res, m.audio.fileId, m.audio.mime);
}));

r.use(requireAuth);

r.get('/me', h(async (req, res) => res.json(req.user.toPublic())));
r.patch('/me', h(async (req, res) => {
  if (req.body.name !== undefined) req.user.name = str(req.body.name, 60) || req.user.name;
  if (req.body.bio !== undefined) req.user.bio = str(req.body.bio, 400);
  await req.user.save();
  res.json(req.user.toPublic());
}));

r.get('/users', h(async (req, res) => {
  const q = str(req.query.q, 60);
  const filter = q ? { $or: [{ handle: new RegExp(escapeRe(q), 'i') }, { name: new RegExp(escapeRe(q), 'i') }] } : {};
  const users = await User.find(filter).sort({ handle: 1 }).limit(100);
  const counts = await Skill.aggregate([{ $group: { _id: '$owner', n: { $sum: 1 } } }]);
  const byId = Object.fromEntries(counts.map(c => [String(c._id), c.n]));
  res.json(users.map(u => ({ ...u.toPublic(), skillCount: byId[u.id] ?? 0 })));
}));
r.get('/users/:handle', h(async (req, res) => {
  const user = await User.findOne({ handle: String(req.params.handle).toLowerCase() }) ?? fail(404, 'User not found');
  const skills = await Skill.find({ owner: user._id }).sort({ _id: 1 });
  res.json({ ...user.toPublic(), skills: await Promise.all(skills.map(s => skillView(s, req.user._id))) });
}));

// ======================= Module 1: skills and resources =======================
r.get('/categories', h(async (req, res) => res.json((await Category.find().sort({ name: 1 }).lean())
  .map(c => ({ id: String(c._id), name: c.name })))));
r.post('/categories', h(async (req, res) => {
  const name = str(req.body.name, 40);
  if (!name) fail(400, 'Category name is required');
  const c = await Category.findOneAndUpdate({ name }, { $setOnInsert: { name } }, { upsert: true, returnDocument: 'after' });
  res.status(201).json({ id: c.id, name: c.name });
}));

r.get('/skills', h(async (req, res) => {
  const q = str(req.query.q, 60);
  const filter = {};
  if (q) {
    const cats = await Category.find({ name: new RegExp(escapeRe(q), 'i') }, '_id');
    filter.$or = [{ nameKey: new RegExp(escapeRe(q.toLowerCase())) }, { category: { $in: cats.map(c => c._id) } }];
  }
  if (req.query.category && isId(req.query.category)) filter.category = req.query.category;
  if (req.query.mine === '1') filter.owner = req.user._id;
  if (req.query.others === '1') filter.owner = { $ne: req.user._id };
  const skills = await Skill.find(filter).sort({ _id: -1 }).limit(60);
  res.json(await Promise.all(skills.map(s => skillView(s, req.user._id))));
}));

r.post('/skills', h(async (req, res) => {
  const name = str(req.body.name, 60);
  if (!name) fail(400, 'Skill name is required');
  if (!isId(req.body.category) || !(await Category.exists({ _id: req.body.category }))) fail(400, 'Choose a category');
  const level = ['beginner', 'intermediate', 'expert'].includes(req.body.level) ? req.body.level : 'beginner';
  let skill = await Skill.create({ owner: req.user._id, category: req.body.category, name, level, description: str(req.body.description, 1000) });
  let candidates = [];
  try {
    const source = req.body.learnedFrom && needId(req.body.learnedFrom, 'source skill');
    ({ skill, candidates } = await lineage.resolveOnCreate(skill, source));
  } catch (e) {
    await skill.deleteOne();
    if (e instanceof lineage.LineageError) fail(400, e.message);
    throw e;
  }
  await announceSkill(req.user, skill);
  res.status(201).json({
    skill: await skillView(skill, req.user._id),
    lineageCandidates: candidates.map(c => ({ skillId: String(c.skill._id), name: c.skill.name,
      instructor: { id: String(c.skill.owner._id), handle: c.skill.owner.handle, name: c.skill.owner.name } })),
  });
}));

r.get('/skills/:id', h(async (req, res) => {
  const skill = await Skill.findById(needId(req.params.id, 'skill')) ?? fail(404, 'Skill not found');
  const view = await skillView(skill, req.user._id, { withTree: true });
  const ancestors = await Skill.find({ _id: { $in: await lineage.ancestorIds(skill._id) } }).populate('owner', 'handle name').lean();
  const order = (await lineage.ancestorIds(skill._id)).map(String);
  view.ancestors = ancestors.sort((a, b) => order.indexOf(String(a._id)) - order.indexOf(String(b._id)))
    .map(a => ({ id: String(a._id), name: a.name, owner: { id: String(a.owner._id), handle: a.owner.handle, name: a.owner.name } }));
  res.json(view);
}));

r.patch('/skills/:id', h(async (req, res) => {
  const skill = await ownSkill(req);
  if (req.body.level && ['beginner', 'intermediate', 'expert'].includes(req.body.level)) skill.level = req.body.level;
  if (req.body.description !== undefined) skill.description = str(req.body.description, 1000);
  await skill.save();
  res.json(await skillView(skill, req.user._id));
}));

// Pick (or change) who a skill was learned from.
r.put('/skills/:id/lineage', h(async (req, res) => {
  const skill = await ownSkill(req);
  let linked;
  try { linked = await lineage.linkSkill(skill._id, needId(req.body.sourceSkill, 'source skill')); }
  catch (e) { if (e instanceof lineage.LineageError) fail(400, e.message); throw e; }
  await announceSkill(req.user, linked);
  res.json(await skillView(linked, req.user._id));
}));

r.delete('/skills/:id', h(async (req, res) => {
  const skill = await ownSkill(req);
  // Learners keep their instructor and root ids, so credit is not lost.
  const resources = await Resource.find({ skill: skill._id });
  for (const x of resources) if (x.fileId) await deleteFile(x.fileId);
  await AccessRequest.deleteMany({ resource: { $in: resources.map(x => x._id) } });
  await Resource.deleteMany({ skill: skill._id });
  await skill.deleteOne();
  res.status(204).end();
}));

r.post('/skills/:id/resources', upload.single('file'), h(async (req, res) => {
  const skill = await ownSkill(req);
  const title = str(req.body.title, 120);
  const access = req.body.access === 'public' ? 'public' : 'on_request';
  const kind = req.body.kind;
  if (!title) fail(400, 'Give the resource a title');
  const doc = { skill: skill._id, owner: req.user._id, title, access, kind };
  if (kind === 'link') {
    if (!/^https?:\/\/\S+$/.test(str(req.body.url, 1000))) fail(400, 'Enter a link starting with http:// or https://');
    doc.url = str(req.body.url, 1000);
  } else {
    if (!KIND_MIME[kind]) fail(400, 'Type must be PDF, video, audio or link');
    if (!req.file) fail(400, 'Choose a file to upload');
    if (!KIND_MIME[kind](req.file.mimetype)) fail(400, `That file is not a ${kind === 'pdf' ? 'PDF' : kind} file`);
    Object.assign(doc, { fileId: await saveFile(req.file), mime: req.file.mimetype, size: req.file.size });
  }
  const resource = await Resource.create(doc);
  await addPost(req.user._id, 'resource', `@${req.user.handle} shared "${title}" for ${skill.name}`, skill._id);
  res.status(201).json(await resourceView(resource, req.user._id));
}));

r.get('/resources/:id/open', h(async (req, res) => {
  const resource = await Resource.findById(needId(req.params.id, 'resource')) ?? fail(404, 'Resource not found');
  if (!(await canOpen(resource, req.user._id))) fail(403, 'Request access to open this resource');
  res.json({ url: resource.fileId ? signFileLink('resource', resource._id, req.user._id) : resource.url, kind: resource.kind, mime: resource.mime });
}));

r.delete('/resources/:id', h(async (req, res) => {
  const resource = await Resource.findById(needId(req.params.id, 'resource')) ?? fail(404, 'Resource not found');
  if (!resource.owner.equals(req.user._id)) fail(403, 'Not your resource');
  if (resource.fileId) await deleteFile(resource.fileId);
  await AccessRequest.deleteMany({ resource: resource._id });
  await resource.deleteOne();
  res.status(204).end();
}));

// ======================= Module 2: access requests =======================
r.post('/resources/:id/requests', h(async (req, res) => {
  const resource = await Resource.findById(needId(req.params.id, 'resource')) ?? fail(404, 'Resource not found');
  if (resource.owner.equals(req.user._id)) fail(400, 'This is your own resource');
  if (resource.access === 'public') fail(400, 'This resource is already public');
  if (await AccessRequest.exists({ resource: resource._id, requester: req.user._id, status: { $in: ['pending', 'approved'] } })) {
    fail(409, 'You already have a pending or approved request for this');
  }
  const request = await AccessRequest.create({ resource: resource._id, requester: req.user._id, owner: resource.owner, message: str(req.body.message, 500) });
  const view = await requestView(request._id);
  await emitTo([String(resource.owner)], 'request', view);
  res.status(201).json(view);
}));

r.get('/requests', h(async (req, res) => {
  const all = await AccessRequest.find({ $or: [{ owner: req.user._id }, { requester: req.user._id }] }).sort({ _id: -1 }).limit(200);
  const views = await Promise.all(all.map(x => requestView(x._id)));
  res.json({
    incoming: views.filter(v => v.owner.id === req.user.id),
    outgoing: views.filter(v => v.requester.id === req.user.id),
  });
}));

const TRANSITIONS = { approve: ['pending', 'approved'], decline: ['pending', 'declined'], revoke: ['approved', 'revoked'] };
r.post('/requests/:id/decide', h(async (req, res) => {
  const request = await AccessRequest.findById(needId(req.params.id, 'request')) ?? fail(404, 'Request not found');
  if (!request.owner.equals(req.user._id)) fail(403, 'Only the owner can decide on this request');
  const step = TRANSITIONS[req.body.decision] ?? fail(400, 'Decision must be approve, decline or revoke');
  if (request.status !== step[0]) fail(409, `This request is already ${request.status}`);
  request.status = step[1];
  request.decidedAt = new Date();
  await request.save();
  const view = await requestView(request._id);
  await emitTo([String(request.requester), String(request.owner)], 'request', view);
  res.json(view);
}));

// ======================= Module 3: feed and chat =======================
r.get('/feed', h(async (req, res) => {
  const before = isId(req.query.before) ? { _id: { $lt: req.query.before } } : {};
  const posts = await Post.find(before).sort({ _id: -1 }).limit(30).select('_id');
  res.json(await Promise.all(posts.map(p => postView(p._id))));
}));
r.post('/posts', h(async (req, res) => {
  const body = str(req.body.body, 2000);
  if (!body) fail(400, 'Write something first');
  res.status(201).json(await addPost(req.user._id, 'post', body));
}));

r.get('/conversations', h(async (req, res) => {
  const me = req.user._id;
  const rows = await Message.aggregate([
    { $match: { $or: [{ from: me }, { to: me }] } },
    { $sort: { _id: -1 } },
    { $group: { _id: { $cond: [{ $eq: ['$from', me] }, '$to', '$from'] }, last: { $first: '$$ROOT' },
      unread: { $sum: { $cond: [{ $and: [{ $eq: ['$to', me] }, { $not: ['$readAt'] }] }, 1, 0] } } } },
    { $sort: { 'last._id': -1 } },
  ]);
  const users = await User.find({ _id: { $in: rows.map(x => x._id) } });
  res.json(rows.map(x => ({ user: users.find(u => u._id.equals(x._id))?.toPublic(), last: messageView(x.last), unread: x.unread }))
    .filter(x => x.user));
}));

r.get('/messages/:userId', h(async (req, res) => {
  const other = needId(req.params.userId, 'user');
  const filter = { $or: [{ from: req.user._id, to: other }, { from: other, to: req.user._id }] };
  const msgs = await Message.find(filter).sort({ _id: -1 }).limit(200).lean();
  await Message.updateMany({ from: other, to: req.user._id, readAt: null }, { readAt: new Date() });
  res.json(msgs.reverse().map(messageView));
}));

// Text: JSON { body }. Voice note: multipart with "audio" file and optional "transcript"
// (the browser transcribes while the user speaks).
// Typing indicator over plain HTTP (used when live sockets are off, e.g. on Vercel).
r.post('/typing', requireAuth, h(async (req, res) => {
  const to = req.body?.to;
  if (isId(to)) await emitTo([String(to)], 'typing', { from: req.user.id });
  res.status(204).end();
}));

// Events since a cursor, for clients that poll instead of holding a socket.
r.get('/events', requireAuth, h(async (req, res) => {
  res.json(await pollEvents(req.user.id, req.query.after));
}));

r.post('/messages/:userId', upload.single('audio'), h(async (req, res) => {
  const to = needId(req.params.userId, 'user');
  if (String(to) === req.user.id) fail(400, 'You cannot message yourself');
  if (!(await User.exists({ _id: to }))) fail(404, 'User not found');
  const doc = { from: req.user._id, to, body: str(req.body.body, 4000) };
  if (req.file) {
    if (!req.file.mimetype.startsWith('audio/')) fail(400, 'Voice notes must be audio');
    doc.audio = { fileId: await saveFile(req.file), mime: req.file.mimetype };
    doc.transcript = str(req.body.transcript, 4000) || null;
    doc.transcriptStatus = doc.transcript ? 'done' : 'failed';
  } else if (!doc.body) fail(400, 'Write a message first');
  const m = await Message.create(doc);
  const view = messageView(m);
  await emitTo([req.user.id, String(to)], 'message', { ...view, fromUser: req.user.toPublic() });
  res.status(201).json(view);
}));

r.get('/messages/:id/audio-link', h(async (req, res) => {
  const m = await Message.findById(needId(req.params.id, 'message')) ?? fail(404, 'Message not found');
  if (!m.from.equals(req.user._id) && !m.to.equals(req.user._id)) fail(403, 'Not your conversation');
  res.json({ url: signFileLink('message', m._id, req.user._id) });
}));

// ======================= helpers =======================
async function ownSkill(req) {
  const skill = await Skill.findById(needId(req.params.id, 'skill')) ?? fail(404, 'Skill not found');
  if (!skill.owner.equals(req.user._id)) fail(403, 'This is not your skill');
  return skill;
}

async function announceSkill(user, skill) {
  if (!skill.lineage) return addPost(user._id, 'skill', `@${user.handle} added ${skill.name} to their skills`, skill._id);
  const [instructor, root] = await Promise.all([User.findById(skill.lineage.instructor), User.findById(skill.lineage.rootInstructor)]);
  const originally = root && !root._id.equals(instructor._id) ? ` (originally from @${root.handle})` : '';
  await addPost(user._id, 'lineage', `@${user.handle} learned ${skill.name} from @${instructor.handle}${originally}`, skill._id);
  await emitTo([instructor.id], 'notice', { text: `@${user.handle} added ${skill.name} and credited you` });
}

function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

export default r;
