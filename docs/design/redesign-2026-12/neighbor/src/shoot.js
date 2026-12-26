// Full-page and element captures for this folder's mockups.
// The shared helper (../render.js) takes the first screen. A full-page capture
// with it leaves the fixed phone tab bar floating 844 px down the page, so the
// whole-page PNGs here are taken with the window grown to the page's height:
// the tab bar then sits at the foot of the page, where it is when you reach it.
//   node shoot.js full <file.html> <outPrefix> phone|desk|tablet
//   node shoot.js el <file.html> <out.png> <selector> <width> <height> [scale]
//   node shoot.js audit <file.html> phone|desk     (small text, small targets, overflow)
const { chromium } = require('playwright');
const path = require('path');
const VIEWS = {
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1 },
  desk: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
};
(async () => {
  const [mode, file, ...rest] = process.argv.slice(2);
  const browser = await chromium.launch();
  const open = async (ctxOpt) => {
    const ctx = await browser.newContext(ctxOpt);
    const page = await ctx.newPage();
    page.on('requestfailed', (r) => console.log('FAILED', r.url()));
    await page.goto('file://' + path.resolve(file), { waitUntil: 'load' });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    await page.waitForTimeout(300);
    return page;
  };
  if (mode === 'full') {
    const [out, views = 'phone'] = rest;
    for (const v of views.split(',')) {
      const page = await open(VIEWS[v]);
      const h = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width: VIEWS[v].viewport.width, height: h });
      await page.waitForTimeout(200);
      await page.screenshot({ path: `${out}.${v}.full.png` });
      console.log(`${v}: wrote ${out}.${v}.full.png (${VIEWS[v].viewport.width} x ${h})`);
    }
  } else if (mode === 'el') {
    const [out, sel, w, h, scale = '1'] = rest;
    const page = await open({ viewport: { width: +w, height: +h }, deviceScaleFactor: +scale });
    await page.locator(sel).first().screenshot({ path: out });
    console.log('wrote', out);
  } else if (mode === 'audit') {
    const [v = 'phone'] = rest;
    const page = await open(VIEWS[v]);
    const r = await page.evaluate(() => {
      const vw = innerWidth; const small = new Map(); const targets = []; const over = [];
      const vis = (el) => { const s = getComputedStyle(el); const b = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && b.width > 0 && b.height > 0; };
      const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (tw.nextNode()) {
        const n = tw.currentNode; if (!n.nodeValue.trim()) continue; const el = n.parentElement; if (!el || !vis(el) || el.closest('.sr')) continue;
        let fs = parseFloat(getComputedStyle(el).fontSize);
        const svg = el.closest('svg'); if (svg && svg.viewBox.baseVal.width) fs *= svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
        if (fs < 12.95) { const k = `${fs.toFixed(1)}px "${n.nodeValue.trim().slice(0, 30)}"`; small.set(k, (small.get(k) || 0) + 1); }
      }
      document.querySelectorAll('a, button, input, [role=button]').forEach((el) => {
        if (!vis(el)) return; const b = el.getBoundingClientRect();
        if (b.height < 43.5 || b.width < 43.5) { if (getComputedStyle(el).display === 'inline') return; targets.push(`${Math.round(b.width)}x${Math.round(b.height)} "${(el.innerText || el.getAttribute('aria-label') || el.className).trim().slice(0, 28)}"`); }
      });
      document.querySelectorAll('body *').forEach((el) => { const b = el.getBoundingClientRect(); if (b.width && b.right > vw + 1) over.push(`${el.tagName.toLowerCase()}.${String(el.className.baseVal ?? el.className).slice(0, 24)} right=${Math.round(b.right)}`); });
      const yellow = []; document.querySelectorAll('body *').forEach((el) => { if (!vis(el)) return; const bg = getComputedStyle(el).backgroundColor; if (bg === 'rgb(255, 208, 26)') yellow.push((el.innerText || el.className).trim().replace(/\s+/g, ' ').slice(0, 40)); });
      return { small: [...small.entries()].map(([k, c]) => `${k} x${c}`), targets, over: over.slice(0, 12), overCount: over.length, yellow };
    });
    console.log(JSON.stringify(r, null, 1));
  }
  await browser.close();
})();
