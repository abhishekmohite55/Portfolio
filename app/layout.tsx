import type { Metadata } from 'next';
import type { CSSProperties, ReactNode } from 'react';
import { loadConfig } from '@/lib/config';
import { introScript } from '@/lib/intro';
import './globals.css';
import './cards.css';
import './terminal.css';
import './certs.css';
import './skills.css';
import './contact.css';
import './nav.css';
import './error.css';
import './feedback.css';

export function generateMetadata(): Metadata {
  const { site } = loadConfig();
  const { title, description } = site;
  // The share image and the icons come from app/opengraph-image.png, icon.svg and apple-icon.png.
  // public/favicon.ico is for older browsers, which ask for it themselves; a link to it would hide the blinking icon.svg.
  return {
    metadataBase: new URL(site.url), title, description,
    openGraph: { type: 'website', url: '/', siteName: title, title, description },
    twitter: { card: 'summary_large_image' },
  };
}

export default function RootLayout({ children }: { children: ReactNode }) {
  const { colors, fonts, layout, site } = loadConfig();
  // config.yaml colours and fonts become CSS variables; all styles read these.
  const vars = {
    '--stage': colors.stage,
    '--curtain': colors.curtain,
    '--ink': colors.ink,
    '--muted': colors.muted,
    '--light': colors.light,
    '--accent': colors.accent,
    '--accent-soft': colors.accent_soft,
    '--bw': layout.backdrop_width,
    '--nav-h': `${layout.nav.height}px`,
    '--nav-left': `${layout.nav.left}px`,
    '--nav-cv-left': `${layout.nav.cv_left}px`,
    '--nav-cv-right': `${layout.nav.cv_right}px`,
    '--ascii-light': layout.ascii_light,
    '--ascii-dark': layout.ascii_dark,
    '--hover-delay': `${layout.hover_delay_ms}ms`,
    '--font-sans': `"${fonts.sans}", system-ui, sans-serif`,
    '--font-text': `"${fonts.text}", ui-monospace, monospace`,
    '--font-serif': `"${fonts.serif}", Georgia, serif`,
    '--font-mono': `"${fonts.mono}", ui-monospace, monospace`,
    '--font-code': '"JetBrains Mono", ui-monospace, monospace',
  } as CSSProperties;
  return (
    // suppressHydrationWarning here and on the contact form fields: Chrome on iPhone adds __gcr* attributes for autofill (13 Dec).
    <html lang="en" style={vars} suppressHydrationWarning>
      <head>
        <link rel="preload" href="/fonts/BeVietnamPro-normal-600.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/DejaVuSansMono-normal-400.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: introScript(site.intro_hours) }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
