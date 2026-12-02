'use client';
import { useEffect, useState } from 'react';

interface Announcement { id: string; title: string; content: string; pinned: boolean; publishAt: string; expiresAt?: string; author: { name: string } }

export default function AdminAnnouncements() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [csrfToken, setCsrfToken] = useState('');
  const [msg, setMsg] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({ title: '', content: '', pinned: false, publishAt: '', expiresAt: '' });

  useEffect(() => {
    fetch('/api/auth/csrf').then(r => r.json()).then(d => setCsrfToken(d.csrfToken));
    load();
  }, []);

  function load() { fetch('/api/admin/announcements').then(r => r.json()).then(d => setItems(d.announcements || [])); }

  function toLocalInput(iso: string) {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function startEdit(a: Announcement) {
    setEditing(a.id);
    setForm({ title: a.title, content: a.content, pinned: a.pinned, publishAt: toLocalInput(a.publishAt), expiresAt: a.expiresAt ? toLocalInput(a.expiresAt) : '' });
  }
  function reset() { setEditing(null); setForm({ title: '', content: '', pinned: false, publishAt: '', expiresAt: '' }); }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg('');
    const body = {
      title: form.title, content: form.content, pinned: form.pinned,
      publishAt: form.publishAt ? new Date(form.publishAt).toISOString() : undefined,
      expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
    };
    const url = editing ? `/api/admin/announcements/${editing}` : '/api/admin/announcements';
    const method = editing ? 'PATCH' : 'POST';
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken }, body: JSON.stringify(body) });
    const d = await r.json();
    if (r.ok) { setMsg(editing ? 'Updated!' : 'Created!'); reset(); load(); } else setMsg(d.error);
  }

  async function del(id: string) {
    if (!confirm('Delete this announcement?')) return;
    const r = await fetch(`/api/admin/announcements/${id}`, { method: 'DELETE', headers: { 'x-csrf-token': csrfToken } });
    if (r.ok) { setMsg('Deleted'); load(); }
  }

  async function togglePin(id: string, current: boolean) {
    await fetch(`/api/admin/announcements/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken }, body: JSON.stringify({ pinned: !current }) });
    load();
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-serif font-bold text-gray-900">📢 Announcements</h1>
      {msg && <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-sm">{msg}</div>}

      <form onSubmit={save} className="card space-y-4">
        <h2 className="font-semibold text-gray-800">{editing ? 'Edit Announcement' : 'New Announcement'}</h2>
        <input required placeholder="Title" className="input-field" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
        <textarea required rows={5} placeholder="Content…" className="input-field resize-none" value={form.content} onChange={e => setForm({ ...form, content: e.target.value })} />
        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Publish At (default: now)</label>
            <input type="datetime-local" className="input-field" value={form.publishAt} onChange={e => setForm({ ...form, publishAt: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Expires At (optional)</label>
            <input type="datetime-local" className="input-field" value={form.expiresAt} onChange={e => setForm({ ...form, expiresAt: e.target.value })} />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input type="checkbox" className="w-4 h-4 rounded text-brand-600" checked={form.pinned} onChange={e => setForm({ ...form, pinned: e.target.checked })} />
          Pin this announcement (shows at the top)
        </label>
        <div className="flex gap-3">
          <button type="submit" className="btn-primary">{editing ? 'Save Changes' : 'Publish'}</button>
          {editing && <button type="button" className="btn-secondary" onClick={reset}>Cancel</button>}
        </div>
      </form>

      <div className="space-y-3">
        {items.map(a => (
          <div key={a.id} className={`card ${a.pinned ? 'border-l-4 border-warm-500' : ''}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-semibold text-gray-800">{a.title}</h3>
                  {a.pinned && <span className="badge-yellow">📌 Pinned</span>}
                  {a.expiresAt && new Date(a.expiresAt) < new Date() && <span className="badge-red">Expired</span>}
                </div>
                <p className="text-sm text-gray-500 mt-1 line-clamp-2">{a.content}</p>
                <p className="text-xs text-gray-400 mt-1">By {a.author.name} · Published {new Date(a.publishAt).toLocaleDateString()}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                <button onClick={() => togglePin(a.id, a.pinned)} className="text-xs bg-warm-100 text-warm-700 hover:bg-warm-200 px-2 py-1 rounded-lg font-medium">
                  {a.pinned ? 'Unpin' : 'Pin'}
                </button>
                <button onClick={() => startEdit(a)} className="text-xs bg-brand-100 text-brand-700 hover:bg-brand-200 px-2 py-1 rounded-lg font-medium">Edit</button>
                <button onClick={() => del(a.id)} className="text-xs bg-red-100 text-red-700 hover:bg-red-200 px-2 py-1 rounded-lg font-medium">Delete</button>
              </div>
            </div>
          </div>
        ))}
        {items.length === 0 && <div className="card text-center py-10 text-gray-400">No announcements yet. Create one above.</div>}
      </div>
    </div>
  );
}
