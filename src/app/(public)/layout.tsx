import PublicNav from '@/components/PublicNav';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col">
      <PublicNav />
      <main className="flex-1">{children}</main>
      <footer className="bg-brand-900 text-brand-200 py-10 px-4 mt-16">
        <div className="max-w-5xl mx-auto text-center space-y-2">
          <p className="font-serif text-lg text-white">Christ Goriest Ministry</p>
          <p className="text-sm">Welcoming all who seek faith, hope, and community.</p>
          <p className="text-xs text-brand-400 mt-4">
            © {new Date().getFullYear()} Christ Goriest Ministry. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
