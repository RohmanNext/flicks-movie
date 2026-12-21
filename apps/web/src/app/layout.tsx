import './globals.css';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import AppToaster from '@/components/AppToaster';
import ShaderBg from '@/components/ShaderBg';

const jakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jakarta-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono-niche',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Flicks Movie',
  description: 'Movie and series streaming platform built with Next.js and Express.',
  openGraph: {
    title: 'Flicks Movie',
    description: 'Movie and series streaming platform built with Next.js and Express.',
    type: 'website',
  },
};

const RootLayout: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={`${jakartaSans.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="https://www.youtube.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://i.ytimg.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://www.googlevideo.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://www.youtube.com" />
        <link rel="dns-prefetch" href="https://i.ytimg.com" />
        <link rel="dns-prefetch" href="https://www.googlevideo.com" />
        <link rel="dns-prefetch" href="https://yt3.ggpht.com" />
      </head>
      <body
        className="font-sans bg-brand-dark text-white antialiased selection:bg-purple-500/30"
        suppressHydrationWarning
      >
        <ShaderBg />
        <div className="relative min-h-screen mx-auto max-w-480">
          <Suspense fallback={null}>
            <AppToaster />
            {children}
          </Suspense>
        </div>
      </body>
    </html>
  );
};

export default RootLayout;
