'use client';
import Link from 'next/link';
import { BadgeCheck, GitBranch, Loader2 } from 'lucide-react';

const COLORS = ['bg-violet-500', 'bg-sky-500', 'bg-emerald-500', 'bg-amber-500', 'bg-rose-500', 'bg-indigo-500', 'bg-teal-500', 'bg-fuchsia-500'];
const colorFor = s => COLORS[[...(s ?? '')].reduce((n, c) => n + c.charCodeAt(0), 0) % COLORS.length];

export function Avatar({ user, size = 40 }) {
  const initials = (user?.name || user?.handle || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
  return (
    <span className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${colorFor(user?.handle)}`}
      style={{ width: size, height: size, fontSize: size * 0.38 }} aria-hidden>{initials}</span>
  );
}

export const UserLink = ({ user, className = '' }) => (
  <Link href={`/u/${user.handle}`} className={`font-semibold hover:underline ${className}`}>{user.name}</Link>
);

const LEVEL = {
  beginner: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-950 dark:text-sky-300 dark:ring-sky-900',
  intermediate: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:ring-amber-900',
  expert: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:ring-emerald-900',
};
const STATUS = {
  pending: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:ring-amber-900',
  approved: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:ring-emerald-900',
  declined: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950 dark:text-rose-300 dark:ring-rose-900',
  revoked: 'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
};
export function Badge({ children, tone = 'slate', className = '' }) {
  const cls = LEVEL[tone] ?? STATUS[tone] ?? 'bg-slate-100 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700';
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${cls} ${className}`}>{children}</span>;
}

export function LineageLine({ lineage }) {
  if (!lineage) return null;
  const root = lineage.rootInstructor && lineage.rootInstructor.id !== lineage.instructor.id ? lineage.rootInstructor : null;
  return (
    <p className="flex flex-wrap items-center gap-1.5 text-sm text-brand-700 dark:text-brand-400">
      <GitBranch size={15} />
      Learned from <Link className="font-semibold hover:underline" href={`/u/${lineage.instructor.handle}`}>@{lineage.instructor.handle}</Link>
      {root && <>· originally <Link className="font-semibold hover:underline" href={`/u/${root.handle}`}>@{root.handle}</Link></>}
      {lineage.verified
        ? <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400" title="Backed by an approved request"><BadgeCheck size={15} /> verified</span>
        : <span className="text-slate-400" title="Named by the learner, not backed by an approved request">· unverified</span>}
    </p>
  );
}

export const Spinner = ({ className = '' }) => <Loader2 className={`animate-spin ${className}`} size={18} />;

export function PageLoader() {
  return <div className="flex justify-center py-20 text-slate-400"><Spinner /></div>;
}

export function Empty({ icon: Icon, title, children }) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      {Icon && <span className="mb-3 rounded-2xl bg-brand-50 p-3 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400"><Icon size={24} /></span>}
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">{children}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
