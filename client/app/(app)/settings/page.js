'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Camera, Check, Image as ImageIcon, Eye, KeyRound, LogOut, Mail, Palette, Trash2, UserRound } from 'lucide-react';
import ThemeSwitch from '@/components/ThemeSwitch';
import { Avatar, Banner, PageHeader, PageLoader, Spinner } from '@/components/ui';
import { api, setToken } from '@/lib/api';
import { useSession } from '@/lib/session';
import { shrinkImage } from '@/lib/image';

function Section({ icon: Icon, title, subtitle, children, danger = false }) {
  return (
    <section className={`card grid gap-5 p-5 md:grid-cols-[240px_minmax(0,1fr)] md:p-6 ${danger ? 'border-rose-200 dark:border-rose-900' : ''}`}>
      <div>
        <h2 className={`flex items-center gap-2 font-semibold ${danger ? 'text-rose-600 dark:text-rose-400' : ''}`}><Icon size={17} strokeWidth={1.75} /> {title}</h2>
        {subtitle && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export default function SettingsPage() {
  const { setUser, toast, logout } = useSession();
  const [me, setMe] = useState(null);
  useEffect(() => { api('/me').then(setMe).catch(e => toast(e.message, 'error')); }, [toast]);
  if (!me) return <PageLoader />;

  const saved = (u, msg) => { setMe(u); setUser(u); if (msg) toast(msg, 'success'); };

  return (
    <div className="w-full">
      <PageHeader title="Settings" subtitle="Your profile, account and how SkillSwap looks."
        action={<Link href={`/u/${me.handle}`} className="btn-ghost"><UserRound size={16} /> View profile</Link>} />
      <div className="space-y-4">
        <ProfileSection me={me} onSaved={saved} />
        <EmailSection me={me} onSaved={saved} />
        <PasswordSection />
        <PresenceSection me={me} onSaved={saved} />
        <Section icon={Palette} title="Appearance" subtitle="Saved in this browser.">
          <ThemeSwitch className="max-w-sm" />
        </Section>
        <Section icon={LogOut} title="Session" subtitle={`Signed in as @${me.handle}.`}>
          <button onClick={logout} className="btn-ghost"><LogOut size={16} /> Log out</button>
        </Section>
        <DeleteSection me={me} />
      </div>
    </div>
  );
}

function ProfileSection({ me, onSaved }) {
  const { toast } = useSession();
  const fileRef = useRef(null);
  const bannerRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [bannerBusy, setBannerBusy] = useState(false);

  async function pickBanner(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast('Choose an image file', 'error');
    setBannerBusy(true);
    try {
      const form = new FormData();
      form.set('banner', await shrinkImage(file, { maxWidth: 1500, aspect: 4 }), 'banner.jpg');
      onSaved(await api('/me/banner', { method: 'PUT', form }), 'Banner updated');
    } catch (err) { toast(err.message, 'error'); }
    setBannerBusy(false);
  }
  async function removeBanner() {
    setBannerBusy(true);
    try { onSaved(await api('/me/banner', { method: 'DELETE' }), 'Banner removed'); } catch (err) { toast(err.message, 'error'); }
    setBannerBusy(false);
  }

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast('Choose an image file', 'error');
    setPhotoBusy(true);
    try {
      const form = new FormData();
      form.set('avatar', await shrinkImage(file, { maxWidth: 400, aspect: 1, quality: 0.88 }), 'avatar.jpg');
      onSaved(await api('/me/avatar', { method: 'PUT', form }), 'Photo updated');
    } catch (err) { toast(err.message, 'error'); }
    setPhotoBusy(false);
  }
  async function removePhoto() {
    setPhotoBusy(true);
    try { onSaved(await api('/me/avatar', { method: 'DELETE' }), 'Photo removed'); } catch (err) { toast(err.message, 'error'); }
    setPhotoBusy(false);
  }
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try { onSaved(await api('/me', { method: 'PATCH', body }), 'Profile saved'); } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  }

  return (
    <Section icon={UserRound} title="Profile" subtitle="Shown to everyone on SkillSwap.">
      <div className="mb-5">
        <span className="label">Banner</span>
        <div className="relative overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
          <Banner user={me} className="aspect-[4/1]" />
          {bannerBusy && <span className="absolute inset-0 grid place-items-center bg-white/70 dark:bg-slate-950/70"><Spinner /></span>}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <input ref={bannerRef} type="file" accept="image/*" onChange={pickBanner} className="hidden" />
          <button type="button" onClick={() => bannerRef.current?.click()} disabled={bannerBusy} className="btn-ghost"><ImageIcon size={16} /> {me.bannerUrl ? 'Change banner' : 'Upload banner'}</button>
          {me.bannerUrl && <button type="button" onClick={removeBanner} disabled={bannerBusy} className="btn-danger">Remove</button>}
          <span className="self-center text-xs text-slate-500">Wide images work best (4:1).</span>
        </div>
      </div>
      <span className="label">Photo</span>
      <div className="mb-5 flex flex-wrap items-center gap-4">
        <span className="relative">
          <Avatar user={me} size={72} />
          {photoBusy && <span className="absolute inset-0 grid place-items-center rounded-full bg-white/70 dark:bg-slate-950/70"><Spinner /></span>}
        </span>
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} type="file" accept="image/*" onChange={pick} className="hidden" />
          <button type="button" onClick={() => fileRef.current?.click()} disabled={photoBusy} className="btn-ghost"><Camera size={16} /> {me.avatarUrl ? 'Change photo' : 'Upload photo'}</button>
          {me.avatarUrl && <button type="button" onClick={removePhoto} disabled={photoBusy} className="btn-danger">Remove</button>}
        </div>
      </div>
      <form onSubmit={save} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="name">Name</label><input id="name" name="name" defaultValue={me.name} className="input" maxLength={60} required /></div>
          <div><span className="label">Username</span><p className="input cursor-not-allowed bg-slate-50 font-mono text-slate-500 dark:bg-slate-900">@{me.handle}</p></div>
        </div>
        <div><label className="label" htmlFor="bio">Bio</label>
          <textarea id="bio" name="bio" defaultValue={me.bio} rows={3} className="input" maxLength={400} placeholder="What you teach, what you are learning" /></div>
        <div className="flex justify-end"><button className="btn-primary" disabled={busy}>{busy ? <Spinner /> : <Check size={16} />} Save profile</button></div>
      </form>
    </Section>
  );
}

