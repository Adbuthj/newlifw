'use client';
import { useEffect, useState } from 'react';

interface Announcement { id: string; title: string; content: string; pinned: boolean; publishAt: string; author: { name: string }; }

export default function AnnouncementsPage() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/member/announcements')
      .then(r => r.json())
      .then(d => setItems(d.announcements || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-serif font-bold text-brand-900">📢 Announcements</h1>
      {loading && <p className="text-gray-400 text-sm">Loading…</p>}
      {!loading && items.length === 0 && <div className="card text-center py-10 text-gray-400">No announcements at this time.</div>}
      {items.map((a) => (
        <div key={a.id} className={`card ${a.pinned ? 'border-l-4 border-warm-500' : ''}`}>
          <div className="flex items-start justify-between gap-2 mb-2">
            <h2 className="font-serif text-lg font-bold text-brand-900">{a.title}</h2>
            {a.pinned && <span className="badge-yellow shrink-0">📌 Pinned</span>}
          </div>
          <p className="text-gray-600 text-sm leading-relaxed whitespace-pre-wrap">{a.content}</p>
          <p className="text-xs text-gray-400 mt-3">
            Posted by {a.author.name} · {new Date(a.publishAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}
          </p>
        </div>
      ))}
    </div>
  );
}
