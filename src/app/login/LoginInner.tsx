'use client';
import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';

interface CaptchaData { question?: string; challengeId?: string; }

export default function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const nextUrl = params.get('next') || '/portal';

  const [csrfToken, setCsrfToken] = useState('');
  const [captcha, setCaptcha] = useState<CaptchaData>({});
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [form, setForm] = useState({ email: '', password: '' });
  const [step, setStep] = useState<'login' | '2fa'>('login');
  const [challengeToken, setChallengeToken] = useState('');
  const [tfaCode, setTfaCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/auth/csrf')
      .then((r) => r.json())
      .then((d) => { setCsrfToken(d.csrfToken); if (d.captcha) setCaptcha(d.captcha); });
  }, []);

  const captchaToken = captcha.challengeId ? `${captcha.challengeId}::${captchaAnswer}` : captchaAnswer;

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({ ...form, captchaToken }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Login failed'); return; }
      if (data.requiresTwoFactor) { setChallengeToken(data.challengeToken); setStep('2fa'); return; }
      if (data.mustEnroll2fa) { router.push('/portal/settings?tab=2fa'); return; }
      const dest = data.user?.role === 'CONTENT_ADMIN' || data.user?.role === 'SUPER_ADMIN' ? '/admin' : nextUrl;
      router.push(dest);
    } catch { setError('Network error. Please try again.'); }
    finally { setLoading(false); }
  }

  async function handleTfa(e: React.FormEvent) {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      const res = await fetch('/api/auth/2fa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({ challengeToken, code: tfaCode }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || '2FA failed'); return; }
      const dest = data.user?.role === 'CONTENT_ADMIN' || data.user?.role === 'SUPER_ADMIN' ? '/admin' : nextUrl;
      router.push(dest);
    } catch { setError('Network error. Please try again.'); }
    finally { setLoading(false); }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-50 to-warm-100 flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Image
            src="/logo.jpg"
            alt="Church Logo"
            width={80}
            height={80}
            className="w-20 h-20 rounded-full object-cover mx-auto mb-4 shadow-sm border border-brand-100 bg-white"
          />
          <h1 className="text-2xl font-serif font-bold text-brand-900">Christ Goriest Ministry</h1>
          <p className="text-gray-500 text-sm mt-1">
            {step === 'login' ? 'Sign in to your member account' : 'Enter your 2FA code'}
          </p>
        </div>
        <div className="card shadow-md">
          {error && <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}
          {step === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
                <input type="email" required autoComplete="email" className="input-field" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
                <input type="password" required autoComplete="current-password" className="input-field" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
              </div>
              {captcha.question && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{captcha.question}</label>
                  <input type="text" inputMode="numeric" required className="input-field" placeholder="Your answer" value={captchaAnswer} onChange={e => setCaptchaAnswer(e.target.value)} />
                </div>
              )}
              <button type="submit" className="btn-primary w-full" disabled={loading}>{loading ? 'Signing in…' : 'Sign In'}</button>
              <p className="text-center text-sm text-gray-500">
                Don&apos;t have an account?{' '}
                <Link href="/register" className="text-brand-600 font-semibold hover:underline">Register</Link>
              </p>
            </form>
          ) : (
            <form onSubmit={handleTfa} className="space-y-4">
              <p className="text-sm text-gray-600">Enter the 6-digit code from your authenticator app, or use a backup code.</p>
              <input type="text" inputMode="numeric" maxLength={12} required autoFocus className="input-field text-center text-2xl tracking-widest" placeholder="000000" value={tfaCode} onChange={e => setTfaCode(e.target.value)} />
              <button type="submit" className="btn-primary w-full" disabled={loading}>{loading ? 'Verifying…' : 'Verify & Sign In'}</button>
              <button type="button" className="btn-ghost w-full text-sm" onClick={() => setStep('login')}>← Back to login</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
