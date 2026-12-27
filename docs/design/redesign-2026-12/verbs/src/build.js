'use strict';
/** Builds the static mockups. usage: node build.js [page ...]   Each page is one self-contained HTML file beside tokens.css and verbs.css. */
const fs = require('fs');
const path = require('path');
const want = process.argv.slice(2);
const PAGES = ['home', 'help-active', 'help-quiet', 'pet', 'member', 'system'];
for (const name of PAGES) {
  if (want.length && !want.includes(name)) continue;
  const file = path.join(__dirname, 'pages', `${name}.js`);
  if (!fs.existsSync(file)) continue;
  for (const k of Object.keys(require.cache)) if (k.startsWith(__dirname)) delete require.cache[k];
  const html = require(file)();
  if (/\u2014|\u2013/.test(html)) throw new Error(`${name}: a dash that is not a hyphen is in the copy`);
  fs.writeFileSync(path.join(__dirname, `${name}.html`), html);
  console.log('built', `${name}.html`, `${Math.round(html.length / 1024)} KB`);
}
