'use client';
import { useEffect, useState } from 'react';

interface Member { id: string; name: string; email: string; role: string; status: string; twoFactorEnabled: boolean; lastLoginAt?: string; createdAt: string; }

export default function AdminMembers() {
  const [members, setMembers] = useState<Member[]>([]);
  const [csrfToken, setCsrfToken] = useState('');
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    fetch('/api/auth/csrf').then(r => r.json()).then(d => setCsrfToken(d.csrfToken));
    load();
  }, []);

  function load() {
    setLoading(true);
    fetch('/api/admin/members').then(r => r.json()).then(d => setMembers(d.members || [])).finally(() => setLoading(false));
  }

  async function action(id: string, act: string, extra?: Record<string, unknown>) {
    setMsg('');
    const r = await fetch(`/api/admin/members/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
      body: JSON.stringify({ action: act, ...extra }),
    });
    const d = await r.json();
    if (r.ok) { setMsg(`Action ${act} completed`); load(); }
    else setMsg(d.error || 'Action failed');
  }

  async function deleteMember(id: string, name: string) {
    if (!confirm(`Permanently delete member "${name}"? This cannot be undone.`)) return;
    const r = await fetch(`/api/admin/members/${id}`, { method: 'DELETE', headers: { 'x-csrf-token': csrfToken } });
    const d = await r.json();
    if (r.ok) { setMsg('Member deleted'); load(); } else setMsg(d.error);
  }

  const filtered = members.filter(m =>
    !filter || m.name.toLowerCase().includes(filter.toLowerCase()) || m.email.toLowerCase().includes(filter.toLowerCase()) || m.status.toLowerCase().includes(filter.toLowerCase())
  );

  const statusBadge = (s: string) => {
    if (s === 'APPROVED') return <span className="badge-green">Approved</span>;
    if (s === 'PENDING_APPROVAL') return <span className="badge-yellow">Pending</span>;
    if (s === 'SUSPENDED') return <span className="badge-red">Suspended</span>;
    return <span className="badge-blue">{s}</span>;
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-serif font-bold text-gray-900">👥 Member Management</h1>
      {msg && <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-sm">{msg}</div>}

      <div className="flex gap-3">
        <input type="search" placeholder="Search by name or email…" className="input-field flex-1" value={filter} onChange={e => setFilter(e.target.value)} />
        <button className="btn-secondary px-4" onClick={load}>Refresh</button>
      </div>

      {loading && <p className="text-gray-400 text-sm">Loading…</p>}

      <div className="card p-0 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>
              {['Name', 'Email', 'Role', 'Status', '2FA', 'Last Login', 'Actions'].map(h => (
                <th key={h} className="text-left px-4 py-3 font-medium text-gray-500 text-xs">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map(m => (
              <tr key={m.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-800 whitespace-nowrap">{m.name}</td>
                <td className="px-4 py-3 text-gray-500 whitespace-nowrap">{m.email}</td>
                <td className="px-4 py-3">
                  <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${m.role === 'SUPER_ADMIN' ? 'bg-red-100 text-red-700' : m.role === 'CONTENT_ADMIN' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-600'}`}>
                    {m.role.replace('_', ' ')}
                  </span>
                </td>
                <td className="px-4 py-3">{statusBadge(m.status)}</td>
                <td className="px-4 py-3">{m.twoFactorEnabled ? '✅' : '—'}</td>
                <td className="px-4 py-3 text-gray-400 whitespace-nowrap text-xs">
                  {m.lastLoginAt ? new Date(m.lastLoginAt).toLocaleDateString() : 'Never'}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1 flex-wrap">
                    {m.status === 'PENDING_APPROVAL' && (
                      <button onClick={() => action(m.id, 'APPROVE')} className="text-xs bg-green-100 text-green-700 hover:bg-green-200 px-2 py-1 rounded-lg font-medium">Approve</button>
                    )}
                    {m.status === 'APPROVED' && (
                      <button onClick={() => action(m.id, 'SUSPEND')} className="text-xs bg-yellow-100 text-yellow-700 hover:bg-yellow-200 px-2 py-1 rounded-lg font-medium">Suspend</button>
                    )}
                    {m.status === 'SUSPENDED' && (
                      <button onClick={() => action(m.id, 'REACTIVATE')} className="text-xs bg-blue-100 text-blue-700 hover:bg-blue-200 px-2 py-1 rounded-lg font-medium">Reactivate</button>
                    )}
                    {m.role === 'MEMBER' && (
                      <button onClick={() => action(m.id, 'PROMOTE_CONTENT_ADMIN')} className="text-xs bg-purple-100 text-purple-700 hover:bg-purple-200 px-2 py-1 rounded-lg font-medium">Make Admin</button>
                    )}
                    {(m.role === 'CONTENT_ADMIN' || m.role === 'SUPER_ADMIN') && (
                      <button onClick={() => action(m.id, 'DEMOTE_MEMBER')} className="text-xs bg-gray-100 text-gray-600 hover:bg-gray-200 px-2 py-1 rounded-lg font-medium">Demote</button>
                    )}
                    <button onClick={() => deleteMember(m.id, m.name)} className="text-xs bg-red-100 text-red-700 hover:bg-red-200 px-2 py-1 rounded-lg font-medium">Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && filtered.length === 0 && <p className="text-center py-8 text-gray-400 text-sm">No members found.</p>}
      </div>
    </div>
  );
}
