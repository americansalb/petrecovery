/**
 * The one Earth.
 *
 * Every screen of the game stands on the same globe, so there is one canvas
 * for all of them (`sharedEarth`). A screen that shows it borrows the canvas,
 * and the next screen carries on from where the last one left it: pressing
 * Play flies up from the horizon instead of loading another page, and a phone
 * never pays for two.
 *
 * It is a triangle and one small shader, not a 3D library: the satellite
 * picture (public/geo/earth) on a ball, lit by a sun on the front page and
 * evenly while you are placing a pin, with clouds that part on the way down.
 * Behind it is the real sky (heavens.js), drawn first.
 * The picture comes in four sizes and only the pieces in view are fetched.
 * Borders, answers and lines are drawn on a second, flat canvas on top with
 * the same arithmetic (lib/globe.js).
 */

import { RAD, arc, between, facing, turn, unproject } from '../../lib/globe';
import { createHeavens, reachOf } from './heavens';

const TILES = 5; // with the three whole pictures, the eight every browser allows
const KEEP = 7;
const SPIN = 0.55; // degrees a second
const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

const FRAGMENT = `precision highp float;
uniform vec2 size,middle;uniform float R,cloudy,sunlit,drift,rings,beat,fresh[${TILES}];
uniform vec4 turned,rect[${TILES}];uniform vec3 sun;
uniform sampler2D ground,clouds,night,${Array.from({ length: TILES }, (_, i) => `t${i}`).join(',')};
const float PI=3.14159265;
float dust(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y),u=vec2(p.x-middle.x,middle.y-p.y)/R;
  float r=length(u),edge=1.1/R,here=1.-smoothstep(1.-edge,1.+edge,r);vec3 L=normalize(sun);
  // Off the Earth this is only light, laid over the stars.
  vec3 c=vec3(0.);
  float out_=max(0.,r-1.);
  float side=mix(.75,smoothstep(-.45,.8,dot(vec3(u/max(r,.001),0.),L)),sunlit);
  c+=vec3(.24,.50,1.)*exp(-out_*20.)*.60*side+vec3(.66,.84,1.)*exp(-out_*105.)*.55*side;
  if(rings>0.&&r>1.){
    float d=(r-1.)*R/size.x*9.-beat;float w=abs(fract(d)-.5)*size.x/9.;
    c+=vec3(.72,.86,1.)*(1.-smoothstep(.5,2.,w))*rings*.5*exp(-out_*R/size.x*3.4);
  }
  if(r<1.+edge){
    float z=sqrt(max(0.,1.-r*r));vec3 n=vec3(u,z);
    float cc=n.z*turned.w-n.y*turned.z;
    vec3 m=vec3(n.x*turned.y+cc*turned.x,n.y*turned.w+n.z*turned.z,cc*turned.y-n.x*turned.x);
    vec2 t=vec2(fract(atan(m.x,m.z)/(2.*PI)+.5),.5-asin(clamp(m.y,-1.,1.))/PI);
    vec3 q=texture2D(ground,t).rgb;vec2 k;
    ${Array.from({ length: TILES }, (_, i) => `k=(t-rect[${i}].xy)/rect[${i}].zw;if(fresh[${i}]>0.&&k.x>=0.&&k.x<1.&&k.y>=0.&&k.y<1.)q=mix(q,texture2D(t${i},k).rgb,fresh[${i}]);`).join('\n    ')}
    float wet=smoothstep(.03,.2,q.b-q.r);
    q=pow(q,vec3(.80));q*=mix(vec3(1.),vec3(.72,.90,1.04),wet);
    float veil=texture2D(clouds,vec2(fract(t.x+drift),t.y)).r*cloudy;
    float d=dot(n,L),lit=smoothstep(-.14,.72,d);
    vec3 day=mix(q,vec3(.97,.98,1.),min(1.,veil*1.15));
    vec3 a=day*lit*1.16*mix(vec3(1.2,.80,.58),vec3(1.),smoothstep(-.05,.36,d));
    a+=vec3(1.,.72,.38)*smoothstep(.06,.5,texture2D(night,t).r)*1.7*(1.-smoothstep(-.10,.18,d))*(1.-veil*.6);
    a+=vec3(1.,.95,.86)*pow(max(0.,dot(n,normalize(L+vec3(0.,0.,1.)))),70.)*.42*wet*lit*(1.-veil);
    vec3 b=day*(.80+.28*z);
    c=mix(mix(b,a,sunlit)+vec3(.42,.68,1.)*pow(1.-z,2.7)*mix(.5,smoothstep(-.3,.45,d)*.85,sunlit),c,1.-here);
  }
  gl_FragColor=vec4(c+(dust(p)-.5)/170.*here,here);
}`;

