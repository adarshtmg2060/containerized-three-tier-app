import type { Metadata } from 'next';
import './globals.css';
import Providers from '@/components/Providers';
import SiteShell from '@/components/SiteShell';

export const metadata: Metadata = {
  title: {
    default: 'NeoStore — Bold gear, honest prices',
    template: '%s | NeoStore',
  },
  description: 'Single-vendor e-commerce store built with Next.js, Express, Prisma and MySQL.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <SiteShell>{children}</SiteShell>
        </Providers>
      </body>
    </html>
  );
}
