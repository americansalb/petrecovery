// A map in a frame. The ground (streets, parks, water) is one SVG file under
// maps/, shown as an image a little larger than its frame so a wider screen
// shows more town. Everything that means something (searched areas, street
// names, pins, labels) is drawn over it, inline, in the page's own type and
// tokens, on a canvas the size of the frame.
const fs = require('fs');
const path = require('path');
const { baseMap, proj, groundFile } = require('./map');

const DIR = path.join(__dirname, '..', 'maps');

/**
 * frame({ id, theme, cx, cy, ppm, level, w, h, slack, top, cls, build, extra })
 *   w, h    the frame at the width the screen is designed for
 *   slack   [x, y] how much more ground the image holds on each side
 *   top     pin the canvas to the frame's top (a frame taller than the first screen); default is centred
 *   build   (p) => { under, over, chips, reserve }: what goes on the ground. p.pt(e, n) gives frame pixels.
 *   extra   markup for what floats on the frame itself (filters, key, tools)
 */
function frame(o) {
  const { id, theme = 'day', cx, cy, ppm, w, h } = o;
  const level = o.level || (ppm >= 320 ? 'hood' : 'town');
  const [sx, sy] = o.slack || [60, 30];
  const view = { w, h, cx, cy, ppm, level };
  const made = o.build ? o.build(proj(view)) : {};
  const base = baseMap({ ...view, reserve: made.reserve || [] });
  // the image: the same centre, more ground. With `top`, extra ground goes below.
  const W = w + sx * 2, H = h + sy * 2 + (o.below || 0);
  const imgView = { w: W, h: H, cx, cy: cy - (o.below || 0) / 2 / ppm, ppm, level };
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(path.join(DIR, `${id}.svg`), groundFile(imgView, theme));
  const pos = o.top ? `50% ${-sy}px` : '50% 50%';
  const canvas = o.top ? `left:calc(50% - ${w / 2}px);top:0` : `left:calc(50% - ${w / 2}px);top:calc(50% - ${h / 2}px)`;
  const over = `<svg class="map-over" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${made.under || ''}${base.labels}${made.over || ''}</svg>`;
  return `<div class="map ${o.cls || ''}"><img class="map-base" src="maps/${id}.svg" alt="" style="object-position:${pos}"><div class="map-canvas" style="width:${w}px;height:${h}px;${canvas}">${over}${made.chips || ''}</div>${o.extra || ''}</div>`;
}

module.exports = { frame };
