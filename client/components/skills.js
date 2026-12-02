'use client';
import Link from 'next/link';
import { useState } from 'react';
import { Check, ExternalLink, FileText, Film, Link2, Lock, Music, Pencil, Plus, Send, Trash2, Upload, Users, X } from 'lucide-react';
import { api, fileUrl } from '@/lib/api';
import { useSession } from '@/lib/session';
import { Avatar, Badge, LineageLine, Menu, MenuItem, Spinner } from './ui';

const KIND_ICON = { pdf: FileText, video: Film, audio: Music, link: Link2 };
const KIND_LABEL = { pdf: 'PDF', video: 'Video', audio: 'Audio', link: 'Link' };
const fmtSize = n => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : n ? `${Math.ceil(n / 1e3)} KB` : '');

export function ResourceRow({ resource: r, isOwner, onChange }) {
  const { toast } = useSession();
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState('');
  const Icon = KIND_ICON[r.kind];

  async function open() {
    setBusy(true);
    try {
      const { url } = await api(`/resources/${r.id}/open`);
      window.open(fileUrl(url), '_blank', 'noopener');
    } catch (e) { toast(e.message, 'error'); }
    setBusy(false);
  }
  async function request(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api(`/resources/${r.id}/requests`, { method: 'POST', body: { message } });
      toast('Request sent. You will be notified when the owner decides.', 'success');
      setAsking(false);
      onChange?.();
    } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  }
  async function remove() {
    if (!confirm(`Delete "${r.title}"? People who had access will lose it.`)) return;
    try { await api(`/resources/${r.id}`, { method: 'DELETE' }); onChange?.(); } catch (e) { toast(e.message, 'error'); }
  }

  const status = r.myRequest?.status;
  return (
    <li className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
      <div className="flex items-center gap-3">
        <span className="rounded-md border border-slate-200 p-2 text-slate-600 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300"><Icon size={18} /></span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{r.title}</p>
          <p className="flex items-center gap-1.5 text-xs text-slate-500">
            {KIND_LABEL[r.kind]}{r.size ? ` · ${fmtSize(r.size)}` : ''} ·
            {r.access === 'on_request' ? <span className="inline-flex items-center gap-1"><Lock size={11} /> On request</span> : ' Public'}
          </p>
        </div>
        {r.canOpen
          ? <button onClick={open} disabled={busy} className="btn-ghost px-3 py-1.5">{busy ? <Spinner /> : <ExternalLink size={15} />} Open</button>
          : status === 'pending'
            ? <Badge tone="pending">Requested</Badge>
            : <button onClick={() => setAsking(a => !a)} className="btn-primary px-3 py-1.5"><Lock size={14} /> Request</button>}
        {isOwner && <button onClick={remove} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950" aria-label="Delete resource"><Trash2 size={16} /></button>}
      </div>
      {!r.canOpen && status && status !== 'pending' && !asking && (
        <p className="mt-2 text-xs text-slate-500">Your last request was <Badge tone={status}>{status}</Badge> You can ask again.</p>
      )}
      {asking && (
        <form onSubmit={request} className="mt-3 flex gap-2">
          <input className="input" value={message} onChange={e => setMessage(e.target.value)} placeholder="Say why you want to learn this (optional)" maxLength={500} autoFocus />
          <button className="btn-primary" disabled={busy}>{busy ? <Spinner /> : <Send size={15} />} Send</button>
        </form>
      )}
    </li>
  );
}

