'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

export default function PortalDashboard() {
  const [announcements, setAnnouncements] = useState<{ id: string; title: string; pinned: boolean; publishAt: string }[]>([]);
  const [meetings, setMeetings] = useState<{ id: string; title: string; scheduledAt: string; status: string }[]>([]);

  useEffect(() => {
    fetch('/api/member/announcements').then(r => r.json()).then(d => setAnnouncements(d.announcements?.slice(0, 3) || []));
    fetch('/api/member/meetings').then(r => r.json()).then(d => setMeetings(d.meetings?.slice(0, 3) || []));
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-serif font-bold text-brand-900">Welcome Back 👋</h1>

      <div className="grid sm:grid-cols-3 gap-4">
        {[
          { href: '/portal/announcements', icon: '📢', label: 'Announcements', desc: 'Latest updates' },
          { href: '/portal/videos', icon: '▶️', label: 'Sermons & Videos', desc: 'Watch messages' },
          { href: '/portal/meetings', icon: '🎥', label: 'Meetings', desc: 'Join live sessions' },
        ].map((q) => (
          <Link key={q.href} href={q.href} className="card hover:shadow-md transition-shadow flex flex-col items-center text-center gap-2 py-5">
            <span className="text-3xl">{q.icon}</span>
            <p className="font-semibold text-brand-800">{q.label}</p>
            <p className="text-xs text-gray-400">{q.desc}</p>
          </Link>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif font-bold text-brand-900">Recent Announcements</h2>
            <Link href="/portal/announcements" className="text-xs text-brand-600 hover:underline">View all</Link>
          </div>
          {announcements.length === 0 && <p className="text-sm text-gray-400">No announcements yet.</p>}
          <div className="space-y-3">
            {announcements.map((a) => (
              <div key={a.id} className="flex items-start gap-2 pb-2 border-b border-gray-100 last:border-0">
                {a.pinned && <span className="text-xs bg-warm-100 text-warm-700 px-1.5 py-0.5 rounded font-medium mt-0.5">📌 Pinned</span>}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-gray-800 truncate">{a.title}</p>
                  <p className="text-xs text-gray-400">{new Date(a.publishAt).toLocaleDateString()}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-serif font-bold text-brand-900">Upcoming Meetings</h2>
            <Link href="/portal/meetings" className="text-xs text-brand-600 hover:underline">View all</Link>
          </div>
          {meetings.length === 0 && <p className="text-sm text-gray-400">No scheduled meetings.</p>}
          <div className="space-y-3">
            {meetings.map((m) => (
              <div key={m.id} className="flex items-center justify-between pb-2 border-b border-gray-100 last:border-0">
                <div>
                  <p className="text-sm font-semibold text-gray-800">{m.title}</p>
                  <p className="text-xs text-gray-400">{new Date(m.scheduledAt).toLocaleString()}</p>
                </div>
                <span className={m.status === 'LIVE' ? 'badge-green' : 'badge-blue'}>
                  {m.status === 'LIVE' ? '🔴 Live' : 'Scheduled'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
