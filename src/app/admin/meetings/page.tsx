'use client';
import { useEffect, useState } from 'react';

interface Meeting { id: string; title: string; description?: string; scheduledAt: string; status: string; provider: string; audience: string; isLocked: boolean; recordingEnabled: boolean; host: { name: string }; _count: { participants: number } }

export default function AdminMeetings() {
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [csrfToken, setCsrfToken] = useState('');
  const [msg, setMsg] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: '', description: '', scheduledAt: '', durationMinutes: 60,
    provider: 'JITSI', audience: 'ALL_MEMBERS', fallbackUrl: '',
    waitingRoom: true, chatEnabled: true, recordingEnabled: false,
  });

  useEffect(() => {
    fetch('/api/auth/csrf').then(r => r.json()).then(d => setCsrfToken(d.csrfToken));
    load();
  }, []);

  function load() { fetch('/api/admin/meetings').then(r => r.json()).then(d => setMeetings(d.meetings || [])); }

  function toLocalInput(iso: string) {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function startEdit(m: Meeting) {
    setEditing(m.id);
    setForm({ title: m.title, description: m.description || '', scheduledAt: toLocalInput(m.scheduledAt), durationMinutes: 60, provider: m.provider, audience: m.audience, fallbackUrl: '', waitingRoom: true, chatEnabled: true, recordingEnabled: m.recordingEnabled });
  }
  function reset() { setEditing(null); setForm({ title: '', description: '', scheduledAt: '', durationMinutes: 60, provider: 'JITSI', audience: 'ALL_MEMBERS', fallbackUrl: '', waitingRoom: true, chatEnabled: true, recordingEnabled: false }); }

  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg('');
    const body = { ...form, scheduledAt: new Date(form.scheduledAt).toISOString() };
    const url = editing ? `/api/admin/meetings/${editing}` : '/api/admin/meetings';
    const method = editing ? 'PATCH' : 'POST';
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken }, body: JSON.stringify(body) });
    const d = await r.json();
    if (r.ok) { setMsg(editing ? 'Updated!' : 'Meeting created!'); reset(); load(); } else setMsg(d.error);
  }

  async function control(id: string, action: string) {
    const r = await fetch(`/api/admin/meetings/${id}/controls`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
      body: JSON.stringify({ action }),
    });
    const d = await r.json();
    if (r.ok) { setMsg(`${action} done`); load(); } else setMsg(d.error);
  }

  async function del(id: string) {
    if (!confirm('Delete this meeting?')) return;
    const r = await fetch(`/api/admin/meetings/${id}`, { method: 'DELETE', headers: { 'x-csrf-token': csrfToken } });
    if (r.ok) { setMsg('Deleted'); load(); }
  }

  const statusBadge = (s: string) => {
    if (s === 'LIVE') return <span className="badge-green">🔴 Live</span>;
    if (s === 'SCHEDULED') return <span className="badge-blue">Scheduled</span>;
    if (s === 'CANCELLED') return <span className="badge-red">Cancelled</span>;
    return <span className="badge-yellow">{s}</span>;
  };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-serif font-bold text-gray-900">🎥 Meetings</h1>
      {msg && <div className="p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-700 text-sm">{msg}</div>}

      <form onSubmit={save} className="card space-y-4">
        <h2 className="font-semibold text-gray-800">{editing ? 'Edit Meeting' : 'Schedule Meeting'}</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-gray-600 mb-1">Title *</label>
            <input required className="input-field" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-gray-600 mb-1">Description</label>
            <textarea rows={2} className="input-field resize-none" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Date & Time *</label>
            <input type="datetime-local" required className="input-field" value={form.scheduledAt} onChange={e => setForm({ ...form, scheduledAt: e.target.value })} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Duration (minutes)</label>
            <input type="number" min={15} max={480} className="input-field" value={form.durationMinutes} onChange={e => setForm({ ...form, durationMinutes: Number(e.target.value) })} />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Provider</label>
            <select className="input-field" value={form.provider} onChange={e => setForm({ ...form, provider: e.target.value })}>
              <option value="JITSI">Jitsi (Embedded)</option>
              <option value="LIVEKIT">LiveKit (Embedded)</option>
              <option value="ZOOM_MEET_FALLBACK">Zoom / Google Meet (Link)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Audience</label>
            <select className="input-field" value={form.audience} onChange={e => setForm({ ...form, audience: e.target.value })}>
              <option value="ALL_MEMBERS">All Members</option>
              <option value="ADMINS_ONLY">Admins Only</option>
              <option value="SELECTED_MEMBERS">Selected Members</option>
            </select>
          </div>
          {form.provider === 'ZOOM_MEET_FALLBACK' && (
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">Meeting Link (Zoom/Meet URL)</label>
              <input type="url" className="input-field" value={form.fallbackUrl} onChange={e => setForm({ ...form, fallbackUrl: e.target.value })} />
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-4">
          {[{ key: 'waitingRoom', label: 'Waiting Room' }, { key: 'chatEnabled', label: 'Chat' }, { key: 'recordingEnabled', label: 'Allow Recording' }].map(opt => (
            <label key={opt.key} className="flex items-center gap-2 text-sm cursor-pointer">
              <input type="checkbox" className="w-4 h-4 rounded text-brand-600" checked={(form as any)[opt.key]} onChange={e => setForm({ ...form, [opt.key]: e.target.checked })} />
              {opt.label}
            </label>
          ))}
        </div>
        <div className="flex gap-3">
          <button type="submit" className="btn-primary">{editing ? 'Save Changes' : 'Create Meeting'}</button>
          {editing && <button type="button" className="btn-secondary" onClick={reset}>Cancel</button>}
        </div>
      </form>

      <div className="space-y-3">
        {meetings.map(m => (
          <div key={m.id} className="card">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-semibold text-gray-800">{m.title}</h3>
                  {statusBadge(m.status)}
                  {m.isLocked && <span className="badge-red">🔒 Locked</span>}
                </div>
                <p className="text-xs text-gray-400 mt-1">
                  {new Date(m.scheduledAt).toLocaleString()} · {m.provider} · {m.audience.replace('_', ' ')} · Host: {m.host.name} · {m._count.participants} joined
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {m.status === 'SCHEDULED' && <button onClick={() => control(m.id, 'START_MEETING')} className="text-xs bg-green-100 text-green-700 hover:bg-green-200 px-2 py-1 rounded-lg font-medium">▶ Start</button>}
                {m.status === 'LIVE' && <button onClick={() => control(m.id, 'END_MEETING')} className="text-xs bg-red-100 text-red-700 hover:bg-red-200 px-2 py-1 rounded-lg font-medium">■ End</button>}
                <button onClick={() => control(m.id, m.isLocked ? 'UNLOCK_ROOM' : 'LOCK_ROOM')} className="text-xs bg-yellow-100 text-yellow-700 hover:bg-yellow-200 px-2 py-1 rounded-lg font-medium">
                  {m.isLocked ? '🔓 Unlock' : '🔒 Lock'}
                </button>
                <button onClick={() => control(m.id, 'MUTE_ALL')} className="text-xs bg-gray-100 text-gray-600 hover:bg-gray-200 px-2 py-1 rounded-lg font-medium">Mute All</button>
                <button onClick={() => startEdit(m)} className="text-xs bg-brand-100 text-brand-700 hover:bg-brand-200 px-2 py-1 rounded-lg font-medium">Edit</button>
                <button onClick={() => del(m.id)} className="text-xs bg-red-100 text-red-700 hover:bg-red-200 px-2 py-1 rounded-lg font-medium">Delete</button>
              </div>
            </div>
          </div>
        ))}
        {meetings.length === 0 && <div className="card text-center py-10 text-gray-400">No meetings scheduled. Create one above.</div>}
      </div>
    </div>
  );
}
