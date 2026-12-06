// Shared helpers: errors, auth, GridFS file storage, real-time events, views.
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import multer from 'multer';
import { Readable } from 'node:stream';
import { AccessRequest, Event, Post, Resource, Skill, User, USER_BRIEF, avatarUrl, presence } from '../models/index.js';
import { countLearners, learnerTree } from './lineage.js';

export const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB ?? 50);

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const fail = (status, message) => { throw new HttpError(status, message); };
export const isId = v => mongoose.isValidObjectId(v);

// Wraps async route handlers so thrown errors reach the error middleware.
export const h = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// ---------- auth ----------
const secret = () => process.env.JWT_SECRET || fail(500, 'JWT_SECRET is not set');
export const signToken = user => jwt.sign({ sub: user.id }, secret(), { expiresIn: '7d' });

export const requireAuth = h(async (req, res, next) => {
  const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? '')?.[1];
  if (!token) fail(401, 'Please log in');
  let payload;
  try { payload = jwt.verify(token, secret()); } catch { fail(401, 'Your session expired, please log in again'); }
  req.user = await User.findById(payload.sub);
  if (!req.user) fail(401, 'Account not found');
  // Any signed-in request counts as activity; write at most every 30 seconds.
  const now = Date.now();
  if (!req.user.lastSeenAt || now - req.user.lastSeenAt > 30_000) {
    req.user.lastSeenAt = new Date(now);
    await User.updateOne({ _id: req.user._id }, { lastSeenAt: req.user.lastSeenAt });
  }
  next();
});

// Short-lived links for opening a file in a new tab or <audio>/<video> tag,
// which cannot send an Authorization header.
export const signFileLink = (kind, id, userId) =>
  `/api/files/${kind}/${id}?t=${jwt.sign({ sub: String(userId), kind, id: String(id) }, secret(), { expiresIn: '15m' })}`;
export function readFileLink(token, kind, id) {
  try {
    const p = jwt.verify(token, secret());
    if (p.kind === kind && p.id === String(id)) return p.sub;
  } catch { /* fall through */ }
  fail(403, 'This link expired, open it again from SkillSwap');
}

// ---------- files (stored in MongoDB GridFS, so Atlas alone is enough) ----------
export const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024 } });
const bucket = () => new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'files' });

export function saveFile(file) {
  return new Promise((resolve, reject) => {
    const out = bucket().openUploadStream(file.originalname || 'file', { metadata: { mime: file.mimetype } });
    Readable.from(file.buffer).pipe(out).on('error', reject).on('finish', () => resolve(out.id));
  });
}
export async function streamFile(res, fileId, mime, cache = 'private, max-age=600') {
  const [info] = await bucket().find({ _id: fileId }).toArray();
  if (!info) fail(404, 'File not found');
  res.set({ 'Content-Type': mime || info.metadata?.mime || 'application/octet-stream', 'Content-Length': info.length, 'Cache-Control': cache });
  bucket().openDownloadStream(fileId).pipe(res);
}
export const deleteFile = fileId => bucket().delete(fileId).catch(() => {});

// ---------- real-time ----------
// With a long-running server, events go out over Socket.IO. On serverless hosts
// (Vercel) there is no socket, so events are stored briefly in MongoDB and the
// browser polls GET /api/events.
let io = null;
let storeEvents = false;
export const setIo = server => { io = server; };
export const useEventStore = on => { storeEvents = on; };
export async function emitTo(userIds, event, data) {
  if (io) { for (const u of userIds) io.to(`user:${u}`).emit(event, data); return; }
  if (storeEvents) await Event.insertMany(userIds.map(u => ({ to: u, event, data }))).catch(() => {});
}
export async function emitAll(event, data) {
  if (io) { io.emit(event, data); return; }
  if (storeEvents) await Event.create({ to: null, event, data }).catch(() => {});
}
export async function pollEvents(userId, after) {
  const mine = { $or: [{ to: userId }, { to: null }] };
  if (!isId(after)) {
    const last = await Event.findOne(mine).sort({ _id: -1 }).select('_id').lean();
    return { cursor: last ? String(last._id) : String(new mongoose.Types.ObjectId()), events: [] };
  }
  const events = await Event.find({ ...mine, _id: { $gt: after } }).sort({ _id: 1 }).limit(100).lean();
  return { cursor: events.length ? String(events.at(-1)._id) : after, events: events.map(e => ({ event: e.event, data: e.data })) };
}

