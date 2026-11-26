'use client';
import Link from 'next/link';
import { GitBranch, Inbox, MessageCircle, Sparkles } from 'lucide-react';

const POINTS = [
  { icon: Sparkles, text: 'List your skills and share PDFs, videos and audio' },
  { icon: Inbox, text: 'Request access to materials, owners approve' },
  { icon: MessageCircle, text: 'Chat live, with voice notes turned into text' },
  { icon: GitBranch, text: 'Every skill you learn credits your teacher' },
];

export default function AuthCard({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-gradient-to-br from-brand-600 via-brand-700 to-indigo-900 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <Link href="/" className="flex items-center gap-2 text-xl font-bold"><span className="rounded-xl bg-white/15 p-1.5"><Sparkles size={18} /></span> SkillSwap</Link>
        <div>
          <h2 className="max-w-md text-4xl font-bold leading-tight tracking-tight">Learn from people. Credit them for it.</h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-brand-100"><span className="rounded-lg bg-white/10 p-2"><Icon size={18} /></span>{text}</li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-brand-200">A skill-sharing network</p>
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/10 blur-3xl" />
      </div>
      <div className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><span className="flex items-center gap-2 text-xl font-bold"><span className="rounded-xl bg-brand-600 p-1.5 text-white"><Sparkles size={18} /></span> SkillSwap</span></div>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-6 text-center text-sm text-slate-500">{footer}</p>
        </div>
      </div>
    </div>
  );
}
