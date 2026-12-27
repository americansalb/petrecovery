'use strict';
/* Builds every screen of this direction into a static HTML file beside tokens.css and components.css.
   usage: node src/build.js [name ...] */
const fs = require('fs');
const path = require('path');
const out = path.resolve(__dirname, '..');
const pages = { home: './pages/home' };
for (const f of fs.readdirSync(path.join(__dirname, 'pages'))) { const n = f.replace(/\.js$/, ''); pages[n] = './pages/' + n; }
const want = process.argv.slice(2);
for (const [name, mod] of Object.entries(pages)) {
  if (want.length && !want.includes(name)) continue;
  const made = require(mod)();
  const files = typeof made === 'string' ? { [name]: made } : made;
  for (const [n, html] of Object.entries(files)) {
    if (/\u2014|\u2013/.test(html)) throw new Error(`${n}: a dash that is not allowed in site copy`);
    fs.writeFileSync(path.join(out, `${n}.html`), html);
    console.log('built', `${n}.html`, (html.length / 1024).toFixed(0) + ' KB');
  }
}
