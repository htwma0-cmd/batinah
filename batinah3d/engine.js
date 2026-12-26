/* Batinah 3D engine. WebGL2, local vendored three.js r170 (offline), on-demand rendering.
   World units are centimetres: +x patient's left, +y up, +z front. */
import * as THREE from './vendor/three.module.min.js';
import { field, phases, beat, drive, still } from './heartbeat.js';

export const VERSION = '1.0.0';
const MAXS = 6;            // lesion spots per part
const MAXFINE = 400;       // extra triangles allowed around lesions
const ROUTES = 4, PARTICLES = 420, PATH = 48;
const V3 = THREE.Vector3;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const ease = t => t * t * (3 - 2 * t);

export function webglOK() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; }
}
function b64(s, T) {
  const b = atob(s), u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return new T(u.buffer);
}

/* ---------- shaders ---------- */
const VERT_HEAD = `
uniform vec4 uSpot[${MAXS}]; uniform vec4 uFx[${MAXS}];
uniform float uInflate; uniform vec3 uCtr; uniform vec3 uScale; uniform vec4 uBeat; uniform vec4 uMove; uniform vec3 uMoveC; uniform vec4 uBand;
#ifdef KIN
attribute vec3 aSys; attribute vec3 aB; attribute vec3 aOwn; uniform vec4 uDead[${MAXS}]; uniform float uDeadK[${MAXS}]; uniform vec4 uKin; uniform vec3 uKB;
#endif
varying vec3 vOP; varying vec3 vWP;`;
const VERT_NORMAL = `
for (int i = 0; i < ${MAXS}; i++) { if (uSpot[i].w > 0.0 && uFx[i].x != 0.0) { // tilt the normal with the slope of the bulge
  vec3 q = position - uSpot[i].xyz; float d = max(length(q), 1e-4), t = clamp(d / uSpot[i].w, 0.0, 1.0); vec3 gr = q / d * (-6.0 * t * (1.0 - t) / uSpot[i].w) * uFx[i].x; if (uFx[i].w > 1.5) gr *= dot(objectNormal, normalize(uSpot[i].xyz - uCtr));
  objectNormal = normalize(objectNormal - (gr - objectNormal * dot(objectNormal, gr))); } }`;
const VERT_BODY = `
vOP = position;
for (int i = 0; i < ${MAXS}; i++) { if (uSpot[i].w > 0.0) {
  float w = 1.0 - smoothstep(0.0, uSpot[i].w, distance(position, uSpot[i].xyz));
  transformed += (uFx[i].w > 1.5 ? normalize(uSpot[i].xyz - uCtr) : normal) * (uFx[i].x * w); } } // out: both faces of a chamber wall move away from its centre
transformed += normal * uInflate;
if (uBand.w > 0.0 && position.y > uBand.x && position.y < uBand.y && abs(position.x) < uBand.z) transformed += normal * 0.35;
#ifdef KIN
float dead = 0.0; for (int i = 0; i < ${MAXS}; i++) if (uDead[i].w > 0.0) { float k = uDeadK[i] * (1.0 - smoothstep(0.7, 1.15, distance(position, uDead[i].xyz) / uDead[i].w)); if (abs(k) > abs(dead)) dead = k; }
transformed += (aSys - aOwn * dead) * uKin.x + aB * dot(uKB, uKin.yzw);
#endif
transformed = uCtr + (transformed - uCtr) * uScale;
transformed = uMoveC + (transformed - uMoveC) * (1.0 + dot(uBeat, uMove));
vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;`;
const FRAG_HEAD = `
uniform vec4 uSpot[${MAXS}]; uniform vec4 uFx[${MAXS}]; uniform vec3 uSpotCol[${MAXS}];
uniform float uAlpha; uniform float uSel; uniform float uPulse; uniform vec4 uCut; uniform vec4 uBand; uniform float uMode; uniform float uD0; uniform float uDens; uniform float uShell; uniform float uCap; uniform vec3 uCtr; uniform vec3 uScale;
varying vec3 vOP; varying vec3 vWP;`;
const FRAG_COLOR = `
float spotD = 0.0;
for (int i = 0; i < ${MAXS}; i++) { if (uSpot[i].w > 0.0) {
  float d = distance(vOP, uSpot[i].xyz) / uSpot[i].w;
  if (d < uFx[i].z && uMode < 0.5) discard;
  float w = (1.0 - smoothstep(0.55, 1.0, d)) * uFx[i].y;
  if (uFx[i].w == 1.0 || uFx[i].w == 3.0) w *= 0.35 + 0.65 * uPulse;
  diffuseColor.rgb = mix(diffuseColor.rgb, uSpotCol[i], w); spotD = max(spotD, w); } }
if (uBand.w > 0.0 && vOP.y > uBand.x && vOP.y < uBand.y && abs(vOP.x) < uBand.z) diffuseColor.rgb = vec3(0.10, 0.16, 0.20);
bool capped = false;
#ifdef CUT
if (dot(vWP, uCut.xyz) > uCut.w) discard;
if (!gl_FrontFacing && uCap > 0.5) {
  vec3 ray = vWP - cameraPosition; float dn = dot(ray, uCut.xyz); float t = (uCut.w - dot(cameraPosition, uCut.xyz)) / dn;
  if (dot(cameraPosition, uCut.xyz) > uCut.w && t > 0.0 && t < 1.0) {
    capped = true; } }
#else
if (uShell > 0.5 && uMode < 0.5 && !gl_FrontFacing) discard; // half-clear dense wall: only the faces turned to the viewer
#endif`;
const FRAG_OUT = `
vec3 outc = outgoingLight; float outa = uAlpha;
//TISSUE_OUT
if (capped) { outc = diffuseColor.rgb * 0.62 + vec3(0.10, 0.03, 0.03); outa = max(uAlpha, min(1.0, uAlpha * 3.0)); }
outc += vec3(0.10, 0.32, 0.42) * uSel;
if (uMode > 1.5) { float L = (distance(vWP, cameraPosition) - uD0) * (uDens + spotD * 0.05); outc = vec3(gl_FrontFacing ? -L : L); outa = 1.0; }
else if (uMode > 0.5) { // signed face count: each closed part adds its density where the plane runs through it
  vec3 ry = vWP - cameraPosition; vec3 P = cameraPosition + ry * ((uCut.w - dot(cameraPosition, uCut.xyz)) / dot(ry, uCut.xyz)); P = uCtr + (P - uCtr) / uScale; float v = uDens * 6.0;
  for (int i = 0; i < ${MAXS}; i++) { if (uSpot[i].w > 0.0) { float d = distance(P, uSpot[i].xyz) / uSpot[i].w; v += (1.0 - smoothstep(0.55, 1.0, d)) * uFx[i].y * 0.35; if (d < uFx[i].z) v = 0.0; } }
  outc = vec3(gl_FrontFacing ? -v : v); outa = 1.0; }
gl_FragColor = vec4(outc, outa);`;

/* Illustrative tissue surface, only for parts with a "tissue" field (1 ventricle, 2 atrium, 3 vessel, 4 valve, 5 papillary muscle).
   Colour, fibre grain, fat tint and gloss are drawn by this code. They are not data from the source meshes and move no vertex. */
