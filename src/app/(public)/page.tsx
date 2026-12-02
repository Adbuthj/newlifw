import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Home – Christ Goriest Ministry',
  description: 'A welcoming community of faith, hope, and love.',
};

export default function HomePage() {
  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 text-white">
        <div className="absolute inset-0 opacity-10 bg-[url('/cross-pattern.svg')] bg-repeat bg-center" />
        <div className="relative max-w-4xl mx-auto px-6 py-28 text-center space-y-8">
          <Image
            src="/logo.jpg"
            alt="Church Logo"
            width={112}
            height={112}
            priority
            className="w-24 h-24 sm:w-28 sm:h-28 rounded-full object-cover mx-auto shadow-lg border-2 border-white/80 bg-white"
          />
          <div className="inline-flex items-center gap-2 bg-white/10 rounded-full px-4 py-1.5 text-sm font-medium text-brand-100">
            <span>✦</span> Every Sunday starting at 10:30 AM
          </div>
          <h1 className="text-4xl sm:text-6xl font-serif font-bold leading-tight">
            Welcome Home to<br />Christ Goriest Ministry
          </h1>
          <p className="text-brand-100 text-lg sm:text-xl max-w-2xl mx-auto leading-relaxed">
            A community rooted in faith, growing in love, and reaching out in hope.
            All are welcome here — no matter where you are on your journey.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              href="/services"
              className="btn-primary bg-warm-500 hover:bg-warm-600 text-white px-8 py-3.5 text-base"
            >
              Plan Your Visit
            </Link>
            <Link
              href="/register"
              className="bg-white/10 hover:bg-white/20 text-white border border-white/20 px-8 py-3.5 rounded-lg font-semibold text-base transition-all"
            >
              Join the Community →
            </Link>
          </div>
        </div>
      </section>

      {/* Service times quick-ref */}
      <section className="bg-warm-100 border-y border-warm-200">
        <div className="max-w-5xl mx-auto px-6 py-6 grid grid-cols-1 sm:grid-cols-3 gap-6 text-center">
          {[
            { label: 'Sunday Worship', times: 'Begins at 10:30 AM' },
            { label: 'Wednesday Bible Study', times: '7:00 PM' },
            { label: 'Youth Group', times: 'Friday 6:30 PM' },
          ].map((s) => (
            <div key={s.label}>
              <p className="font-semibold text-brand-800 text-sm">{s.label}</p>
              <p className="text-brand-600 text-sm mt-0.5">{s.times}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Values */}
      <section className="max-w-5xl mx-auto px-6 py-20">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl font-serif font-bold text-brand-900">What We Believe</h2>
          <p className="text-gray-500 mt-3 max-w-xl mx-auto">Our community is built on three simple commitments.</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {[
            { icon: '🕊️', title: 'Faith', body: 'We trust in the life-changing power of the Gospel and centre our lives on Christ.' },
            { icon: '🤝', title: 'Community', body: 'We journey together — supporting, encouraging, and walking alongside one another.' },
            { icon: '🌍', title: 'Service', body: 'We serve our neighbours and the world, sharing love through practical action.' },
          ].map((v) => (
            <div key={v.title} className="card text-center hover:shadow-md transition-shadow">
              <div className="text-4xl mb-4">{v.icon}</div>
              <h3 className="font-serif text-xl font-bold text-brand-800 mb-2">{v.title}</h3>
              <p className="text-gray-500 text-sm leading-relaxed">{v.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="bg-brand-50 border-y border-brand-100">
        <div className="max-w-3xl mx-auto px-6 py-16 text-center space-y-6">
          <h2 className="text-3xl font-serif font-bold text-brand-900">Ready to Connect?</h2>
          <p className="text-gray-500">
            Register as a member to access sermons, event galleries, upcoming meetings, and more.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/register" className="btn-primary px-8 py-3.5">Create an Account</Link>
            <Link href="/contact" className="btn-secondary px-8 py-3.5">Get in Touch</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
