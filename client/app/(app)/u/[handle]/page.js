'use client';
import Link from 'next/link';
import { use, useCallback, useEffect, useState } from 'react';
import { Check, MessageCircle, Pencil, Sparkles } from 'lucide-react';
import { SkillCard } from '@/components/skills';
import { Avatar, Empty, PageLoader } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

export default function ProfilePage({ params }) {
  const { handle } = use(params);
  const { user, setUser, toast } = useSession();
  const [profile, setProfile] = useState(null);
  const [editing, setEditing] = useState(false);
  const load = useCallback(() => api(`/users/${handle}`).then(setProfile).catch(e => toast(e.message, 'error')), [handle, toast]);
  useEffect(() => { load(); }, [load]);
  if (!profile) return <PageLoader />;

  const mine = profile.id === user.id;
  const taught = profile.skills.reduce((n, s) => n + s.learnerCount, 0);

  async function save(e) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try { const me = await api('/me', { method: 'PATCH', body }); setUser(me); setEditing(false); load(); } catch (err) { toast(err.message, 'error'); }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section className="card overflow-hidden">
        <div className="h-24 border-b border-slate-200 bg-slate-50 bg-[radial-gradient(var(--color-slate-300)_1px,transparent_1px)] [background-size:14px_14px] dark:border-slate-800 dark:bg-slate-900 dark:bg-[radial-gradient(var(--color-slate-700)_1px,transparent_1px)]" />
        <div className="px-5 pb-5">
          <div className="-mt-10 flex items-end justify-between gap-3">
            <span className="rounded-full ring-4 ring-white dark:ring-slate-950"><Avatar user={profile} size={80} /></span>
            {mine
              ? <button onClick={() => setEditing(e => !e)} className="btn-ghost"><Pencil size={15} /> Edit profile</button>
              : <Link href={`/chat?with=${profile.id}`} className="btn-primary"><MessageCircle size={16} /> Message</Link>}
          </div>
          {editing ? (
            <form onSubmit={save} className="mt-4 space-y-3">
              <input name="name" defaultValue={profile.name} className="input" maxLength={60} required />
              <textarea name="bio" defaultValue={profile.bio} rows={2} className="input" maxLength={400} placeholder="A line about you" />
              <button className="btn-primary"><Check size={16} /> Save</button>
            </form>
          ) : (
            <div className="mt-3">
              <h1 className="text-2xl font-semibold tracking-tight">{profile.name}</h1>
              <p className="font-mono text-xs text-slate-500">@{profile.handle}</p>
              {profile.bio && <p className="mt-2 text-slate-600 dark:text-slate-300">{profile.bio}</p>}
            </div>
          )}
          <dl className="mt-5 flex gap-8 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">
            <div><dt className="meta">Skills</dt><dd className="text-lg font-semibold">{profile.skills.length}</dd></div>
            <div><dt className="meta">People taught</dt><dd className="text-lg font-semibold">{taught}</dd></div>
          </dl>
        </div>
      </section>
      <h2 className="meta">Skills</h2>
      {profile.skills.length === 0
        ? <Empty icon={Sparkles} title="No skills yet">{mine ? <Link className="text-brand-600 hover:underline" href="/skills">Add your first skill</Link> : 'Check back later.'}</Empty>
        : <div className="space-y-4">{profile.skills.map(s => <SkillCard key={s.id} skill={s} viewerId={user.id} onChange={load} showOwner={false} />)}</div>}
    </div>
  );
}