const TISSUE_HEAD = `
#ifdef TISSUE
varying vec3 vON; varying vec2 vT; uniform vec3 uAxis; vec3 tG = vec3(0.0); float tR = 0.4; const mat3 TQ = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60); // turns the noise grid away from the fibre directions
float th(ivec3 p) { uvec3 q = uvec3(p) * uvec3(1597334673u, 3812015801u, 2798796415u); uint n = (q.x ^ q.y ^ q.z) * 1597334673u; n ^= n >> 15; return float(n & 0xffffu) / 32767.5 - 1.0; }
vec4 nd(vec3 x) { // value noise -1..1 and its gradient
  vec3 f = floor(x), w = x - f; ivec3 i = ivec3(f); vec3 u = w * w * (3.0 - 2.0 * w), du = 6.0 * w * (1.0 - w); ivec2 e = ivec2(0, 1);
  float a = th(i), b = th(i + e.yxx), c = th(i + e.xyx), d = th(i + e.xxy), k1 = b - a, k2 = c - a, k3 = d - a, k4 = a - b - c + th(i + e.yyx), k5 = a - c - d + th(i + e.xyy), k6 = a - b - d + th(i + e.yxy), k7 = -a + b + c + d - th(i + e.yyx) - th(i + e.xyy) - th(i + e.yxy) + th(i + e.yyy);
  return vec4(a + k1 * u.x + k2 * u.y + k3 * u.z + k4 * u.x * u.y + k5 * u.y * u.z + k6 * u.z * u.x + k7 * u.x * u.y * u.z, du * vec3(k1 + k4 * u.y + k6 * u.z + k7 * u.y * u.z, k2 + k5 * u.z + k4 * u.x + k7 * u.z * u.x, k3 + k6 * u.x + k5 * u.y + k7 * u.x * u.y)); }
#endif`;
const TISSUE_COLOR = `
#ifdef TISSUE
if (uMode < 0.5) {
  vec3 P = vOP, N = normalize(vON); bool face = false;
  #ifdef CUT
  if (!gl_FrontFacing && uCap > 0.5) { vec3 ry = vWP - cameraPosition; float t = (uCut.w - dot(cameraPosition, uCut.xyz)) / dot(ry, uCut.xyz); if (t > 0.0 && t < 1.0 && dot(cameraPosition, uCut.xyz) > uCut.w) { face = true; P = uCtr + (cameraPosition + ry * t - uCtr) / uScale; } }
  #endif
  float px = length(fwidth(P)), low = nd(TQ * P * 0.8 + 7.0).x, mid = nd(TQ * P * 2.3 + 3.0).x * 0.7 + nd(P * TQ * 4.9).x * 0.3;
  if (TISSUE == 1 || TISSUE == 2 || TISSUE == 5) {
    float outer = face ? 0.0 : smoothstep(0.35, 0.65, vT.y); vec3 c = normalize(cross(uAxis, N) + 1e-4), l = cross(N, c);
    vec3 D = TISSUE == 5 ? uAxis : TISSUE == 2 ? normalize(c + l * low * 0.8) : face ? c : normalize(c * 0.5 + l * mix(0.87, -0.87, outer)); // outer layer of the ventricles: oblique; inner layer: the other way
    vec4 s = vec4(0.0); for (int i = -3; i <= 3; i++) s += nd(TQ * (P + D * float(i) * 0.115) * 8.0); s /= 7.0; s.yzw = s.yzw * TQ; s.yzw -= D * dot(D, s.yzw); float vis = 1.0 - smoothstep(0.035, 0.10, px); s *= vis;
    vec3 base = diffuseColor.rgb * (TISSUE == 2 ? vec3(0.86, 0.62, 0.60) : vec3(0.72, 0.52, 0.50));
    base *= 1.0 + 0.16 * low + 0.10 * mid; base *= 1.0 + s.x * (face ? 0.95 : 0.65);
    if (!face) base = mix(base * vec3(1.25, 1.25, 1.2), base, max(outer, TISSUE == 5 ? 1.0 : 0.0));
    vec4 lob = nd(TQ * P * 5.0); lob.yzw = lob.yzw * TQ; float fat = face ? 0.0 : smoothstep(0.38, 0.95, vT.x + 0.13 * mid + 0.07 * lob.x + 0.10 * s.x) * outer;
    vec3 fc = vec3(0.80, 0.52, 0.20) * (1.0 + 0.14 * lob.x + 0.12 * low);
    diffuseColor.rgb = mix(base, fc, fat * 0.92); tG = mix(s.yzw * 0.34, lob.yzw * 0.17, fat); tR = mix(0.40, 0.33, fat) + 0.07 * mid;
  } else if (TISSUE == 3) { vec4 g = nd(P * 6.0); diffuseColor.rgb *= vec3(0.86, 0.80, 0.80) * (1.0 + 0.10 * mid + 0.07 * low); tG = g.yzw * 0.05; tR = 0.36; }
  else { vec4 g = nd(P * 5.0); diffuseColor.rgb *= vec3(0.98, 0.93, 0.86) * (1.0 + 0.07 * mid + 0.05 * g.x); tG = g.yzw * 0.06; tR = 0.32; }
}
#endif`;
const TISSUE_ROUGH = `
#ifdef TISSUE
roughnessFactor = tR;
#endif`;
const TISSUE_NORMAL = `
#ifdef TISSUE
{ vec3 gn = normalize(vON); vec3 g = tG - gn * dot(gn, tG); normal = normalize(normal - mat3(viewMatrix) * g * 0.55 * (gl_FrontFacing ? 1.0 : -1.0)); }
#endif`;
const TISSUE_OUT = `
#ifdef TISSUE
if (uMode < 0.5 && !capped) { vec3 V = normalize(vViewPosition), R = reflect(-V, normal); float F = 0.035 + 0.5 * pow(1.0 - clamp(dot(normal, V), 0.0, 1.0), 5.0); // wet surface: two soft lamps mirrored in it
  outc += F * (5.0 * smoothstep(0.80, 0.985, dot(R, normalize(vec3(-0.45, 0.65, 0.62)))) + 1.6 * smoothstep(0.55, 0.95, dot(R, normalize(vec3(0.8, 0.15, 0.5)))) + 0.35 * (0.5 + 0.5 * R.y)) * vec3(1.0, 0.97, 0.94); }
#endif`;

const FLOW_V = `
uniform vec3 uPath[${PATH}]; uniform float uT; uniform float uSpeed; uniform float uSpread; uniform float uSize;
uniform vec4 uBlock; uniform vec2 uLeak; uniform float uCount; uniform float uSwirl; uniform vec4 uWave; uniform float uStep;
attribute vec4 aR; varying float vS; varying float vK;
vec3 at(float s) { float f = clamp(s, 0.0, 1.0) * ${PATH - 1}.0; int i = int(min(floor(f), ${PATH - 2}.0)); return mix(uPath[i], uPath[i + 1], f - float(i)); }
void main() {
  float s = fract(aR.w + uT * uSpeed * (0.8 + 0.4 * aR.x)); vK = 1.0;
  if (uWave.x > 0.5) { float k = 0.8 + 0.4 * aR.x; s = fract(aR.w + uT * k); s = fract(s + uStep * k * (s < uWave.y ? uWave.w : uWave.z)); } // pulsed: into the ventricle in diastole, out of it in systole
  float width = uSpread;
  if (uBlock.y > 0.0) {
    if (uBlock.y > 0.985) { s = uBlock.x * (1.0 - pow(1.0 - s, 2.0)); }
    else { if (s > uBlock.x && aR.y < uBlock.y) vK = 0.0; width *= 1.0 - 0.85 * uBlock.y * exp(-pow((s - uBlock.x) / 0.07, 2.0));
      if (uSwirl > 0.0 && s > uBlock.x) width *= 1.0 + uSwirl * smoothstep(0.0, 0.12, s - uBlock.x); }
  }
  vec3 p = at(s); vec3 j = (aR.xyz - 0.5) * 2.0;
  p += j * width;
  if (uLeak.y > 0.0) { float k = max(0.0, s - uLeak.x) / max(0.001, 1.0 - uLeak.x); p += j * uLeak.y * k; p.y -= uLeak.y * 0.5 * k * k; vK *= 1.0 - 0.6 * k; }
  if (float(gl_VertexID) >= uCount) vK = 0.0;
  vS = s; vec4 mv = viewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv; gl_PointSize = vK > 0.0 ? uSize / -mv.z : 0.0;
}`;
const FLOW_F = `
uniform vec3 uC1; uniform vec3 uC2; uniform float uCs; uniform float uOp; varying float vS; varying float vK;
void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); if (r > 1.0 || vK <= 0.0) discard;
  vec3 c = mix(uC1, uC2, smoothstep(uCs - 0.04, uCs + 0.04, vS)); c *= 1.15 - 0.55 * r;
  gl_FragColor = vec4(c, uOp * vK);
  #include <colorspace_fragment>
}`;

/* ---------- engine ---------- */
export class Engine {
  constructor(canvas, opts = {}) {
    this.canvas = canvas; this.opts = opts; this.onSelect = opts.onSelect || (() => {}); this.onRender = opts.onRender || (() => {});
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.setClearColor(0, 0);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(32, 1, 1, 2000);
    const hemi = new THREE.HemisphereLight(0xfff4ec, 0x50404a, 1.7); this.scene.add(hemi);
    this.key = new THREE.DirectionalLight(0xffffff, 2.1); this.rim = new THREE.DirectionalLight(0xbfd4ff, .8);
    this.scene.add(this.key, this.rim, this.key.target, this.rim.target);
    this.root = new THREE.Group(); this.ctx = new THREE.Group(); this.bodyG = new THREE.Group(); this.ctx.visible = this.bodyG.visible = false; this.scene.add(this.root, this.ctx, this.bodyG);
    this.shared = { uBeat: { value: new THREE.Vector4(0, 0, 0, 0) }, uPulse: { value: 0 }, uCut: { value: new THREE.Vector4(1, 0, 0, 0) }, uMode: { value: 0 }, uD0: { value: 0 }, uMoveC: { value: new V3() }, uAxis: { value: new V3(0, 1, 0) }, uKin: { value: new THREE.Vector4(0, 0, 0, 0) }, uDead: { value: Array.from({ length: MAXS }, () => new THREE.Vector4()) }, uDeadK: { value: new Array(MAXS).fill(0) } };
    this.parts = new Map(); this.bodyPart = null; this.cut = { on: false, axis: 'x', pos: 50, flip: false }; this.explode = 0;
    this.t = 0; this.tGoal = 0; this.clock = 0; this.playing = false; this.coast = 0; this.rhythm = null; this.view = 'organ';
    this.cam = { target: new V3(), yaw: 0, pitch: 0, dist: 40, fit: 40 }; this.goal = null; this.selected = null;
    this._tmp = new V3(); this._tmp2 = new V3(); this._col = new THREE.Color(); this._ray = new THREE.Raycaster(); this._ndc = new THREE.Vector2();
    this._tick = this._tick.bind(this); this._raf = 0; this._last = 0; this.frame = { ms: 0, n: 0 };
    this._makeFlow(); this._bind(); this.resize();
    this._ro = new ResizeObserver(() => this.resize()); this._ro.observe(canvas.parentElement || canvas);
    canvas.addEventListener('webglcontextlost', this._lost = e => { e.preventDefault(); opts.onLost && opts.onLost(); });
  }

