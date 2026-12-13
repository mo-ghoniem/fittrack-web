import type { Metadata } from 'next';
import { Instrument_Sans, Geist_Mono } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';

// Instrument Sans for UI and headings; Geist Mono for labels, dates and metrics.
const sans = Instrument_Sans({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });
const mono = Geist_Mono({ subsets: ['latin'], variable: '--font-mono', display: 'swap' });

export const metadata: Metadata = {
  title: 'FitTrack',
  description: 'FitTrack — programming and feedback between coaches and athletes.',
  openGraph: {
    title: 'FitTrack',
    description: 'FitTrack — programming and feedback between coaches and athletes.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable}`} suppressHydrationWarning>
      <body suppressHydrationWarning>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
