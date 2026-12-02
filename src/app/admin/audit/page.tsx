'use client';
import { useEffect, useState } from 'react';

interface Log { id: string; actorEmail?: string; actorRole?: string; action: string; targetType?: string; targetId?: string; ipAddress?: string; severity: string; createdAt: string; }

export default function AdminAuditLog() {
  const [logs, setLogs] = useState<Log[]>([]);
  const [severity, setSeverity] = useState('');
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    const params = severity ? `?severity=${severity}` : '';
    fetch(`/api/admin/audit-logs${params}`).then(r => r.json()).then(d => setLogs(d.logs || [])).finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, [severity]);

  const severityBadge = (s: string) => {
    if (s === 'ALERT') return <span className="badge-red">ALERT</span>;
    if (s === 'WARNING') return <span className="badge-yellow">WARN</span>;
    return <span className="badge-blue">INFO</span>;
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-serif font-bold text-gray-900">🔍 Audit Log</h1>

      <div className="flex gap-3">
        <select className="input-field w-48" value={severity} onChange={e => setSeverity(e.target.value)}>
          <option value="">All Severity</option>
          <option value="INFO">Info</option>
          <option value="WARNING">Warning</option>
          <option value="ALERT">Alert</option>
        </select>
        <button onClick={load} className="btn-secondary px-4">Refresh</button>
      </div>

      {loading && <p className="text-gray-400 text-sm">Loading…</p>}

      <div className="card p-0 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-100">
            <tr>
              {['Time', 'Actor', 'Action', 'Target', 'IP', 'Severity'].map(h => (
                <th key={h} className="text-left px-4 py-3 font-medium text-gray-500 text-xs">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {logs.map(l => (
              <tr key={l.id} className={`hover:bg-gray-50 ${l.severity === 'ALERT' ? 'bg-red-50/50' : ''}`}>
                <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{new Date(l.createdAt).toLocaleString()}</td>
                <td className="px-4 py-3 text-xs text-gray-700 whitespace-nowrap">{l.actorEmail || 'system'}</td>
                <td className="px-4 py-3 font-medium text-xs whitespace-nowrap">{l.action.replace(/_/g, ' ')}</td>
                <td className="px-4 py-3 text-xs text-gray-500 whitespace-nowrap">{l.targetType ? `${l.targetType} ${l.targetId?.slice(-6) || ''}` : '—'}</td>
                <td className="px-4 py-3 text-xs text-gray-400">{l.ipAddress || '—'}</td>
                <td className="px-4 py-3">{severityBadge(l.severity)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && logs.length === 0 && <p className="text-center py-8 text-gray-400 text-sm">No audit logs found.</p>}
      </div>
    </div>
  );
}
