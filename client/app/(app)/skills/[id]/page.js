'use client';
import Link from 'next/link';
import { use, useCallback, useEffect, useState } from 'react';
import { ArrowLeft, BadgeCheck, ChevronRight, GitBranch, Sprout } from 'lucide-react';
import { SkillCard } from '@/components/skills';
import { Avatar, PageLoader } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

function Tree({ nodes }) {
  return (
    <ul className="ml-5 space-y-2 border-l-2 border-brand-100 pl-5 dark:border-brand-500/20">
      {nodes.map(n => (
        <li key={n.id} className="relative">
          <span className="absolute -left-[22px] top-4 h-0.5 w-4 bg-brand-100 dark:bg-brand-500/20" />
          <Link href={`/skills/${n.id}`} className="inline-flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2 hover:border-brand-300 dark:border-slate-800 dark:bg-slate-900">
            <Avatar user={n.owner} size={28} />
            <span className="text-sm"><span className="font-semibold">{n.owner.name}</span> <span className="text-slate-500">· {n.level}</span></span>
            {n.verified && <BadgeCheck size={15} className="text-emerald-500" />}
          </Link>
          {n.learners.length > 0 && <div className="mt-2"><Tree nodes={n.learners} /></div>}
        </li>
      ))}
    </ul>
  );
}

export default function SkillPage({ params }) {
  const { id } = use(params);
  const { user, toast } = useSession();
  const [skill, setSkill] = useState(null);
  const load = useCallback(() => api(`/skills/${id}`).then(setSkill).catch(e => toast(e.message, 'error')), [id, toast]);
  useEffect(() => { load(); }, [load]);
  if (!skill) return <PageLoader />;

  const chain = [...skill.ancestors].reverse();
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <button onClick={() => history.back()} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft size={16} /> Back</button>
      <SkillCard skill={skill} viewerId={user.id} onChange={load} />

      <section className="card p-5">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><GitBranch size={20} className="text-brand-600" /> Lineage</h2>
        <p className="mt-1 text-sm text-slate-500">Who this skill came from, and who learned it from here.</p>

        <div className="mt-5">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Learned through</p>
          {chain.length === 0 ? <p className="text-sm text-slate-500">{skill.owner.name} is the original teacher in this chain.</p> : (
            <div className="flex flex-wrap items-center gap-2">
              {chain.map(a => (
                <span key={a.id} className="inline-flex items-center gap-2">
                  <Link href={`/skills/${a.id}`} className="inline-flex items-center gap-2 rounded-full bg-slate-100 py-1 pl-1 pr-3 text-sm font-medium hover:bg-slate-200 dark:bg-slate-800"><Avatar user={a.owner} size={24} /> {a.owner.name}</Link>
                  <ChevronRight size={16} className="text-slate-400" />
                </span>
              ))}
              <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 py-1 pl-1 pr-3 text-sm font-semibold text-brand-700 dark:bg-brand-500/10 dark:text-brand-400"><Avatar user={skill.owner} size={24} /> {skill.owner.name}</span>
            </div>
          )}
        </div>

        <div className="mt-6">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-400">Learners ({skill.learnerCount})</p>
          {skill.learners.length === 0
            ? <p className="flex items-center gap-2 text-sm text-slate-500"><Sprout size={16} /> No one has learned this from {skill.owner.id === user.id ? 'you' : skill.owner.name} yet.</p>
            : <div className="-ml-5"><Tree nodes={skill.learners} /></div>}
        </div>
      </section>
    </div>
  );
}
