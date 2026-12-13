// The two type families, self-hosted from Fontsource's OFL files with `next/font/local`: no request to Google
// (docs/design/foundations/tokens.md › Typography). Each sets the CSS variable `theme.css` reads, so the text styles
// use the hashed family `next/font` serves, then the same system fallback the theme names. Bricolage's `wght` file
// keeps its other axes at their defaults, `opsz 14` and `wdth 100`, as the tokens pin them.
import localFont from 'next/font/local';

export const bricolageGrotesque = localFont({
  src: '../../node_modules/@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-wght-normal.woff2',
  weight: '200 800',
  variable: '--font-bricolage-grotesque',
  fallback: ['system-ui', 'sans-serif'],
});

export const workSans = localFont({
  src: '../../node_modules/@fontsource-variable/work-sans/files/work-sans-latin-wght-normal.woff2',
  weight: '100 900',
  variable: '--font-work-sans',
  fallback: ['system-ui', 'sans-serif'],
});

/** Class names for `<html>`: they set both font variables for the whole page. */
export const fontVariables = `${bricolageGrotesque.variable} ${workSans.variable}`;