  /* ----- loading ----- */
  _material(p, cap, kin) {
    const u = { uSpot: { value: Array.from({ length: MAXS }, () => new THREE.Vector4()) }, uFx: { value: Array.from({ length: MAXS }, () => new THREE.Vector4()) }, uSpotCol: { value: Array.from({ length: MAXS }, () => new THREE.Color()) },
      uInflate: { value: 0 }, uCtr: { value: new V3() }, uScale: { value: new V3(1, 1, 1) }, uMove: { value: new THREE.Vector4(0, 0, 0, 0) }, uBand: { value: new THREE.Vector4(0, 0, 0, 0) }, uAlpha: { value: 1 }, uSel: { value: 0 }, uDens: { value: p.dens || .05 }, uCap: { value: cap ? 1 : 0 }, uShell: { value: 0 }, uKB: { value: new V3() } };
    Object.assign(u, this.shared);
    const m = new THREE.MeshStandardMaterial({ color: p.color, roughness: p.rough || .52, metalness: 0, side: THREE.DoubleSide }); m.forceSinglePass = true; if (p.tissue) m.defines.TISSUE = p.tissue; if (kin) m.defines.KIN = '';
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT_HEAD + '\n#ifdef TISSUE\nattribute vec2 aT; varying vec2 vT; varying vec3 vON;\n#endif').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>' + VERT_NORMAL).replace('#include <begin_vertex>', '#include <begin_vertex>' + VERT_BODY + '\n#ifdef TISSUE\nvT = aT; vON = objectNormal;\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + FRAG_HEAD + TISSUE_HEAD).replace('#include <color_fragment>', '#include <color_fragment>' + TISSUE_COLOR + FRAG_COLOR).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>' + TISSUE_ROUGH).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>' + TISSUE_NORMAL).replace('#include <opaque_fragment>', FRAG_OUT.replace('//TISSUE_OUT', TISSUE_OUT))
        .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', 'if (uMode < 0.5) { gl_FragColor = linearToOutputTexel(gl_FragColor); }');
    };
    m.customProgramCacheKey = () => 'batinah' + (m.defines && m.defines.CUT !== undefined ? 'C' : '') + (p.tissue || '') + (kin ? 'K' : '');
    return { m, u };
  }
  _mesh(o, p) {
    const q = b64(p.geo.v, Uint16Array), k = o.extent / 65535, pos = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) pos[i] = q[i] * k + o.origin[i % 3];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(b64(p.geo.i, Uint16Array), 1));
    g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
    const cap = p.cap !== 0 && !(p.src && p.src.derived), { m, u } = this._material(p, cap, !!(o.kin && p.id !== 'pericardium')), mesh = new THREE.Mesh(g, m); mesh.name = p.id; mesh.frustumCulled = false;
    const bb = g.boundingBox, c = bb.getCenter(new V3());
    return { def: p, id: p.id, mesh, u, bb, c, base: { opacity: p.opacity === undefined ? 1 : p.opacity, color: new THREE.Color(p.color) }, user: { hidden: false, alpha: null }, dir: new V3(), slots: null, stages: null };
  }
  _clear(group) { for (const m of [...group.children]) { group.remove(m); const p = this.parts.get(m.name); if (p && p.geo0) p.geo0.dispose(); m.geometry.dispose(); m.material.dispose(); } }
  loadOrgan(o, context) {
    this._clear(this.root); this._clear(this.ctx); this.parts.clear(); this.disease = null; this.selected = null; this.organ = o; this.rhythm = null; this.t = this.tGoal = 0;
    const box = new THREE.Box3();
    for (const d of o.parts) { const p = this._mesh(o, d); this.parts.set(d.id, p); this.root.add(p.mesh); if (p.base.opacity > .05) box.union(p.bb); }
    this.groups = new Map(); for (const p of this.parts.values()) { const k = p.def.of; if (!k) continue; let g = this.groups.get(k); if (!g) { g = { bb: new THREE.Box3(), c: new V3(), L: [] }; const own = this.parts.get(k); if (own) { g.L.push(own); g.bb.union(own.bb); own.group = g; } this.groups.set(k, g); } g.L.push(p); g.bb.union(p.bb); p.group = g; } for (const g of this.groups.values()) g.bb.getCenter(g.c); // split structures: members of one group
    this._tissue(o); this._kin(o); this.box = box; box.getCenter(this.center = new V3()); this.size = box.getSize(new V3()); this.shared.uMoveC.value.copy(this.center);
    if (o.motionCenter) this.shared.uMoveC.value.fromArray(o.motionCenter);
    for (const p of this.parts.values()) { p.dir.copy(p.c).sub(this.center); const l = p.dir.length() || 1; p.dir.multiplyScalar((.35 + .65 * l / this.size.length()) / l * this.size.length() * .55); const mv = p.def.move; if (mv) p.u.uMove.value.fromArray(mv); }
    if (context) for (const d of context.parts) { const p = this._mesh(context, d); this.ctx.add(p.mesh); }
    this._routesOff(); this.setCut({ on: false }); this.fitView(false); this._apply(0); this.invalidate();
  }
  // per point: closeness to a surface vessel (tints the fat of the grooves) and outer or inner side of the wall
  _tissue(o) {
    const L = [...this.parts.values()].filter(p => p.def.tissue); if (!L.length) return; const M = o.marks || {}; if (M.apex && M.mv && M.tv) this.shared.uAxis.value.set((M.mv[0] + M.tv[0]) / 2 - M.apex[0], (M.mv[1] + M.tv[1]) / 2 - M.apex[1], (M.mv[2] + M.tv[2]) / 2 - M.apex[2]).normalize();
    const G = new Map(), key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512, fl = Math.floor;
    for (const p of this.parts.values()) if (p.def.fat) { const a = p.mesh.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 3) { const k = key(fl(a[i]), fl(a[i + 1]), fl(a[i + 2])); let c = G.get(k); if (!c) G.set(k, c = []); c.push(a[i], a[i + 1], a[i + 2], p.def.fat); } }
    for (const p of L) { const g = p.mesh.geometry, a = g.attributes.position.array, n = g.attributes.normal.array, T = new Float32Array(a.length / 3 * 2);
      for (let i = 0, j = 0; i < a.length; i += 3, j += 2) { const x = a[i], y = a[i + 1], z = a[i + 2]; T[j + 1] = n[i] * (x - p.c.x) + n[i + 1] * (y - p.c.y) + n[i + 2] * (z - p.c.z) > 0 ? 1 : 0; if (p.def.tissue > 2) continue; let f = 0;
        for (let X = fl(x) - 1; X <= fl(x) + 1; X++) for (let Y = fl(y) - 1; Y <= fl(y) + 1; Y++) for (let Z = fl(z) - 1; Z <= fl(z) + 1; Z++) { const c = G.get(key(X, Y, Z)); if (c) for (let q = 0; q < c.length; q += 4) { const dx = c[q] - x, dy = c[q + 1] - y, dz = c[q + 2] - z, v = 1 - Math.sqrt(dx * dx + dy * dy + dz * dz) / c[q + 3]; if (v > f && dx * n[i] + dy * n[i + 1] + dz * n[i + 2] > -.12) f = v; } }
        T[j] = f; }
      g.setAttribute('aT', new THREE.BufferAttribute(T, 2)); }
  }
  _kin(o) {
    this.kin = null; this.shared.uKin.value.set(0, 0, 0, 0); if (!o.kin) return; const F = field([...this.parts.values()].map(p => ({ id: p.id, of: p.def.of, line: p.def.line, pos: p.mesh.geometry.attributes.position.array, nor: p.mesh.geometry.attributes.normal.array })), o.marks);
    for (const p of this.parts.values()) { const f = F.get(p.id); if (!f) continue; const g = p.mesh.geometry; g.setAttribute('aSys', new THREE.BufferAttribute(f.sys, 3)); g.setAttribute('aOwn', new THREE.BufferAttribute(f.own, 3)); g.setAttribute('aB', new THREE.BufferAttribute(f.b || new Float32Array(f.sys.length), 3)); p.u.uKB.value.fromArray(f.mask); }
    this.kin = { t0: 0, n: 0, P: null };
  }
  loadBody(b) { this._clear(this.bodyG); const p = this.bodyPart = this._mesh(b, b.parts[0]); this.bodySites = b.sites; if (b.shorts) p.u.uBand.value.set(b.shorts[0], b.shorts[1], b.shorts[2], 1); this.bodyG.add(p.mesh); this.bodyBox = p.bb; p.u.uAlpha.value = 1; }

  /* ----- references: "part", "part:u,v,w" (box fractions, snapped to surface), "part@t" (centre line), "mark:name", [x,y,z] ----- */
  resolve(ref, snap = true) {
    if (Array.isArray(ref)) return new V3().fromArray(ref);
    if (ref.startsWith('mark:')) { const m = this.organ.marks && this.organ.marks[ref.slice(5)]; if (!m) throw new Error('unknown mark ' + ref); return new V3().fromArray(m); }
    const at = ref.split('@'), co = ref.split(':'), id = (at.length > 1 ? at : co)[0], p = this.parts.get(id) && !(co.length > 1 && this.groups.has(id)) ? this.parts.get(id) : this.groups.get(id); if (!p) throw new Error('unknown part ' + ref);
    if (at.length > 1) { const L = p.def && p.def.line; if (!L) throw new Error('no line on ' + id); const f = +at[1] * (L.length - 1), i = Math.min(L.length - 2, Math.floor(f)); return new V3().fromArray(L[i]).lerp(new V3().fromArray(L[i + 1]), f - i); }
    if (co.length > 1) { const f = co[1].split(',').map(Number), v = new V3(lerp(p.bb.min.x, p.bb.max.x, f[0]), lerp(p.bb.min.y, p.bb.max.y, f[1]), lerp(p.bb.min.z, p.bb.max.z, f[2])); return snap ? this._snap(p, v) : v; }
    return p.c.clone();
  }
  _snap(p, v) { const o = new V3(), q = new V3(); let d = 1e9; for (const m of p.L || [p]) { const a = m.mesh.geometry.attributes.position; for (let i = 0; i < a.count; i++) { q.fromBufferAttribute(a, i); const e = q.distanceToSquared(v); if (e < d) { d = e; o.copy(q); } } } return o; }
  _path(list) {
    const pts = []; for (const r of list) {
      const m = typeof r === 'string' && r.match(/^(\w+)(~)?(?:@([\d.]+)-([\d.]+))?$/), p = m && this.parts.get(m[1]);
      if (p && p.def.line) { const a = m[3] ? +m[3] : 0, b = m[4] ? +m[4] : 1, seg = []; for (let i = 0; i <= 10; i++) seg.push(this.resolve(m[1] + '@' + lerp(a, b, i / 10))); if (m[2]) seg.reverse(); pts.push(...seg); }
      else pts.push(this.resolve(r));
    }
    if (pts.length < 2) throw new Error('route needs 2 points'); return new THREE.CatmullRomCurve3(pts, false, 'centripetal').getSpacedPoints(PATH - 1);
  }

  /* ----- disease ----- */
  // finer triangles only around small lesions of the open disease (at most MAXFINE extra in total); edges are split consistently, so no cracks
  _refine(p, L) {
    const base = p.geo0 || p.mesh.geometry; if (p.geo0) { if (p.mesh.geometry !== p.geo0) p.mesh.geometry.dispose(); p.mesh.geometry = p.geo0; } if (!L.length || this._fine <= 0) return;
    const P = Array.from(base.attributes.position.array), Nn = Array.from(base.attributes.normal.array); let J = Array.from(base.index.array); const n0 = J.length / 3;
    for (let pass = 0; pass < 5; pass++) {
      const mid = new Map(), near = (a, b) => { const x = (P[a * 3] + P[b * 3]) / 2, y = (P[a * 3 + 1] + P[b * 3 + 1]) / 2, z = (P[a * 3 + 2] + P[b * 3 + 2]) / 2, l = Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]); return L.some(([c, r]) => l > r / 2.4 && Math.hypot(x - c.x, y - c.y, z - c.z) < Math.max(r, l / 2) * 1.1); };
      const get = (a, b) => { const k = a < b ? a * 65536 + b : b * 65536 + a; let v = mid.get(k); if (v === undefined) { v = -1; if (near(a, b)) { v = P.length / 3; const n = [0, 1, 2].map(q => Nn[a * 3 + q] + Nn[b * 3 + q]), l = Math.hypot(...n) || 1; for (let q = 0; q < 3; q++) { P.push((P[a * 3 + q] + P[b * 3 + q]) / 2); Nn.push(n[q] / l); } } mid.set(k, v); } return v; };
      const O = []; for (let t = 0; t < J.length; t += 3) { let a = J[t], b = J[t + 1], c = J[t + 2], x = get(a, b), y = get(b, c), z = get(c, a); const n = (x >= 0) + (y >= 0) + (z >= 0);
        if (!n) O.push(a, b, c); else if (n === 3) O.push(a, x, z, x, b, y, z, y, c, x, y, z); else { while (n === 1 ? x < 0 : z >= 0) { [a, b, c, x, y, z] = [b, c, a, y, z, x]; } if (n === 1) O.push(a, x, c, x, b, c); else O.push(x, b, y, a, x, y, a, y, c); } }
      if (O.length === J.length || O.length / 3 - n0 > this._fine) break; J = O;
    }
    const add = J.length / 3 - n0; if (!add) return; this._fine -= add; const u = Math.max(...J) + 1, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P.slice(0, u * 3)), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(Nn.slice(0, u * 3)), 3)); g.setIndex(new THREE.BufferAttribute(Uint16Array.from(J), 1)); g.boundingBox = base.boundingBox; g.boundingSphere = base.boundingSphere; p.geo0 = base; p.mesh.geometry = g;
  }
  setDisease(d, id) { // compiles stages into flat slots, so that scrubbing allocates nothing
    this.disease = d; const S = d ? d.stages : []; this._fine = Math.min(MAXFINE, 7990 - this.organ.tris);
    for (const p of this.parts.values()) {
      const ids = []; const st = [{}].concat(S.map(s => (s.change && (s.change[p.id] || s.change[p.def.of])) || {}));
      for (const c of st) for (const sp of c.spots || []) if (!ids.includes(sp.id)) ids.push(sp.id);
      if (ids.length > MAXS) throw new Error('too many spots on ' + p.id);
      p.slots = ids; const first = id => { for (const c of st) for (const sp of c.spots || []) if (sp.id === id) return sp; };
      const where = ids.map(id => this.resolve(first(id).at, true)); this._refine(p, ids.map((id, i) => [where[i], first(id).r, st.some(c => (c.spots || []).some(s => s.id === id && s.bulge))]).filter(x => x[2] && x[1] < 2.3));
      const on = p.def.follow && this.parts.get(p.def.follow), base = on ? [{}].concat(S.map(s => (s.change && s.change[on.id]) || {})) : st;
      p.stages = st.map((c, si) => { const g = base[si];
        const sc = g.scale === undefined ? [1, 1, 1] : Array.isArray(g.scale) ? g.scale : [g.scale, g.scale, g.scale]; const grow = on && g.inflate ? 1 + g.inflate / (on.mesh.geometry.boundingSphere.radius * .75) : 1; // a thicker wall lifts the vessels on it
        return { opacity: c.opacity === undefined ? p.base.opacity : c.opacity, color: c.color ? new THREE.Color(c.color) : p.base.color.clone(), scale: grow === 1 ? sc : sc.map(x => x * grow), inflate: c.inflate || 0, shift: g.shift || [0, 0, 0], move: g.move === undefined ? 1 : g.move,
          spots: ids.map(id => { const f = first(id), sp = (c.spots || []).find(x => x.id === id); return { r: (sp || f).r, bulge: sp ? sp.bulge || 0 : 0, amt: sp ? (sp.amt === undefined ? 1 : sp.amt) : 0, hole: sp ? sp.hole || 0 : 0, pulse: ((sp || f).pulse ? 1 : 0) + ((sp || f).out ? 2 : 0), color: new THREE.Color((sp || f).color || '#7a1a1a') }; }) };
      });
      p.anchor = this._anchor(on || p, S);
      p.u.uCtr.value.copy(p.anchor);
      for (let i = 0; i < MAXS; i++) { const v = p.u.uSpot.value[i]; if (i < ids.length) v.set(where[i].x, where[i].y, where[i].z, 1); else v.set(0, 0, 0, 0); }
    }
    this._deadZones(d, id);
    this.flows = S.map(s => ((s.flow && s.flow.routes) || []).map(f => ({ f, pts: this._path(f.route).map(p => f.shift ? p.add(this._tmp.fromArray(f.shift)) : p), at: f.block ? f.block.at : 0 })));
    this._flowStage = -2; this.t = this.tGoal = 0; this._apply(0); this.invalidate();
  }
  _deadZones(d, disease) { // per stage: zones of the left ventricle that lost their squeeze
    this.dead = null; for (const v of this.shared.uDead.value) v.set(0, 0, 0, 0); this.shared.uDeadK.value.fill(0); if (!this.kin || !d) return;
    const L = d.stages.map(s => ((s.change && s.change.lv && s.change.lv.spots) || []).map(q => ({ id: q.id, r: q.r, k: still(disease, q), at: q.at })).filter(q => q.k)), ids = [...new Set(L.flat().map(q => q.id))]; if (!ids.length) return; if (ids.length > MAXS) throw new Error('too many still zones');
    const first = id => { for (const s of d.stages) for (const q of (s.change && s.change.lv && s.change.lv.spots) || []) if (q.id === id) return q; };
    ids.forEach((id, i) => { const c = this.resolve(first(id).at, true); this.shared.uDead.value[i].set(c.x, c.y, c.z, 1); }); this.dead = [[]].concat(L).map(l => ids.map(id => { const q = l.find(x => x.id === id); return { r: q ? q.r : first(id).r, k: q ? q.k : 0 }; }));
  }
  _anchor(p, S) { for (const s of S) { const c = s.change && (s.change[p.id] || s.change[p.def.of]); if (c && c.anchor) return this.resolve(c.anchor, false); } return p.group ? p.group.c : p.c; }
  get stageCount() { return this.disease ? this.disease.stages.length : 0; }
  stageIndex(t = this.tGoal) { return Math.round(t / 100 * this.stageCount) - 1; } // -1 = normal
  setStage(t, animate = true) { this.tGoal = clamp(t, 0, 100); if (!animate) { this.t = this.tGoal; this._apply(this.t); } this.coast = Math.max(this.coast, 3); this.invalidate(); }
  _apply(t) {
    const n = this.stageCount, f = t / 100 * n, i = Math.min(Math.floor(f), Math.max(0, n - 1)), k0 = n ? f - i : 0, k = this.kin ? ease(k0) : k0, j = Math.min(n, i + 1);
    if (this.dead) this.dead[i].forEach((a, z) => { const b = this.dead[j][z]; this.shared.uDead.value[z].w = Math.max(.01, lerp(a.r, b.r, k)); this.shared.uDeadK.value[z] = lerp(a.k, b.k, k); });
    for (const p of this.parts.values()) {
      const u = p.u, m = p.mesh.material; let op = p.base.opacity;
      if (p.stages && n) {
        const a = p.stages[i], b = p.stages[j]; op = lerp(a.opacity, b.opacity, k); m.color.lerpColors(a.color, b.color, k); u.uInflate.value = lerp(a.inflate, b.inflate, k);
        u.uScale.value.set(lerp(a.scale[0], b.scale[0], k), lerp(a.scale[1], b.scale[1], k), lerp(a.scale[2], b.scale[2], k)); const mv = p.def.move; if (mv) { const q = lerp(a.move, b.move, k); u.uMove.value.set(mv[0] * q, mv[1] * q, mv[2] * q, mv[3] * q); }
        p.mesh.position.set(lerp(a.shift[0], b.shift[0], k), lerp(a.shift[1], b.shift[1], k), lerp(a.shift[2], b.shift[2], k));
        for (let s = 0; s < p.slots.length; s++) { const x = a.spots[s], y = b.spots[s]; u.uSpot.value[s].w = Math.max(.001, lerp(x.r, y.r, k)); u.uFx.value[s].set(lerp(x.bulge, y.bulge, k), lerp(x.amt, y.amt, k), lerp(x.hole, y.hole, k), y.pulse); u.uSpotCol.value[s].lerpColors(x.color, y.color, k); }
      } else { m.color.copy(p.base.color); u.uInflate.value = 0; u.uScale.value.set(1, 1, 1); p.mesh.position.set(0, 0, 0); }
      const us = p.user; if (us.alpha !== null) op = us.alpha; if (us.hidden) op = 0;
      if (this.view === 'patient') op *= .9;
      u.uAlpha.value = op; m.transparent = op < .995; m.depthWrite = op > .6; u.uShell.value = this.organ.experimental && op < .995 ? 1 : 0; p.mesh.visible = op > .02; p.mesh.renderOrder = op < .995 ? 2 : 0;
      p.mesh.position.addScaledVector(p.dir, this.explode);
    }
    const si = n ? Math.round(f) - 1 : -1; if (si !== this._flowStage) { this._flowStage = si; this._setFlow(si); this._setSigns(si); }
  }

  /* ----- blood flow ----- */
  _makeFlow() {
    const g = this.flowGeo = new THREE.BufferGeometry(), a = new Float32Array(PARTICLES * 4); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < a.length; i++) a[i] = rnd();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PARTICLES * 3), 3)); g.setAttribute('aR', new THREE.BufferAttribute(a, 4));
    this.routes = []; for (let i = 0; i < ROUTES; i++) {
      const m = new THREE.ShaderMaterial({ vertexShader: FLOW_V, fragmentShader: FLOW_F, transparent: true, depthTest: false, depthWrite: false, uniforms: { uPath: { value: Array.from({ length: PATH }, () => new V3()) }, uT: { value: 0 }, uSpeed: { value: .2 }, uSpread: { value: .2 }, uSize: { value: 90 }, uBlock: { value: new THREE.Vector4() }, uLeak: { value: new THREE.Vector2(1, 0) }, uCount: { value: 0 }, uSwirl: { value: 0 }, uC1: { value: new THREE.Color() }, uC2: { value: new THREE.Color() }, uCs: { value: 2 }, uOp: { value: .9 }, uWave: { value: new THREE.Vector4() }, uStep: { value: 0 } } });
      const p = new THREE.Points(g, m); p.frustumCulled = false; p.visible = false; p.renderOrder = 9; this.routes.push(p); this.scene.add(p);
    }
  }
  _routesOff() { for (const r of this.routes) r.visible = false; this._flowStage = -2; }
  _setFlow(si) {
    const L = si >= 0 && this.flows ? this.flows[si] : null;
    this.routes.forEach((r, i) => {
      const e = L && L[i]; r.visible = !!e && this.view !== 'patient'; if (!e) return; const u = r.material.uniforms, f = e.f, scale = this.size.length() / 20;
      for (let k = 0; k < PATH; k++) u.uPath.value[k].copy(e.pts[k]);
      u.uSpeed.value = .22 * (f.speed === undefined ? 1 : f.speed); u.uSpread.value = f.spread === undefined ? .25 : f.spread; r.userData.cm = (f.size || 1) * .2 * scale; u.uCount.value = Math.min(PARTICLES, f.count || 160);
      if (f.block) u.uBlock.value.set(f.block.at, f.block.pct / 100, 0, 0); else u.uBlock.value.set(0, 0, 0, 0); u.uSwirl.value = f.turbulence || 0;
      if (f.leak) u.uLeak.value.set(f.leak.at, f.leak.spread); else u.uLeak.value.set(1, 0);
      const dr = this.kin && drive(f.route), w = u.uWave.value; w.set(0, 0, 0, 0); if (dr) { w.x = 1; w.y = dr.all ? (dr.all === 'dia' ? 2 : -1) : 0; if (dr.from) { const c = this.resolve(dr.from); let d = 1e9; e.pts.forEach((q, k) => { const l = q.distanceToSquared(c); if (l < d) { d = l; w.y = k / (PATH - 1); } }); } u.uT.value = 0; u.uStep.value = this.kin.P ? u.uSpeed.value * this.kin.P.T : 0; }
      u.uC1.value.set(f.color || '#e0242a'); u.uC2.value.set(f.color2 || f.color || '#e0242a'); u.uCs.value = f.color2 ? (f.changeAt === undefined ? .5 : f.changeAt) : 2;
    });
    const s = si >= 0 ? this.disease.stages[si] : null; this.rhythm = (s && s.rhythm) || (this.organ && this.organ.rhythm) || null;
  }

  /* ----- patient layer ----- */
  setView(v) { this.view = v; this.bodyG.visible = v === 'patient' && !!this.bodyPart; const p = this.bodyPart; if (p) { p.u.uAlpha.value = 1; } this.root.visible = v !== 'patient'; this._flowStage = -2; this._apply(this.t); this.fitView(true); this.invalidate(); }
  _setSigns(si) {
    const p = this.bodyPart; if (!p) return; const L = (si >= 0 && this.disease.stages[si].signs) || []; const u = p.u; let n = 0; p.mesh.material.color.copy(p.base.color);
    for (let i = 0; i < MAXS; i++) { u.uSpot.value[i].set(0, 0, 0, 0); u.uFx.value[i].set(0, 0, 0, 0); }
    for (const s of L) {
      if (s.site === 'skin') { p.mesh.material.color.lerp(this._col.set(s.color), s.amt === undefined ? .55 : s.amt); continue; }
      const at = this.bodySites[s.site]; if (!at) throw new Error('unknown site ' + s.site);
      if (n < MAXS) { u.uSpot.value[n].set(at[0], at[1], at[2], s.r || 4); u.uFx.value[n].set(s.bulge || 0, s.amt === undefined ? .85 : s.amt, 0, s.animation === 'pulse' ? 1 : 0); u.uSpotCol.value[n].set(s.color); n++; }
    }
  }

  /* ----- part tools ----- */
  select(id) { if (this.selected) this.selected.u.uSel.value = 0; const p = this.selected = id ? this.parts.get(id) || null : null; if (p) p.u.uSel.value = 1; this.onSelect(p ? p.def : null); this.invalidate(); }
  setHidden(id, h) { const p = this.parts.get(id); p.user.hidden = h; if (!h && p.base.opacity < .05 && p.user.alpha === null) p.user.alpha = .35; this._apply(this.t); this.invalidate(); }
  setAlpha(id, a) { const p = this.parts.get(id); p.user.alpha = a; p.user.hidden = false; this._apply(this.t); this.invalidate(); }
  isVisible(id) { const p = this.parts.get(id); return p.mesh.visible; }
  isolate(id) { for (const p of this.parts.values()) p.user.hidden = id ? p.id !== id : false; if (id) { const p = this.parts.get(id); if (p.base.opacity < .05 && p.user.alpha === null) p.user.alpha = .8; } this._apply(this.t); this.invalidate(); }
  setExplode(v) { this.explode = clamp(v, 0, 100) / 100; this._apply(this.t); this.invalidate(); }
  focus(id) { const p = this.parts.get(id); if (!p) return; const s = p.mesh.geometry.boundingSphere, r = Math.max(s.radius, this.size.length() * .08); this._go({ target: this._tmp.copy(s.center).add(p.mesh.position), dist: clamp(r / Math.sin(16 * Math.PI / 180) * 1.25, this.cam.fit / 6, this.cam.fit * 2) }); }
  setCut(c) {
    Object.assign(this.cut, c); const q = this.cut; const b = this.box; if (!b) return; if (q.on && q.through) this._plane(q); else { const a = q.axis, sg = q.flip ? -1 : 1, pos = lerp(b.min[a], b.max[a], q.pos / 100); this.shared.uCut.value.set(a === 'x' ? sg : 0, a === 'y' ? sg : 0, a === 'z' ? sg : 0, pos * sg); }
    for (const p of this.parts.values()) { const m = p.mesh.material, on = !!(m.defines && 'CUT' in m.defines), want = q.on && !(q.keep && (q.keep.includes(p.id) || q.keep.includes(p.def.of))); if (on !== want) { m.defines = m.defines || {}; if (want) m.defines.CUT = ''; else delete m.defines.CUT; m.needsUpdate = true; } }
    this.invalidate();
  }

  _plane(q) { const [a, b, c] = q.through.map(r => this.resolve(r, false)), n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); if (n.z < 0) n.negate(); if (q.flip) n.negate(); this.shared.uCut.value.set(n.x, n.y, n.z, n.dot(a) + (q.offset || 0)); }

  /* ----- camera ----- */
  fitView(animate) {
    const patient = this.view === 'patient' && this.bodyBox, b = patient ? this.bodyBox : this.box; if (!b) return; const s = b.getSize(this._tmp2), asp = this.camera.aspect || 1, h = Math.max(s.y, Math.max(s.x, s.z) / asp);
    const fit = h / 2 / Math.tan(16 * Math.PI / 180) * 1.12 + (patient ? 0 : Math.max(s.x, s.z) / 2); const d = (this.organ && this.organ.camera && this.organ.camera.dir) || [0, 0, 1];
    this.cam.fit = fit; const g = { target: b.getCenter(this._tmp), dist: fit, yaw: patient ? 0 : Math.atan2(d[0], d[2]), pitch: patient ? 0 : Math.atan2(d[1], Math.hypot(d[0], d[2])) };
    if (animate) this._go(g); else { this.cam.target.copy(g.target); this.cam.dist = g.dist; this.cam.yaw = g.yaw; this.cam.pitch = g.pitch; this.goal = null; this.invalidate(); }
  }
  preset(c) { // {yaw, pitch (deg), zoom, target}
    if (!c || this.view === 'patient') return; if (c.face && this.cut.on) { const n = this.shared.uCut.value; c = { ...c, yaw: Math.atan2(n.x, n.z) * 180 / Math.PI + (c.yaw || 0), pitch: Math.asin(clamp(n.y, -1, 1)) * 180 / Math.PI + (c.pitch || 0) }; } this._go({ target: c.target ? this.resolve(c.target, false) : this._tmp.copy(this.center), dist: this.cam.fit / clamp(c.zoom || 1, .5, 6), yaw: (c.yaw || 0) * Math.PI / 180, pitch: (c.pitch || 0) * Math.PI / 180 });
  }
  _go(g) {
    const c = this.cam, G = this._G || (this._G = { a: new V3(), b: new V3() }); G.a.copy(c.target); G.b.copy(g.target); G.d0 = c.dist; G.d1 = g.dist; G.y0 = c.yaw; G.y1 = g.yaw === undefined ? c.yaw : g.yaw; G.p0 = c.pitch; G.p1 = g.pitch === undefined ? c.pitch : g.pitch;
    G.y1 = G.y0 + Math.atan2(Math.sin(G.y1 - G.y0), Math.cos(G.y1 - G.y0)); G.k = 0; this.goal = G; if (this.opts.reducedMotion) G.k = .999; this.invalidate();
  }
  orbit(dx, dy) { this.goal = null; this.cam.yaw -= dx; this.cam.pitch = clamp(this.cam.pitch + dy, -1.5, 1.5); this.invalidate(); }
  zoomBy(f) { this.goal = null; this.cam.dist = clamp(this.cam.dist * f, this.cam.fit / 6, this.cam.fit * 2); this.invalidate(); }
  get zoom() { return this.cam.fit / this.cam.dist; }
  pan(dx, dy) { // pixels
    this.goal = null; const k = this.cam.dist * Math.tan(16 * Math.PI / 180) * 2 / (this.h || 1), e = this.camera.matrixWorld.elements;
    this.cam.target.x -= (e[0] * dx - e[4] * dy) * k; this.cam.target.y -= (e[1] * dx - e[5] * dy) * k; this.cam.target.z -= (e[2] * dx - e[6] * dy) * k; this.invalidate();
  }
  _place() {
    const c = this.cam, cp = Math.cos(c.pitch), p = this.camera.position; p.set(c.target.x + Math.sin(c.yaw) * cp * c.dist, c.target.y + Math.sin(c.pitch) * c.dist, c.target.z + Math.cos(c.yaw) * cp * c.dist);
    this.camera.near = Math.max(.1, c.dist / 60); this.camera.far = c.dist * 5 + 60; this.camera.updateProjectionMatrix(); this.camera.lookAt(c.target); this.camera.updateMatrixWorld();
    this.key.target.position.copy(c.target); this.rim.target.position.copy(c.target); const e = this.camera.matrixWorld.elements, d = c.dist;
    this.key.position.set(p.x + (-e[0] * .5 + e[4] * .7) * d, p.y + (-e[1] * .5 + e[5] * .7) * d, p.z + (-e[2] * .5 + e[6] * .7) * d); this.rim.position.set(c.target.x + e[0] * d - e[8] * d, c.target.y + e[1] * d, c.target.z + e[2] * d - e[10] * d);
  }
  _bind() {
    const c = this.canvas, P = new Map(); let moved = 0, pinch = 0, mx = 0, my = 0; c.style.touchAction = 'none';
    const on = (n, f, o) => { c.addEventListener(n, f, o); (this._off = this._off || []).push(() => c.removeEventListener(n, f, o)); };
    const two = () => { const [a, b] = [...P.values()]; return [Math.hypot(a.x - b.x, a.y - b.y), (a.x + b.x) / 2, (a.y + b.y) / 2]; };
    on('pointerdown', e => { c.setPointerCapture(e.pointerId); P.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.button === 1 || e.shiftKey }); moved = P.size > 1 ? 99 : 0; if (P.size === 2) [pinch, mx, my] = two(); });
    on('pointermove', e => {
      const q = P.get(e.pointerId); if (!q) return; const dx = e.clientX - q.x, dy = e.clientY - q.y; q.x = e.clientX; q.y = e.clientY; moved += Math.abs(dx) + Math.abs(dy);
      if (P.size === 1) { if (moved < 5) return; if (q.pan) this.pan(dx, dy); else this.orbit(dx * .008, dy * .008); } else if (P.size === 2) { const [d, x, y] = two(); if (pinch > 0 && d > 0) this.zoomBy(pinch / d); this.pan(x - mx, y - my); pinch = d; mx = x; my = y; }
    });
    const up = e => { if (!P.delete(e.pointerId)) return; if (P.size === 1) { pinch = 0; return; } if (e.type === 'pointerup' && moved < 6 && e.button === 0) this.pick(e.clientX, e.clientY); };
    on('pointerup', up); on('pointercancel', up); on('contextmenu', e => e.preventDefault());
    on('wheel', e => { e.preventDefault(); this.zoomBy(Math.exp(clamp(e.deltaY, -120, 120) * .0015)); }, { passive: false });
    on('keydown', e => {
      const k = e.key, s = .12; if (k === 'ArrowLeft') e.shiftKey ? this.pan(30, 0) : this.orbit(-s, 0); else if (k === 'ArrowRight') e.shiftKey ? this.pan(-30, 0) : this.orbit(s, 0); else if (k === 'ArrowUp') e.shiftKey ? this.pan(0, 30) : this.orbit(0, s); else if (k === 'ArrowDown') e.shiftKey ? this.pan(0, -30) : this.orbit(0, -s);
      else if (k === '+' || k === '=') this.zoomBy(.88); else if (k === '-') this.zoomBy(1.14); else if (k === '0' || k === 'Home') this.fitView(true); else if (k === 'Escape') this.select(null);
      else if (k === 'n' || k === 'p') { const ids = [...this.parts.keys()].filter(i => this.isVisible(i)); if (ids.length) { const i = this.selected ? ids.indexOf(this.selected.id) : -1; this.select(ids[(i + (k === 'n' ? 1 : -1) + ids.length) % ids.length]); } } else return; e.preventDefault();
    });
  }
  pick(x, y) {
    if (this.view === 'patient') return; const r = this.canvas.getBoundingClientRect(); this._ndc.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2); this._ray.setFromCamera(this._ndc, this.camera);
    const c = this.shared.uCut.value, hits = this._ray.intersectObjects(this.root.children, false).filter(h => h.object.visible && !(this.cut.on && h.point.x * c.x + h.point.y * c.y + h.point.z * c.z > c.w));
    const solid = hits.find(h => this.parts.get(h.object.name).u.uAlpha.value > .3) || hits[0]; this.select(solid ? solid.object.name : null);
  }
  project(id, out) { const p = this.parts.get(id); this._tmp.copy(p.c).add(p.mesh.position).project(this.camera); out.x = (this._tmp.x * .5 + .5) * this.w; out.y = (.5 - this._tmp.y * .5) * this.h; return out; }

  /* ----- loop ----- */
  play(on) { this.playing = on; this._last = 0; this.invalidate(); }
  invalidate() { if (!this._raf && !this._dead) this._raf = requestAnimationFrame(this._tick); }
  _tick(now) {
    this._raf = 0; const dt = this._last ? Math.min(.05, (now - this._last) / 1000) : .016; let more = false; const t0 = performance.now();
    if (this.goal) { const G = this.goal; G.k = Math.min(1, G.k + dt / .65); const k = ease(G.k), c = this.cam; c.target.lerpVectors(G.a, G.b, k); c.dist = lerp(G.d0, G.d1, k); c.yaw = lerp(G.y0, G.y1, k); c.pitch = lerp(G.p0, G.p1, k); if (G.k >= 1) this.goal = null; else more = true; }
    if (this.t !== this.tGoal) { const d = this.tGoal - this.t, step = (this.kin ? Math.max(75 / Math.max(1, this.stageCount), Math.abs(d) * 1.1) : 130) * dt; this.t = this.opts.reducedMotion || Math.abs(d) <= step ? this.tGoal : this.t + Math.sign(d) * step; this._apply(this.t); more = true; }
    if (this.playing || this.coast > 0) { if (!this.playing) this.coast -= dt; this.clock += dt; this._beat(this.clock); for (const r of this.routes) if (r.visible && r.material.uniforms.uWave.value.x < .5) r.material.uniforms.uT.value = this.clock; more = true; }
    this.render(); this._last = more ? now : 0; this.frame.ms = performance.now() - t0; this.frame.n++; if (more) this.invalidate();
  }
  render() { this._place(); const px = this.h * this.renderer.getPixelRatio() / (2 * Math.tan(16 * Math.PI / 180)); for (const r of this.routes) if (r.visible) r.material.uniforms.uSize.value = r.userData.cm * px; this.renderer.render(this.scene, this.camera); this.onRender(this); }
  _beat(t) {
    this.shared.uPulse.value = .5 + .5 * Math.sin(t * 5); const r = this.rhythm, b = this.shared.uBeat.value; if (!r) { b.set(0, 0, 0, 0); return; } if (this.kin) { this._heart(t, r); return; }
    const T = 60 / (r.hr || 72), amp = r.amp === undefined ? 1 : r.amp; let ph = (t / T) % 1, a = 0, v = 0;
    const bump = (x, c, w) => { const d = (x - c) / w; return d > -1 && d < 1 ? .5 + .5 * Math.cos(d * Math.PI) : 0; };
    if (r.type === 'af') { const n = Math.floor(t / T), h = Math.abs(Math.sin(n * 12.9898) * 43758.5453) % 1; v = bump(ph, .25 + .25 * h, .22); a = .12 * Math.sin(t * 38) + .08 * Math.sin(t * 53); }
    else if (r.type === 'block') { v = bump(ph, .3, .2); a = bump((t / (60 / (r.atrial || 80))) % 1, .2, .14); } else if (r.type === 'arrest') { v = .05 * Math.sin(t * 30); a = 0; }
    else { a = bump(ph, .12, .12); v = bump(ph, .4, .2); }
    b.set(-.085 * v * amp, -.07 * a, .5 - .5 * Math.cos(t * 2 * Math.PI * (r.rr || 14) / 60), 0);
  }
  _heart(t, r) { // organ with "kin": timed phases of the cycle instead of a plain swelling
    const K = this.kin, u = this.shared.uKin.value, amp = r.amp === undefined ? 1 : r.amp; this.shared.uBeat.value.set(0, 0, 0, 0);
    if (r.type === 'arrest') { u.set(.05 + .035 * Math.sin(t * 31), 0, 0, 0); K.P = null; return; }
    const next = () => { const h = Math.abs(Math.sin(++K.n * 12.9898) * 43758.5453) % 1; K.P = phases((r.hr || 72) * (r.type === 'af' ? .78 + .5 * h : 1)); K.r = r; for (const q of this.routes) { const v = q.material.uniforms; if (v.uWave.value.x > .5) { v.uT.value += v.uStep.value; v.uStep.value = v.uSpeed.value * K.P.T; } } };
    if (!K.P || t < K.t0 || t - K.t0 > 5) { next(); K.t0 = t; } while (t - K.t0 >= K.P.T) { K.t0 += K.P.T; next(); }
    const solo = r.type === 'af' || r.type === 'block', B = beat(t - K.t0, K.P, !solo); let a = B.a;
    if (r.type === 'af') a = .10 + .05 * Math.sin(t * 38) + .04 * Math.sin(t * 53); else if (r.type === 'block') { const q = (t * (r.atrial || 80) / 60) % 1 * 60 / (r.atrial || 80); a = q < .11 ? Math.sin(q / .11 * Math.PI / 2) : q < .23 ? Math.cos((q - .11) / .12 * Math.PI / 2) : 0; }
    u.set(B.s * amp, a, B.av, B.sl * (.55 + .45 * amp)); for (const q of this.routes) { const w = q.material.uniforms.uWave.value; if (w.x > .5) { w.z = B.fs; w.w = B.fd; } }
  }
  resize() { const e = this.canvas.parentElement || this.canvas, w = e.clientWidth || 300, h = e.clientHeight || 300; if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); this.renderer.setSize(w, h, false); const z = this.cam.fit / this.cam.dist; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); if (this.box) { const g = this.goal, c = this.cam, y = c.yaw, p = c.pitch, k = this._tmp2.copy(c.target).clone(); this.fitView(false); if (!g) { c.yaw = y; c.pitch = p; c.target.copy(k); c.dist = c.fit / z; } } this.invalidate(); }
  reset() { for (const p of this.parts.values()) { p.user.hidden = false; p.user.alpha = null; } this.explode = 0; this.select(null); this.coast = 0; this.playing = false; this.setCut({ on: false, axis: 'x', pos: 50, flip: false }); this.setStage(0); this.coast = 0; this.shared.uBeat.value.set(0, 0, 0, 0); this.shared.uKin.value.set(0, 0, 0, 0); this.fitView(true); }
  screenshot() { this.render(); return new Promise(r => this.canvas.toBlob(r, 'image/png')); }
  info() { const i = this.renderer.info; return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, programs: i.programs.length }; }

  /* ----- simulated imaging: drawn from the current state of the model, never a patient's image ----- */
  imaging(spec, cv) {
    const g = cv.getContext('2d'); if (spec.type === 'ECG') return drawECG(g, cv.width, cv.height, spec);
    const W = cv.width, H = cv.height, xr = spec.type === 'XRAY', r = this.renderer; const st = { on: this.cut.on, axis: this.cut.axis, pos: this.cut.pos, flip: this.cut.flip, through: this.cut.through || null, keep: this.cut.keep || null, offset: this.cut.offset || 0 }, cam = this.camera, cs = this.cam, keep = [cs.dist, cs.yaw, cs.pitch, cs.target.clone(), cam.aspect];
    const wide = this.ctx.children.length > 0 && spec.type !== 'US' && spec.context !== false, box = wide ? this._ctxBox() : this.box, s = box.getSize(new V3()), axis = spec.axis || (xr ? 'z' : 'y');
    this.ctx.visible = wide; const seen = []; for (const p of this.parts.values()) { seen.push(p.mesh.visible, p.mesh.material.transparent, p.u.uDens.value); const o = spec.density && (spec.density[p.id] === undefined ? spec.density[p.def.of] : spec.density[p.id]); p.u.uDens.value = o !== undefined ? o : xr ? (p.def.xr === undefined ? p.def.dens || .05 : p.def.xr) : p.def.dens || .05; const solid = p.u.uCap.value > 0 || p.def.closed; p.mesh.visible = solid && p.u.uDens.value !== 0 && (xr && p.def.xr > 0 && !p.def.only || p.u.uAlpha.value > .02); } const cd = this.ctx.children.map(m => m.visible), hd = (spec.hide || []).concat(this.organ.ctxHide || []); for (const m of this.ctx.children) if (hd.includes(m.name)) m.visible = false;
    const list = [...this.parts.values()].map(p => p.mesh).concat(wide ? this.ctx.children : []); const rv = this.root.visible, bv = this.bodyG.visible; this.root.visible = true; this.bodyG.visible = false; const fl = this.routes.map(q => q.visible); this.routes.forEach(q => { q.visible = false; });
    const ex = this.explode; if (ex) { this.explode = 0; } this.shared.uMode.value = xr ? 2 : 1; const sel = this.selected; if (sel) sel.u.uSel.value = 0;
    if (!xr) { const c = wide ? this.ctx.children.map(m => m.material) : []; this.setCut({ on: true, axis, flip: axis === 'y' && !spec.through, pos: spec.pos === undefined ? 50 : spec.pos, through: spec.through || null, keep: null, offset: spec.offset || 0 }); for (const m of c) if (!m.defines || !('CUT' in m.defines)) { m.defines = m.defines || {}; m.defines.CUT = ''; m.needsUpdate = true; } }
    else { if (st.on) this.setCut({ on: false }); } if (xr) for (const m of this.ctx.children) if (m.material.defines && 'CUT' in m.material.defines) { delete m.material.defines.CUT; m.material.needsUpdate = true; }
    { for (const m of list) { m.material.blending = THREE.CustomBlending; m.material.blendSrc = THREE.OneFactor; m.material.blendDst = THREE.OneFactor; m.material.blendEquation = THREE.AddEquation; m.material.depthTest = false; m.material.transparent = true; } if (ex) this._apply(this.t); }
    const u = axis === 'x' ? s.z : s.x, v = axis === 'y' ? s.z : s.y; cam.aspect = W / H; cs.target.copy(box.getCenter(new V3())); cs.dist = Math.max(v, u / cam.aspect) / 2 / Math.tan(16 * Math.PI / 180) * 1.06 + (axis === 'x' ? s.x : axis === 'y' ? s.y : s.z) / 2 / (xr ? 1 : 2) / (spec.zoom || 1); cs.dist /= spec.zoom || 1; cs.yaw = axis === 'x' ? Math.PI / 2 : 0; cs.pitch = axis === 'y' ? .0005 - Math.PI / 2 : 0; /* axial slices are seen from the feet: front on top, patient's left on the right */ if (spec.through && !xr) { const n = this.shared.uCut.value; cs.yaw = Math.atan2(n.x, n.z); cs.pitch = Math.asin(clamp(n.y, -1, 1)); cs.dist = s.length() * 1.72 / (spec.zoom || 1); } if (spec.center) cs.target.copy(this.resolve(spec.center, false));
    this._place(); this.shared.uD0.value = cs.dist; const rt = this._rt && this._rt.width === W && this._rt.height === H ? this._rt : (this._rt && this._rt.dispose(), this._rt = new THREE.WebGLRenderTarget(W, H, { type: xr ? THREE.HalfFloatType : THREE.HalfFloatType }));
    r.setRenderTarget(rt); r.clear(); r.render(this.scene, cam); const buf = this._buf && this._buf.length === W * H * 4 ? this._buf : (this._buf = new Uint16Array(W * H * 4)); r.readRenderTargetPixels(rt, 0, 0, W, H, buf); r.setRenderTarget(null);
    let mark = spec.mark ? this.resolve(spec.mark) : null; if (mark && !xr) { const c = this.shared.uCut.value; if (Math.abs(mark.x * c.x + mark.y * c.y + mark.z * c.z - c.w) > 2.5) mark = null; } if (mark) mark.project(cam); const blobs = (spec.opac || []).map(b => { const p = this.resolve(b.at, false), e = cam.matrixWorld.elements, q = p.clone(); q.x += e[0] * b.r; q.y += e[1] * b.r; q.z += e[2] * b.r; p.project(cam); q.project(cam); return { x: (p.x * .5 + .5) * W, y: (.5 - p.y * .5) * H, r: Math.abs(q.x - p.x) * .5 * W, v: b.v, sy: b.sy || 1, flat: b.flat || 0 }; }); this.ctx.children.forEach((m, k) => { m.visible = cd[k]; });
    this.shared.uMode.value = 0; let i = 0; for (const p of this.parts.values()) { p.mesh.visible = seen[i++]; p.mesh.material.transparent = seen[i++]; p.u.uDens.value = seen[i++]; } for (const m of list) { m.material.blending = THREE.NormalBlending; m.material.depthTest = true; }
    this.root.visible = rv; this.bodyG.visible = bv; this.ctx.visible = false; this.routes.forEach((q, k) => { q.visible = fl[k]; }); this.explode = ex; if (sel) sel.u.uSel.value = 1; this.setCut(st); [cs.dist, cs.yaw, cs.pitch] = keep; cs.target.copy(keep[3]); cam.aspect = keep[4]; this._apply(this.t); this._place(); this.invalidate();
    const im = g.createImageData(W, H), d = im.data, h2f = THREE.DataUtils.fromHalfFloat, us = spec.type === 'US', mri = spec.type === 'MRI'; let sd = 11;
    const N = W * H, F = this._F && this._F.length === N ? this._F : (this._F = new Float32Array(N)), O = this._O && this._O.length === N ? this._O.fill(0) : (this._O = new Uint8Array(N)); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) F[y * W + x] = h2f(buf[((H - 1 - y) * W + x) * 4]);
    let gain = .55; if (xr) { const srt = Float32Array.from(F).sort(); gain = 1.9 / Math.max(.2, srt[N * .985 | 0]); }
    else { // outside = empty pixels reachable from the border through gaps wider than 9 pixels, so chambers stay closed at vein and valve openings
      const B = new Uint8Array(N), Q = [], g0 = 4; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (Math.abs(F[y * W + x]) >= .01) for (let k = Math.max(0, x - g0); k <= Math.min(W - 1, x + g0); k++) B[y * W + k] = 1; const D = B.slice(); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (B[y * W + x]) for (let k = Math.max(0, y - g0); k <= Math.min(H - 1, y + g0); k++) D[k * W + x] = 1;
      const push = i => { if (!O[i] && !D[i]) { O[i] = 1; Q.push(i); } }; for (let x = 0; x < W; x++) { push(x); push(N - 1 - x); } for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); } while (Q.length) { const i = Q.pop(), x = i % W; if (x) push(i - 1); if (x < W - 1) push(i + 1); if (i >= W) push(i - W); if (i < N - W) push(i + W); }
      for (let r = 0; r < g0 + 2; r++) { B.set(O); for (let i = W; i < N - W; i++) if (!B[i] && Math.abs(F[i]) < .01 && (B[i - 1] || B[i + 1] || B[i - W] || B[i + W])) O[i] = 1; } }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const q = ((H - 1 - y) * W + x) * 4, o = (y * W + x) * 4; const ix = y * W + x; let val = F[ix]; const out = O[ix], fluid = !xr && !out && val > .01 && val < .05; sd = (sd * 16807) % 2147483647; const n = sd / 2147483647 - .5;
      if (xr) { for (const b of blobs) { const e = Math.hypot((x - b.x) / b.r, (y - b.y) / (b.r * b.sy)); if (e < 1) val += b.v * (b.flat ? Math.min(1, (1 - e) * 6) : (1 - e * e) * (1 - e * e)); } val = Math.min(.97, 1.12 * Math.pow(1 - Math.exp(-Math.max(0, val) * gain), 1.95)); } else if (us) { const rim = fluid && (O[ix + 2] || O[ix - 2] || O[ix + 2 * W] || O[ix - 2 * W]); val = out ? .13 : rim ? .95 : fluid || val < .01 ? .035 : .28 + val * .6; val = val * (.55 + 1.1 * (n + .5)); const X = (x - W / 2) / H, Y = y / H + .04; if (Math.abs(Math.atan2(X, Y)) > .72 || Math.hypot(X, Y) > 1.02) val = 0; } else { for (const b of blobs) { const e = Math.hypot((x - b.x) / b.r, (y - b.y) / (b.r * b.sy)); if (e < 1 && !out) val += b.v * Math.min(1, (1 - e) * 4); } if (!wide) val = out ? .03 : fluid ? (mri ? .8 : .16) : val < .01 ? (mri ? .72 : .86) : val * (mri ? 1.15 : 1.15); else if (mri) val = Math.pow(Math.max(0, val), .8) * 1.1; }
      const c = clamp((val + n * (us ? .04 : .05)) * 255, 0, 255); d[o] = d[o + 1] = d[o + 2] = c; d[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    if (mark) { const X = (mark.x * .5 + .5) * W, Y = (.5 - mark.y * .5) * H; g.strokeStyle = '#ffd34d'; g.lineWidth = 2; g.beginPath(); g.arc(X, Y, Math.min(W, H) * .09, 0, 7); g.stroke(); }
    return true;
  }
  _ctxBox() { const b = new THREE.Box3(); for (const m of this.ctx.children) b.union(m.geometry.boundingBox); return b; }
  dispose() { this._dead = true; cancelAnimationFrame(this._raf); (this._off || []).forEach(f => f()); this._ro.disconnect(); this.canvas.removeEventListener('webglcontextlost', this._lost); this._clear(this.root); this._clear(this.ctx); this._clear(this.bodyG); this.flowGeo.dispose(); this.routes.forEach(r => r.material.dispose()); if (this._rt) this._rt.dispose(); this.renderer.dispose(); }
}