export function SkillCard({ skill, viewerId, onChange, onDeleted, showOwner = true }) {
  const { toast } = useSession();
  const isOwner = skill.owner.id === viewerId;
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api(`/skills/${skill.id}`, { method: 'PATCH', body: Object.fromEntries(new FormData(e.currentTarget)) });
      setEditing(false); toast('Skill updated', 'success'); onChange?.();
    } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  }
  async function remove() {
    if (!confirm(`Delete ${skill.name}? Its materials and access requests go too. People who learned it from you keep the credit.`)) return;
    try { await api(`/skills/${skill.id}`, { method: 'DELETE' }); toast('Skill deleted'); (onDeleted ?? onChange)?.(); }
    catch (err) { toast(err.message, 'error'); }
  }

  if (editing) {
    return (
      <form onSubmit={save} className="card space-y-4 p-5">
        <p className="meta">Edit skill</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor={`n-${skill.id}`}>Skill</label><input id={`n-${skill.id}`} name="name" defaultValue={skill.name} className="input" maxLength={60} required /></div>
          <div><label className="label" htmlFor={`l-${skill.id}`}>Your level</label>
            <select id={`l-${skill.id}`} name="level" defaultValue={skill.level} className="input">
              <option value="beginner">Beginner</option><option value="intermediate">Intermediate</option><option value="expert">Expert</option>
            </select></div>
        </div>
        <div><label className="label" htmlFor={`d-${skill.id}`}>Description</label>
          <textarea id={`d-${skill.id}`} name="description" defaultValue={skill.description} rows={3} className="input" maxLength={1000} /></div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={() => setEditing(false)} className="btn-ghost"><X size={16} /> Cancel</button>
          <button className="btn-primary" disabled={busy}>{busy ? <Spinner /> : <Check size={16} />} Save</button>
        </div>
      </form>
    );
  }

  return (
    <article className="card p-5">
      <div className="flex items-start gap-3">
        {showOwner && <Link href={`/u/${skill.owner.handle}`}><Avatar user={skill.owner} size={40} /></Link>}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/skills/${skill.id}`} className="text-lg font-semibold tracking-tight hover:underline">{skill.name}</Link>
            <Badge tone={skill.level}>{skill.level}</Badge>
            {skill.category && <Badge>{skill.category.name}</Badge>}
          </div>
          {showOwner && <p className="text-sm text-slate-500">by <Link className="hover:underline" href={`/u/${skill.owner.handle}`}>{skill.owner.name}</Link></p>}
        </div>
        <Link href={`/skills/${skill.id}`} className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 font-mono text-[11px] text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" title="See lineage">
          <Users size={14} /> {skill.learnerCount} learner{skill.learnerCount === 1 ? '' : 's'}
        </Link>
        {isOwner && (
          <Menu label="Skill actions">
            <MenuItem icon={Pencil} onClick={() => setEditing(true)}>Edit skill</MenuItem>
            <MenuItem icon={Trash2} danger onClick={remove}>Delete skill</MenuItem>
          </Menu>
        )}
      </div>
      <div className="mt-3 space-y-3">
        <LineageLine lineage={skill.lineage} />
        {skill.description && <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{skill.description}</p>}
        {skill.resources.length > 0 && (
          <ul className="space-y-2">{skill.resources.map(r => <ResourceRow key={r.id} resource={r} isOwner={isOwner} onChange={onChange} />)}</ul>
        )}
        {isOwner && (adding
          ? <AddResourceForm skillId={skill.id} onDone={() => { setAdding(false); onChange?.(); }} onCancel={() => setAdding(false)} />
          : <button onClick={() => setAdding(true)} className="btn-ghost w-full border-dashed"><Plus size={16} /> Add learning material</button>)}
      </div>
    </article>
  );
}

export function AddResourceForm({ skillId, onDone, onCancel }) {
  const { toast } = useSession();
  const [kind, setKind] = useState('pdf');
  const [busy, setBusy] = useState(false);
  const accept = { pdf: 'application/pdf', video: 'video/*', audio: 'audio/*' }[kind];

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    const form = new FormData(e.currentTarget);
    form.set('kind', kind);
    try {
      await api(`/skills/${skillId}/resources`, { method: 'POST', form });
      toast('Material added', 'success');
      onDone();
    } catch (err) { toast(err.message, 'error'); setBusy(false); }
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">Add learning material</p>
        <button type="button" onClick={onCancel} className="text-slate-400 hover:text-slate-700" aria-label="Cancel"><X size={18} /></button>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {Object.entries(KIND_LABEL).map(([k, label]) => {
          const Icon = KIND_ICON[k];
          return (
            <button type="button" key={k} onClick={() => setKind(k)} className={`flex flex-col items-center gap-1 rounded-xl border py-2.5 text-xs font-medium transition ${
              kind === k ? 'border-slate-950 bg-white text-slate-950 dark:border-white dark:bg-slate-950 dark:text-white' : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'}`}>
              <Icon size={18} /> {label}
            </button>
          );
        })}
      </div>
      <input name="title" className="input" placeholder="Title, e.g. Beginner exercises" required maxLength={120} />
      {kind === 'link'
        ? <input name="url" type="url" className="input" placeholder="https://..." required />
        : <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900">
            <Upload size={18} /><input name="file" type="file" accept={accept} required className="min-w-0 flex-1 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-slate-950 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white" />
          </label>}
      <div className="flex flex-wrap items-center gap-3">
        <select name="access" className="input w-auto" defaultValue="on_request">
          <option value="on_request">On request: I approve who sees it</option>
          <option value="public">Public: anyone can open it</option>
        </select>
        <button className="btn-primary ml-auto" disabled={busy}>{busy && <Spinner />} Add</button>
      </div>
    </form>
  );
}
