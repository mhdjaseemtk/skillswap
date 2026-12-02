'use client';
import { useCallback, useEffect, useState } from 'react';
import { GitBranch, Plus, Sparkles, X } from 'lucide-react';
import { SkillCard } from '@/components/skills';
import { Avatar, Empty, PageHeader, PageLoader, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

export default function MySkillsPage() {
  const { user, toast } = useSession();
  const [skills, setSkills] = useState(null);
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(null); // { skill, candidates }

  const load = useCallback(() => api('/skills?mine=1').then(setSkills).catch(e => toast(e.message, 'error')), [toast]);
  useEffect(() => { load(); }, [load]);

  async function choose(sourceSkill) {
    try {
      await api(`/skills/${pick.skill.id}/lineage`, { method: 'PUT', body: { sourceSkill } });
      toast('Thanks! Your teacher has been credited.', 'success');
    } catch (e) { toast(e.message, 'error'); }
    setPick(null); load();
  }

  return (
    <div className="w-full">
      <PageHeader title="My skills" subtitle="What you know, and the materials you share."
        action={<button onClick={() => setOpen(o => !o)} className="btn-primary">{open ? <X size={16} /> : <Plus size={16} />} {open ? 'Close' : 'Add a skill'}</button>} />

      {open && <AddSkillForm onAdded={out => {
        setOpen(false); load();
        if (out.lineageCandidates.length) setPick({ skill: out.skill, candidates: out.lineageCandidates });
        else toast(out.skill.lineage?.instructor ? `Added. @${out.skill.lineage.instructor.handle} has been credited as your teacher.` : 'Skill added', 'success');
      }} />}

      {pick && (
        <div className="card mb-6 border-brand-300 p-5 dark:border-brand-700">
          <p className="flex items-center gap-2 font-semibold"><GitBranch size={18} className="text-brand-600" /> Who taught you {pick.skill.name}?</p>
          <p className="mt-1 text-sm text-slate-500">You had access to materials from more than one person. Pick the one you learned from.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {pick.candidates.map(c => (
              <button key={c.skillId} onClick={() => choose(c.skillId)} className="btn-ghost"><Avatar user={c.instructor} size={24} /> {c.instructor.name}</button>
            ))}
            <button onClick={() => setPick(null)} className="btn text-slate-500">Skip</button>
          </div>
        </div>
      )}

      {!skills ? <PageLoader /> : skills.length === 0 ? (
        <Empty icon={Sparkles} title="Add your first skill">Share something you can teach, or record what you have learned. If you learned it here, your teacher gets credited automatically.</Empty>
      ) : (
        <div className="space-y-4">{skills.map(s => <SkillCard key={s.id} skill={s} viewerId={user.id} onChange={load} showOwner={false} />)}</div>
      )}
    </div>
  );
}

function AddSkillForm({ onAdded }) {
  const { toast } = useSession();
  const [cats, setCats] = useState([]);
  const [busy, setBusy] = useState(false);
  const [newCat, setNewCat] = useState('');
  const [category, setCategory] = useState('');

  useEffect(() => { api('/categories').then(c => { setCats(c); setCategory(c[0]?.id ?? ''); }); }, []);

  async function addCategory() {
    if (!newCat.trim()) return;
    try {
      const c = await api('/categories', { method: 'POST', body: { name: newCat } });
      setCats(cs => (cs.some(x => x.id === c.id) ? cs : [...cs, c].sort((a, b) => a.name.localeCompare(b.name))));
      setCategory(c.id); setNewCat('');
    } catch (e) { toast(e.message, 'error'); }
  }

  async function submit(e) {
    e.preventDefault();
    if (!category) return toast('Choose or create a category first', 'error');
    setBusy(true);
    const body = { ...Object.fromEntries(new FormData(e.currentTarget)), category };
    try { onAdded(await api('/skills', { method: 'POST', body })); } catch (err) { toast(err.message, 'error'); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="card mb-6 space-y-4 p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div><label className="label" htmlFor="name">Skill</label><input id="name" name="name" className="input" placeholder="e.g. Tabla, Python, Sourdough" required maxLength={60} /></div>
        <div>
          <label className="label" htmlFor="level">Your level</label>
          <select id="level" name="level" className="input"><option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="expert">Expert</option></select>
        </div>
      </div>
      <div>
        <span className="label">Category</span>
        <div className="flex flex-wrap gap-2">
          {cats.map(c => (
            <button type="button" key={c.id} onClick={() => setCategory(c.id)} className={`rounded-full border px-3 py-1 text-sm transition ${
              category === c.id ? 'border-slate-950 bg-slate-950 text-white dark:border-white dark:bg-white dark:text-slate-950' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'}`}>{c.name}</button>
          ))}
          <span className="flex items-center gap-1">
            <input value={newCat} onChange={e => setNewCat(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCategory(); } }}
              className="input w-36 py-1" placeholder="New category" maxLength={40} />
            <button type="button" onClick={addCategory} className="rounded-full p-1.5 text-brand-600 hover:bg-brand-50" aria-label="Add category"><Plus size={16} /></button>
          </span>
        </div>
      </div>
      <div><label className="label" htmlFor="description">Description <span className="font-normal text-slate-400">(optional)</span></label>
        <textarea id="description" name="description" rows={2} className="input" placeholder="What you can teach, or how far you have got" maxLength={1000} /></div>
      <p className="flex items-start gap-2 rounded-lg bg-brand-50 px-3 py-2.5 text-sm text-brand-700 dark:bg-brand-500/10 dark:text-brand-400">
        <GitBranch size={16} className="mt-0.5 shrink-0" /> If you got access to someone&apos;s materials for this skill on SkillSwap, they are credited as your teacher automatically.
      </p>
      <div className="flex justify-end"><button className="btn-primary px-6" disabled={busy}>{busy && <Spinner />} Save skill</button></div>
    </form>
  );
}
