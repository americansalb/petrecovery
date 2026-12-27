/**
 * What is behind the Earth: the real sky.
 *
 * The glow is the European Southern Observatory's photograph of the whole
 * night sky, with its stars taken out and its stitching straightened
 * (public/geo/sky/README.md). The stars are drawn on top of it one by one,
 * each where the Hipparcos catalogue has it, in its own colour and
 * brightness, so they are sharp on any screen. Andromeda and the two
 * Magellanic Clouds are where they are too.
 *
 * It is the part of the sky that really is behind the Earth when you look at
 * it from above that place (`skyward` in lib/globe.js), and the Earth turns
 * under it. Nothing twinkles, because nothing does from space. One liberty is
 * taken: no camera could catch stars this faint beside an Earth this bright
 * in one picture.
 */

import { skyward } from '../../lib/globe';

const WHOLE = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const GLOW = `precision highp float;
uniform vec2 size,middle;uniform float F,on;uniform vec3 X,Y,Z;uniform sampler2D sky;
const float PI=3.14159265;
float dust(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y),q=vec2(p.x-middle.x,middle.y-p.y)/(2.*F);
  float k=dot(q,q);
  vec3 d=(2.*q.x*X+2.*q.y*Y-(1.-k)*Z)/(1.+k);
  vec3 c=texture2D(sky,vec2(.5-atan(d.y,d.x)/(2.*PI),acos(clamp(d.z,-1.,1.))/PI)).rgb;
  // Exposed for the faint parts, without burning the bright ones.
  c=c*c;
  float l=max(c.r,max(c.g,c.b));
  c=max(vec3(0.),mix(vec3(l),c,1.08))/max(l,.0001)*pow(l,.6)*.8;
  gl_FragColor=vec4(c*on+vec3(.016,.021,.044)+(dust(p)-.5)/170.,1.);
}`;
const PLACE = `attribute vec4 at;attribute vec2 kind;
uniform vec2 size,middle;uniform float F,ratio;uniform vec3 X,Y,Z;
varying vec3 tint;varying float reach;
void main(){
  vec3 d=at.xyz;float f=1.-dot(d,Z);
  vec2 q=vec2(dot(d,X),dot(d,Y))/max(f,.05)*2.*F+vec2(middle.x,-middle.y);
  gl_Position=vec4(q.x/size.x*2.-1.,q.y/size.y*2.+1.,f<.12?2.:0.,1.);
  float m=kind.y/10.-2.,b=kind.x/50.-.4;
  float light=pow(10.,-.19*(m-4.3));
  reach=max(1.,sqrt(light)*.98);
  gl_PointSize=ratio*2.6*reach;
  vec3 hot=vec3(.70,.80,1.),sun=vec3(1.,.96,.90),cool=vec3(1.,.72,.45);
  tint=(b<.6?mix(hot,sun,clamp((b+.2)/.8,0.,1.)):mix(sun,cool,clamp((b-.6)/1.,0.,1.)))*min(1.,light*.95);
}`;
const STAR = `precision mediump float;varying vec3 tint;varying float reach;uniform float on;
void main(){
  float r=length(gl_PointCoord-.5)*2.;
  float core=exp(-r*r*mix(4.,9.,clamp(reach-1.,0.,1.)));
  gl_FragColor=vec4(tint*(core+.10*max(0.,1.-r)*step(1.05,reach))*on,0.);
}`;

const link = (gl, vertex, fragment) => {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  const at = {};
  for (let i = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) {
    const { name } = gl.getActiveUniform(program, i);
    at[name] = gl.getUniformLocation(program, name);
  }
  return { program, at };
};

/** How far apart things in the sky are, in CSS pixels a radian. */
export const reachOf = ({ height }) => height * 1.4;

/**
 * The sky for one WebGL context. `picture` fetches an image, `wake` asks for
 * another frame. Returns what draws it, or null where it will not compile.
 */
export function createHeavens(gl, { picture, wake }) {
  const glow = link(gl, WHOLE, GLOW);
  const stars = link(gl, PLACE, STAR);
  if (!glow || !stars) return null;
  const triangle = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  let texture = null;
  let points = null;
  let count = 0;
  let since = 0;

  Promise.all([
    picture('/geo/sky/milky-way.webp'),
    fetch('/geo/sky/stars.bin').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`stars: ${r.status}`)))),
  ]).then(([image, buffer]) => {
    if (gl.isContextLost()) return;
    texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    // It goes all the way round, so its two ends meet.
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    image.close?.();
    points = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, points);
    gl.bufferData(gl.ARRAY_BUFFER, buffer, gl.STATIC_DRAW);
    count = buffer.byteLength / 8;
    since = performance.now();
    wake();
  }).catch(() => {}); // Plain dark space, which is what was there before.

  const same = ({ program, at }, { view, ratio, width, height, reach, on }) => {
    const { right, up, back } = skyward(view);
    gl.useProgram(program);
    gl.uniform2f(at.size, width, height);
    gl.uniform2f(at.middle, view.cx * ratio, view.cy * ratio);
    gl.uniform1f(at.F, reach * ratio);
    gl.uniform1f(at.on, on);
    gl.uniform3f(at.X, ...right);
    gl.uniform3f(at.Y, ...up);
    gl.uniform3f(at.Z, ...back);
  };

  return {
    /** Draws it. True while it is still coming up. */
    draw(now, frame) {
      if (!texture) return false;
      const on = Math.min(1, (now - since) / 900);
      const all = { ...frame, on };
      gl.disable(gl.BLEND);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      same(glow, all);
      gl.bindBuffer(gl.ARRAY_BUFFER, triangle);
      const corner = gl.getAttribLocation(glow.program, 'p');
      gl.enableVertexAttribArray(corner);
      gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disableVertexAttribArray(corner);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      same(stars, all);
      gl.uniform1f(stars.at.ratio, frame.ratio);
      gl.bindBuffer(gl.ARRAY_BUFFER, points);
      const place = gl.getAttribLocation(stars.program, 'at');
      const kind = gl.getAttribLocation(stars.program, 'kind');
      gl.enableVertexAttribArray(place);
      gl.enableVertexAttribArray(kind);
      gl.vertexAttribPointer(place, 3, gl.SHORT, true, 8, 0);
      gl.vertexAttribPointer(kind, 2, gl.UNSIGNED_BYTE, false, 8, 6);
      gl.drawArrays(gl.POINTS, 0, count);
      gl.disableVertexAttribArray(place);
      gl.disableVertexAttribArray(kind);
      return on < 1;
    },
  };
}
