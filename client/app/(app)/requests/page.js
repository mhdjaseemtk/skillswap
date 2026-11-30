'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Check, Inbox, Send, Undo2, X } from 'lucide-react';
import { Avatar, Badge, Empty, PageHeader, PageLoader } from '@/components/ui';
import { api, timeAgo } from '@/lib/api';
import { useSession } from '@/lib/session';

export default function RequestsPage() {
  const { socket, toast, refreshCounts } = useSession();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('incoming');

  const load = useCallback(() => api('/requests').then(setData).catch(e => toast(e.message, 'error')), [toast]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!socket) return undefined;
    socket.on('request', load);
    return () => socket.off('request', load);
  }, [socket, load]);

  async function decide(id, decision) {
    try { await api(`/requests/${id}/decide`, { method: 'POST', body: { decision } }); load(); refreshCounts(); }
    catch (e) { toast(e.message, 'error'); }
  }

  if (!data) return <PageLoader />;
  const list = data[tab];
  const pending = data.incoming.filter(r => r.status === 'pending').length;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Requests" subtitle="Approve who can open your materials, and track what you asked for." />
      <div className="mb-5 inline-flex rounded-lg border border-slate-200 p-1 dark:border-slate-800">
        {[['incoming', `To you${pending ? ` (${pending})` : ''}`], ['outgoing', 'Sent by you']].map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${tab === k ? 'bg-slate-950 text-white dark:bg-white dark:text-slate-950' : 'text-slate-500 hover:text-slate-900'}`}>{label}</button>
        ))}
      </div>
      {list.length === 0 ? (
        <Empty icon={tab === 'incoming' ? Inbox : Send} title={tab === 'incoming' ? 'No requests yet' : 'You have not asked for anything yet'}>
          {tab === 'incoming' ? 'When someone asks for your on-request materials, it shows up here.' : <>Find materials on <Link className="text-brand-600 hover:underline" href="/explore">Explore</Link>.</>}
        </Empty>
      ) : (
        <ul className="space-y-3">
          {list.map(r => {
            const other = tab === 'incoming' ? r.requester : r.owner;
            return (
              <li key={r.id} className="card flex flex-wrap items-start gap-3 p-4">
                <Link href={`/u/${other.handle}`}><Avatar user={other} size={40} /></Link>
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    {tab === 'incoming'
                      ? <><Link className="font-semibold hover:underline" href={`/u/${other.handle}`}>{other.name}</Link> wants to open </>
                      : <>You asked <Link className="font-semibold hover:underline" href={`/u/${other.handle}`}>{other.name}</Link> for </>}
                    <span className="font-semibold">{r.resource.title}</span>
                    {r.skill && <> in <Link href={`/skills/${r.skill.id}`} className="text-brand-600 hover:underline">{r.skill.name}</Link></>}
                  </p>
                  {r.message && <p className="mt-1.5 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">“{r.message}”</p>}
                  <p className="mt-1.5 font-mono text-[11px] text-slate-500">{timeAgo(r.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={r.status}>{r.status}</Badge>
                  {tab === 'incoming' && r.status === 'pending' && <>
                    <button onClick={() => decide(r.id, 'approve')} className="btn-primary px-3 py-1.5"><Check size={15} /> Approve</button>
                    <button onClick={() => decide(r.id, 'decline')} className="btn-ghost px-3 py-1.5"><X size={15} /> Decline</button>
                  </>}
                  {tab === 'incoming' && r.status === 'approved' && <button onClick={() => decide(r.id, 'revoke')} className="btn-danger px-3 py-1.5"><Undo2 size={15} /> Revoke</button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
