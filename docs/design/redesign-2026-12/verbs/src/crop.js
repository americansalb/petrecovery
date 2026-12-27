// Cut a tall picture into pieces so each can be looked at closely.
// usage: node crop.js <png> <outPrefix> <pieceHeightPx> [scale]
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const path = require('path');
const fs = require('fs');
(async () => {
  const [src, out, ph = '1700', scale = '1'] = process.argv.slice(2);
  const tmp = path.resolve(out + '._crop.html');
  fs.writeFileSync(tmp, `<body style="margin:0;background:#888"><img id="i" src="file://${path.resolve(src)}" style="display:block"></body>`);
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('file://' + tmp, { waitUntil: 'load' });
  const { w, h } = await p.evaluate(() => ({ w: document.getElementById('i').naturalWidth, h: document.getElementById('i').naturalHeight }));
  const k = Number(scale);
  await p.evaluate((k2) => { const i = document.getElementById('i'); i.style.width = Math.round(i.naturalWidth * k2) + 'px'; }, k);
  const piece = Math.round(Number(ph) * k);
  await p.setViewportSize({ width: Math.round(w * k), height: piece });
  let n = 0;
  for (let y = 0; y < Math.round(h * k); y += piece) {
    await p.screenshot({ path: `${out}.${n}.png`, clip: { x: 0, y, width: Math.round(w * k), height: Math.min(piece, Math.round(h * k) - y) }, fullPage: true });
    n++;
  }
  console.log(`${n} pieces from ${w}x${h}`);
  await b.close();
  fs.unlinkSync(tmp);
})();
