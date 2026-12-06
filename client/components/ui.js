'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { BadgeCheck, GitBranch, Loader2, MoreHorizontal } from 'lucide-react';
import { fileUrl, timeAgo } from '@/lib/api';

// Muted, low-saturation avatar tones keep the page calm.
const hueFor = s => [...(s ?? '')].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) % 360;

// Shows the photo or initials, plus a green dot when the person is online.
export function Avatar({ user, size = 40, status = true }) {
  let face;
  if (user?.avatarUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    face = <img src={fileUrl(user.avatarUrl)} alt="" width={size} height={size} className="shrink-0 rounded-full bg-slate-100 object-cover dark:bg-slate-800" style={{ width: size, height: size }} />;
  } else {
    const initials = (user?.name || user?.handle || '?').split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
    face = (
      <span className="inline-flex shrink-0 items-center justify-center rounded-full font-medium text-white"
        style={{ width: size, height: size, fontSize: size * 0.36, background: `hsl(${hueFor(user?.handle)} 14% 38%)` }} aria-hidden>{initials}</span>
    );
  }
  if (!status || !user?.online) return face;
  const dot = Math.max(8, Math.round(size * 0.28));
  return (
    <span className="relative inline-flex shrink-0">
      {face}
      <span className="absolute bottom-0 right-0 rounded-full bg-brand-500 ring-2 ring-white dark:ring-slate-950" style={{ width: dot, height: dot }} title="Online" />
      <span className="sr-only">Online</span>
    </span>
  );
}

// Profile cover image, or the quiet dot pattern when there is none.
export function Banner({ user, className = '' }) {
  if (user?.bannerUrl) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={fileUrl(user.bannerUrl)} alt="" className={`block w-full bg-slate-100 object-cover dark:bg-slate-800 ${className}`} />;
  }
  return <div className={`w-full bg-slate-50 bg-[radial-gradient(var(--color-slate-300)_1px,transparent_1px)] [background-size:14px_14px] dark:bg-slate-900 dark:bg-[radial-gradient(var(--color-slate-700)_1px,transparent_1px)] ${className}`} />;
}

// "Online" in green, or "Last seen 5m ago". Nothing when the person hides it.
export function PresenceText({ user, className = '' }) {
  if (!user || user.online == null) return null;
  if (user.online) return <span className={`inline-flex items-center gap-1.5 text-brand-600 dark:text-brand-400 ${className}`}><span className="h-1.5 w-1.5 rounded-full bg-brand-500" /> Online</span>;
  if (!user.lastSeenAt) return <span className={`text-slate-500 ${className}`}>Offline</span>;
  return <span className={`text-slate-500 ${className}`}>Last seen {timeAgo(user.lastSeenAt)}</span>;
}

export const UserLink = ({ user, className = '' }) => (
  <Link href={`/u/${user.handle}`} className={`font-medium hover:underline ${className}`}>{user.name}</Link>
);

const TONES = {
  beginner: 'text-slate-600 border-slate-200 dark:text-slate-300 dark:border-slate-700',
  intermediate: 'text-slate-800 border-slate-300 dark:text-slate-200 dark:border-slate-600',
  expert: 'text-brand-700 border-brand-200 bg-brand-50 dark:text-brand-300 dark:border-brand-700 dark:bg-brand-500/10',
  pending: 'text-amber-700 border-amber-200 bg-amber-50 dark:text-amber-300 dark:border-amber-900 dark:bg-amber-950',
  approved: 'text-brand-700 border-brand-200 bg-brand-50 dark:text-brand-300 dark:border-brand-700 dark:bg-brand-500/10',
  declined: 'text-rose-700 border-rose-200 bg-rose-50 dark:text-rose-300 dark:border-rose-900 dark:bg-rose-950',
  revoked: 'text-slate-500 border-slate-200 dark:border-slate-700',
};
export function Badge({ children, tone = 'slate', className = '' }) {
  const cls = TONES[tone] ?? 'text-slate-600 border-slate-200 dark:text-slate-300 dark:border-slate-700';
  return <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium capitalize ${cls} ${className}`}>{children}</span>;
}

export function LineageLine({ lineage }) {
  if (!lineage) return null;
  if (!lineage.instructor) {
    return <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-500 dark:bg-slate-900"><span className="meta mr-2 inline-flex items-center gap-1.5"><GitBranch size={13} /> Lineage</span>Learned from a former member</p>;
  }
  const root = lineage.rootInstructor && lineage.rootInstructor.id !== lineage.instructor.id ? lineage.rootInstructor : null;
  return (
    <p className="flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700 dark:bg-slate-900 dark:text-slate-300">
      <span className="meta mr-1 inline-flex items-center gap-1.5"><GitBranch size={13} /> Lineage</span>
      Learned from <Link className="font-medium text-slate-950 hover:underline dark:text-white" href={`/u/${lineage.instructor.handle}`}>@{lineage.instructor.handle}</Link>
      {root && <>· originally <Link className="font-medium text-slate-950 hover:underline dark:text-white" href={`/u/${root.handle}`}>@{root.handle}</Link></>}
      {lineage.verified
        ? <span className="inline-flex items-center gap-0.5 text-brand-600 dark:text-brand-400" title="Backed by an approved request"><BadgeCheck size={15} /> verified</span>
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
    <div className="flex flex-col items-center rounded-xl border border-dashed border-slate-300 px-6 py-12 text-center dark:border-slate-700">
      {Icon && <span className="mb-3 rounded-lg border border-slate-200 p-2.5 text-slate-500 dark:border-slate-800"><Icon size={20} strokeWidth={1.75} /></span>}
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 max-w-sm text-sm text-slate-500 dark:text-slate-400">{children}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-5 dark:border-slate-800">
      <div>
        <h1 className="text-[26px] font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

// Small dropdown: a trigger button plus a list of actions. Closes on outside click or Escape.
export function Menu({ label = 'More actions', trigger, children, align = 'right', className = '', panelClassName = 'min-w-48' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = e => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = e => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  return (
    <div ref={ref} className={`relative ${className}`}>
      <button type="button" onClick={() => setOpen(o => !o)} aria-label={label} aria-haspopup="menu" aria-expanded={open}
        className={trigger ? 'rounded-full' : 'grid h-8 w-8 place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-900 dark:hover:text-white'}>
        {trigger ?? <MoreHorizontal size={18} />}
      </button>
      {open && (
        <div role="menu" onClick={e => { if (e.target.closest('[data-close]')) setOpen(false); }}
          className={`absolute top-full z-40 mt-1.5 ${panelClassName} rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-950 ${align === 'right' ? 'right-0' : 'left-0'}`}>
          {children}
        </div>
      )}
    </div>
  );
}

const ITEM = 'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition hover:bg-slate-100 dark:hover:bg-slate-900';
export function MenuItem({ icon: Icon, children, onClick, href, danger = false }) {
  const cls = `${ITEM} ${danger ? 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950' : 'text-slate-700 dark:text-slate-200'}`;
  const inner = <>{Icon && <Icon size={16} strokeWidth={1.75} />}{children}</>;
  return href
    ? <Link role="menuitem" data-close href={href} className={cls}>{inner}</Link>
    : <button role="menuitem" data-close type="button" onClick={onClick} className={cls}>{inner}</button>;
}
export const MenuDivider = () => <div className="my-1 h-px bg-slate-200 dark:bg-slate-800" />;