const picture = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const blob = await response.blob();
  // Decoded off the main thread where it can be, so a piece arriving does
  // not stop a finger that is dragging the globe.
  if (window.createImageBitmap) return createImageBitmap(blob);
  const image = new Image();
  image.src = URL.createObjectURL(blob);
  await image.decode();
  URL.revokeObjectURL(image.src);
  return image;
};

export const reducedMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

function createEarth() {
  const canvas = document.createElement('canvas');
  const ink = document.createElement('canvas');
  canvas.className = 'pe-earth-ball';
  ink.className = 'pe-earth-ink';
  const pen = ink.getContext('2d');

  let gl = null;
  let at = null;
  let host = null;
  let owner = null;
  let frame = 0;
  let last = 0;
  let ratio = 1;
  let box = { width: 0, height: 0 };
  let flight = null;
  let grounded = false;
  let failed = false;
  let program = null;
  let triangle = null;
  let heavens = null;
  const still = new Map(); // tile key -> { texture, at, loading }
  const whole = {};

  const earth = {
    canvas,
    ink,
    view: { lng: 12, lat: 18, r: 0, cx: 0, cy: 0, sky: 0 },
    light: { cloudy: 1, sunlit: 1, rings: 0 },
    wanted: { cloudy: 1, sunlit: 1, rings: 0 },
    sun: [-0.42, 0.66, 0.5],
    sunAt: [-0.42, 0.66, 0.5],
    spinning: false,
    onFrame: null,
    onTrouble: null,
    get box() {
      return box;
    },
    get host() {
      return host;
    },
    get pictured() {
      return grounded;
    },
    get lost() {
      return failed;
    },
  };

  const piece = (unitIndex, image, mono) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unitIndex);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    const format = mono ? gl.LUMINANCE : gl.RGB;
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, format, gl.UNSIGNED_BYTE, image);
    // No mipmaps: the date line is a jump in the texture coordinate, and the
    // mip chosen there draws a seam from pole to pole.
    for (const [name, value] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    ]) gl.texParameteri(gl.TEXTURE_2D, name, value);
    image.close?.();
    return texture;
  };

  function start() {
    gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) return false;
    program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl = null;
      return false;
    }
    gl.useProgram(program);
    triangle = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    at = {};
    for (const name of ['size', 'middle', 'R', 'cloudy', 'sunlit', 'drift', 'rings', 'beat', 'turned', 'sun', 'fresh', 'rect', 'ground', 'clouds', 'night']) {
      at[name] = gl.getUniformLocation(program, name);
    }
    ['ground', 'clouds', 'night'].forEach((name, i) => gl.uniform1i(at[name], i));
    for (let i = 0; i < TILES; i++) gl.uniform1i(gl.getUniformLocation(program, `t${i}`), i + 3);
    still.clear();
    grounded = false;
    const lay = (name, file, index, mono) =>
      picture(`/geo/earth/${file}.webp`).then((image) => {
        if (!gl) return;
        whole[name] = piece(index, image, mono);
        if (name === 'ground') {
          grounded = true;
          canvas.dataset.ready = '';
        }
        earth.wake();
      });
    lay('ground', 'ground-0', 0)
      // The stars after the ground, which is what the page is waiting for.
      .then(() => {
        heavens = createHeavens(gl, { picture, wake: () => earth.wake() });
        return Promise.all([lay('night', 'night-2048', 2, true), lay('clouds', 'clouds', 1, true)]);
      })
      .catch(() => {
        if (grounded) return;
        failed = true;
        earth.onTrouble?.();
        earth.wake();
      });
    return true;
  }

  /** The pieces of the picture this view needs, the most looked-at first. */
  function pieces(now) {
    if (!grounded || navigator.connection?.saveData) return [];
    const { view } = earth;
    const needed = (view.r * ratio * 2 * Math.PI * 0.72) / 2048;
    let level = Math.max(0, Math.min(3, Math.ceil(Math.log2(Math.max(needed, 0.01)))));
    // The whole ball at the finest size would be thirty pieces.
    if (level === 3 && view.r < Math.max(box.width, box.height) * 0.9) level = 2;
    if (!level) return [];
    const cols = 2 ** level;
    const rows = 2 ** (level - 1);
    const count = new Map();
    for (let i = 0; i < 13; i++) {
      for (let j = 0; j < 13; j++) {
        const x = (box.width * i) / 12;
        const y = (box.height * j) / 12;
        const place = unproject(x, y, view);
        if (!place) continue;
        const key = `${level}-${Math.min(cols - 1, Math.floor(((place.lng + 180) / 360) * cols))}-${Math.min(rows - 1, Math.floor(((90 - place.lat) / 180) * rows))}`;
        const near = 1.6 - Math.hypot(x / box.width - 0.5, y / box.height - 0.5);
        count.set(key, (count.get(key) || 0) + near);
      }
    }
    const wanted = [...count].sort((a, b) => b[1] - a[1]).slice(0, TILES).map(([key]) => key);
    const moving = Boolean(flight);
    for (const key of wanted) {
      const have = still.get(key);
      if (have) {
        have.used = now;
        continue;
      }
      // Not while flying past it.
      if (moving) continue;
      const tile = { used: now, texture: null, since: 0 };
      still.set(key, tile);
      picture(`/geo/earth/ground-${key}.webp`)
        .then((image) => {
          if (!gl || still.get(key) !== tile) return;
          tile.texture = piece(3, image);
          tile.since = performance.now();
          earth.wake();
        })
        .catch(() => still.delete(key));
    }
    if (still.size > KEEP) {
      const old = [...still].filter(([key]) => !wanted.includes(key)).sort((a, b) => a[1].used - b[1].used);
      for (const [key, tile] of old.slice(0, still.size - KEEP)) {
        if (tile.texture) gl.deleteTexture(tile.texture);
        still.delete(key);
      }
    }
    return wanted.map((key) => ({ key, tile: still.get(key) })).filter((p) => p.tile?.texture);
  }

  function draw(now) {
    const { view, light } = earth;
    let settling = false;
    if (gl) {
      gl.disable(gl.BLEND);
      gl.clearColor(0.016, 0.021, 0.044, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      // Nothing of it shows once the Earth fills the screen.
      const far = Math.hypot(Math.max(view.cx, box.width - view.cx), Math.max(view.cy, box.height - view.cy));
      if (heavens && far > view.r * 0.99) {
        settling = heavens.draw(now, { view, ratio, width: canvas.width, height: canvas.height, reach: reachOf(box) });
      }
      const shown = pieces(now);
      const rects = new Float32Array(TILES * 4);
      const fresh = new Float32Array(TILES);
      [whole.ground, whole.clouds, whole.night].forEach((texture, i) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, texture || null);
      });
      shown.forEach(({ key, tile }, i) => {
        const [level, x, y] = key.split('-').map(Number);
        const w = 1 / 2 ** level;
        const h = 1 / 2 ** (level - 1);
        rects.set([x * w, y * h, w, h], i * 4);
        fresh[i] = Math.min(1, (now - tile.since) / 350);
        if (fresh[i] < 1) settling = true;
        gl.activeTexture(gl.TEXTURE0 + 3 + i);
        gl.bindTexture(gl.TEXTURE_2D, tile.texture);
      });
      const t = turn(view);
      gl.useProgram(program);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
      const corner = gl.getAttribLocation(program, 'p');
      gl.enableVertexAttribArray(corner);
      gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
      gl.uniform2f(at.size, canvas.width, canvas.height);
      gl.uniform2f(at.middle, view.cx * ratio, view.cy * ratio);
      gl.uniform1f(at.R, Math.max(1, view.r * ratio));
      gl.uniform1f(at.cloudy, whole.clouds ? light.cloudy : 0);
      gl.uniform1f(at.sunlit, light.sunlit);
      gl.uniform1f(at.rings, light.rings);
      gl.uniform1f(at.beat, reducedMotion() ? 0.3 : (now / 2600) % 1);
      gl.uniform1f(at.drift, (now / 9e6) % 1);
      gl.uniform4f(at.turned, t.sl, t.cl, t.sp, t.cp);
      gl.uniform3f(at.sun, ...earth.sun);
      gl.uniform4fv(at.rect, rects);
      gl.uniform1fv(at.fresh, fresh);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    pen.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.clearRect(0, 0, box.width, box.height);
    if (earth.onFrame?.(pen, now)) settling = true;
    return settling;
  }

  function tick(now) {
    frame = 0;
    if (!host) return;
    const idle = earth.spinning && !flight && !earth.held;
    // Nobody can see thirty frames a second from sixty in a slow turn, and a
    // phone's battery can.
    if (idle && now - last < 30) {
      frame = requestAnimationFrame(tick);
      return;
    }
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    let busy = false;
    if (flight) {
      const t = flight.ms ? Math.min(1, (now - flight.from) / flight.ms) : 1;
      const k = ease(t);
      const view = between(flight.start, flight.to, k);
      // A long way round is flown over, not slid across.
      view.r *= 1 - Math.sin(Math.PI * k) * flight.lift;
      Object.assign(earth.view, view);
      if (t < 1) busy = true;
      else {
        const { done } = flight;
        flight = null;
        done?.();
        busy = true;
      }
    } else if (earth.spinning && !reducedMotion()) {
      // The Earth turning, under stars that stay where they are.
      earth.view.lng -= SPIN * dt;
      earth.view.sky += SPIN * dt;
      busy = true;
    }
    for (const key of Object.keys(earth.light)) {
      const gap = earth.wanted[key] - earth.light[key];
      if (Math.abs(gap) < 0.004) earth.light[key] = earth.wanted[key];
      else {
        earth.light[key] += gap * (reducedMotion() ? 1 : Math.min(1, dt * 3.4));
        busy = true;
      }
    }
    // The sun goes to where it is wanted, so a dark screen turns to day.
    earth.sun = earth.sun.map((at, i) => {
      const gap = earth.sunAt[i] - at;
      if (Math.abs(gap) < 0.004) return earth.sunAt[i];
      busy = true;
      return at + gap * (reducedMotion() ? 1 : Math.min(1, dt * 2.2));
    });
    if (earth.light.rings > 0 && !reducedMotion()) busy = true;
    if (earth.step?.(dt)) busy = true;
    if (draw(now)) busy = true;
    if (busy && !document.hidden) frame = requestAnimationFrame(tick);
  }
  earth.wake = () => {
    if (!frame && host && !document.hidden) {
      last = Math.min(last || Infinity, performance.now());
      if (performance.now() - last > 200) last = performance.now() - 16;
      frame = requestAnimationFrame(tick);
    }
  };

  earth.resize = () => {
    if (!host) return;
    const width = host.clientWidth;
    const height = host.clientHeight;
    const next = Math.min(2, window.devicePixelRatio || 1);
    if (!width || !height || (width === box.width && height === box.height && next === ratio)) return;
    ratio = next;
    box = { width, height };
    for (const c of [canvas, ink]) {
      c.width = Math.round(width * ratio);
      c.height = Math.round(height * ratio);
    }
    gl?.viewport(0, 0, canvas.width, canvas.height);
    // At once, or the picture is stretched for a frame.
    if (earth.view.r) draw(performance.now());
  };

  /** Go to a view. `lift` is how far to pull back on the way, 0 to 1. */
  earth.fly = (to, { ms = 1100, lift = 0, done } = {}) => {
    if (!earth.view.r || reducedMotion()) ms = 0;
    flight = { start: { ...(earth.view.r ? earth.view : to) }, to: { ...earth.view, ...to }, from: performance.now(), ms, lift, done };
    if (!ms) {
      Object.assign(earth.view, flight.to);
      flight = null;
      done?.();
    }
    earth.wake();
  };
  earth.stop = () => {
    flight = null;
  };
  earth.flying = () => Boolean(flight);

  /** Move in. Returns the way out, which does nothing once somebody else has moved in. */
  earth.lend = (node, who) => {
    owner = who;
    host = node;
    earth.onFrame = null;
    earth.onTrouble = null;
    earth.step = null;
    earth.held = false;
    node.prepend(canvas, ink);
    if (!gl && !failed && !start()) failed = true;
    box = { width: 0, height: 0 };
    earth.resize();
    earth.wake();
    return () => {
      if (owner !== who) return;
      cancelAnimationFrame(frame);
      frame = 0;
      flight = null;
      owner = null;
      host = null;
      earth.onFrame = null;
      canvas.remove();
      ink.remove();
    };
  };

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    gl = null;
    heavens = null;
    delete canvas.dataset.ready;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    Object.keys(whole).forEach((key) => delete whole[key]);
    if (start()) earth.wake();
  });
  document.addEventListener('visibilitychange', () => earth.wake());
  return earth;
}

