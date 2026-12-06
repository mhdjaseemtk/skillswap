'use client';
// A feed post with its owner menu (edit, delete), likes and comments.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, FileText, GitBranch, Heart, Image as ImageIcon, MessageSquare, Pencil, Send, Sparkles, Trash2, UserPlus, X } from 'lucide-react';
import { api, fileUrl, timeAgo } from '@/lib/api';
import { shrinkImage } from '@/lib/image';
import { useSession } from '@/lib/session';
import { Avatar, Menu, MenuItem, Spinner } from './ui';

const KIND = {
  joined: { icon: UserPlus, label: 'New member' },
  skill: { icon: Sparkles, label: 'New skill' },
  resource: { icon: FileText, label: 'New material' },
  lineage: { icon: GitBranch, label: 'Skill learned', green: true },
};

// Turn @handles into profile links.
export const Rich = ({ text }) => text.split(/(@[a-z0-9_]+)/g).map((part, i) =>
  part.startsWith('@') ? <Link key={i} href={`/u/${part.slice(1)}`} className="font-medium text-slate-950 underline decoration-slate-300 underline-offset-2 hover:decoration-slate-950 dark:text-white">{part}</Link> : part);

export function PostCard({ post: p, onChange, onRemove }) {
  const { user, toast } = useSession();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(p.body);
  const [busy, setBusy] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const mine = p.author.id === user.id;
  const k = KIND[p.kind];

  async function save(e) {
    e.preventDefault();
    if (!draft.trim() && !p.imageUrl) return;
    setBusy(true);
    try { onChange(await api(`/posts/${p.id}`, { method: 'PATCH', body: { body: draft } })); setEditing(false); toast('Post updated', 'success'); }
    catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  }
  async function remove() {
    if (!confirm('Delete this post? This cannot be undone.')) return;
    try { await api(`/posts/${p.id}`, { method: 'DELETE' }); onRemove(p.id); toast('Post deleted'); }
    catch (err) { toast(err.message, 'error'); }
  }
  async function like() {
    const was = p.liked;
    onChange({ ...p, liked: !was, likeCount: p.likeCount + (was ? -1 : 1) }); // feels instant
    try { onChange(await api(`/posts/${p.id}/like`, { method: was ? 'DELETE' : 'PUT' })); }
    catch (err) { onChange(p); toast(err.message, 'error'); }
  }

  return (
    <article className="card p-5">
      <div className="flex items-center gap-3">
        <Link href={`/u/${p.author.handle}`}><Avatar user={p.author} size={36} /></Link>
        <div className="min-w-0 flex-1">
          <Link href={`/u/${p.author.handle}`} className="text-sm font-medium hover:underline">{p.author.name}</Link>
          <p className="truncate text-xs text-slate-500">@{p.author.handle} · {timeAgo(p.createdAt)}{p.editedAt && ' · edited'}</p>
        </div>
        {k && <span className={`meta hidden items-center gap-1.5 sm:inline-flex ${k.green ? 'text-brand-600 dark:text-brand-400' : ''}`}><k.icon size={13} /> {k.label}</span>}
        {mine && (
          <Menu label="Post actions">
            {p.kind === 'post' && <MenuItem icon={Pencil} onClick={() => { setDraft(p.body); setEditing(true); }}>Edit post</MenuItem>}
            <MenuItem icon={Trash2} danger onClick={remove}>Delete post</MenuItem>
          </Menu>
        )}
      </div>

      {editing ? (
        <form onSubmit={save} className="mt-3 space-y-2">
          <textarea value={draft} onChange={e => setDraft(e.target.value)} rows={3} maxLength={2000} className="input" autoFocus aria-label="Edit post" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(false)} className="btn-ghost px-3 py-1.5"><X size={15} /> Cancel</button>
            <button className="btn-primary px-3 py-1.5" disabled={busy || (!draft.trim() && !p.imageUrl)}>{busy ? <Spinner /> : <Check size={15} />} Save</button>
          </div>
        </form>
      ) : p.body && <p className="mt-3 whitespace-pre-wrap break-words text-[15px] leading-relaxed"><Rich text={p.body} /></p>}

      {p.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <a href={fileUrl(p.imageUrl)} target="_blank" rel="noreferrer" className="mt-3 block overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
          <img src={fileUrl(p.imageUrl)} alt="" loading="lazy" className="max-h-[520px] w-full bg-slate-50 object-contain dark:bg-slate-900" />
        </a>
      )}

      {p.skill && (
        <Link href={`/skills/${p.skill}`} className="mt-4 inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-sm font-medium hover:border-slate-950 dark:border-slate-800 dark:hover:border-white">
          View skill <ArrowRight size={14} />
        </Link>
      )}

      <div className="mt-4 flex items-center gap-1 border-t border-slate-200 pt-3 dark:border-slate-800">
        <button onClick={like} aria-pressed={p.liked} className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm transition hover:bg-slate-100 dark:hover:bg-slate-900 ${p.liked ? 'font-medium text-brand-600 dark:text-brand-400' : 'text-slate-500'}`}>
          <Heart size={16} fill={p.liked ? 'currentColor' : 'none'} /> {p.likeCount > 0 ? p.likeCount : ''} <span className="sr-only sm:not-sr-only">{p.liked ? 'Liked' : 'Like'}</span>
        </button>
        <button onClick={() => setShowComments(s => !s)} aria-expanded={showComments} className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-slate-500 transition hover:bg-slate-100 dark:hover:bg-slate-900">
          <MessageSquare size={16} /> {p.commentCount > 0 ? p.commentCount : ''} <span className="sr-only sm:not-sr-only">Comment{p.commentCount === 1 ? '' : 's'}</span>
        </button>
      </div>
      {showComments && <Comments post={p} onCount={n => onChange({ ...p, commentCount: n })} />}
    </article>
  );
}

function Comments({ post, onCount }) {
  const { user, toast } = useSession();
  const [list, setList] = useState(null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [editId, setEditId] = useState(null);
  const [draft, setDraft] = useState('');

  useEffect(() => { api(`/posts/${post.id}/comments`).then(setList).catch(e => toast(e.message, 'error')); }, [post.id, toast]);
  const update = next => { setList(next); onCount(next.length); };

  async function add(e) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    try { const c = await api(`/posts/${post.id}/comments`, { method: 'POST', body: { body } }); update([...list, c]); setBody(''); }
    catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  }
  async function save(e) {
    e.preventDefault();
    try { const c = await api(`/comments/${editId}`, { method: 'PATCH', body: { body: draft } }); setList(l => l.map(x => (x.id === c.id ? c : x))); setEditId(null); }
    catch (err) { toast(err.message, 'error'); }
  }
  async function remove(id) {
    if (!confirm('Delete this comment?')) return;
    try { await api(`/comments/${id}`, { method: 'DELETE' }); update(list.filter(x => x.id !== id)); }
    catch (err) { toast(err.message, 'error'); }
  }

  return (
    <div className="mt-3 space-y-3">
      {!list ? <div className="flex justify-center py-2 text-slate-400"><Spinner /></div> : list.map(c => (
        <div key={c.id} className="flex gap-2.5">
          <Link href={`/u/${c.author.handle}`}><Avatar user={c.author} size={28} /></Link>
          <div className="min-w-0 flex-1 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <Link href={`/u/${c.author.handle}`} className="text-sm font-medium hover:underline">{c.author.name}</Link>
              <span className="font-mono text-[11px] text-slate-400">{timeAgo(c.createdAt)}{c.editedAt && ' · edited'}</span>
              {(c.author.id === user.id || post.author.id === user.id) && (
                <Menu label="Comment actions" className="-my-1 ml-auto">
                  {c.author.id === user.id && <MenuItem icon={Pencil} onClick={() => { setEditId(c.id); setDraft(c.body); }}>Edit comment</MenuItem>}
                  <MenuItem icon={Trash2} danger onClick={() => remove(c.id)}>Delete comment</MenuItem>
                </Menu>
              )}
            </div>
            {editId === c.id ? (
              <form onSubmit={save} className="mt-1.5 flex gap-2">
                <input value={draft} onChange={e => setDraft(e.target.value)} className="input py-1.5" maxLength={1000} autoFocus aria-label="Edit comment" />
                <button type="button" onClick={() => setEditId(null)} className="btn-ghost px-2.5 py-1.5" aria-label="Cancel"><X size={15} /></button>
                <button className="btn-primary px-2.5 py-1.5" disabled={!draft.trim()} aria-label="Save"><Check size={15} /></button>
              </form>
            ) : <p className="mt-0.5 whitespace-pre-wrap break-words text-sm"><Rich text={c.body} /></p>}
          </div>
        </div>
      ))}
      <form onSubmit={add} className="flex items-center gap-2.5">
        <Avatar user={user} size={28} />
        <input value={body} onChange={e => setBody(e.target.value)} className="input py-2" placeholder="Write a comment" maxLength={1000} aria-label="Write a comment" />
        <button className="btn-primary px-3 py-2" disabled={busy || !body.trim()} aria-label="Send comment">{busy ? <Spinner /> : <Send size={15} />}</button>
      </form>
    </div>
  );
}

// Write a post with an optional photo. Used on the feed and in the "Create post" dialog.
export function PostComposer({ onPosted, autoFocus = false, placeholder = 'Write a post: an update, a question, a tip...' }) {
  const { user, toast } = useSession();
  const [body, setBody] = useState('');
  const [photo, setPhoto] = useState(null); // { blob, preview }
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.preview); }, [photo]);

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast('Choose an image file', 'error');
    try { const blob = await shrinkImage(file, { maxWidth: 1600 }); setPhoto({ blob, preview: URL.createObjectURL(blob) }); }
    catch (err) { toast(err.message, 'error'); }
  }
  async function submit(e) {
    e.preventDefault();
    if (!body.trim() && !photo) return;
    setBusy(true);
    try {
      let p;
      if (photo) {
        const form = new FormData();
        form.set('body', body);
        form.set('image', photo.blob, 'photo.jpg');
        p = await api('/posts', { method: 'POST', form });
      } else p = await api('/posts', { method: 'POST', body: { body } });
      setBody(''); setPhoto(null);
      toast('Posted', 'success');
      onPosted?.(p);
      if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('skillswap:post', { detail: p }));
    } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  }

  return (
    <form onSubmit={submit}>
      <div className="flex items-start gap-3">
        <Avatar user={user} size={36} />
        <label htmlFor="composer" className="sr-only">Write a post</label>
        <textarea id="composer" value={body} onChange={e => setBody(e.target.value)} rows={3} maxLength={2000} autoFocus={autoFocus}
          placeholder={placeholder} className="w-full resize-none bg-transparent pt-1.5 text-[15px] outline-none placeholder:text-slate-400" />
      </div>
      {photo && (
        <div className="relative ml-12 mt-2 w-fit overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.preview} alt="Selected photo" className="max-h-60 object-contain" />
          <button type="button" onClick={() => setPhoto(null)} className="absolute right-2 top-2 rounded-full bg-slate-950/70 p-1 text-white hover:bg-slate-950" aria-label="Remove photo"><X size={14} /></button>
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
        <input ref={fileRef} type="file" accept="image/*" onChange={pick} className="hidden" />
        <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900"><ImageIcon size={14} /> Photo</button>
        <Link href="/skills" className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900"><Sparkles size={14} /> Share a skill</Link>
        <span className="ml-auto font-mono text-[11px] text-slate-400">{body.length}/2000</span>
        <button className="btn-primary px-4 py-2" disabled={busy || (!body.trim() && !photo)}>{busy && <Spinner />} Post</button>
      </div>
    </form>
  );
}
