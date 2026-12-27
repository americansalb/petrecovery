// Writes the static mockups. Run: node build.js
const fs = require('fs');
const path = require('path');
const out = (name, html) => { fs.writeFileSync(path.join(__dirname, name), html); console.log('wrote', name); };
const want = process.argv.slice(2);
const pages = { 'home.html': './src/home', 'home-quiet.html': './src/homeQuiet', 'help-active.html': './src/helpActive', 'help-quiet.html': './src/helpQuiet', 'pet.html': './src/pet', 'member.html': './src/member', 'system.html': './src/system' };
for (const [name, mod] of Object.entries(pages)) {
  if (want.length && !want.includes(name.replace('.html', ''))) continue;
  try { out(name, require(mod)); } catch (e) { if (e.code === 'MODULE_NOT_FOUND' && String(e.message).includes(mod.slice(2))) console.log('skip', name); else throw e; }
}

// Art: the flyer, the phone search screen and the desk.
if (!want.length || want.includes('art')) {
  const art = require('./src/art');
  out('flyer.html', art.flyer); out('search.html', art.search); out('desk.html', art.desk);
}
