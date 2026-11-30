'use client';
import { GitBranch, Inbox, MessageCircle, Sparkles } from 'lucide-react';
import { Logo } from './AppShell';
import ThemeSwitch from './ThemeSwitch';

const POINTS = [
  { icon: Sparkles, title: 'Skills and materials', text: 'List what you know and share PDFs, videos and audio.' },
  { icon: Inbox, title: 'Access on request', text: 'People ask for your materials. You approve who sees them.' },
  { icon: MessageCircle, title: 'Chat and voice notes', text: 'Talk live. Voice notes are turned into text.' },
  { icon: GitBranch, title: 'Skill lineage', text: 'Every skill you learn credits the person who taught you.' },
];

export default function AuthCard({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.05fr]">
      <div className="hidden flex-col justify-between border-r border-slate-200 bg-slate-50 p-12 lg:flex dark:border-slate-800 dark:bg-slate-900">
        <Logo />
        <div>
          <p className="meta">A skill-sharing network</p>
          <h2 className="mt-3 max-w-md text-4xl font-semibold leading-[1.1] tracking-tight text-balance">Learn from people. Credit them for it.</h2>
          <ul className="mt-10 grid max-w-lg gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-800">
            {POINTS.map(({ icon: Icon, title: t, text }) => (
              <li key={t} className="bg-white p-5 dark:bg-slate-950">
                <Icon size={18} strokeWidth={1.75} className="text-brand-600 dark:text-brand-400" />
                <p className="mt-3 text-sm font-medium">{t}</p>
                <p className="mt-1 text-sm text-slate-500">{text}</p>
              </li>
            ))}
          </ul>
        </div>
        <p className="font-mono text-[11px] text-slate-400">Teacher → learner → learner</p>
      </div>
      <div className="relative flex items-center justify-center px-4 py-12">
        <ThemeSwitch compact className="absolute right-4 top-4" />
        <div className="w-full max-w-sm">
          <div className="mb-10 lg:hidden"><Logo /></div>
          <h1 className="text-[26px] font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-6 text-center text-sm text-slate-500">{footer}</p>
        </div>
      </div>
    </div>
  );
}
