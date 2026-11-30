// A stand-in for the Socket.IO client on hosts without live sockets (Vercel).
// Same on/off/emit/disconnect shape, but it asks the API for new events
// every few seconds, so the pages do not need to know the difference.
import { api } from './api';

export function pollSocket({ interval = 3000 } = {}) {
  const handlers = new Map();
  let cursor = null;
  let timer = null;
  let stopped = false;
  let lastTyping = 0;

  async function tick() {
    if (stopped) return;
    try {
      const res = await api(`/events${cursor ? `?after=${cursor}` : ''}`);
      cursor = res.cursor;
      for (const { event, data } of res.events) for (const fn of handlers.get(event) ?? []) fn(data);
    } catch { /* try again next tick */ }
    if (!stopped) timer = setTimeout(tick, document.hidden ? interval * 4 : interval);
  }
  tick();

  return {
    on(event, fn) { if (!handlers.has(event)) handlers.set(event, new Set()); handlers.get(event).add(fn); },
    off(event, fn) { handlers.get(event)?.delete(fn); },
    emit(event, data) {
      if (event !== 'typing' || Date.now() - lastTyping < 2000) return;
      lastTyping = Date.now();
      api('/typing', { method: 'POST', body: data }).catch(() => {});
    },
    disconnect() { stopped = true; clearTimeout(timer); },
  };
}