export async function addPost(authorId, kind, body, skillId = null, image = null) {
  const post = await Post.create({ author: authorId, kind, body, skill: skillId, image });
  const view = await postView(post._id);
  await emitAll('post', view);
  return view;
}
// A post as the viewer sees it (liked or not). Returns null if it is gone.
export async function postView(id, viewerId = null) {
  const p = await Post.findById(id).populate('author', USER_BRIEF).lean();
  if (!p || !p.author) return null;
  const likes = p.likes ?? [];
  return { id: String(p._id), kind: p.kind, body: p.body, skill: p.skill ? String(p.skill) : null, createdAt: p.createdAt,
    editedAt: p.editedAt ?? null, likeCount: likes.length, liked: !!viewerId && likes.some(l => String(l) === String(viewerId)),
    commentCount: p.commentCount ?? 0, author: userBrief(p.author),
    imageUrl: p.image ? `/api/files/post/${p._id}?v=${p.image}` : null };
}

// ---------- views ----------
export const userBrief = u => (u && u._id ? { id: String(u._id), handle: u.handle, name: u.name, avatarUrl: avatarUrl(u), ...presence(u) } : null);

export async function canOpen(resource, userId) {
  if (resource.access === 'public' || resource.owner.equals(userId)) return true;
  return !!(await AccessRequest.exists({ resource: resource._id, requester: userId, status: 'approved' }));
}

export async function resourceView(r, viewerId) {
  const open = await canOpen(r, viewerId);
  const mine = await AccessRequest.findOne({ resource: r._id, requester: viewerId }).sort({ _id: -1 }).lean();
  return {
    id: String(r._id), skill: String(r.skill), owner: String(r.owner), title: r.title, kind: r.kind,
    access: r.access, mime: r.mime, size: r.size, createdAt: r.createdAt,
    canOpen: open, url: open ? r.url ?? null : null,
    myRequest: mine ? { id: String(mine._id), status: mine.status } : null,
  };
}

export async function skillView(skill, viewerId, { withTree = false } = {}) {
  const s = await Skill.findById(skill._id ?? skill)
    .populate('owner', USER_BRIEF).populate('category', 'name')
    .populate('lineage.instructor', USER_BRIEF).populate('lineage.rootInstructor', USER_BRIEF)
    .populate('lineage.source', 'name').lean();
  if (!s) return null;
  const tree = await learnerTree(s._id);
  const resources = await Resource.find({ skill: s._id }).sort({ _id: 1 });
  const view = {
    id: String(s._id), name: s.name, level: s.level, description: s.description, createdAt: s.createdAt,
    owner: userBrief(s.owner), category: s.category ? { id: String(s.category._id), name: s.category.name } : null,
    lineage: s.lineage ? {
      source: s.lineage.source ? { id: String(s.lineage.source._id), name: s.lineage.source.name } : null,
      instructor: userBrief(s.lineage.instructor), rootInstructor: userBrief(s.lineage.rootInstructor),
      depth: s.lineage.depth, verified: s.lineage.verified, linkedAt: s.lineage.linkedAt,
    } : null,
    learnerCount: countLearners(tree),
    resources: await Promise.all(resources.map(r => resourceView(r, viewerId))),
  };
  if (withTree) view.learners = tree;
  return view;
}

export async function requestView(id) {
  const r = await AccessRequest.findById(id)
    .populate({ path: 'resource', select: 'title kind skill', populate: { path: 'skill', select: 'name' } })
    .populate('requester', USER_BRIEF).populate('owner', USER_BRIEF).lean();
  return {
    id: String(r._id), status: r.status, message: r.message, createdAt: r.createdAt, decidedAt: r.decidedAt ?? null,
    resource: { id: String(r.resource._id), title: r.resource.title, kind: r.resource.kind },
    skill: r.resource.skill ? { id: String(r.resource.skill._id), name: r.resource.skill.name } : null,
    requester: userBrief(r.requester), owner: userBrief(r.owner),
  };
}

export const messageView = m => ({
  id: String(m._id), from: String(m.from), to: String(m.to), body: m.body, createdAt: m.createdAt,
  hasAudio: !!m.audio?.fileId, transcript: m.transcript ?? null, transcriptStatus: m.transcriptStatus ?? null,
});
