'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { FileText, GitBranch, Newspaper, Sparkles, UserPlus } from 'lucide-react';
import { Avatar, Empty, PageHeader, PageLoader, Spinner } from '@/components/ui';
import { api, timeAgo } from '@/lib/api';
import { useSession } from '@/lib/session';

const KIND = {
  joined: { icon: UserPlus, label: 'New member', cls: 'text-sky-600 bg-sky-50 dark:bg-sky-950 dark:text-sky-300' },
  skill: { icon: Sparkles, label: 'New skill', cls: 'text-violet-600 bg-violet-50 dark:bg-violet-950 dark:text-violet-300' },
  resource: { icon: FileText, label: 'New material', cls: 'text-amber-600 bg-amber-50 dark:bg-amber-950 dark:text-amber-300' },
  lineage: { icon: GitBranch, label: 'Skill learned', cls: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950 dark:text-emerald-300' },
};

// Turn @handles into profile links.
const Rich = ({ text }) => text.split(/(@[a-z0-9_]+)/g).map((part, i) =>
  part.startsWith('@') ? <Link key={i} href={`/u/${part.slice(1)}`} className="font-medium text-brand-600 hover:underline dark:text-brand-400">{part}</Link> : part);

export default function FeedPage() {
  const { user, socket, toast } = useSession();
  const [posts, setPosts] = useState(null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [more, setMore] = useState(true);

  useEffect(() => { api('/feed').then(p => { setPosts(p); setMore(p.length === 30); }).catch(e => toast(e.message, 'error')); }, [toast]);
  useEffect(() => {
    if (!socket) return undefined;
    const onPost = p => setPosts(ps => (ps && !ps.some(x => x.id === p.id) ? [p, ...ps] : ps));
    socket.on('post', onPost);
    return () => socket.off('post', onPost);
  }, [socket]);

  const loadMore = useCallback(async () => {
    const older = await api(`/feed?before=${posts.at(-1).id}`);
    setPosts(ps => [...ps, ...older]);
    setMore(older.length === 30);
  }, [posts]);

  async function submit(e) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    try { await api('/posts', { method: 'POST', body: { body } }); setBody(''); } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  }

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Feed" subtitle="What everyone on SkillSwap is learning and sharing." />
      <form onSubmit={submit} className="card mb-6 p-4">
        <div className="flex gap-3">
          <Avatar user={user} size={40} />
          <textarea value={body} onChange={e => setBody(e.target.value)} rows={2} maxLength={2000}
            placeholder="Share progress, ask for a teacher, post a tip..." className="input resize-none border-0 px-0 shadow-none focus:ring-0 dark:bg-transparent" />
        </div>
        <div className="mt-2 flex items-center justify-end gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
          <span className="text-xs text-slate-400">{body.length}/2000</span>
          <button className="btn-primary px-5" disabled={busy || !body.trim()}>{busy && <Spinner />} Post</button>
        </div>
      </form>

      {!posts ? <PageLoader /> : posts.length === 0 ? <Empty icon={Newspaper} title="Nothing here yet">Add a skill or write the first post.</Empty> : (
        <div className="space-y-3">
          {posts.map(p => {
            const k = KIND[p.kind];
            return (
              <article key={p.id} className="card flex gap-3 p-4">
                <Link href={`/u/${p.author.handle}`}><Avatar user={p.author} size={40} /></Link>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 text-sm">
                    <Link href={`/u/${p.author.handle}`} className="font-semibold hover:underline">{p.author.name}</Link>
                    <span className="text-slate-500">@{p.author.handle} · {timeAgo(p.createdAt)}</span>
                  </div>
                  {k && <span className={`mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${k.cls}`}><k.icon size={12} /> {k.label}</span>}
                  <p className="mt-1.5 whitespace-pre-wrap break-words leading-relaxed"><Rich text={p.body} /></p>
                  {p.skill && <Link href={`/skills/${p.skill}`} className="mt-2 inline-block text-sm font-medium text-brand-600 hover:underline dark:text-brand-400">View skill</Link>}
                </div>
              </article>
            );
          })}
          {more && <button onClick={loadMore} className="btn-ghost w-full">Load older posts</button>}
        </div>
      )}
    </div>
  );
}
