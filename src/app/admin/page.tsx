'use client';
import { useEffect, useState } from 'react';

interface Stats { totalMembers: number; pendingApproval: number; totalMedia: number; upcomingMeetingsCount: number; }
interface Meeting { id: string; title: string; scheduledAt: string; status: string; }
interface Upload { id: string; title: string; type: string; createdAt: string; }
interface Log { id: string; actorEmail?: string; action: string; severity: string; createdAt: string; }

export default function AdminOverview() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/admin/overview')
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) {
          setError(d.error || 'Failed to load dashboard overview');
          return;
        }
        setStats(d.stats);
        setMeetings(d.upcomingMeetings || []);
        setUploads(d.recentUploads || []);
        setLogs(d.recentLogs || []);
      })
      .catch(() => setError('Network error loading dashboard overview'));
  }, []);

  const statCards = stats ? [
    { label: 'Approved Members', value: stats.totalMembers, icon: '👥', color: 'bg-blue-50 text-blue-700' },
    { label: 'Pending Approval', value: stats.pendingApproval, icon: '⏳', color: stats.pendingApproval > 0 ? 'bg-yellow-50 text-yellow-700' : 'bg-gray-50 text-gray-500' },
    { label: 'Media Items', value: stats.totalMedia, icon: '🗂️', color: 'bg-brand-50 text-brand-700' },
    { label: 'Upcoming Meetings', value: stats.upcomingMeetingsCount, icon: '🎥', color: 'bg-purple-50 text-purple-700' },
  ] : [];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold text-gray-900">📊 Dashboard Overview</h1>
      {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {statCards.map(s => (
          <div key={s.label} className={`card ${s.color} border-0`}>
            <p className="text-3xl mb-1">{s.icon}</p>
            <p className="text-3xl font-bold">{s.value}</p>
            <p className="text-xs font-medium mt-1 opacity-80">{s.label}</p>
          </div>
        ))}
        {!stats && [1, 2, 3, 4].map(i => <div key={i} className="card animate-pulse bg-gray-100 h-24" />)}
      </div>

      <div className="grid md:grid-cols-3 gap-6">
        <div className="card">
          <h2 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">🎥 Upcoming Meetings</h2>
          {meetings.length === 0 && <p className="text-sm text-gray-400">None scheduled.</p>}
          {meetings.map(m => (
            <div key={m.id} className="pb-2 mb-2 border-b border-gray-100 last:border-0 last:mb-0">
              <p className="text-sm font-medium text-gray-800">{m.title}</p>
              <p className="text-xs text-gray-400">{new Date(m.scheduledAt).toLocaleString()}</p>
              {m.status === 'LIVE' && <span className="badge-green">🔴 Live</span>}
            </div>
          ))}
        </div>

        <div className="card">
          <h2 className="font-semibold text-gray-800 mb-3">🗂️ Recent Uploads</h2>
          {uploads.length === 0 && <p className="text-sm text-gray-400">No uploads yet.</p>}
          {uploads.map(u => (
            <div key={u.id} className="pb-2 mb-2 border-b border-gray-100 last:border-0">
              <p className="text-sm font-medium text-gray-800 truncate">{u.title}</p>
              <p className="text-xs text-gray-400">{u.type} · {new Date(u.createdAt).toLocaleDateString()}</p>
            </div>
          ))}
        </div>

        <div className="card">
          <h2 className="font-semibold text-gray-800 mb-3">🔍 Recent Activity</h2>
          {logs.length === 0 && <p className="text-sm text-gray-400">No recent activity.</p>}
          {logs.map(l => (
            <div key={l.id} className="pb-2 mb-2 border-b border-gray-100 last:border-0">
              <p className="text-xs font-medium text-gray-700">{l.action.replace(/_/g, ' ')}</p>
              <p className="text-xs text-gray-400">{l.actorEmail || 'system'}</p>
              {l.severity === 'ALERT' && <span className="badge-red">ALERT</span>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
