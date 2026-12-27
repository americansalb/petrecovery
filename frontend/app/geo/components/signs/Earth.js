'use client';

/**
 * The Earth the signs stand on.
 *
 * Real satellite imagery (public/geo/earth, NASA) on a sphere, turning
 * slowly, with the sun where the game puts it: high for Street, low for
 * Script, so choosing Script brings on the evening and the city lights.
 * Drag it sideways to spin it.
 *
 * It is one triangle and one small shader rather than a 3D library, and
 * it is a second coat: the still picture behind it (.pe-earth-still) is
 * the page until this has loaded, and stays the page when WebGL is off,
 * data saving is on, or the graphics memory is taken away.
 *
 * The shape is shared with that picture and with home.css: the globe's
 * radius is RADIUS of the box's width, and its top is TOP of the width
 * below the top of the box.
 */

import { useEffect, useRef } from 'react';

export const RADIUS = 0.78;
export const TOP = 0.06;
const SPIN = 0.011; // radians a second: a day in about nine and a half minutes
const FRAME_MS = 33;

const VERTEX = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAGMENT = `precision highp float;
uniform vec2 size;uniform float spin,dusk;uniform sampler2D day,night;
const float PI=3.14159265;
void main(){
  float R=size.x*${RADIUS};
  vec2 u=vec2(gl_FragCoord.x-size.x*.5,R+size.x*${TOP}-(size.y-gl_FragCoord.y))/R;
  float r=length(u),edge=1.2/R;
  vec3 glow=mix(vec3(1.),vec3(1.,.90,.74),dusk);
  float haze=exp(-max(0.,r-1.)*30.)*.9;
  vec4 sky=vec4(glow*haze,haze);
  if(r>1.+edge){gl_FragColor=sky;return;}
  float z=sqrt(max(0.,1.-r*r));vec3 n=vec3(u,z);
  vec3 m=vec3(n.x*.878+n.y*.479,-n.x*.479+n.y*.878,n.z);
  m=vec3(m.x,m.y*.955-m.z*.296,m.y*.296+m.z*.955);
  vec2 t=vec2(fract((atan(m.x,m.z)+spin)/(2.*PI)+.5),.5-asin(clamp(m.y,-1.,1.))/PI);
  vec3 ground=pow(texture2D(day,t).rgb,vec3(.86));
  float lights=texture2D(night,t).r;
  vec3 sun=normalize(mix(vec3(-.35,.9,.8),vec3(-.87,.56,.14),dusk));
  float s=dot(n,sun),lit=smoothstep(-.12,.55,s);
  vec3 tint=mix(vec3(1.),mix(vec3(1.3,.80,.52),vec3(1.06,.98,.92),smoothstep(0.,.6,s)),dusk);
  vec3 c=ground*tint*(lit*1.1+.02)+vec3(.03,.06,.12)*(1.-lit);
  c+=vec3(1.,.74,.40)*smoothstep(.05,.42,lights)*1.7*(1.-smoothstep(-.02,.26,s));
  vec3 air=mix(vec3(.56,.78,.97),mix(vec3(.30,.38,.58),vec3(1.,.74,.52),smoothstep(-.1,.5,s)),dusk);
  c=mix(c,air,pow(1.-z,2.6)*.82);
  c=mix(c,glow,pow(1.-z,9.)*.9);
  gl_FragColor=mix(vec4(min(c,1.),1.),sky,smoothstep(1.-edge,1.+edge,r));
}`;

function program(gl) {
  const p = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(p, shader);
  }
  gl.linkProgram(p);
  return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
}

const picture = (src) =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });

function texture(gl, unit, image) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
  // No mipmaps: the date line is a jump in the texture coordinate, and the
  // mip chosen there draws a seam from pole to pole. Clamped, not repeated:
  // WebGL draws a picture whose sides are not powers of two (the 3072 one)
  // in black if it is asked to repeat it.
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
}

