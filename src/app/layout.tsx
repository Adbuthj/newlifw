import type { Metadata } from 'next';
import './globals.css';
import { env } from '@/lib/env';

// Fonts loaded from local system to avoid Google Fonts network dependency
const inter = { variable: '--font-inter' };
const merriweather = { variable: '--font-merriweather' };

export const metadata: Metadata = {
  title: { default: env.churchName, template: `%s | ${env.churchName}` },
  description: 'A welcoming community of faith.',
  icons: {
    icon: '/logo.jpg',
    apple: '/logo.jpg',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${merriweather.variable}`}>
      <body className="font-sans antialiased bg-warm-50 text-gray-900 min-h-screen">
        {children}
      </body>
    </html>
  );
}
