// All MongoDB collections for SkillSwap.
import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const id = (ref, required = true) => ({ type: Schema.Types.ObjectId, ref, required, index: true });
const opts = { timestamps: true };

// ---------- Module 1: identity and skills ----------
const UserSchema = new Schema({
  handle: { type: String, required: true, unique: true, lowercase: true, trim: true, match: /^[a-z0-9_]{3,30}$/ },
  name: { type: String, required: true, trim: true, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  bio: { type: String, default: '', maxlength: 400 },
  avatar: { type: Schema.Types.ObjectId, default: null }, // GridFS image
  banner: { type: Schema.Types.ObjectId, default: null }, // GridFS cover image for the profile
  lastSeenAt: { type: Date, default: null },
  showPresence: { type: Boolean, default: true }, // let others see online / last seen
}, opts);

// Public, cache-busting link to a profile photo (null when there is none).
export const avatarUrl = u => (u?.avatar ? `/api/files/avatar/${u._id}?v=${u.avatar}` : null);
export const bannerUrl = u => (u?.banner ? `/api/files/banner/${u._id}?v=${u.banner}` : null);
// Fields to populate wherever a user is shown next to content.
export const USER_BRIEF = 'handle name avatar lastSeenAt showPresence';

// Online means active in the last 2 minutes. Hidden users show no status at all.
export const ONLINE_MS = 2 * 60 * 1000;
export const presence = u => (u?.showPresence === false
  ? { online: null, lastSeenAt: null }
  : { online: !!u?.lastSeenAt && Date.now() - new Date(u.lastSeenAt) < ONLINE_MS, lastSeenAt: u?.lastSeenAt ?? null });

UserSchema.methods.toPublic = function toPublic() {
  return { id: this.id, handle: this.handle, name: this.name, bio: this.bio, avatarUrl: avatarUrl(this), bannerUrl: bannerUrl(this), ...presence(this), createdAt: this.createdAt };
};
export const User = model('User', UserSchema);

export const Category = model('Category', new Schema({
  name: { type: String, required: true, unique: true, trim: true, maxlength: 40 },
}, opts));

const LineageSchema = new Schema({
  source: id('Skill', false),          // the skill this one was learned from
  instructor: id('User'),              // owner of the source skill
  rootSkill: id('Skill', false),       // where the chain started
  rootInstructor: id('User'),
  depth: { type: Number, required: true, min: 1 },
  request: id('AccessRequest', false), // the approved request that proves it
  verified: { type: Boolean, default: false },
  linkedAt: { type: Date, default: Date.now },
}, { _id: false });

const SkillSchema = new Schema({
  owner: id('User'),
  category: id('Category'),
  name: { type: String, required: true, trim: true, maxlength: 60 },
  nameKey: { type: String, required: true, index: true }, // lowercase name for matching
  level: { type: String, enum: ['beginner', 'intermediate', 'expert'], default: 'beginner' },
  description: { type: String, default: '', maxlength: 1000 },
  lineage: { type: LineageSchema, default: null },
}, opts);

SkillSchema.pre('validate', function setKey() { if (this.name) this.nameKey = this.name.trim().toLowerCase(); });
export const Skill = model('Skill', SkillSchema);

export const Resource = model('Resource', new Schema({
  skill: id('Skill'),
  owner: id('User'),
  title: { type: String, required: true, trim: true, maxlength: 120 },
  kind: { type: String, enum: ['pdf', 'video', 'audio', 'link'], required: true },
  access: { type: String, enum: ['public', 'on_request'], default: 'on_request' },
  fileId: { type: Schema.Types.ObjectId, default: null }, // GridFS file
  mime: String,
  size: Number,
  url: String,
}, opts));

// ---------- Module 2: exchange workflow ----------
export const AccessRequest = model('AccessRequest', new Schema({
  resource: id('Resource'),
  requester: id('User'),
  owner: id('User'),
  message: { type: String, default: '', maxlength: 500 },
  status: { type: String, enum: ['pending', 'approved', 'declined', 'revoked'], default: 'pending', index: true },
  decidedAt: Date,
}, opts));

// ---------- Module 3: social and chat ----------
export const Post = model('Post', new Schema({
  author: id('User'),
  kind: { type: String, enum: ['post', 'joined', 'skill', 'resource', 'lineage'], default: 'post' },
  body: { type: String, default: '', maxlength: 2000 },
  skill: id('Skill', false),
  image: { type: Schema.Types.ObjectId, default: null }, // optional GridFS photo on a post
  likes: { type: [{ type: Schema.Types.ObjectId, ref: 'User' }], default: [] },
  commentCount: { type: Number, default: 0 },
  editedAt: { type: Date, default: null },
}, opts));

export const Comment = model('Comment', new Schema({
  post: id('Post'),
  author: id('User'),
  body: { type: String, required: true, maxlength: 1000 },
  editedAt: { type: Date, default: null },
}, opts));

export const Message = model('Message', new Schema({
  from: id('User'),
  to: id('User'),
  body: { type: String, default: '', maxlength: 4000 },
  audio: { fileId: Schema.Types.ObjectId, mime: String },
  transcript: String,
  transcriptStatus: { type: String, enum: ['done', 'failed', null], default: null },
  readAt: Date,
}, opts));

// ---------- Real-time events for polling clients (kept for one hour) ----------
const EventSchema = new Schema({
  to: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
  event: { type: String, required: true },
  data: Schema.Types.Mixed,
  createdAt: { type: Date, default: Date.now, expires: 3600 },
});
export const Event = model('Event', EventSchema);
