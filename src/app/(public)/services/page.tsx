import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Service Times' };

export default function ServicesPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-16 space-y-12">
      <div className="text-center space-y-3">
        <h1 className="text-4xl font-serif font-bold text-brand-900">Service Times</h1>
        <p className="text-gray-500">We would love to see you. Here is when we gather.</p>
      </div>

      <div className="space-y-5">
        {[
          { day: 'Sunday', services: [{ time: '10:30 AM', name: 'Sunday Worship Service (Begins at 10:30 AM)' }] },
          { day: 'Wednesday', services: [{ time: '7:00 PM', name: 'Bible Study & Prayer Meeting' }] },
          { day: 'Friday', services: [{ time: '6:30 PM', name: 'Youth Group (Ages 13–25)' }] },
        ].map((day) => (
          <div key={day.day} className="card">
            <h2 className="text-xl font-serif font-bold text-brand-800 mb-3">{day.day}</h2>
            <div className="space-y-2">
              {day.services.map((s) => (
                <div key={s.time} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                  <span className="text-gray-700 font-medium">{s.name}</span>
                  <span className="text-brand-700 font-semibold text-sm bg-brand-50 px-3 py-1 rounded-full">{s.time}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="card bg-brand-50 border-brand-200">
        <h3 className="font-serif text-xl font-bold text-brand-800 mb-3">📍 Find Us</h3>
        <p className="text-gray-600 text-sm mb-4">
          123 Grace Avenue, Accra, Ghana · Parking available on-site
        </p>
        <div className="rounded-xl overflow-hidden border border-brand-200 h-56 bg-brand-100 flex items-center justify-center">
          <div className="text-center text-brand-500">
            <p className="text-3xl mb-2">🗺️</p>
            <p className="text-sm">Map Embed – add your Google Maps embed URL in the .env</p>
          </div>
        </div>
      </div>
    </div>
  );
}
