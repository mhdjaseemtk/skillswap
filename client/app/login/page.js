'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import AuthCard from '@/components/AuthCard';
import { Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

export default function LoginPage() {
  const { login } = useSession();
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    const f = new FormData(e.currentTarget);
    try {
      const { token, user } = await api('/auth/login', { method: 'POST', body: { login: f.get('login'), password: f.get('password') } });
      login(token, user);
      router.push('/');
    } catch (err) { setError(err.message); setBusy(false); }
  }

  return (
    <AuthCard title="Welcome back" subtitle="Log in to keep learning and sharing."
      footer={<>New to SkillSwap? <Link href="/register" className="font-medium text-slate-950 underline underline-offset-2 dark:text-white">Create an account</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label" htmlFor="login">Email or username</label><input id="login" name="login" className="input" autoComplete="username" required /></div>
        <div><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" className="input" autoComplete="current-password" required /></div>
        {error && <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-300">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner />} Log in</button>
      </form>
    </AuthCard>
  );
}
