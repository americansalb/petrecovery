// Builds the static mockups. node build.js [name ...]
const fs = require('fs');
const path = require('path');
const out = (name, html) => { fs.writeFileSync(path.join(__dirname, name), html); console.log('wrote', name, (html.length / 1024).toFixed(0) + ' KB'); };
const want = process.argv.slice(2);
const pages = {
  'home.html': () => require('./pages/home').home({ quiet: false }),
  'home-quiet.html': () => require('./pages/home').home({ quiet: true }),
  'help-active.html': () => require('./pages/help').help({ quiet: false }),
  'help-quiet.html': () => require('./pages/help').help({ quiet: true }),
  'pet.html': () => require('./pages/pet').pet(),
  'member.html': () => require('./pages/member').member(),
  'system.html': () => require('./pages/system').system(),
  'search-phone.html': () => require('./pages/search').searchPhone(),
  'desk.html': () => require('./pages/desk').desk(),
};
for (const [name, make] of Object.entries(pages)) {
  if (want.length && !want.includes(name)) continue;
  try { out(name, make()); } catch (e) { if (e.code === 'MODULE_NOT_FOUND' && /pages\//.test(e.message)) console.log('skip', name, '(not written yet)'); else throw e; }
}
