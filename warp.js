// The simulation stays on a straight road. This bends only what is drawn, giving two 90-degree turns in Mutare.
import * as T from 'three';
import './snow.js'; // must load first: it sets the ground shader hook that warp.js extends
import { leg, END, roadX } from './route.js';
const C = 4740, A = 4900, B = 5215, H = 40, U0 = 4640, STEP = 8, N = 101;
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const phi = u => Math.PI / 2 * (ss(C - H, C + H, u) - ss(A - H, A + H, u) - ss(B - H, B + H, u));
const centre = u => leg ? -roadX(END - u) : roadX(u);
const LEG = { value: 0 }, TABLE = { value: [] }, K = { value: 0 };
let built = -1;
function build() {
  if (built === leg) return;
  built = LEG.value = leg; K.value = centre(U0);
  let x = 0, z = U0; TABLE.value = [];
  for (let i = 0; i < N; i++) {
    const u = U0 + i * STEP;
    TABLE.value.push(new T.Vector3(x, z, centre(u)));
    for (let j = 0; j < 10; j++) { const p = phi(u + (j + .5) * STEP / 10); x += Math.sin(p) * STEP / 10; z += Math.cos(p) * STEP / 10; }
  }
}
T.ShaderChunk.common += `
uniform float uLeg; uniform float uK; uniform vec3 uPath[${N}];
vec2 bendRoad(vec2 q) {
  float x = uLeg > .5 ? -q.x : q.x, u = uLeg > .5 ? ${END}. - q.y : q.y;
  if (u <= ${U0}. || uPath[1].y == 0.) return q;
  float f = min((u - ${U0}.) / ${STEP}., ${N - 1}.); int i = int(min(floor(f), ${N - 2}.));
  vec3 p = mix(uPath[i], uPath[i + 1], f - float(i));
  p.y += max(0., u - ${U0 + (N - 1) * STEP}.);
  float a = 1.5707963 * (smoothstep(${C - H}., ${C + H}., u) - smoothstep(${A - H}., ${A + H}., u) - smoothstep(${B - H}., ${B + H}., u));
  float d = x - mix(uK, p.z, smoothstep(${U0}., ${U0 + 40}., u));
  // Squeeze scenery on the inside of each corner so it cannot fold over.
  for (int n = 0; n < 3; n++) {
    float c = n == 0 ? ${C}. : n == 1 ? ${A}. : ${B}., k = n == 0 ? 1. : -1., e = d * k;
    if (e > 18.) d = mix(d, k * (28. - 10. * exp((18. - e) / 10.)), 1. - smoothstep(40., 100., abs(u - c)));
  }
  vec2 w = vec2(uK + p.x + cos(a) * d, p.y - sin(a) * d);
  return uLeg > .5 ? vec2(-w.x, ${END}. - w.y) : w;
}`;
T.ShaderChunk.project_vertex = `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelMatrix * mvPosition;
#ifdef USE_FOG
  mvPosition.xz = bendRoad(mvPosition.xz);
#endif
mvPosition = viewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`;
const share = s => { s.uniforms.uLeg = LEG; s.uniforms.uK = K; s.uniforms.uPath = TABLE; };
T.Material.prototype.onBeforeCompile = share;
const lambert = T.MeshLambertMaterial.prototype.onBeforeCompile;
T.MeshLambertMaterial.prototype.onBeforeCompile = function (s, r) { lambert.call(this, s, r); share(s); };
// Moves a point the same way the shader does and returns the road's turn angle there.
export function warpPoint(v) {
  build();
  const u = leg ? END - v.z : v.z, x = leg ? -v.x : v.x;
  if (u <= U0) return 0;
  const f = Math.min((u - U0) / STEP, N - 1), i = Math.min(Math.floor(f), N - 2), a = TABLE.value[i], b = TABLE.value[i + 1], t = f - i;
  const angle = phi(u), d = x - T.MathUtils.lerp(K.value, a.z + (b.z - a.z) * t, ss(U0, U0 + 40, u));
  const wx = K.value + a.x + (b.x - a.x) * t + Math.cos(angle) * d, wz = a.y + (b.y - a.y) * t + Math.max(0, u - (U0 + (N - 1) * STEP)) - Math.sin(angle) * d;
  v.x = leg ? -wx : wx; v.z = leg ? END - wz : wz;
  return angle;
}
build(); // the shader needs the table before the first frame
// Bounding boxes are unbent, so skip view culling around the corners.
const sees = T.Frustum.prototype.intersectsObject;
let near = false;
T.Frustum.prototype.intersectsObject = function (o) { return near || sees.call(this, o); };
const q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0);
export function bendCamera(cam) {
  near = (leg ? END - cam.position.z : cam.position.z) > 4300;
  cam.quaternion.premultiply(q.setFromAxisAngle(UP, warpPoint(cam.position)));
}
// Turn callouts. Android's web view often has no speech, so a banner and beep always show.
const banner = document.body.appendChild(document.createElement('div'));
banner.style.cssText = 'position:fixed;z-index:4;left:50%;top:24%;transform:translateX(-50%);background:#0b5c38;border:2px solid #fff;border-radius:10px;padding:10px 18px;font-size:22px;display:none';
let muted = false, said = '', ctx;
banner.onclick = () => { muted = !muted; window.speechSynthesis?.cancel(); };
export function callTurns(z) {
  const u = leg ? END - z : z;
  const turns = leg ? [[B, 'left'], [A, 'left'], [C, 'right']] : [[C, 'left'], [A, 'right'], [B, 'right']];
  const next = turns.find(([c]) => { const d = leg ? u - c : c - u; return d > -10 && d < 110; });
  banner.style.display = next ? 'block' : 'none';
  if (!next) { said = ''; return; }
  const text = `Turn ${next[1]}`; banner.textContent = (next[1] === 'left' ? '⬅ ' : '➡ ') + text;
  if (said === text) return;
  said = text;
  if (muted) return;
  if (window.speechSynthesis) speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  ctx ||= new AudioContext();
  const o = ctx.createOscillator(), g = ctx.createGain(); g.gain.value = .12; o.frequency.value = next[1] === 'left' ? 660 : 880; o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + .25);
}
