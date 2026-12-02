import Image from 'next/image';
import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'About Us' };

export default function AboutPage() {
  return (
    <div className="max-w-4xl mx-auto px-6 py-16 space-y-14">
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-serif font-bold text-brand-900">About Christ Goriest Ministry</h1>
        <p className="text-gray-500 text-lg max-w-2xl mx-auto">
          Founded with a heart to reach every person with the love of Christ, Christ Goriest Ministry has
          been a cornerstone of this community since 1987.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-10 items-center">
        <div className="space-y-4">
          <h2 className="text-2xl font-serif font-bold text-brand-800">Our Story</h2>
          <p className="text-gray-600 leading-relaxed">
            Christ Goriest Ministry began with 12 families meeting in a living room, united by a shared
            vision of a church that feels like family. Today we are a thriving congregation of
            over 500 members spanning every generation and background.
          </p>
          <p className="text-gray-600 leading-relaxed">
            We believe every person carries immense worth and deserves to hear the Good News in a
            language they understand. That conviction shapes everything we do — our worship,
            teaching, outreach, and community life.
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-brand-100 shadow-sm p-6 flex items-center justify-center">
          <Image
            src="/logo.jpg"
            alt="Church Logo"
            width={220}
            height={220}
            className="w-52 h-52 object-contain rounded-xl"
          />
        </div>
      </div>

      <div className="grid md:grid-cols-3 gap-6 text-center">
        {[
          { stat: '37+', label: 'Years of Ministry' },
          { stat: '500+', label: 'Active Members' },
          { stat: '12', label: 'Community Programs' },
        ].map((s) => (
          <div key={s.label} className="card">
            <p className="text-4xl font-serif font-bold text-brand-700">{s.stat}</p>
            <p className="text-gray-500 mt-1 text-sm">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="card space-y-3">
        <h2 className="text-2xl font-serif font-bold text-brand-800">Our Leadership</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {[
            { name: 'Pastor David Okafor', role: 'Senior Pastor' },
            { name: 'Elder Grace Mensah', role: 'Associate Pastor' },
            { name: 'James Boateng', role: 'Worship Director' },
            { name: 'Abena Asante', role: 'Youth Ministry Lead' },
          ].map((l) => (
            <div key={l.name} className="flex items-center gap-3 p-3 bg-brand-50 rounded-xl">
              <div className="w-10 h-10 rounded-full bg-brand-200 flex items-center justify-center font-serif font-bold text-brand-700">
                {l.name[0]}
              </div>
              <div>
                <p className="font-semibold text-sm text-brand-900">{l.name}</p>
                <p className="text-xs text-brand-600">{l.role}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
