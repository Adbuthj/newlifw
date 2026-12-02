'use client';
import { useEffect, useState } from 'react';

interface Video { id: string; title: string; description?: string; category?: string; streamUrl: string; durationSeconds?: number; createdAt: string; }

const CATEGORIES = ['', 'SERMON', 'WORSHIP', 'EVENT', 'TESTIMONY', 'BIBLE_STUDY'];

export default function VideosPage() {
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(false);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [playing, setPlaying] = useState<Video | null>(null);

  function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (category) params.set('category', category);
    fetch(`/api/member/videos?${params}`)
      .then(r => r.json())
      .then(d => setVideos(d.videos || []))
      .finally(() => setLoading(false));
  }

  useEffect(() => { load(); }, [category]);

  function fmt(s?: number) {
    if (!s) return '';
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${String(sec).padStart(2, '0')}`;
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-serif font-bold text-brand-900">▶️ Sermons & Videos</h1>

      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="search"
          placeholder="Search videos…"
          className="input-field flex-1"
          value={q}
          onChange={e => setQ(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && load()}
        />
        <select className="input-field sm:w-48" value={category} onChange={e => setCategory(e.target.value)}>
          {CATEGORIES.map(c => <option key={c} value={c}>{c || 'All Categories'}</option>)}
        </select>
        <button className="btn-secondary px-5" onClick={load}>Search</button>
      </div>

      {loading && <p className="text-gray-400 text-sm">Loading…</p>}
      {!loading && videos.length === 0 && <div className="card text-center py-12 text-gray-400">No videos found.</div>}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {videos.map(v => (
          <button
            key={v.id}
            onClick={() => setPlaying(v)}
            className="card text-left hover:shadow-md transition-shadow group focus:outline-none focus:ring-2 focus:ring-brand-500 rounded-2xl"
          >
            <div className="bg-brand-100 rounded-xl h-36 flex items-center justify-center mb-3 group-hover:bg-brand-200 transition-colors relative overflow-hidden">
              <div className="w-14 h-14 bg-white/80 rounded-full flex items-center justify-center shadow">
                <span className="text-brand-700 text-2xl ml-1">▶</span>
              </div>
              {v.durationSeconds && (
                <span className="absolute bottom-2 right-2 bg-black/60 text-white text-xs px-2 py-0.5 rounded">
                  {fmt(v.durationSeconds)}
                </span>
              )}
            </div>
            <p className="font-semibold text-sm text-gray-800 line-clamp-2">{v.title}</p>
            {v.category && <span className="badge-blue mt-1">{v.category}</span>}
            {v.description && <p className="text-xs text-gray-400 mt-1 line-clamp-2">{v.description}</p>}
            <p className="text-xs text-gray-300 mt-1">{new Date(v.createdAt).toLocaleDateString()}</p>
          </button>
        ))}
      </div>

      {/* Video player modal */}
      {playing && (
        <div className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4" onClick={() => setPlaying(null)}>
          <div className="w-full max-w-3xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <p className="text-white font-semibold">{playing.title}</p>
              <button onClick={() => setPlaying(null)} className="text-white/70 hover:text-white text-2xl" aria-label="Close">✕</button>
            </div>
            {/* Streaming only – no download links */}
            <video
              src={playing.streamUrl}
              controls
              autoPlay
              controlsList="nodownload"
              onContextMenu={e => e.preventDefault()}
              className="w-full rounded-xl bg-black"
              style={{ maxHeight: '65vh' }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
