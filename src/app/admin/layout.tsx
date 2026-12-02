'use client';
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';

interface AuthUser { id: string; name: string; email: string; role: string; }

const navItems = [
  { href: '/admin', label: 'Overview', icon: '📊', exact: true },
  { href: '/admin/members', label: 'Members', icon: '👥' },
  { href: '/admin/media', label: 'Media & Albums', icon: '🗂️' },
  { href: '/admin/announcements', label: 'Announcements', icon: '📢' },
  { href: '/admin/meetings', label: 'Meetings', icon: '🎥' },
  { href: '/admin/audit', label: 'Audit Log', icon: '🔍' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me').then(async (r) => {
      if (!r.ok) { router.push('/login?next=/admin'); return; }
      const d = await r.json();
      if (d.role !== 'CONTENT_ADMIN' && d.role !== 'SUPER_ADMIN') { router.push('/portal'); return; }
      if (!d.twoFactorEnabled) { router.push('/portal/settings?tab=2fa'); return; }
      setUser(d);
    }).catch(() => router.push('/login'));
  }, []);

  async function logout() {
    const csrf = document.cookie.match(/nlc_csrf=([^;]+)/)?.[1] || '';
    await fetch('/api/auth/logout', { method: 'POST', headers: { 'x-csrf-token': csrf } });
    router.push('/login');
  }

  const isActive = (href: string, exact = false) => exact ? pathname === href : pathname.startsWith(href);

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-brand-900 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-5 border-b border-brand-800">
          <div className="flex items-center gap-2">
            <Image
              src="/logo.jpg"
              alt="Church Logo"
              width={40}
              height={40}
              className="w-10 h-10 rounded-full object-cover border border-brand-700 bg-white shrink-0"
            />
            <div>
              <p className="font-serif font-bold text-white text-sm leading-tight">Christ Goriest Ministry</p>
              <p className="text-xs text-brand-400">Admin Dashboard</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                isActive(item.href, item.exact)
                  ? 'bg-brand-700 text-white'
                  : 'text-brand-300 hover:bg-brand-800 hover:text-white'
              }`}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
          <div className="pt-3 border-t border-brand-800 mt-3">
            <Link href="/portal" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-brand-400 hover:bg-brand-800 hover:text-white transition-all">
              <span>🏠</span><span>Member Portal</span>
            </Link>
          </div>
        </nav>

        <div className="p-4 border-t border-brand-800">
          {user && (
            <div className="flex items-center gap-3 mb-3">
              <div className="w-9 h-9 rounded-full bg-brand-700 flex items-center justify-center font-bold text-white text-sm">
                {user.name[0]}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">{user.name}</p>
                <p className="text-xs text-brand-400 truncate">{user.role.replace('_', ' ')}</p>
              </div>
            </div>
          )}
          <button onClick={logout} className="w-full text-left px-3 py-2 rounded-xl text-sm font-medium text-red-400 hover:bg-red-900/30 hover:text-red-300 transition-all">
            Sign Out
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-gray-100 px-4 h-14 flex items-center gap-3 sticky top-0 z-30">
          <button aria-label="Toggle sidebar" className="lg:hidden p-2 rounded-lg hover:bg-gray-100" onClick={() => setSidebarOpen(true)}>
            <div className="space-y-1"><div className="w-5 h-0.5 bg-gray-700" /><div className="w-5 h-0.5 bg-gray-700" /><div className="w-5 h-0.5 bg-gray-700" /></div>
          </button>
          <span className="text-sm font-semibold text-gray-700">Admin Dashboard</span>
          {user?.role === 'SUPER_ADMIN' && (
            <span className="ml-auto badge-red">Super Admin</span>
          )}
        </header>
        <main className="flex-1 p-4 sm:p-6 max-w-6xl mx-auto w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
