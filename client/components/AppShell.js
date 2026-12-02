'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { ArrowLeftRight, Bell, Compass, Home, Inbox, LogOut, MessageCircle, Plus, Search, Settings, Sparkles, UserRound } from 'lucide-react';
import { useSession } from '@/lib/session';
import { Avatar, Menu, MenuDivider, MenuItem, PageLoader } from './ui';
import ThemeSwitch from './ThemeSwitch';

const NAV = [
  { href: '/', label: 'Feed', icon: Home },
  { href: '/explore', label: 'Explore', icon: Compass },
  { href: '/skills', label: 'My skills', icon: Sparkles },
  { href: '/requests', label: 'Requests', icon: Inbox, count: 'pending' },
  { href: '/chat', label: 'Chat', icon: MessageCircle, count: 'unread' },
];

export function Logo({ className = '' }) {
  return (
    <Link href="/" className={`flex shrink-0 items-center gap-2.5 text-[17px] font-semibold tracking-tight ${className}`}>
      <span className="grid h-7 w-7 place-items-center rounded-lg bg-slate-950 text-white dark:bg-white dark:text-slate-950"><ArrowLeftRight size={15} strokeWidth={2.25} /></span>
      SkillSwap
    </Link>
  );
}

export default function AppShell({ children }) {
  const { user, logout, pendingCount, unreadChats } = useSession();
  const path = usePathname();
  const router = useRouter();

  useEffect(() => { if (user === null) router.replace('/login'); }, [user, router]);
  if (!user) return <PageLoader />;

  const counts = { pending: pendingCount, unread: unreadChats };
  const active = href => (href === '/' ? path === '/' : path.startsWith(href));

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <div className="flex h-16 w-full items-center gap-6 px-4 md:px-6">
          <Logo className="md:w-56" />
          <Link href="/explore" className="hidden h-10 max-w-md flex-1 items-center gap-2.5 rounded-lg bg-slate-100 px-3.5 text-sm text-slate-500 transition hover:bg-slate-200/70 sm:flex dark:bg-slate-900 dark:hover:bg-slate-800">
            <Search size={16} /> Search skills, people or materials
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <Link href="/skills" className="btn-primary hidden h-10 px-3.5 sm:inline-flex"><Plus size={16} /> Share a skill</Link>
            <Link href="/requests" className="relative grid h-10 w-10 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900" aria-label="Requests">
              <Bell size={18} />
              {pendingCount > 0 && <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-brand-600 ring-2 ring-white dark:ring-slate-950" />}
            </Link>
            <Menu label="Account menu" trigger={<Avatar user={user} size={34} />} className="ml-1" panelClassName="w-72 max-w-[calc(100vw-2rem)]">
              <Link href={`/u/${user.handle}`} data-close className="flex items-center gap-3 rounded-lg px-3 py-2.5 hover:bg-slate-100 dark:hover:bg-slate-900">
                <Avatar user={user} size={36} />
                <span className="min-w-0"><span className="block truncate text-sm font-medium">{user.name}</span><span className="block truncate font-mono text-[11px] text-slate-500">@{user.handle}</span></span>
              </Link>
              <MenuDivider />
              <MenuItem icon={UserRound} href={`/u/${user.handle}`}>View profile</MenuItem>
              <MenuItem icon={Settings} href="/settings">Settings</MenuItem>
              <MenuDivider />
              <p className="meta px-3 pb-1.5 pt-1">Appearance</p>
              <ThemeSwitch className="mx-1 mb-1" />
              <MenuDivider />
              <MenuItem icon={LogOut} onClick={logout}>Log out</MenuItem>
            </Menu>
          </div>
        </div>
      </header>

      <div className="flex w-full gap-6 px-4 md:px-6">
        <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-56 shrink-0 flex-col py-6 md:flex">
          <p className="meta mb-3 px-3">Menu</p>
          <nav className="flex flex-col gap-0.5">
            {NAV.map(({ href, label, icon: Icon, count }) => (
              <Link key={href} href={href} className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition ${
                active(href) ? 'bg-slate-100 font-medium text-slate-950 dark:bg-slate-900 dark:text-white' : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}>
                <Icon size={17} strokeWidth={active(href) ? 2.25 : 1.75} /> {label}
                {count && counts[count] > 0 && <span className="ml-auto font-mono text-xs font-medium text-brand-600 dark:text-brand-400">{counts[count]}</span>}
              </Link>
            ))}
          </nav>
          <div className="mt-auto border-t border-slate-200 pt-4 dark:border-slate-800">
            <p className="meta mb-2 px-1">Appearance</p>
            <ThemeSwitch className="mb-4" />
            <div className="flex items-center gap-3 px-1">
              <Link href={`/u/${user.handle}`} className="flex min-w-0 flex-1 items-center gap-2.5">
                <Avatar user={user} size={32} />
                <span className="min-w-0"><span className="block truncate text-sm font-medium">{user.name}</span><span className="block truncate font-mono text-[11px] text-slate-500">@{user.handle}</span></span>
              </Link>
              <Link href="/settings" className={`rounded-lg p-2 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-900 dark:hover:text-white ${active('/settings') ? 'text-slate-900 dark:text-white' : 'text-slate-400'}`} title="Settings" aria-label="Settings"><Settings size={16} /></Link>
              <button onClick={logout} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-900 dark:hover:text-white" title="Log out" aria-label="Log out"><LogOut size={16} /></button>
            </div>
          </div>
        </aside>
        <main className="min-w-0 flex-1 pb-28 pt-6 md:pb-12 md:pt-8">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden dark:border-slate-800 dark:bg-slate-950/95">
        {NAV.map(({ href, label, icon: Icon, count }) => (
          <Link key={href} href={href} className={`relative flex flex-col items-center gap-1 py-2.5 text-[11px] ${active(href) ? 'font-medium text-slate-950 dark:text-white' : 'text-slate-500'}`}>
            {active(href) && <span className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-slate-950 dark:bg-white" />}
            <Icon size={20} strokeWidth={active(href) ? 2.25 : 1.75} /> {label}
            {count && counts[count] > 0 && <span className="absolute right-[24%] top-2 h-2 w-2 rounded-full bg-brand-600" />}
          </Link>
        ))}
      </nav>
    </div>
  );
}
