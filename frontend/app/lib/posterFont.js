import localFont from 'next/font/local';

// The flyers' poster face, for the picture of a flyer in the report forms
// (app/components/report/FlyerPreview.js). The printed sheets use the same
// face from cascade/render/fonts. In a file of its own and not preloaded, so
// no other page fetches it.
export const posterFont = localFont({
  src: '../fonts/files/anton-latin-400.woff2',
  weight: '400',
  display: 'swap',
  preload: false,
});