let shared = null;
/** The Earth, or null in a browser that cannot draw one. */
export function sharedEarth() {
  if (typeof window === 'undefined' || !window.WebGLRenderingContext) return null;
  if (shared === null) {
    try {
      const probe = document.createElement('canvas').getContext('webgl');
      if (!probe) return null;
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      shared = createEarth();
    } catch {
      return null;
    }
  }
  return shared;
}

/* ---- Drawn over it --------------------------------------------------------- */

/** Lines on the ball, as flat arrays of points, skipping what is round the back. */
export function strokeLines(pen, lines, view, box) {
  const t = turn(view);
  const reach = Math.hypot(box.width, box.height) / 2 / view.r + 0.02;
  const middle = unproject(box.width / 2, box.height / 2, view);
  const eye = middle ? facingBack(middle) : null;
  pen.beginPath();
  for (const line of lines) {
    if (eye && reach < 1) {
      const [x, y, z] = line.middle;
      const apart = Math.acos(Math.max(-1, Math.min(1, x * eye[0] + y * eye[1] + z * eye[2])));
      if (apart > line.size + Math.asin(Math.min(1, reach)) + 0.05) continue;
    }
    let open = false;
    const { points } = line;
    for (let i = 0; i < points.length; i += 3) {
      const [x, y, z] = facing(points[i], points[i + 1], points[i + 2], t);
      if (z < 0.02) {
        open = false;
        continue;
      }
      const px = view.cx + x * view.r;
      const py = view.cy - y * view.r;
      if (open) pen.lineTo(px, py);
      else pen.moveTo(px, py);
      open = true;
    }
  }
}
function facingBack({ lng, lat }) {
  const c = Math.cos(lat * RAD);
  return [c * Math.sin(lng * RAD), Math.sin(lat * RAD), c * Math.cos(lng * RAD)];
}

