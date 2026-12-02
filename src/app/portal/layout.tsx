'use client';
import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';

interface AuthUser { id: string; name: string; email: string; role: string; twoFactorEnabled: boolean; }

const navItems = [
  { href: '/portal', label: 'Dashboard', icon: '🏠', exact: true },
  { href: '/portal/announcements', label: 'Announcements', icon: '📢' },
  { href: '/portal/gallery', label: 'Gallery', icon: '🖼️' },
  { href: '/portal/videos', label: 'Videos', icon: '▶️' },
  { href: '/portal/meetings', label: 'Meetings', icon: '🎥' },
  { href: '/portal/settings', label: 'Profile', icon: '⚙️' },
];

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    fetch('/api/auth/me').then(async (r) => {
      if (!r.ok) { router.push('/login?next=' + encodeURIComponent(pathname)); return; }
      setUser(await r.json());
    }).catch(() => router.push('/login'));
  }, []);

  async function logout() {
    const csrf = document.cookie.match(/nlc_csrf=([^;]+)/)?.[1] || '';
    await fetch('/api/auth/logout', { method: 'POST', headers: { 'x-csrf-token': csrf } });
    router.push('/login');
  }

  const isActive = (href: string, exact = false) =>
    exact ? pathname === href : pathname.startsWith(href);

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-100 shadow-lg flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-5 border-b border-gray-100">
          <Link href="/" className="flex items-center gap-2">
            <Image
              src="/logo.jpg"
              alt="Church Logo"
              width={40}
              height={40}
              className="w-10 h-10 rounded-full object-cover border border-brand-100 bg-white shrink-0"
            />
            <div>
              <p className="font-serif font-bold text-brand-900 text-sm leading-tight">Christ Goriest Ministry</p>
              <p className="text-xs text-brand-500">Member Portal</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={isActive(item.href, item.exact) ? 'admin-sidebar-item-active' : 'admin-sidebar-item'}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>

        <div className="p-4 border-t border-gray-100">
          {user && (
            <div className="flex items-center gap-3 mb-3">
              <div className="w-9 h-9 rounded-full bg-brand-100 flex items-center justify-center font-bold text-brand-700">
                {user.name[0]}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-gray-800 truncate">{user.name}</p>
                <p className="text-xs text-gray-400 truncate">{user.email}</p>
              </div>
            </div>
          )}
          <button onClick={logout} className="btn-ghost w-full text-sm text-red-600 hover:bg-red-50">
            Sign Out
          </button>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-black/40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-gray-100 px-4 h-14 flex items-center gap-3 sticky top-0 z-30">
          <button aria-label="Toggle sidebar" className="lg:hidden p-2 rounded-lg hover:bg-gray-100" onClick={() => setSidebarOpen(true)}>
            <div className="space-y-1"><div className="w-5 h-0.5 bg-gray-700" /><div className="w-5 h-0.5 bg-gray-700" /><div className="w-5 h-0.5 bg-gray-700" /></div>
          </button>
          <span className="text-sm text-gray-500 hidden sm:block">Member Portal</span>
        </header>
        <main className="flex-1 p-4 sm:p-6 max-w-5xl mx-auto w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