function EmailSection({ me, onSaved }) {
  const { toast } = useSession();
  const [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault();
    setBusy(true);
    const { email } = Object.fromEntries(new FormData(e.currentTarget));
    try { onSaved(await api('/me', { method: 'PATCH', body: { email } }), 'Email updated'); } catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  }
  return (
    <Section icon={Mail} title="Email" subtitle="Used to log in. Not shown on your profile.">
      <form onSubmit={save} className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="email" className="sr-only">Email</label>
        <input id="email" name="email" type="email" defaultValue={me.email} className="input" required />
        <button className="btn-primary shrink-0" disabled={busy}>{busy && <Spinner />} Update email</button>
      </form>
    </Section>
  );
}

function PasswordSection() {
  const { toast } = useSession();
  const [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const { current, next, confirm: again } = Object.fromEntries(new FormData(form));
    if (next !== again) return toast('The new passwords do not match', 'error');
    setBusy(true);
    try { await api('/me/password', { method: 'POST', body: { current, next } }); form.reset(); toast('Password changed', 'success'); }
    catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  }
  return (
    <Section icon={KeyRound} title="Password" subtitle="At least 8 characters.">
      <form onSubmit={save} className="space-y-4">
        <div><label className="label" htmlFor="current">Current password</label><input id="current" name="current" type="password" autoComplete="current-password" className="input sm:max-w-sm" required /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="next">New password</label><input id="next" name="next" type="password" autoComplete="new-password" minLength={8} className="input" required /></div>
          <div><label className="label" htmlFor="confirm">Repeat new password</label><input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} className="input" required /></div>
        </div>
        <div className="flex justify-end"><button className="btn-primary" disabled={busy}>{busy && <Spinner />} Change password</button></div>
      </form>
    </Section>
  );
}

function DeleteSection({ me }) {
  const { toast } = useSession();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  async function remove(e) {
    e.preventDefault();
    const { password } = Object.fromEntries(new FormData(e.currentTarget));
    if (!confirm(`Delete @${me.handle} and everything you shared? This cannot be undone.`)) return;
    setBusy(true);
    try { await api('/me', { method: 'DELETE', body: { password } }); setToken(null); location.href = '/register'; }
    catch (err) { toast(err.message, 'error'); setBusy(false); }
  }
  return (
    <Section icon={Trash2} title="Delete account" danger
      subtitle="Removes your profile, skills, materials, posts, comments and messages. People you taught keep their place in the lineage.">
      {open ? (
        <form onSubmit={remove} className="flex flex-col gap-3 sm:flex-row">
          <label htmlFor="del-password" className="sr-only">Password</label>
          <input id="del-password" name="password" type="password" autoComplete="current-password" className="input" placeholder="Enter your password to confirm" required autoFocus />
          <button type="button" onClick={() => setOpen(false)} className="btn-ghost shrink-0">Cancel</button>
          <button className="btn shrink-0 bg-rose-600 text-white hover:bg-rose-700" disabled={busy}>{busy && <Spinner />} Delete forever</button>
        </form>
      ) : <button onClick={() => setOpen(true)} className="btn-danger"><Trash2 size={16} /> Delete my account</button>}
    </Section>
  );
}

function PresenceSection({ me, onSaved }) {
  const { toast } = useSession();
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    try { onSaved(await api('/me', { method: 'PATCH', body: { showPresence: !me.showPresence } }), me.showPresence ? 'Your status is hidden' : 'Your status is visible'); }
    catch (err) { toast(err.message, 'error'); }
    setBusy(false);
  }
  return (
    <Section icon={Eye} title="Online status" subtitle="A green dot when you are active, and when you were last seen.">
      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-slate-200 px-4 py-3 dark:border-slate-800">
        <span>
          <span className="block text-sm font-medium">Show when I'm online</span>
          <span className="block text-sm text-slate-500">{me.showPresence ? 'Others can see that you are online or when you were last active.' : 'Others see no status for you.'}</span>
        </span>
        <button type="button" role="switch" aria-checked={me.showPresence} onClick={toggle} disabled={busy}
          className={`relative h-6 w-11 shrink-0 rounded-full transition ${me.showPresence ? 'bg-slate-950 dark:bg-white' : 'bg-slate-300 dark:bg-slate-700'}`}>
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all dark:bg-slate-950 ${me.showPresence ? 'left-[22px]' : 'left-0.5'}`} />
        </button>
      </label>
    </Section>
  );
}