/** An area on the ball. Points round the back are held at the edge, so it still closes. */
export function traceArea(pen, ring, view) {
  const t = turn(view);
  let seen = false;
  ring.forEach((p, i) => {
    let [x, y, z] = facing(p[0], p[1], p[2], t);
    if (z > 0) seen = true;
    else {
      const d = Math.hypot(x, y) || 1;
      x /= d;
      y /= d;
    }
    const px = view.cx + x * view.r;
    const py = view.cy - y * view.r;
    if (i) pen.lineTo(px, py);
    else pen.moveTo(px, py);
  });
  pen.closePath();
  return seen;
}

/** The line of a guess, lifted off the ground, drawn as far as `part` of the way. */
export function traceArc(pen, points, view, part = 1) {
  const t = turn(view);
  const end = Math.max(1, Math.round((points.length - 1) * part));
  let open = false;
  pen.beginPath();
  for (let i = 0; i <= end; i++) {
    const [a, b, c, h] = points[i];
    const [x, y, z] = facing(a, b, c, t);
    const px = x * h;
    const py = y * h;
    if (z < 0 && px * px + py * py < 1) {
      open = false;
      continue;
    }
    const sx = view.cx + px * view.r;
    const sy = view.cy - py * view.r;
    if (open) pen.lineTo(sx, sy);
    else pen.moveTo(sx, sy);
    open = true;
  }
}
export { arc };
