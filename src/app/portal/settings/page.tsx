'use client';
import { useEffect, useState } from 'react';

export default function PortalSettings() {
  const [csrfToken, setCsrfToken] = useState('');
  const [user, setUser] = useState({ name: '', phone: '', notifyEmail: true, notifySms: false, notifyWhatsapp: false, twoFactorEnabled: false, email: '' });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [tab, setTab] = useState<'profile' | 'password' | '2fa'>('profile');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [manualKey, setManualKey] = useState('');
  const [tfaCode, setTfaCode] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);

  useEffect(() => {
    const tabParam = new URLSearchParams(window.location.search).get('tab');
    if (tabParam === '2fa' || tabParam === 'password' || tabParam === 'profile') {
      setTab(tabParam);
    }
    fetch('/api/auth/csrf').then(r => r.json()).then(d => setCsrfToken(d.csrfToken || ''));
    fetch('/api/auth/me').then(async (r) => {
      if (!r.ok) return;
      const d = await r.json();
      setUser({
        name: d.name || '',
        phone: d.phone || '',
        notifyEmail: Boolean(d.notifyEmail),
        notifySms: Boolean(d.notifySms),
        notifyWhatsapp: Boolean(d.notifyWhatsapp),
        twoFactorEnabled: Boolean(d.twoFactorEnabled),
        email: d.email || '',
      });
    });
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault(); setMsg(''); setErr('');
    const r = await fetch('/api/member/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
      body: JSON.stringify({ name: user.name, phone: user.phone, notifyEmail: user.notifyEmail, notifySms: user.notifySms, notifyWhatsapp: user.notifyWhatsapp }),
    });
    const d = await r.json();
    if (r.ok) setMsg('Profile saved!'); else setErr(d.error || 'Save failed');
  }

  async function changePw(e: React.FormEvent) {
    e.preventDefault(); setMsg(''); setErr('');
    if (pwForm.newPassword !== pwForm.confirm) { setErr('Passwords do not match'); return; }
    const r = await fetch('/api/member/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
      body: JSON.stringify({ currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword }),
    });
    const d = await r.json();
    if (r.ok) { setMsg('Password changed!'); setPwForm({ currentPassword: '', newPassword: '', confirm: '' }); }
    else setErr(d.error || 'Change failed');
  }

  async function setup2fa() {
    setMsg(''); setErr('');
    const r = await fetch('/api/auth/2fa/setup', { method: 'POST', headers: { 'x-csrf-token': csrfToken } });
    const d = await r.json();
    if (r.ok) { setQrDataUrl(d.qrDataUrl); setManualKey(d.manualKey); }
    else setErr(d.error);
  }

  async function confirm2fa(e: React.FormEvent) {
    e.preventDefault(); setMsg(''); setErr('');
    const r = await fetch('/api/auth/2fa/setup', { method: 'PUT', headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken }, body: JSON.stringify({ code: tfaCode }) });
    const d = await r.json();
    if (r.ok) { setBackupCodes(d.backupCodes); setUser(u => ({ ...u, twoFactorEnabled: true })); setQrDataUrl(''); setMsg('2FA enabled!'); }
    else setErr(d.error);
  }

  async function disable2fa() {
    if (!confirm('Disable two-factor authentication?')) return;
    const r = await fetch('/api/auth/2fa/setup', { method: 'DELETE', headers: { 'x-csrf-token': csrfToken } });
    if (r.ok) { setUser(u => ({ ...u, twoFactorEnabled: false })); setMsg('2FA disabled.'); }
  }

  return (
    <div className="space-y-6 max-w-xl">
      <h1 className="text-2xl font-serif font-bold text-brand-900">⚙️ Profile & Settings</h1>

      {msg && <div className="p-3 rounded-lg bg-green-50 border border-green-200 text-green-700 text-sm">{msg}</div>}
      {err && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{err}</div>}

      <div className="flex gap-2 border-b border-gray-200">
        {(['profile', 'password', '2fa'] as const).map(t => (
          <button key={t} onClick={() => { setTab(t); setMsg(''); setErr(''); }}
            className={`pb-2 px-3 text-sm font-medium border-b-2 transition-all capitalize ${tab === t ? 'border-brand-600 text-brand-700' : 'border-transparent text-gray-400 hover:text-gray-700'}`}>
            {t === '2fa' ? 'Two-Factor Auth' : t === 'profile' ? 'Profile' : 'Password'}
          </button>
        ))}
      </div>

      {tab === 'profile' && (
        <form onSubmit={saveProfile} className="card space-y-4">
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
            <input className="input-field" value={user.name} onChange={e => setUser({ ...user, name: e.target.value })} required /></div>
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Email (read-only)</label>
            <input className="input-field bg-gray-50" value={user.email} readOnly /></div>
          <div><label className="block text-sm font-medium text-gray-700 mb-1">Phone (optional)</label>
            <input className="input-field" placeholder="+15551234567" value={user.phone} onChange={e => setUser({ ...user, phone: e.target.value })} /></div>
          <div>
            <p className="text-sm font-medium text-gray-700 mb-2">Notifications</p>
            {[{ key: 'notifyEmail', label: 'Email reminders' }, { key: 'notifySms', label: 'SMS reminders' }, { key: 'notifyWhatsapp', label: 'WhatsApp reminders' }].map(n => (
              <label key={n.key} className="flex items-center gap-2 text-sm text-gray-600 mb-1 cursor-pointer">
                <input type="checkbox" checked={(user as any)[n.key]} onChange={e => setUser({ ...user, [n.key]: e.target.checked })} className="w-4 h-4 rounded text-brand-600" />
                {n.label}
              </label>
            ))}
          </div>
          <button type="submit" className="btn-primary">Save Profile</button>
        </form>
      )}

      {tab === 'password' && (
        <form onSubmit={changePw} className="card space-y-4">
          {['currentPassword', 'newPassword', 'confirm'].map((field) => (
            <div key={field}>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {field === 'currentPassword' ? 'Current Password' : field === 'newPassword' ? 'New Password' : 'Confirm New Password'}
              </label>
              <input type="password" className="input-field" value={(pwForm as any)[field]}
                onChange={e => setPwForm({ ...pwForm, [field]: e.target.value })} required />
            </div>
          ))}
          <button type="submit" className="btn-primary">Change Password</button>
        </form>
      )}

      {tab === '2fa' && (
        <div className="card space-y-4">
          <h2 className="font-semibold text-brand-900">Two-Factor Authentication</h2>
          {user.twoFactorEnabled ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2 p-3 bg-green-50 rounded-lg">
                <span className="text-green-700">✅</span>
                <span className="text-sm text-green-700 font-medium">2FA is enabled on your account</span>
              </div>
              <button onClick={disable2fa} className="btn-danger">Disable 2FA</button>
            </div>
          ) : backupCodes.length > 0 ? (
            <div className="space-y-3">
              <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg text-sm text-yellow-800">
                <p className="font-semibold mb-2">Save these backup codes now — they won't be shown again!</p>
                <div className="grid grid-cols-2 gap-1 font-mono text-xs">
                  {backupCodes.map(c => <span key={c} className="bg-white px-2 py-1 rounded border">{c}</span>)}
                </div>
              </div>
              <button className="btn-primary" onClick={() => setBackupCodes([])}>Done — I've saved my codes</button>
            </div>
          ) : qrDataUrl ? (
            <form onSubmit={confirm2fa} className="space-y-4">
              <p className="text-sm text-gray-600">Scan this QR code with your authenticator app (Google Authenticator, Authy, etc).</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qrDataUrl} alt="2FA QR code" className="w-48 h-48 mx-auto rounded-xl border" />
              <p className="text-xs text-gray-400 text-center break-all">Manual key: {manualKey}</p>
              <input type="text" inputMode="numeric" maxLength={6} required placeholder="Enter 6-digit code"
                className="input-field text-center text-xl tracking-widest" value={tfaCode}
                onChange={e => setTfaCode(e.target.value)} />
              <button type="submit" className="btn-primary w-full">Confirm & Enable 2FA</button>
            </form>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-gray-600">Add an extra layer of security to your account with an authenticator app.</p>
              <button className="btn-primary" onClick={setup2fa}>Set Up 2FA</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
