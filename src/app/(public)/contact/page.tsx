import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Contact Us' };

export default function ContactPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-16 space-y-10">
      <div className="text-center space-y-3">
        <h1 className="text-4xl font-serif font-bold text-brand-900">Get in Touch</h1>
        <p className="text-gray-500">We would love to hear from you.</p>
      </div>

      <div className="grid sm:grid-cols-3 gap-5 text-center">
        {[
          { icon: '📧', label: 'Email', value: 'info@christgoriestministry.example.org' },
          { icon: '📞', label: 'Phone', value: '+1 (555) 000-0001' },
          { icon: '📍', label: 'Address', value: '123 Grace Avenue, Accra' },
        ].map((c) => (
          <div key={c.label} className="card hover:shadow-md transition-shadow">
            <div className="text-3xl mb-2">{c.icon}</div>
            <p className="font-semibold text-brand-800 text-sm">{c.label}</p>
            <p className="text-gray-500 text-xs mt-1">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="card space-y-4">
        <h2 className="font-serif text-xl font-bold text-brand-800">Send a Message</h2>
        <p className="text-sm text-gray-500">
          Use this form for general enquiries. For membership, please{' '}
          <a href="/register" className="text-brand-600 underline">create an account</a>.
        </p>
        <div className="space-y-3">
          <input type="text" placeholder="Your name" className="input-field" />
          <input type="email" placeholder="Email address" className="input-field" />
          <textarea rows={4} placeholder="Your message…" className="input-field resize-none" />
          <button className="btn-primary w-full">Send Message</button>
        </div>
        <p className="text-xs text-gray-400 text-center">
          Note: This is a static contact form placeholder. Wire up a backend email handler or a service like Resend/Formspree.
        </p>
      </div>
    </div>
  );
}