export default function Earth({ dusk = false, className = '' }) {
  const canvasRef = useRef(null);
  const target = useRef(dusk ? 1 : 0);
  const wake = useRef(null);
  useEffect(() => {
    target.current = dusk ? 1 : 0;
    wake.current?.();
  }, [dusk]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !window.WebGLRenderingContext || navigator.connection?.saveData) return undefined;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const stage = canvas.parentElement?.parentElement;
    let gl = null;
    let uniforms = null;
    let frame = 0;
    let live = true;
    let seen = true;
    let last = 0;
    let light = target.current;
    let spin = 0.32;
    let push = 0;
    let held = null;

    const size = () => {
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      const box = canvas.getBoundingClientRect();
      canvas.width = Math.round(box.width * ratio);
      canvas.height = Math.round(box.height * ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uniforms.size, canvas.width, canvas.height);
    };
    const draw = () => {
      gl.uniform1f(uniforms.spin, spin);
      gl.uniform1f(uniforms.dusk, light * light * (3 - 2 * light));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const tick = (now) => {
      frame = 0;
      if (!live || !gl) return;
      if (now - last >= FRAME_MS) {
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        const gap = target.current - light;
        light = still.matches ? target.current : light + Math.sign(gap) * Math.min(Math.abs(gap), dt * 1.1);
        if (!held && !still.matches) {
          push *= 0.94;
          spin -= (SPIN + push) * dt;
        }
        draw();
      }
      if (seen && !document.hidden && (!still.matches || held || light !== target.current)) frame = requestAnimationFrame(tick);
    };
    const go = () => {
      if (gl && !frame) frame = requestAnimationFrame(tick);
    };
    wake.current = go;

    const down = (event) => {
      if (event.target.closest('a, button, input, .pe-dock, .pe-board')) return;
      held = { x: event.clientX, at: event.timeStamp };
      push = 0;
      go();
    };
    const move = (event) => {
      if (!held) return;
      const turn = (event.clientX - held.x) / (canvas.clientWidth * RADIUS);
      spin -= turn;
      push = Math.max(-2, Math.min(2, turn / Math.max(0.008, (event.timeStamp - held.at) / 1000)));
      held = { x: event.clientX, at: event.timeStamp };
      go();
    };
    const up = () => {
      held = null;
    };

    const watch = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen) go();
    });
    const lost = (event) => {
      event.preventDefault();
      canvas.removeAttribute('data-ready');
      gl = null;
    };
    const resized = () => {
      if (!gl) return;
      size();
      draw();
    };

    (async () => {
      const context = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
      if (!context) return;
      const wide = canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1) > 1300 && context.getParameter(context.MAX_TEXTURE_SIZE) >= 3072;
      const [day, night] = await Promise.all([
        picture(`/geo/earth/day-${wide ? 3072 : 2048}.webp`),
        picture('/geo/earth/night-2048.webp'),
      ]);
      if (!live) return;
      const p = program(context);
      if (!p) return;
      gl = context;
      gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const corner = gl.getAttribLocation(p, 'p');
      gl.enableVertexAttribArray(corner);
      gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
      uniforms = Object.fromEntries(['size', 'spin', 'dusk', 'day', 'night'].map((name) => [name, gl.getUniformLocation(p, name)]));
      texture(gl, 0, day);
      texture(gl, 1, night);
      gl.uniform1i(uniforms.day, 0);
      gl.uniform1i(uniforms.night, 1);
      size();
      draw();
      canvas.setAttribute('data-ready', '');
      go();
    })().catch(() => {});

    watch.observe(canvas);
    canvas.addEventListener('webglcontextlost', lost);
    document.addEventListener('visibilitychange', go);
    window.addEventListener('resize', resized);
    stage?.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      live = false;
      wake.current = null;
      cancelAnimationFrame(frame);
      watch.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      document.removeEventListener('visibilitychange', go);
      window.removeEventListener('resize', resized);
      stage?.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, []);

  return (
    <div className={`pe-earth ${className}`} data-dusk={dusk || undefined} aria-hidden="true">
      <canvas ref={canvasRef} className="pe-earth-live" />
    </div>
  );
}
