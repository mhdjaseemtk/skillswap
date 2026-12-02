'use client';
// Keeps online / last seen fresh for a set of users by asking the API every 30 seconds.
import { useEffect, useState } from 'react';
import { api } from './api';

export function usePresence(ids) {
  const key = [...new Set(ids.filter(Boolean))].sort().join(',');
  const [map, setMap] = useState({});
  useEffect(() => {
    if (!key) return undefined;
    let stop = false;
    const load = () => api(`/presence?ids=${key}`).then(m => { if (!stop) setMap(m); }).catch(() => {});
    load();
    const t = setInterval(load, 30_000);
    return () => { stop = true; clearInterval(t); };
  }, [key]);
  // Merge the fresh status into a user object.
  return u => (u && map[u.id] ? { ...u, ...map[u.id] } : u);
}
