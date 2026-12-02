'use client';
import { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';

export default function VerifyEmailInner() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get('token');
  const [status, setStatus] = useState<'pending' | 'success' | 'error'>('pending');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!token) { setStatus('error'); setMsg('No token found in the URL.'); return; }
    fetch('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    }).then(async (r) => {
      const d = await r.json();
      if (r.ok) { setStatus('success'); setMsg(d.message || 'Email verified!'); }
      else { setStatus('error'); setMsg(d.error || 'Verification failed.'); }
    }).catch(() => { setStatus('error'); setMsg('Network error.'); });
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-brand-50 px-4">
      <div className="card max-w-md w-full text-center space-y-5">
        {status === 'pending' && <><div className="text-4xl animate-spin">⏳</div><p className="text-gray-600">Verifying…</p></>}
        {status === 'success' && (
          <>
            <div className="text-5xl">✅</div>
            <h2 className="text-xl font-serif font-bold text-brand-900">Email Verified!</h2>
            <p className="text-gray-600 text-sm">{msg}</p>
            <button className="btn-primary w-full" onClick={() => router.push('/login')}>Go to Sign In</button>
          </>
        )}
        {status === 'error' && (
          <>
            <div className="text-5xl">❌</div>
            <h2 className="text-xl font-serif font-bold text-red-700">Verification Failed</h2>
            <p className="text-gray-600 text-sm">{msg}</p>
            <button className="btn-secondary w-full" onClick={() => router.push('/register')}>Register Again</button>
          </>
        )}
      </div>
    </div>
  );
}
