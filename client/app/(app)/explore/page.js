'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { MessageCircle, Search, SearchX } from 'lucide-react';
import { SkillCard } from '@/components/skills';
import { Avatar, Empty, PageHeader, PageLoader } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

export default function ExplorePage() {
  const { user, toast } = useSession();
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [cats, setCats] = useState([]);
  const [skills, setSkills] = useState(null);
  const [people, setPeople] = useState([]);

  const load = useCallback(() => {
    const params = new URLSearchParams({ others: '1' });
    if (q) params.set('q', q);
    if (category) params.set('category', category);
    api(`/skills?${params}`).then(setSkills).catch(e => toast(e.message, 'error'));
  }, [q, category, toast]);

  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  useEffect(() => {
    api('/categories').then(setCats);
    api('/users').then(us => setPeople(us.filter(u => u.id !== user.id)));
  }, [user.id]);

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Explore" subtitle="Find people to learn from and request their materials." />
      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <div>
          <div className="relative mb-3">
            <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={q} onChange={e => setQ(e.target.value)} className="input pl-10" placeholder="Search skills or categories" aria-label="Search" />
          </div>
          <div className="mb-5 flex flex-wrap gap-2">
            {[{ id: '', name: 'All' }, ...cats].map(c => (
              <button key={c.id} onClick={() => setCategory(c.id)} className={`rounded-full px-3 py-1 text-sm font-medium transition ${
                category === c.id ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-slate-400 dark:bg-slate-950 dark:text-slate-300 dark:ring-slate-800'}`}>{c.name}</button>
            ))}
          </div>
          {!skills ? <PageLoader /> : skills.length === 0
            ? <Empty icon={SearchX} title="No skills found">Try another search or category.</Empty>
            : <div className="space-y-4">{skills.map(s => <SkillCard key={s.id} skill={s} viewerId={user.id} onChange={load} />)}</div>}
        </div>
        <aside className="card h-fit p-5 lg:sticky lg:top-24">
          <h2 className="meta mb-4">People</h2>
          {people.length === 0 ? <p className="text-sm text-slate-500">No one else yet.</p> : (
            <ul className="space-y-3">
              {people.map(p => (
                <li key={p.id} className="flex items-center gap-3">
                  <Link href={`/u/${p.handle}`}><Avatar user={p} size={36} /></Link>
                  <Link href={`/u/${p.handle}`} className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold hover:underline">{p.name}</span>
                    <span className="block font-mono text-[11px] text-slate-500">{p.skillCount} skill{p.skillCount === 1 ? '' : 's'}</span>
                  </Link>
                  <Link href={`/chat?with=${p.id}`} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-brand-600 dark:hover:bg-slate-800" aria-label={`Message ${p.name}`}><MessageCircle size={18} /></Link>
                </li>
              ))}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}
