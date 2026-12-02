'use client';
import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function RegisterPage() {
  const router = useRouter();
  const [csrfToken, setCsrfToken] = useState('');
  const [captcha, setCaptcha] = useState<{ question?: string; challengeId?: string }>({});
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [pwErrors, setPwErrors] = useState<string[]>([]);

  useEffect(() => {
    fetch('/api/auth/csrf')
      .then((r) => r.json())
      .then((d) => { setCsrfToken(d.csrfToken); if (d.captcha) setCaptcha(d.captcha); });
  }, []);

  function checkPw(pw: string) {
    const e: string[] = [];
    if (pw.length < 12) e.push('At least 12 characters');
    if (!/[A-Z]/.test(pw)) e.push('One uppercase letter');
    if (!/[a-z]/.test(pw)) e.push('One lowercase letter');
    if (!/[0-9]/.test(pw)) e.push('One number');
    if (!/[^A-Za-z0-9]/.test(pw)) e.push('One special character');
    setPwErrors(e);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) { setError('Passwords do not match'); return; }
    if (pwErrors.length > 0) { setError('Please fix password requirements'); return; }
    setLoading(true);
    const captchaToken = captcha.challengeId
      ? `${captcha.challengeId}::${captchaAnswer}` : captchaAnswer;
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        body: JSON.stringify({ name: form.name, email: form.email, phone: form.phone, password: form.password, captchaToken }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Registration failed'); return; }
      setSuccess(data.message || 'Registration successful! Check your email.');
    } catch { setError('Network error. Please try again.'); }
    finally { setLoading(false); }
  }

  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-brand-50 to-warm-100 flex items-center justify-center px-4">
        <div className="card max-w-md w-full text-center space-y-4">
          <div className="text-5xl">✉️</div>
          <h2 className="text-xl font-serif font-bold text-brand-900">Check Your Email</h2>
          <p className="text-gray-600 text-sm">{success}</p>
          <Link href="/login" className="btn-primary block text-center">Back to Sign In</Link>
        </div>
      </div>
    );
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
          <h1 className="text-2xl font-serif font-bold text-brand-900">Join Christ Goriest Ministry</h1>
          <p className="text-gray-500 text-sm mt-1">Create your member account</p>
        </div>

        <div className="card shadow-md">
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>
          )}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
              <input type="text" required className="input-field" value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email *</label>
              <input type="email" required className="input-field" value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone (optional, international format)</label>
              <input type="tel" placeholder="+15551234567" className="input-field" value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password *</label>
              <input type="password" required className="input-field" value={form.password}
                onChange={(e) => { setForm({ ...form, password: e.target.value }); checkPw(e.target.value); }} />
              {pwErrors.length > 0 && (
                <ul className="mt-1 text-xs text-orange-600 space-y-0.5 list-disc list-inside">
                  {pwErrors.map((e) => <li key={e}>{e}</li>)}
                </ul>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Confirm Password *</label>
              <input type="password" required className="input-field" value={form.confirm}
                onChange={(e) => setForm({ ...form, confirm: e.target.value })} />
            </div>

            {captcha.question && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">{captcha.question}</label>
                <input type="text" inputMode="numeric" required className="input-field" placeholder="Your answer"
                  value={captchaAnswer} onChange={(e) => setCaptchaAnswer(e.target.value)} />
              </div>
            )}

            <div className="bg-brand-50 rounded-lg p-3 text-xs text-brand-700">
              After registration your email will be verified, then a church administrator will approve your account before you can log in.
            </div>

            <button type="submit" className="btn-primary w-full" disabled={loading}>
              {loading ? 'Submitting…' : 'Create Account'}
            </button>
            <p className="text-center text-sm text-gray-500">
              Already have an account?{' '}
              <Link href="/login" className="text-brand-600 font-semibold hover:underline">Sign In</Link>
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
