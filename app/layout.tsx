import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/manrope';
import '@fontsource/cormorant-garamond/cyrillic-500.css';
import '@fontsource/cormorant-garamond/cyrillic-500-italic.css';
import '@fontsource/cormorant-garamond/latin-500.css';
import '@fontsource/cormorant-garamond/latin-500-italic.css';
import '@fontsource/ibm-plex-mono/cyrillic-400.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'LifeOS',
  description: 'Personal life management',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'LifeOS', statusBarStyle: 'black-translucent' },
  icons: { icon: '/icon.svg', apple: '/icon-192.png' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#0b0c0d' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="uk" suppressHydrationWarning><body>{children}</body></html>;
}
