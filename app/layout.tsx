import type { Metadata } from 'next';
import type { CSSProperties, ReactNode } from 'react';
import { loadConfig } from '@/lib/config';
import './globals.css';
import './cards.css';
import './terminal.css';
import './certs.css';
import './skills.css';
import './contact.css';
import './nav.css';

export function generateMetadata(): Metadata {
  const { site } = loadConfig();
  return { title: site.title, description: site.description };
}

export default function RootLayout({ children }: { children: ReactNode }) {
  const { colors, fonts, layout } = loadConfig();
  // config.yaml colours and fonts become CSS variables; all styles read these.
  const vars = {
    '--stage': colors.stage,
    '--curtain': colors.curtain,
    '--ink': colors.ink,
    '--muted': colors.muted,
    '--light': colors.light,
    '--accent': colors.accent,
    '--accent-soft': colors.accent_soft,
    '--scale': layout.scale,
    '--ui': layout.size,
    '--bw': layout.backdrop_width,
    '--ascii-light': layout.ascii_light,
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
      <body>{children}</body>
    </html>
  );
}
