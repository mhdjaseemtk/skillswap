'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { FileText, MessageCircle, Mic, Newspaper } from 'lucide-react';
import { PostCard } from '@/components/posts';
import { usePresence } from '@/lib/presence';
import { Avatar, Empty, PageLoader, Spinner } from '@/components/ui';
import { api, timeAgo } from '@/lib/api';
import { useSession } from '@/lib/session';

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
    const onRemoved = ({ id }) => setPosts(ps => ps?.filter(x => x.id !== id));
    const onUpdated = u => setPosts(ps => ps?.map(x => (x.id === u.id ? { ...x, ...u } : x)));
    socket.on('post', onPost);
    socket.on('post-removed', onRemoved);
    socket.on('post-updated', onUpdated);
    return () => { socket.off('post', onPost); socket.off('post-removed', onRemoved); socket.off('post-updated', onUpdated); };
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
    try {
      const p = await api('/posts', { method: 'POST', body: { body } });
      setPosts(ps => (ps && !ps.some(x => x.id === p.id) ? [p, ...ps] : ps));
      setBody('');
    } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="w-full min-w-0">
        <div className="mb-6">
          <p className="meta">Feed</p>
          <h1 className="mt-1 text-[26px] font-semibold tracking-tight">What people are learning</h1>
        </div>

        <form onSubmit={submit} className="card mb-6 p-4">
          <div className="flex gap-3">
            <Avatar user={user} size={36} />
            <label htmlFor="composer" className="sr-only">Write a post</label>
            <textarea id="composer" value={body} onChange={e => setBody(e.target.value)} rows={2} maxLength={2000}
              placeholder="What skill are you sharing today?" className="w-full resize-none bg-transparent pt-1.5 text-[15px] outline-none placeholder:text-slate-400" />
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
            <Link href="/skills" className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900"><FileText size={14} /> Material</Link>
            <Link href="/chat" className="inline-flex items-center gap-1.5 rounded-md bg-brand-50 px-2.5 py-1.5 text-xs font-medium text-brand-700 hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-300"><Mic size={14} /> Voice note</Link>
            <span className="ml-auto font-mono text-[11px] text-slate-400">{body.length}/2000</span>
            <button className="btn-primary px-4 py-2" disabled={busy || !body.trim()}>{busy && <Spinner />} Post</button>
          </div>
        </form>

        {!posts ? <PageLoader /> : posts.length === 0 ? <Empty icon={Newspaper} title="Nothing here yet">Add a skill or write the first post.</Empty> : (
          <div className="space-y-3">
            {posts.map(p => (
              <PostCard key={p.id} post={p}
                onChange={np => setPosts(ps => ps.map(x => (x.id === np.id ? np : x)))}
                onRemove={id => setPosts(ps => ps.filter(x => x.id !== id))} />
            ))}
            {more && <button onClick={loadMore} className="btn-ghost w-full">Load older posts</button>}
          </div>
        )}
      </div>
      <RightRail />
    </div>
  );
}

function RightRail() {
  const { user } = useSession();
  const [convos, setConvos] = useState([]);
  const [people, setPeople] = useState([]);
  useEffect(() => {
    api('/conversations').then(c => setConvos(c.slice(0, 5))).catch(() => {});
    api('/users').then(us => setPeople(us.filter(u => u.id !== user.id).sort((a, b) => b.skillCount - a.skillCount).slice(0, 5))).catch(() => {});
  }, [user.id]);
  const live = usePresence([...convos.map(c => c.user.id), ...people.map(p => p.id)]);

  return (
    <aside className="hidden space-y-6 xl:block">
      <section className="card sticky top-24 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Messages</h2>
          <Link href="/chat" className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-400">Open chat</Link>
        </div>
        {convos.length === 0 ? <p className="text-sm text-slate-500">No conversations yet.</p> : (
          <ul className="-mx-2 space-y-0.5">
            {convos.map(c => (
              <li key={c.user.id}>
                <Link href={`/chat?with=${c.user.id}`} className="flex items-center gap-3 rounded-lg p-2 hover:bg-slate-50 dark:hover:bg-slate-900">
                  <Avatar user={live(c.user)} size={32} />
                  <span className="min-w-0 flex-1">
                    <span className="flex justify-between gap-2 text-sm font-medium"><span className="truncate">{c.user.name}</span>{c.last && <span className="shrink-0 font-mono text-[11px] font-normal text-slate-400">{timeAgo(c.last.createdAt)}</span>}</span>
                    <span className={`flex items-center gap-1 truncate text-xs ${c.unread ? 'font-medium text-slate-900 dark:text-white' : 'text-slate-500'}`}>
                      {c.last?.hasAudio ? <><Mic size={12} className="text-brand-600" /> Voice note</> : c.last?.body ?? `@${c.user.handle}`}
                    </span>
                  </span>
                  {c.unread > 0 && <span className="h-2 w-2 shrink-0 rounded-full bg-brand-600" />}
                </Link>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-5 border-t border-slate-200 pt-5 dark:border-slate-800">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">People to learn from</h2>
            <Link href="/explore" className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-400">See all</Link>
          </div>
          <ul className="space-y-3">
            {people.map(p => (
              <li key={p.id} className="flex items-center gap-3">
                <Link href={`/u/${p.handle}`}><Avatar user={live(p)} size={32} /></Link>
                <Link href={`/u/${p.handle}`} className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium hover:underline">{p.name}</span>
                  <span className="block font-mono text-[11px] text-slate-500">{p.skillCount} skill{p.skillCount === 1 ? '' : 's'}</span>
                </Link>
                <Link href={`/chat?with=${p.id}`} className="rounded-md border border-slate-200 p-1.5 text-slate-500 hover:border-slate-950 hover:text-slate-950 dark:border-slate-800 dark:hover:border-white dark:hover:text-white" aria-label={`Message ${p.name}`}><MessageCircle size={15} /></Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </aside>
  );
}
