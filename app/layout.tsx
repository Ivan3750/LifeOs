import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'LifeOS',
  description: 'Personal life management',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'LifeOS', statusBarStyle: 'default' },
  icons: { icon: '/icon.svg', apple: '/icon-192.png' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: [{ media: '(prefers-color-scheme: light)', color: '#f6f5f2' }, { media: '(prefers-color-scheme: dark)', color: '#101113' }] };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="uk" suppressHydrationWarning><body>{children}</body></html>;
}
