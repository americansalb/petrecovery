// Render a mockup and check it against the house rules.
// usage: node shoot.js <file.html> <outPrefix> phone|desk|tablet[,..] [--full] [--quiet]
//   Same views as ../render.js (phone 390x844 @2x, desk 1440x900 @1x, tablet 820x1180 @1x).
//   The whole-page picture is taken with the window as tall as the page, so the phone tab bar sits at the bottom once.
// Checks: anything past the right edge, any text under 13 px, any tap target under 44 px (phone), and how many yellow things there are.
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const path = require('path');
(async () => {
  const [file, out, which = 'phone', ...rest] = process.argv.slice(2);
  const full = rest.includes('--full');
  const VIEWS = {
    phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
    tablet: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1 },
    desk: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  };
  const browser = await chromium.launch();
  for (const n of which.split(',')) {
    const ctx = await browser.newContext(VIEWS[n]);
    const page = await ctx.newPage();
    const errs = [];
    page.on('pageerror', (e) => errs.push(String(e)));
    page.on('requestfailed', (r) => errs.push('FAILED ' + r.url()));
    await page.goto('file://' + path.resolve(file), { waitUntil: 'load' });
    await page.evaluate(() => document.fonts && document.fonts.ready);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}.${n}.png` });
    const report = await page.evaluate((isPhone) => {
      const vw = innerWidth;
      const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
      const name = (el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : ''} "${(el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`;
      // 1. past the right edge
      const over = [];
      document.querySelectorAll('body *').forEach((el) => { const r = el.getBoundingClientRect(); if (r.width && r.right > vw + 1) over.push(name(el) + ' right=' + Math.round(r.right)); });
      // 2. text under 13 px, as it is drawn
      const small = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const seen = new Set();
      while (walker.nextNode()) {
        const t = walker.currentNode;
        if (!t.nodeValue.trim()) continue;
        const el = t.parentElement;
        if (!el || seen.has(el) || !vis(el)) continue;
        if (el.closest('.sr')) continue;
        seen.add(el);
        let size = parseFloat(getComputedStyle(el).fontSize);
        const svg = el.closest('svg');
        if (svg && svg.viewBox && svg.viewBox.baseVal && svg.viewBox.baseVal.width) {
          const r = svg.getBoundingClientRect();
          const vb = svg.viewBox.baseVal;
          const par = svg.getAttribute('preserveAspectRatio') || '';
          const sx = r.width / vb.width;
          const sy = r.height / vb.height;
          size *= /slice/.test(par) ? Math.max(sx, sy) : Math.min(sx, sy);
        }
        if (size < 12.95) small.push(`${size.toFixed(1)}px ${name(el)}`);
      }
      // 3. tap targets under 44 px
      const taps = [];
      if (isPhone) {
        document.querySelectorAll('a, button, input, [role="button"], .seg span').forEach((el) => {
          if (!vis(el)) return;
          const r = el.getBoundingClientRect();
          if (r.height < 43.5 || r.width < 43.5) taps.push(`${Math.round(r.width)}x${Math.round(r.height)} ${name(el)}`);
        });
      }
      // 4. yellow things
      const yellow = [];
      document.querySelectorAll('body *').forEach((el) => {
        if (!vis(el)) return;
        const cs = getComputedStyle(el);
        const isY = (c) => /rgb\(255, 199, 44\)/.test(c);
        if (isY(cs.backgroundColor) || (el instanceof SVGElement && (isY(cs.fill) || isY(cs.stroke)))) yellow.push(name(el));
      });
      return { over, small, taps, yellow, height: document.documentElement.scrollHeight };
    }, n === 'phone');
    if (full) {
      await page.setViewportSize({ width: VIEWS[n].viewport.width, height: report.height });
      await page.waitForTimeout(250);
      const h2 = await page.evaluate(() => document.documentElement.scrollHeight);
      if (h2 !== report.height) { await page.setViewportSize({ width: VIEWS[n].viewport.width, height: h2 }); await page.waitForTimeout(200); }
      await page.screenshot({ path: `${out}.${n}.full.png` });
    }
    const show = (label, list, max = 8) => (list.length ? `\n  ${label} (${list.length}):\n    ` + list.slice(0, max).join('\n    ') : '');
    console.log(`${path.basename(file)} ${n}: page ${report.height}px tall; past the right edge ${report.over.length}; under 13px ${report.small.length}; taps under 44px ${report.taps.length}; yellow ${report.yellow.length}` + show('past the right edge', report.over) + show('under 13px', report.small) + show('taps under 44px', report.taps, 14) + show('yellow', report.yellow) + (errs.length ? '\n  errors: ' + errs.slice(0, 4).join(' | ') : ''));
    await ctx.close();
  }
  await browser.close();
})();
