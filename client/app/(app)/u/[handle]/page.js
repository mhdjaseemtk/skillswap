'use client';
import Link from 'next/link';
import { use, useCallback, useEffect, useState } from 'react';
import { MessageCircle, Newspaper, Settings, Sparkles } from 'lucide-react';
import { PostCard } from '@/components/posts';
import { SkillCard } from '@/components/skills';
import { Avatar, Empty, PageLoader, PresenceText } from '@/components/ui';
import { usePresence } from '@/lib/presence';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

export default function ProfilePage({ params }) {
  const { handle } = use(params);
  const { user, toast } = useSession();
  const [profile, setProfile] = useState(null);
  const [tab, setTab] = useState('skills');
  const [posts, setPosts] = useState(null);
  const load = useCallback(() => api(`/users/${handle}`).then(setProfile).catch(e => toast(e.message, 'error')), [handle, toast]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (tab !== 'posts' || !profile) return;
    api(`/feed?author=${profile.id}`).then(setPosts).catch(e => toast(e.message, 'error'));
  }, [tab, profile, toast]);
  const live = usePresence(profile ? [profile.id] : []);
  if (!profile) return <PageLoader />;

  const mine = profile.id === user.id;
  const taught = profile.skills.reduce((n, s) => n + s.learnerCount, 0);

  return (
    <div className="w-full space-y-6">
      <section className="card overflow-hidden">
        <div className="h-24 border-b border-slate-200 bg-slate-50 bg-[radial-gradient(var(--color-slate-300)_1px,transparent_1px)] [background-size:14px_14px] dark:border-slate-800 dark:bg-slate-900 dark:bg-[radial-gradient(var(--color-slate-700)_1px,transparent_1px)]" />
        <div className="px-5 pb-5">
          <div className="-mt-10 flex items-end justify-between gap-3">
            <span className="rounded-full ring-4 ring-white dark:ring-slate-950"><Avatar user={live(profile)} size={80} /></span>
            {mine
              ? <Link href="/settings" className="btn-ghost"><Settings size={15} /> Edit profile</Link>
              : <Link href={`/chat?with=${profile.id}`} className="btn-primary"><MessageCircle size={16} /> Message</Link>}
          </div>
          <div className="mt-3">
            <h1 className="text-2xl font-semibold tracking-tight">{profile.name}</h1>
            <p className="flex flex-wrap items-center gap-3 font-mono text-xs text-slate-500">@{profile.handle}<PresenceText user={live(profile)} className="font-sans" /></p>
            {profile.bio && <p className="mt-2 text-slate-600 dark:text-slate-300">{profile.bio}</p>}
          </div>
          <dl className="mt-5 flex gap-8 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">
            <div><dt className="meta">Skills</dt><dd className="text-lg font-semibold">{profile.skills.length}</dd></div>
            <div><dt className="meta">People taught</dt><dd className="text-lg font-semibold">{taught}</dd></div>
          </dl>
        </div>
      </section>
      <div role="tablist" className="flex gap-6 border-b border-slate-200 dark:border-slate-800">
        {[['skills', 'Skills'], ['posts', 'Posts']].map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}
            className={`-mb-px border-b-2 pb-2.5 text-sm font-medium transition ${tab === id ? 'border-slate-950 text-slate-950 dark:border-white dark:text-white' : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}>{label}</button>
        ))}
      </div>
      {tab === 'posts' ? (!posts ? <PageLoader /> : posts.length === 0
        ? <Empty icon={Newspaper} title="No posts yet">{mine ? <Link className="text-brand-600 hover:underline" href="/">Write your first post</Link> : 'Check back later.'}</Empty>
        : <div className="space-y-3">{posts.map(p => (
          <PostCard key={p.id} post={p} onChange={np => setPosts(ps => ps.map(x => (x.id === np.id ? np : x)))} onRemove={id => setPosts(ps => ps.filter(x => x.id !== id))} />
        ))}</div>)
      : profile.skills.length === 0
        ? <Empty icon={Sparkles} title="No skills yet">{mine ? <Link className="text-brand-600 hover:underline" href="/skills">Add your first skill</Link> : 'Check back later.'}</Empty>
        : <div className="space-y-4">{profile.skills.map(s => <SkillCard key={s.id} skill={s} viewerId={user.id} onChange={load} showOwner={false} />)}</div>}
    </div>
  );
}
