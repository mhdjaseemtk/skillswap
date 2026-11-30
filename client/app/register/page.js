'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import AuthCard from '@/components/AuthCard';
import { Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';

export default function RegisterPage() {
  const { login } = useSession();
  const router = useRouter();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const { token, user } = await api('/auth/register', { method: 'POST', body });
      login(token, user);
      router.push('/skills');
    } catch (err) { setError(err.message); setBusy(false); }
  }

  return (
    <AuthCard title="Create your account" subtitle="It takes less than a minute."
      footer={<>Already have an account? <Link href="/login" className="font-medium text-slate-950 underline underline-offset-2 dark:text-white">Log in</Link></>}>
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label" htmlFor="name">Full name</label><input id="name" name="name" className="input" autoComplete="name" required /></div>
        <div><label className="label" htmlFor="handle">Username</label><input id="handle" name="handle" className="input" pattern="[a-z0-9_]{3,30}" title="3 to 30 lowercase letters, numbers or _" autoComplete="username" required /></div>
        <div><label className="label" htmlFor="email">Email</label><input id="email" name="email" type="email" className="input" autoComplete="email" required /></div>
        <div><label className="label" htmlFor="password">Password</label><input id="password" name="password" type="password" minLength={8} className="input" autoComplete="new-password" required /><p className="mt-1 text-xs text-slate-500">At least 8 characters</p></div>
        {error && <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950 dark:text-rose-300">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy && <Spinner />} Create account</button>
      </form>
    </AuthCard>
  );
}
