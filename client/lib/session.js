'use client';
// Who is logged in, the live socket, and toasts, shared by every page.
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { API_URL, api, getToken, setToken } from './api';
import { pollSocket } from './poll';

// 'poll' on serverless hosts such as Vercel, where live sockets are not available.
const REALTIME = process.env.NEXT_PUBLIC_REALTIME || 'socket';

const Ctx = createContext(null);
export const useSession = () => useContext(Ctx);

export function SessionProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = loading, null = logged out
  const [socket, setSocket] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [unreadChats, setUnreadChats] = useState(0);
  const tid = useRef(0);

  const toast = useCallback((text, tone = 'info') => {
    const id = ++tid.current;
    setToasts(t => [...t, { id, text, tone }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 4000);
  }, []);

  const refreshCounts = useCallback(async () => {
    if (!getToken()) return;
    try {
      const [{ incoming }, convos] = await Promise.all([api('/requests'), api('/conversations')]);
      setPendingCount(incoming.filter(r => r.status === 'pending').length);
      setUnreadChats(convos.reduce((n, c) => n + c.unread, 0));
    } catch { /* shown elsewhere */ }
  }, []);

  useEffect(() => {
    if (!getToken()) { setUser(null); return; }
    api('/me').then(setUser).catch(() => setUser(null));
  }, []);

  // Heartbeat so others see you as online while a tab is open and visible.
  const signedIn = !!user;
  useEffect(() => {
    if (!signedIn) return undefined;
    const beat = () => { if (!document.hidden) api('/presence', { method: 'POST' }).catch(() => {}); };
    beat();
    const t = setInterval(beat, 60_000);
    document.addEventListener('visibilitychange', beat);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', beat); };
  }, [signedIn]);

  useEffect(() => {
    if (!user) return undefined;
    refreshCounts();
    const s = REALTIME === 'poll' ? pollSocket() : io(API_URL, { auth: { token: getToken() } });
    s.on('request', r => {
      refreshCounts();
      if (r.owner.id === user.id && r.status === 'pending') toast(`@${r.requester.handle} asked for "${r.resource.title}"`);
      if (r.requester.id === user.id && r.status !== 'pending') toast(`Your request for "${r.resource.title}" was ${r.status}`, r.status === 'approved' ? 'success' : 'info');
    });
    s.on('notice', n => toast(n.text, 'success'));
    s.on('message', () => refreshCounts());
    setSocket(s);
    return () => { s.disconnect(); setSocket(null); };
  }, [user, toast, refreshCounts]);

  const login = (token, u) => { setToken(token); setUser(u); };
  const logout = () => { setToken(null); setUser(null); location.href = '/login'; };

  return (
    <Ctx.Provider value={{ user, setUser, socket, toast, login, logout, pendingCount, unreadChats, refreshCounts }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6">
        {toasts.map(t => (
          <div key={t.id} className={`pointer-events-auto max-w-md rounded-lg px-4 py-2.5 text-sm font-medium ring-1 ${
            t.tone === 'error' ? 'bg-rose-600 text-white ring-rose-700'
              : t.tone === 'success' ? 'bg-brand-600 text-white ring-brand-700'
                : 'bg-slate-950 text-white ring-slate-800 dark:bg-white dark:text-slate-950'}`}>{t.text}</div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
