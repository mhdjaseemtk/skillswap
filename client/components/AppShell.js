'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Compass, Home, Inbox, LogOut, MessageCircle, Sparkles } from 'lucide-react';
import { useSession } from '@/lib/session';
import { Avatar, PageLoader } from './ui';

const NAV = [
  { href: '/', label: 'Feed', icon: Home },
  { href: '/explore', label: 'Explore', icon: Compass },
  { href: '/skills', label: 'My skills', icon: Sparkles },
  { href: '/requests', label: 'Requests', icon: Inbox, count: 'pending' },
  { href: '/chat', label: 'Chat', icon: MessageCircle, count: 'unread' },
];

export default function AppShell({ children }) {
  const { user, logout, pendingCount, unreadChats } = useSession();
  const path = usePathname();
  const router = useRouter();

  useEffect(() => { if (user === null) router.replace('/login'); }, [user, router]);
  if (!user) return <PageLoader />;

  const counts = { pending: pendingCount, unread: unreadChats };
  const active = href => (href === '/' ? path === '/' : path.startsWith(href));

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl">
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-slate-200 px-4 py-6 md:flex dark:border-slate-800">
        <Link href="/" className="mb-8 flex items-center gap-2 px-2 text-xl font-bold tracking-tight">
          <span className="rounded-xl bg-brand-600 p-1.5 text-white"><Sparkles size={18} /></span> SkillSwap
        </Link>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map(({ href, label, icon: Icon, count }) => (
            <Link key={href} href={href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              active(href) ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-400' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-900'}`}>
              <Icon size={19} /> {label}
              {count && counts[count] > 0 && <span className="ml-auto rounded-full bg-brand-600 px-2 py-0.5 text-xs font-semibold text-white">{counts[count]}</span>}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3 rounded-xl p-2">
          <Link href={`/u/${user.handle}`} className="flex min-w-0 flex-1 items-center gap-3">
            <Avatar user={user} size={36} />
            <span className="min-w-0"><span className="block truncate text-sm font-semibold">{user.name}</span><span className="block truncate text-xs text-slate-500">@{user.handle}</span></span>
          </Link>
          <button onClick={logout} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800" title="Log out" aria-label="Log out"><LogOut size={18} /></button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur md:hidden dark:border-slate-800 dark:bg-slate-950/80">
          <Link href="/" className="flex items-center gap-2 font-bold"><span className="rounded-lg bg-brand-600 p-1 text-white"><Sparkles size={16} /></span> SkillSwap</Link>
          <div className="flex items-center gap-1">
            <Link href={`/u/${user.handle}`} aria-label="My profile"><Avatar user={user} size={32} /></Link>
            <button onClick={logout} className="p-2 text-slate-400" aria-label="Log out"><LogOut size={18} /></button>
          </div>
        </header>
        <main className="flex-1 px-4 pb-28 pt-6 md:px-8 md:pb-10">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden dark:border-slate-800 dark:bg-slate-950/95">
        {NAV.map(({ href, label, icon: Icon, count }) => (
          <Link key={href} href={href} className={`relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium ${active(href) ? 'text-brand-600' : 'text-slate-500'}`}>
            <Icon size={21} /> {label}
            {count && counts[count] > 0 && <span className="absolute right-[22%] top-1.5 h-2 w-2 rounded-full bg-brand-600" />}
          </Link>
        ))}
      </nav>
    </div>
  );
}

