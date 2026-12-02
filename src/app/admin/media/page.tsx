'use client';
import { useEffect, useState } from 'react';

interface MediaItem { id: string; type: string; title: string; category?: string; signedUrl: string; sizeBytes: number; createdAt: string; album?: { id: string; title: string } }
interface Album { id: string; title: string; slug: string; eventDate: string; _count: { media: number } }

export default function AdminMedia() {
  const [csrfToken, setCsrfToken] = useState('');
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [msg, setMsg] = useState('');
  const [tab, setTab] = useState<'images' | 'videos' | 'albums'>('images');
  const [uploadForm, setUploadForm] = useState({ title: '', category: 'SERMON', albumId: '' });
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [newAlbum, setNewAlbum] = useState({ title: '', eventDate: '' });

  useEffect(() => {
    fetch('/api/auth/csrf').then(r => r.json()).then(d => setCsrfToken(d.csrfToken));
    loadMedia(); loadAlbums();
  }, []);

  function loadMedia() {
    fetch('/api/admin/media').then(r => r.json()).then(d => setMedia(d.media || []));
  }
  function loadAlbums() {
    fetch('/api/admin/albums').then(r => r.json()).then(d => setAlbums(d.albums || []));
  }

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) { setMsg('Please select a file'); return; }
    setUploading(true); setMsg('');
    const fd = new FormData();
    fd.append('file', file);
    fd.append('type', tab === 'images' ? 'IMAGE' : 'VIDEO');
    fd.append('title', uploadForm.title);
    if (tab === 'videos') fd.append('category', uploadForm.category);
    if (tab === 'images' && uploadForm.albumId) fd.append('albumId', uploadForm.albumId);
    const r = await fetch('/api/admin/media', { method: 'POST', headers: { 'x-csrf-token': csrfToken }, body: fd });
    const d = await r.json();
    setUploading(false);
    if (r.ok) { setMsg('Upload successful!'); setFile(null); loadMedia(); }
    else setMsg(d.error || 'Upload failed');
  }

  async function deleteItem(id: string) {
    if (!confirm('Delete this media item?')) return;
    const r = await fetch(`/api/admin/media/${id}`, { method: 'DELETE', headers: { 'x-csrf-token': csrfToken } });
    if (r.ok) { setMsg('Deleted'); loadMedia(); } else setMsg('Delete failed');
  }

  async function createAlbum(e: React.FormEvent) {
    e.preventDefault();
    const r = await fetch('/api/admin/albums', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
      body: JSON.stringify({ title: newAlbum.title, eventDate: new Date(newAlbum.eventDate).toISOString() }),
    });
    const d = await r.json();
    if (r.ok) { setMsg('Album created!'); setNewAlbum({ title: '', eventDate: '' }); loadAlbums(); }
    else setMsg(d.error);
  }

  const displayMedia = media.filter(m => (tab === 'images' ? m.type === 'IMAGE' : m.type === 'VIDEO'));

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-serif font-bold text-gray-900">🗂️ Media & Albums</h1>
      {msg && <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-sm">{msg}</div>}

      <div className="flex gap-2 border-b border-gray-200">
        {(['images', 'videos', 'albums'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`pb-2 px-4 text-sm font-medium border-b-2 transition-all capitalize ${tab === t ? 'border-brand-600 text-brand-700' : 'border-transparent text-gray-400 hover:text-gray-700'}`}>
            {t}
          </button>
        ))}
      </div>

      {tab === 'albums' ? (
        <div className="space-y-5">
          <form onSubmit={createAlbum} className="card flex flex-col sm:flex-row gap-3 items-end">
            <div className="flex-1">
              <label className="block text-xs font-medium text-gray-600 mb-1">Album Title</label>
              <input required className="input-field" value={newAlbum.title} onChange={e => setNewAlbum({ ...newAlbum, title: e.target.value })} />
            </div>
            <div className="sm:w-48">
              <label className="block text-xs font-medium text-gray-600 mb-1">Event Date</label>
              <input type="date" required className="input-field" value={newAlbum.eventDate} onChange={e => setNewAlbum({ ...newAlbum, eventDate: e.target.value })} />
            </div>
            <button type="submit" className="btn-primary shrink-0">Create Album</button>
          </form>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {albums.map(a => (
              <div key={a.id} className="card">
                <p className="font-semibold text-gray-800">{a.title}</p>
                <p className="text-xs text-gray-400">{new Date(a.eventDate).toLocaleDateString()} · {a._count.media} photos</p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <form onSubmit={upload} className="card space-y-4">
            <h2 className="font-semibold text-gray-800">Upload {tab === 'images' ? 'Photo' : 'Video'}</h2>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Title *</label>
                <input required className="input-field" value={uploadForm.title} onChange={e => setUploadForm({ ...uploadForm, title: e.target.value })} />
              </div>
              {tab === 'videos' ? (
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Category</label>
                  <select className="input-field" value={uploadForm.category} onChange={e => setUploadForm({ ...uploadForm, category: e.target.value })}>
                    {['SERMON', 'WORSHIP', 'EVENT', 'TESTIMONY', 'BIBLE_STUDY'].map(c => <option key={c}>{c}</option>)}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Album (optional)</label>
                  <select className="input-field" value={uploadForm.albumId} onChange={e => setUploadForm({ ...uploadForm, albumId: e.target.value })}>
                    <option value="">No album</option>
                    {albums.map(a => <option key={a.id} value={a.id}>{a.title}</option>)}
                  </select>
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">File * {tab === 'images' ? '(JPEG/PNG/WebP, max 15 MB)' : '(MP4/WebM, max 500 MB)'}</label>
              <input type="file" accept={tab === 'images' ? 'image/jpeg,image/png,image/webp' : 'video/mp4,video/webm'} className="input-field py-2"
                onChange={e => setFile(e.target.files?.[0] || null)} required />
            </div>
            <button type="submit" className="btn-primary" disabled={uploading}>
              {uploading ? 'Uploading…' : 'Upload'}
            </button>
          </form>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayMedia.map(item => (
              <div key={item.id} className="card p-0 overflow-hidden">
                {item.type === 'IMAGE' ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.signedUrl} alt={item.title} className="w-full h-36 object-cover" />
                ) : (
                  <div className="w-full h-36 bg-brand-100 flex items-center justify-center">
                    <span className="text-4xl">▶️</span>
                  </div>
                )}
                <div className="p-3">
                  <p className="font-medium text-sm text-gray-800 truncate">{item.title}</p>
                  {item.category && <span className="badge-blue">{item.category}</span>}
                  <p className="text-xs text-gray-400 mt-1">{(item.sizeBytes / 1024 / 1024).toFixed(1)} MB · {new Date(item.createdAt).toLocaleDateString()}</p>
                  <button onClick={() => deleteItem(item.id)} className="btn-danger mt-2 py-1 px-3 text-xs">Delete</button>
                </div>
              </div>
            ))}
            {displayMedia.length === 0 && <p className="text-gray-400 text-sm col-span-3 text-center py-8">No {tab} uploaded yet.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
