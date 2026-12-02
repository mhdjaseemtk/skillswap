// Module 4: lineage attribution.
// When a skill is added, find the skill it was learned from, using approved
// access requests (Module 2) as proof, and record the link and its root.
import { AccessRequest, Resource, Skill, USER_BRIEF, avatarUrl, presence } from '../models/index.js';

export class LineageError extends Error {}

// Other people's skills with the same name and category whose resources this
// user has an approved request for. Returns [{ skill, request }].
export async function findSourceCandidates(userId, nameKey, categoryId) {
  const approved = await AccessRequest.find({ requester: userId, status: 'approved' }).sort({ _id: -1 }).lean();
  if (!approved.length) return [];
  const resources = await Resource.find({ _id: { $in: approved.map(r => r.resource) } }).lean();
  const skills = await Skill.find({
    _id: { $in: resources.map(r => r.skill) },
    owner: { $ne: userId }, nameKey, category: categoryId,
  }).populate('owner', USER_BRIEF).lean();
  return skills.map(skill => {
    const resIds = resources.filter(r => r.skill.equals(skill._id)).map(r => r._id);
    const request = approved.find(a => resIds.some(id => id.equals(a.resource)));
    return { skill, request };
  });
}

// Ids of every ancestor of a skill, nearest first.
export async function ancestorIds(skillId) {
  const out = [];
  const seen = new Set([String(skillId)]);
  let cur = await Skill.findById(skillId, 'lineage').lean();
  while (cur?.lineage?.source && !seen.has(String(cur.lineage.source))) {
    out.push(cur.lineage.source);
    seen.add(String(cur.lineage.source));
    cur = await Skill.findById(cur.lineage.source, 'lineage').lean();
  }
  return out;
}

export async function linkSkill(learnerSkillId, sourceSkillId) {
  const [learner, source] = await Promise.all([Skill.findById(learnerSkillId), Skill.findById(sourceSkillId)]);
  if (!learner || !source) throw new LineageError('Skill not found');
  if (learner.id === source.id) throw new LineageError('A skill cannot be learned from itself');
  if (learner.owner.equals(source.owner)) throw new LineageError('You cannot learn a skill from yourself');
  if ((await ancestorIds(source._id)).some(a => a.equals(learner._id))) {
    throw new LineageError('This link would create a loop in the lineage');
  }
  const proof = (await findSourceCandidates(learner.owner, source.nameKey, source.category))
    .find(c => c.skill._id.equals(source._id));
  const parent = source.lineage;
  learner.lineage = {
    source: source._id,
    instructor: source.owner,
    rootSkill: parent ? (parent.rootSkill ?? source._id) : source._id,
    rootInstructor: parent ? parent.rootInstructor : source.owner,
    depth: parent ? parent.depth + 1 : 1,
    request: proof?.request?._id ?? null,
    verified: !!proof,
    linkedAt: new Date(),
  };
  await learner.save();
  return learner;
}

// Called when a skill is saved. One proven source: linked automatically.
// Several: the user picks. None: no link.
export async function resolveOnCreate(skill, explicitSourceId) {
  if (explicitSourceId) return { skill: await linkSkill(skill._id, explicitSourceId), candidates: [] };
  const candidates = await findSourceCandidates(skill.owner, skill.nameKey, skill.category);
  if (candidates.length === 1) return { skill: await linkSkill(skill._id, candidates[0].skill._id), candidates: [] };
  return { skill, candidates };
}

// Everyone who learned from this skill, directly or further down.
export async function learnerTree(skillId, seen = new Set()) {
  seen.add(String(skillId));
  const children = await Skill.find({ 'lineage.source': skillId }).populate('owner', USER_BRIEF).lean();
  const out = [];
  for (const c of children) {
    if (seen.has(String(c._id)) || !c.owner) continue;
    out.push({
      id: String(c._id), name: c.name, level: c.level, verified: !!c.lineage?.verified,
      owner: { id: String(c.owner._id), handle: c.owner.handle, name: c.owner.name, avatarUrl: avatarUrl(c.owner), ...presence(c.owner) },
      learners: await learnerTree(c._id, seen),
    });
  }
  return out;
}

export const countLearners = tree => tree.reduce((n, c) => n + 1 + countLearners(c.learners), 0);