/* ---------- schematic ECG ---------- */
export function drawECG(g, W, H, e) {
  g.fillStyle = '#fff6f3'; g.fillRect(0, 0, W, H); const mm = W / 75; // 3 seconds at 25 mm/s
  for (let k = 0; k < 2; k++) { g.strokeStyle = k ? '#eba79c' : '#f6d5ce'; g.lineWidth = k ? 1 : .6; g.beginPath(); const s = mm * (k ? 5 : 1); for (let x = 0; x <= W; x += s) { g.moveTo(x, 0); g.lineTo(x, H); } for (let y = 0; y <= H; y += s) { g.moveTo(0, y); g.lineTo(W, y); } g.stroke(); }
  const L = e.leads && e.leads.length ? e.leads : [{ n: 'II' }], rh = H / L.length, mv = Math.min(rh / 3.4, mm * 10);
  const G = (x, c, w) => Math.exp(-((x - c) * (x - c)) / (2 * w * w));
  L.forEach((l, li) => {
    const q = Object.assign({ hr: 75, p: .15, pr: .16, q: -.08, r: 1, s: -.2, qrs: .09, st: 0, t: .28, prd: 0, rhythm: 'sinus' }, e, l), y0 = rh * (li + .62), beats = []; let t = -.3, i = 0; const T = 60 / q.hr;
    while (t < 3.4) { const h = Math.abs(Math.sin(++i * 12.9898) * 43758.5453) % 1; let r = 1; if (q.rhythm === 'wenckebach' && i % 4 === 0) r = 0; if (q.alternans && i % 2) r = 1 - q.alternans; if (r) beats.push([t, r]); t += q.rhythm === 'af' ? T * (.62 + .76 * h) : T; }
    g.strokeStyle = '#1b1b22'; g.lineWidth = 1.6; g.lineJoin = 'round'; g.beginPath();
    for (let x = 0; x <= W; x += 1) {
      const s = x / W * 3; let v = 0; const w = q.qrs / 5.2;
      if (q.rhythm === 'vf') v = .45 * Math.sin(s * 31) * Math.sin(s * 7.3 + 1) + .3 * Math.sin(s * 43 + 2); else if (q.rhythm === 'tdp') v = 1.1 * Math.sin(s * 2 * Math.PI * q.hr / 60) * Math.sin(s * 2.4 + .5); else if (q.run && s > q.run[0] && s < q.run[1]) v = .9 * Math.sin((s - q.run[0]) * 2 * Math.PI * q.run[2] / 60); else if (q.rhythm === 'vt') v = .9 * Math.sin(s * 2 * Math.PI * q.hr / 60) + .2 * Math.sin(s * 4 * Math.PI * q.hr / 60); else if (q.rhythm === 'asystole') v = .02 * Math.sin(s * 3);
      else {
        if (q.rhythm === 'af') v += .05 * Math.sin(s * 41) + .04 * Math.sin(s * 57 + 1); if (q.rhythm === 'flutter') v += .22 * (1 - 2 * ((s * 5) % 1)); if (q.rhythm === 'chb') { const c = (s + .2) % .75; v += q.p * G(c, .1, .025); }
        for (const [b, r] of beats) { const d = s - b; if (d < -.4 || d > .75) continue; if (!['af', 'flutter', 'chb'].includes(q.rhythm)) { v += q.p * G(d, -q.pr + .02, .024) * r; if (q.prd) v += q.prd * (d > -q.pr + .06 && d < -.03 ? 1 : 0); }
          v += r * (q.q * G(d, -2.1 * w, w * .8) + q.r * G(d, 0, w) + q.s * G(d, 2.2 * w, w)); if (q.rsr) v += q.rsr * G(d, 3.6 * w, w); if (q.delta) v += q.delta * G(d, -3 * w, w * 1.6);
          const e0 = 2.6 * w + .02; if (q.st && d > e0 * .6) v += r * q.st * Math.min(1, (d - e0 * .6) / .03) * (d < .2 ? 1 : Math.max(0, 1 - (d - .2) / .14)); v += r * q.t * G(d, (q.qt || .36) - .08, q.tw || .045); if (q.u) v += q.u * G(d, (q.qt || .36) + .08, .03); if (q.osborn) v += q.osborn * G(d, 4 * w, w * 1.1); }
      }
      const y = y0 - v * mv; x ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke(); g.fillStyle = '#1b1b22'; g.font = '600 ' + Math.round(clamp(rh * .16, 11, 16)) + 'px system-ui, sans-serif'; g.textAlign = 'left'; g.direction = 'ltr'; g.fillText(q.n || '', 6, rh * li + 16);
  });
  return true;
}
export { THREE };
