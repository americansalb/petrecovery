import localFont from 'next/font/local';

// The display face for headings on every page (Tailwind: font-display).
// Body text stays Inter (app/layout.js). It is one variable font file, so
// one request covers every weight from 600 to 800. The file lives in the
// repo (app/fonts/files, see app/fonts/README.md): nothing is fetched from
// Google at build time. Until 2026-12 only the homepage used it, which is
// one reason every other page read as a different site.
export const displayFont = localFont({
  src: '../fonts/files/bricolage-latin-800.woff2',
  weight: '600 800',
  style: 'normal',
  display: 'swap',
  variable: '--font-display',
});
