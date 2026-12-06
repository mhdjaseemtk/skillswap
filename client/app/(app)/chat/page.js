'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Mic, MessageCircle, MoreVertical, Play, Send, Square, Trash2 } from 'lucide-react';
import { Avatar, Empty, Menu, MenuItem, PageLoader, PresenceText, Spinner } from '@/components/ui';
import { usePresence } from '@/lib/presence';
import { api, fileUrl, timeAgo } from '@/lib/api';
import { useSession } from '@/lib/session';

export default function ChatPage() {
  return <Suspense fallback={<PageLoader />}><Chat /></Suspense>;
}

function Chat() {
  const { user, socket, toast, refreshCounts } = useSession();
  const router = useRouter();
  const withId = useSearchParams().get('with');
  const [convos, setConvos] = useState(null);
  const [people, setPeople] = useState([]);

  const loadConvos = useCallback(() => api('/conversations').then(setConvos).catch(e => toast(e.message, 'error')), [toast]);
  useEffect(() => { loadConvos(); api('/users').then(us => setPeople(us.filter(u => u.id !== user.id))); }, [loadConvos, user.id]);
  useEffect(() => {
    if (!socket) return undefined;
    socket.on('message', loadConvos);
    socket.on('message-removed', loadConvos);
    return () => { socket.off('message', loadConvos); socket.off('message-removed', loadConvos); };
  }, [socket, loadConvos]);

  const live = usePresence([...(convos ?? []).map(c => c.user.id), ...people.map(p => p.id)]);
  if (!convos) return <PageLoader />;
  const other = live(people.find(p => p.id === withId) ?? convos.find(c => c.user.id === withId)?.user);
  const listed = [...convos.map(c => ({ ...live(c.user), last: c.last, unread: c.unread })),
    ...people.filter(p => !convos.some(c => c.user.id === p.id)).map(live)];

  return (
    <div className="grid h-[calc(100vh-11rem)] w-full gap-4 md:h-[calc(100vh-8.5rem)] md:grid-cols-[280px_1fr]">
      <aside className={`card flex min-h-0 flex-col ${withId ? 'hidden md:flex' : 'flex'}`}>
        <h1 className="border-b border-slate-100 px-4 py-3 text-base font-semibold dark:border-slate-800">Chats</h1>
        <ul className="min-h-0 flex-1 overflow-y-auto p-2">
          {listed.map(p => (
            <li key={p.id}>
              <button onClick={() => router.push(`/chat?with=${p.id}`)} className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition ${
                p.id === withId ? 'bg-slate-100 dark:bg-slate-900' : 'hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                <Avatar user={p} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2"><span className="truncate text-sm font-semibold">{p.name}</span>
                    {p.last && <span className="shrink-0 text-[11px] text-slate-400">{timeAgo(p.last.createdAt)}</span>}</span>
                  <span className="block truncate text-xs text-slate-500">{p.last ? (p.last.hasAudio ? 'Voice note' : p.last.body) : `@${p.handle}`}</span>
                </span>
                {p.unread > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-xs font-semibold text-white">{p.unread}</span>}
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <section className={`card min-h-0 flex-col ${withId ? 'flex' : 'hidden md:flex'}`}>
        {other ? <Conversation key={other.id} other={other} onSent={() => { loadConvos(); refreshCounts(); }} />
          : <div className="m-auto p-6"><Empty icon={MessageCircle} title="Pick someone to chat with">Messages arrive live. Hold a conversation by text or voice note.</Empty></div>}
      </section>
    </div>
  );
}

const SR = typeof window !== 'undefined' ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;

function Conversation({ other, onSent }) {
  const { user, socket, toast } = useSession();
  const [msgs, setMsgs] = useState(null);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [rec, setRec] = useState(null); // { recorder, recognizer, chunks, started }
  const [live, setLive] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const [sending, setSending] = useState(false);
  const bottom = useRef(null);
  const spoken = useRef('');

  useEffect(() => { api(`/messages/${other.id}`).then(m => { setMsgs(m); onSent(); }).catch(e => toast(e.message, 'error')); }, [other.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!socket) return undefined;
    const onMsg = m => {
      if (m.from === other.id || m.to === other.id) setMsgs(ms => (ms && !ms.some(x => x.id === m.id) ? [...ms, m] : ms));
      if (m.from === other.id) {
        setTyping(false);
        api(`/messages/${other.id}`).then(() => onSent()).catch(() => {}); // marks it read
      }
    };
    let t;
    const onTyping = ({ from }) => { if (from === other.id) { setTyping(true); clearTimeout(t); t = setTimeout(() => setTyping(false), 3000); } };
    const onRemoved = ({ id }) => setMsgs(ms => ms?.filter(x => x.id !== id));
    socket.on('message', onMsg); socket.on('typing', onTyping); socket.on('message-removed', onRemoved);
    return () => { socket.off('message', onMsg); socket.off('typing', onTyping); socket.off('message-removed', onRemoved); clearTimeout(t); };
  }, [socket, other.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, typing]);
  useEffect(() => {
    if (!rec) return undefined;
    const i = setInterval(() => setElapsed(Math.floor((Date.now() - rec.started) / 1000)), 250);
    return () => clearInterval(i);
  }, [rec]);

  async function sendText(e) {
    e.preventDefault();
    if (!text.trim()) return;
    const body = text; setText('');
    try { await api(`/messages/${other.id}`, { method: 'POST', body: { body } }); onSent(); } catch (err) { toast(err.message, 'error'); setText(body); }
  }

  async function startRecording() {
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { return toast('Allow microphone access to send voice notes', 'error'); }
    const chunks = [];
    const recorder = new MediaRecorder(stream);
    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = async () => {
      stream.getTracks().forEach(t => t.stop());
      setSending(true);
      await new Promise(r => setTimeout(r, 400)); // let the last words arrive
      const type = (recorder.mimeType || 'audio/webm').split(';')[0];
      const form = new FormData();
      form.append('audio', new Blob(chunks, { type }), `voice.${type.split('/')[1] || 'webm'}`);
      form.append('transcript', spoken.current.trim());
      try { await api(`/messages/${other.id}`, { method: 'POST', form }); onSent(); } catch (err) { toast(err.message, 'error'); }
      setSending(false); setLive('');
    };
    let recognizer = null;
    spoken.current = '';
    if (SR) {
      recognizer = new SR();
      recognizer.continuous = true; recognizer.interimResults = true; recognizer.lang = navigator.language || 'en-US';
      recognizer.onresult = e => {
        let done = '', interim = '';
        for (const r of e.results) { if (r.isFinal) done += `${r[0].transcript} `; else interim += r[0].transcript; }
        spoken.current = done + interim; setLive(spoken.current);
      };
      try { recognizer.start(); } catch { recognizer = null; }
    }
    recorder.start();
    setElapsed(0);
    setRec({ recorder, recognizer, started: Date.now() });
  }
  function stopRecording() { rec.recognizer?.stop(); rec.recorder.stop(); setRec(null); }

  return (
    <>
      <header className="flex items-center gap-3 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
        <Link href="/chat" className="text-slate-500 md:hidden" aria-label="Back to chats"><ArrowLeft size={20} /></Link>
        <Avatar user={other} size={36} />
        <Link href={`/u/${other.handle}`} className="min-w-0"><span className="block truncate font-semibold hover:underline">{other.name}</span>
          <span className="block text-xs text-slate-500">{typing ? <span className="text-brand-600">typing...</span> : <>@{other.handle}<PresenceText user={other} className="ml-2" /></>}</span></Link>
      </header>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-slate-50 p-4 dark:bg-slate-900/40">
        {!msgs ? <PageLoader /> : msgs.length === 0 ? <p className="py-10 text-center text-sm text-slate-500">Say hello to {other.name}.</p>
          : msgs.map(m => <Bubble key={m.id} m={m} mine={m.from === user.id}
            onDeleted={() => { setMsgs(ms => ms.filter(x => x.id !== m.id)); onSent(); }} />)}
        {typing && <div className="w-16 rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900"><span className="flex gap-1">{[0, 1, 2].map(i => <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: `${i * 0.15}s` }} />)}</span></div>}
        <div ref={bottom} />
      </div>
      {rec ? (
        <div className="border-t border-slate-100 p-3 dark:border-slate-800">
          <div className="flex items-center gap-3 rounded-xl bg-rose-50 px-4 py-3 dark:bg-rose-950/40">
            <span className="relative flex h-3 w-3"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" /><span className="relative inline-flex h-3 w-3 rounded-full bg-rose-500" /></span>
            <span className="font-mono text-sm text-rose-700 dark:text-rose-300">{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}</span>
            <span className="min-w-0 flex-1 truncate text-sm italic text-slate-600 dark:text-slate-300">{live || (SR ? 'Listening... your words appear here' : 'Recording (this browser cannot turn speech into text)')}</span>
            <button onClick={stopRecording} className="btn bg-rose-600 px-3 py-1.5 text-white hover:bg-rose-700"><Square size={14} /> Send</button>
          </div>
        </div>
      ) : (
        <form onSubmit={sendText} className="flex items-center gap-2 border-t border-slate-100 p-3 dark:border-slate-800">
          <input value={text} onChange={e => { setText(e.target.value); socket?.emit('typing', { to: other.id }); }} className="input rounded-full" placeholder="Write a message" aria-label="Message" maxLength={4000} />
          {text.trim()
            ? <button className="rounded-full bg-slate-950 p-2.5 text-white hover:bg-slate-700 dark:bg-white dark:text-slate-950" aria-label="Send"><Send size={18} /></button>
            : <button type="button" onClick={startRecording} disabled={sending} className="rounded-full bg-brand-600 p-2.5 text-white hover:bg-brand-700 disabled:opacity-50" aria-label="Record a voice note" title="Record a voice note">{sending ? <Spinner /> : <Mic size={18} />}</button>}
        </form>
      )}
    </>
  );
}

function Bubble({ m, mine, onDeleted }) {
  const { toast } = useSession();
  const [src, setSrc] = useState(null);
  async function loadAudio() {
    try { const { url } = await api(`/messages/${m.id}/audio-link`); setSrc(fileUrl(url)); } catch (e) { toast(e.message, 'error'); }
  }
  async function remove() {
    if (!confirm(m.hasAudio ? 'Delete this voice message for everyone?' : 'Delete this message for everyone?')) return;
    try { await api(`/messages/${m.id}`, { method: 'DELETE' }); onDeleted(); toast(m.hasAudio ? 'Voice message deleted' : 'Message deleted'); }
    catch (e) { toast(e.message, 'error'); }
  }
  return (
    <div className={`group flex items-center gap-1 ${mine ? 'justify-end' : 'justify-start'}`}>
      {mine && (
        <Menu label="Message actions" align="right" panelClassName="min-w-44"
          trigger={<span className="grid h-7 w-7 place-items-center rounded-full text-slate-400 opacity-100 transition hover:bg-slate-200 hover:text-slate-700 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 dark:hover:bg-slate-800 dark:hover:text-slate-200"><MoreVertical size={16} /></span>}>
          <MenuItem icon={Trash2} danger onClick={remove}>{m.hasAudio ? 'Delete voice message' : 'Delete message'}</MenuItem>
        </Menu>
      )}
      <div className={`max-w-[78%] rounded-xl px-3.5 py-2 ${mine ? 'rounded-br-sm bg-slate-950 text-white dark:bg-white dark:text-slate-950' : 'rounded-bl-sm border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'}`}>
        {m.hasAudio ? (
          <div className="space-y-1.5 py-0.5">
            {src ? <audio src={src} controls autoPlay className="h-9 w-56 max-w-full" />
              : <button onClick={loadAudio} className={`flex items-center gap-2 text-sm font-medium ${mine ? '' : 'text-brand-600'}`}><span className={`rounded-full p-1.5 ${mine ? 'bg-white/20 dark:bg-slate-950/10' : 'bg-brand-50 dark:bg-brand-500/10'}`}><Play size={14} /></span> Voice note</button>}
            <p className={`text-sm italic ${mine ? 'opacity-75' : 'text-slate-600 dark:text-slate-300'}`}>{m.transcript ? `“${m.transcript}”` : 'No transcript available'}</p>
          </div>
        ) : <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{m.body}</p>}
        <p className={`mt-0.5 text-right text-[10px] ${mine ? 'opacity-60' : 'text-slate-400'}`}>{timeAgo(m.createdAt)}</p>
      </div>
    </div>
  );
}
