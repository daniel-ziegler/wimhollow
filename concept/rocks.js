// Rocks for the concept pictures. A rock is what lies inside a set of planes, and its light, cracks and moss are painted on it by one shader.
import * as THREE from 'three';
import { INK_VALUES, marks, shadow, SOLID } from '../src/client/view/ink';
import { GRAIN_GLSL, SKY_GLSL } from '../src/client/view/sky';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const MOST = 34, NOTCH = 4, NEAR = 7;
const lin = hex => { const c = new THREE.Color(hex); return V(c.r, c.g, c.b); };

/** The planes of one rock. size = half its width, its height above the ground, half its depth. */
function planesOf({ size: [w, h, d], seed, look, flat = .5, turn = 0, level = false }) {
  const r = rng(seed), between = (a, b) => a + (b - a) * r(), S = V(w, h, d), planes = [];
  const add = (n, share) => { n.normalize(); const q = V(n.x * S.x, n.y * S.y, n.z * S.z).length() * share; n.applyAxisAngle(V(0, 1, 0), turn); planes.push([n.x, n.y, n.z, q]); return n; };
  // One broad top that leans a little, then sides all around, then the slopes between them.
  if (level) add(V(0, 1, 0), .8); else add(V(between(-.28, .12), 1, between(-.05, .3)), between(.8, .9) - flat * .12);
  const sides = look.sides;
  for (let i = 0; i < sides; i++) { const a = (i + between(-.32, .32)) / sides * 6.283; add(V(Math.cos(a) / w, between(-.08, .28) / h, Math.sin(a) / d), between(.78, .97)); }
  for (let i = 0; i < look.slopes; i++) { const a = (i + between(-.4, .4)) / look.slopes * 6.283 + .5; add(V(Math.cos(a) / w, between(.45, 1.5) / h, Math.sin(a) / d), between(.8, .95)); }
  // Chips: small cuts right across an edge or a corner.
  planes.push([0, -1, 0, .3 * h]);
  const base = planes.length - 1;
  for (let i = 0; i < look.chips && planes.length < MOST; i++) {
    const a = planes[Math.floor(r() * base)], b = planes[Math.floor(r() * base)], n = V(a[0] + b[0], a[1] + b[1], a[2] + b[2]);
    if (a === b || n.length() < .7) { continue; }
    n.x += between(-.3, .3); n.y += between(-.1, .3); n.z += between(-.3, .3); n.normalize();
    let far = 0; for (let k = 0; k < 500; k++) { const u = r() * 2 - 1, t = r() * 6.283, q = Math.sqrt(1 - u * u), dir = V(q * Math.cos(t), u, q * Math.sin(t)); far = Math.max(far, dir.dot(n) * reach(planes, [], dir, 60)); }
    planes.push([n.x, n.y, n.z, far - between(.03, .1) * Math.min(w, h * 1.3)]);
  }
  // Ledges: a step broken out of the side, open to the front so that people see it.
  const ledges = [];
  for (let i = 0; i < look.ledges; i++) {
    const a = .73 + between(-1.1, 1.1) + (i % 2 ? .5 : -.3), side = V(Math.sin(a), between(-.05, .2), Math.cos(a)).normalize(), up = V(between(-.35, .35), 1, between(-.1, .5)).normalize();
    const out = Math.hypot(side.x * w, side.z * d);
    ledges.push([side.x, side.y, side.z, out * between(.52, .72), up.x, up.y, up.z, h * between(.3, .62)]);
  }
  return { planes, ledges };
}
/** How far it is from the middle to the surface in one direction, with the edges worn round. */
function reach(planes, ledges, dir, sharp) {
  let far = 9; for (const [x, y, z, d] of planes) { const k = x * dir.x + y * dir.y + z * dir.z; if (k > 1e-4) far = Math.min(far, d / k); }
  for (const l of ledges) { const a = l[0] * dir.x + l[1] * dir.y + l[2] * dir.z, b = l[4] * dir.x + l[5] * dir.y + l[6] * dir.z; if (a > 1e-3 && b > 1e-3) far = Math.min(far, Math.max(l[3] / a, l[7] / b)); }
  let lo = far * .6, hi = far;
  const inside = t => { let s = 0; for (const [x, y, z, d] of planes) s += Math.exp(sharp * ((x * dir.x + y * dir.y + z * dir.z) * t - d)); for (const l of ledges) s += Math.exp(sharp * Math.min((l[0] * dir.x + l[1] * dir.y + l[2] * dir.z) * t - l[3], (l[4] * dir.x + l[5] * dir.y + l[6] * dir.z) * t - l[7])); return s < 1; };
  for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (inside(m)) lo = m; else hi = m; }
  return lo;
}

/** Where a rock has split. The first split runs in from the side of the rock and dies out on its face. The others start at one before them and run away from it, as real joints do. */
function splitsOf(planes, ledges, { seed, size: [w, h], turn = 0 }, big, look) {
  const many = look.splits?.[w > 1 ? 0 : w > .5 ? 1 : 2] ?? 0, r = rng(seed * 7 + 3), between = (a, b) => a + (b - a) * r(), out = [], RIGHT = V(.743, 0, -.669);
  const lean = between(.12, .55) * (r() < .5 ? -1 : 1), from = r() < .5 ? -1 : 1;
  for (let i = 0; i < Math.floor(many + r()); i++) {
    const parent = i ? 0 : -1, side = i % 2 ? 1 : -1, across = i ? from * -between(.0, .42) + (i > 1 ? from * .5 : 0) : between(-.15, .15);
    const dir = V(.669 * .8, between(.8, 1.2), .743 * .8).addScaledVector(RIGHT, across).normalize(), at = dir.clone().multiplyScalar(reach(planes, ledges, dir, 60));
    const u = RIGHT.clone().addScaledVector(dir, -RIGHT.dot(dir)).normalize(), v = dir.clone().cross(u).normalize(); if (v.y < 0) v.negate();
    // Along the face: nearly level for the first one, and steep for those that break off from it.
    const a = i ? lean + 1.571 * -side + between(-.38, .38) : lean + (from > 0 ? 0 : Math.PI), run = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)).normalize(), n = run.clone().cross(dir).normalize();
    if (i && n.dot(out[0].n) > 9) continue;
    out.push({ n, d: n.dot(at), run, mid: run.dot(at), end: (i ? between(.8, 1.4) * (i > 1 ? .6 : 1) : between(.55, 1)) * big, parent, dir, wide: (i ? .72 : 1) * between(.85, 1.15) });
  }
  for (const s of out) if (s.parent >= 0) { const p = out[s.parent]; s.side = Math.sign(s.run.dot(p.n)) || 1; }
  return out;
}

const NOISE = /* glsl */`
float h3(vec3 p) { p = fract(p*vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }
vec3 h33(vec3 p) { p = fract(p*vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx)*p.zyx); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p) { return n3(p)*.55 + n3(p*2.1 + 7.)*.29 + n3(p*4.3 + 3.)*.16; }
/** How far it is to the wall between two cells. */
float walls(vec3 p) { vec3 i = floor(p), f = p - i, mr, mg; float best = 9.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 g = vec3(x, y, z), r = g + h33(i + g) - f; float d = dot(r, r); if (d < best) { best = d; mr = r; mg = g; } }
  best = 9.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec3 g = mg + vec3(x, y, z), r = g + h33(i + g) - f; if (dot(mr - r, mr - r) > 1e-5) best = min(best, dot(.5*(mr + r), normalize(r - mr))); }
  return best; }`;
const FRAGMENT = /* glsl */`
in vec3 vP, vAt; out vec4 o;
uniform vec4 uPlane[${MOST}], uSide[${NOTCH}], uShelf[${NOTCH}], uNear[${NEAR}]; uniform vec3 uNearSize[${NEAR}], uTone[5], uMoss[3], uWarm, uCool, uLip;
uniform int uCount, uLedges, uNears; uniform float uSoft, uWobble, uUneven, uEdge, uCrack, uCrackSize, uMossy, uPatch, uPits, uLichen, uDamp, uBig, uSeed, uFacet, uBands, uTall, uWet, uStroke, uShine;
uniform int uSplits, uSplitOf[4]; uniform vec4 uSplit[4], uRun[4]; uniform vec3 uSplitDir[4]; uniform float uSplitMid[4], uSplitSide[4], uSplitWide[4];
float kink(float x, float k) { float i = floor(x), f = x - i; return mix(h3(vec3(i, k, 1.)), h3(vec3(i + 1., k, 1.)), f); }
float line(float d, float w) { float a = min(fwidth(d)*.7, .012) + 1e-5; return 1. - smoothstep(w - a, w + a, d); }
float over(float v, float at) { float a = fwidth(v)*.7 + 1e-5; return smoothstep(at - a, at + a, v); }
float mossAt(vec3 p, float up, float hollow) { float s = 1.25/pow(uBig, .7), rough = fbm(p*s + uSeed*3.1), low = 1. - smoothstep(0., .5*uTall, p.y);
  return rough + (n3(p*17.) - .5)*.09 + (n3(p*41.) - .5)*.05 + hollow*.2 + up*.12 + low*.13; }
void main() {
  vec3 p = vP, q = p + uWobble*(vec3(n3(p*2.6 + uSeed), n3(p*2.6 + 9. + uSeed), n3(p*2.6 + 21. + uSeed)) - .5) + uWobble*.35*(vec3(n3(p*9.), n3(p*9. + 5.), n3(p*9. + 11.)) - .5);
  float a = -9., b = -9., dent = 9.; vec3 na = vec3(0, 1, 0), nb = na, soft = vec3(0); int which = 0;
  float h[${MOST + NOTCH}]; vec3 ns[${MOST + NOTCH}]; int n = uCount + uLedges;
  for (int i = 0; i < uCount; i++) { h[i] = dot(uPlane[i].xyz, q) - uPlane[i].w; ns[i] = uPlane[i].xyz; }
  for (int i = 0; i < uLedges; i++) { float s = dot(uSide[i].xyz, q) - uSide[i].w, t = dot(uShelf[i].xyz, q) - uShelf[i].w; h[uCount + i] = min(s, t); ns[uCount + i] = s < t ? uSide[i].xyz : uShelf[i].xyz; if (min(s, t) > -.05*uBig) dent = min(dent, abs(s - t)); }
  for (int i = 0; i < n; i++) if (h[i] > a) { b = a; nb = na; a = h[i]; na = ns[i]; which = i; } else if (h[i] > b) { b = h[i]; nb = ns[i]; }
  for (int i = 0; i < n; i++) soft += ns[i]*exp((h[i] - a)*uSoft);
  vec3 N = normalize(soft); float edge = (a - b)/max(length(na - nb), .2), sharp = length(na - nb), own = h3(vec3(float(which)*3.7 + uSeed, na.y > .9 ? 2. : 5., floor(na.x*5.)));
  // Light: how far a side faces the sun, in clean steps.
  float d = dot(N, uToSun), big = fbm(p*2.2/uBig + uSeed), fine = fbm(p*7./sqrt(uBig) + uSeed);
  float t = d*.92 + (own - .5)*uFacet + (big - .5)*uUneven + (fine - .5)*uUneven*.55;
  // The shadow of the rocks beside it.
  float hid = 0.;
  for (int i = 0; i < uNears; i++) { vec3 e = (vAt + (n3(vAt*5.) - .5)*.09 - uNear[i].xyz)/uNearSize[i], r = uToSun/uNearSize[i]; float k = dot(e, r), l = dot(r, r), c = dot(e, e) - 1., disc = k*k - l*c; if (disc > 0. && -k + sqrt(disc) > 0.) hid = max(hid, over(disc/l, .004)); }
  t = mix(t, min(t, .02), hid);
  vec3 c = uTone[1]; c = mix(uTone[0], c, over(t, -.22)); c = mix(c, uTone[2], over(t, .16));
  c = mix(c, uTone[3], over(t, uBands > 3.5 ? .5 : .52)); if (uBands > 3.5) c = mix(c, uTone[4], over(t, .82));
  float lit = over(t, .16);
  // Broad flat patches of another tone, like the first strokes of a painting.
  if (uPatch > 0.) { float w = fbm(p*2.6/uBig + 40. + uSeed); c = mix(c, c*uWarm, over(w, .56)*uPatch); c = mix(c, c*uCool, (1. - over(w, .4))*uPatch); }
  if (uStroke > 0.) { vec3 s = vec3(p.x + p.z*.6, p.y*3.6 + p.x*.7, p.z - p.x*.4)*3.4/sqrt(uBig); float w = n3(s + uSeed)*.65 + n3(s*2.3)*.35; c *= 1. - .1*uStroke*over(w, .63); c *= 1. + .1*uStroke*(1. - over(w, .33)); }
  // Worn edges catch the light, broken here and there.
  float broken = fbm(p*4.5/sqrt(uBig) + 70. + uSeed);
  if (uEdge > 0.) { float w = uEdge*(.35 + 1.3*max(0., broken - .3))*smoothstep(.25, .8, sharp); float e = line(edge, w)*over(max(dot(na, uToSun), dot(nb, uToSun)), .22)*over(broken, .36)*(1. - hid); c = mix(c, mix(uLip, uTone[3], lit > .5 ? 0. : .6), e*uShine*step(.12, max(na.y, nb.y))); }
  // The inside corner of a ledge.
  float hollow = 1. - smoothstep(0., .26*uBig, dent);
  if (uLedges > 0) c = mix(c, uTone[0]*.8, line(dent, .012 + .03*broken)*.9);
  // Splits: long, a little bent, with sharp small turns. They are darker stone, not black, and one lip of each catches the sun.
  float seam = 0., away[4]; away[0] = away[1] = away[2] = away[3] = 9.;
  for (int j = 0; j < uSplits; j++) {
    float s = dot(uRun[j].xyz, p) - uSplitMid[j], at = s/uBig, sj = float(j)*17.3 + uSeed;
    float jag = (n3(vec3(at*1.3, sj, 2.)) - .5)*.2 + (kink(at*4.1 + sj, sj) - .5)*.085 + (kink(at*11.3 + sj, sj + 4.) - .5)*.032 + ((n3(p*19.) - .5)*.014 + (n3(p*47.) - .5)*.009)/uBig;
    float dd = dot(uSplit[j].xyz, p) - uSplit[j].w + jag*uBig; away[j] = dd;
    if (dot(p, uSplitDir[j]) < 0.) continue;
    float from = 1.; if (uSplitOf[j] >= 0) { float q = away[uSplitOf[j]]*uSplitSide[j]; if (q < 0.) continue; from = 1.; }
    float tail = clamp((uRun[j].w - s)/(.6*uBig), 0., 1.); if (tail <= 0.) continue;
    float flat_ = sqrt(max(.16, 1. - pow(dot(uSplit[j].xyz, na), 2.))), on = dd/flat_;
    float w = uSplitWide[j]*(.35 + 1.05*kink(at*8.3 + sj, sj + 9.))*pow(tail, .7);
    w *= smoothstep(.12, .26, kink(at*5.7, sj + 12.) + tail*.32);
    w *= 1. + 1.5*smoothstep(.66, .8, n3(p*7.5/sqrt(uBig) + sj))*tail; float lipOf = -sign(dot(uSplit[j].xyz, uToSun)), dark = line(abs(on), w)*step(.0006, w), core = line(abs(on + lipOf*w*.25), w*.45)*step(.0012, w), lipSide = -sign(dot(uSplit[j].xyz, uToSun)), lip = line(abs(on - lipSide*w*1.7), w*.8)*step(.002, w)*lit*(1. - hid);
    // The two halves have settled a little apart, so one is a touch darker.
    c *= 1. - .07*step(0., on*-lipSide)*smoothstep(0., .5, tail)*(1. - smoothstep(.0, .3*uBig, abs(on)));
    c = mix(c, min(c*1.2 + .015, uLip), lip*.6); c = mix(c, c*vec3(.6, .56, .6), dark); c = mix(c, c*vec3(.44, .42, .5), core); seam = max(seam, (1. - smoothstep(0., .1*uBig, abs(on)))*tail); }
  if (uPits > 0.) { vec3 g = p*8.5/sqrt(uBig), i = floor(g); vec3 m = h33(i + uSeed); float r = length(g - i - .25 - m*.5); float s = step(1. - uPits, h3(i + 3.)); c = mix(c, c*.68, line(r, .05 + .11*m.x)*s); }
  if (uLichen > 0.) { float w = fbm(p*5.2/sqrt(uBig) + 90. + uSeed) + (n3(p*26.) - .5)*.12; float s = over(w, .69 - uLichen*.05)*step(.0, N.y); c = mix(c, mix(vec3(.60, .60, .40), vec3(.26, .30, .27), 1. - lit), s*.75); }
  // Damp and dark where it meets the ground.
  float low = p.y/uTall + (n3(p*3.) - .5)*.16 + (n3(p*11.) - .5)*.07;
  if (uDamp > 0.) { c = mix(c, c*vec3(.7, .82, .68), (1. - over(low, .15))*uDamp); c = mix(c, c*vec3(.7, .88, .66), (1. - over(low, .05))*uDamp); }
  if (uWet > 0.) { float w = p.y + (n3(p*4.) - .5)*.05; c = mix(c, c*vec3(.52, .62, .66), 1. - over(w, .11)); }
  if (uMossy > 0.) { float at = 1. - uMossy, m = mossAt(p, N.y, hollow + seam*.22), above = mossAt(p + vec3(0., .03, 0.), N.y, hollow + seam*.22);
    float on = over(m, at), under = over(above, at)*(1. - on); c = mix(c, c*.55, under*.8);
    float mt = t + (n3(p*24.) - .5)*.55 + (n3(p*9.) - .5)*.35; vec3 g = mix(uMoss[0], uMoss[1], over(mt, .12)); g = mix(g, uMoss[2], over(mt, .66)); g = mix(g, g*.74, 1. - over(m, at + .022)); c = mix(c, g, on); }
  o = vec4(screen(inMist(inLight(c, lightOn(vAt)), mistOn(vAt))), 1.);
}`;
const HEAD = /* glsl */`precision highp float; uniform sampler2D uMap; uniform vec4 uMapBox; uniform vec3 uToSun;${SKY_GLSL}
vec3 screen(vec3 c) { c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)) + GRAIN; }`;
/** The shadow of a rock lies on the ground as high as that is. */
export const HIGH = { uHigh: { value: null }, uHighBox: { value: new THREE.Vector4() } };
export const HIGH_GLSL = `uniform sampler2D uHigh; uniform vec4 uHighBox; float high(vec2 p) { return texture(uHigh, (p - uHighBox.xy)*uHighBox.zw).r; }`;
const drape = shadow.clone(); drape.uniforms = { ...shadow.uniforms, ...HIGH };
drape.vertexShader = drape.vertexShader.replace('void main() {', HIGH_GLSL + ' void main() {').replace('w.xz -= uToSun.xz/uToSun.y*max(w.y, 0.); w.y = .012;', 'float t = 0.; vec2 way = uToSun.xz/uToSun.y; for (int i = 0; i < 18; i++) t += max(w.y - t - high(w.xz - way*t), 0.)*.5; w.xz -= way*t; w.y = high(w.xz) + .014;');
// On a steep bank behind a rock it would stand up like a dark arch, so it stops a little way up.
drape.vertexShader = drape.vertexShader.replace('out vec2 vAt;', 'out vec2 vAt; out float vClimb;').replace('w.y = high(w.xz) + .014;', 'w.y = high(w.xz) + .014; vClimb = w.y - (PLACE*vec4(0., 0., 0., 1.)).y;');
drape.fragmentShader = drape.fragmentShader.replace('in vec2 vAt;', 'in vec2 vAt; in float vClimb;').replace('void main() {', 'void main() { if (vClimb > .45) discard;');
if (!drape.fragmentShader.includes('vClimb >') || !drape.vertexShader.includes('out float vClimb')) throw new Error('no climb');
if (!drape.vertexShader.includes('way*t')) throw new Error('no drape');
// People and bushes cast theirs the same way.
shadow.uniforms = drape.uniforms; shadow.vertexShader = drape.vertexShader; shadow.fragmentShader = drape.fragmentShader;
/** The rim of a rock: a hair of its own color, a little darker, lighter where the sun reaches. */
const rim = (tones, fine) => { const [dark, , mid] = tones.map(lin); return new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, ...marks(SOLID),
  uniforms: { ...INK_VALUES, uDarkRim: { value: dark.multiplyScalar(.8) }, uSunRim: { value: mid.multiplyScalar(.62) }, uFine: { value: fine } },
  vertexShader: `precision highp float; in vec3 aOut; uniform vec3 uToSun; uniform float uLine, uFine; out float vSunny; out vec3 vAt; void main() { vec3 n = mat3(modelMatrix)*aOut; vSunny = dot(normalize(n), uToSun); vec4 w = modelMatrix*vec4(position, 1.); w.xyz += normalize(n)*uLine*uFine; vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: GRAIN_GLSL + HEAD + `in float vSunny; in vec3 vAt; uniform vec3 uDarkRim, uSunRim; out vec4 o; void main() { o = vec4(screen(inMist(inLight(mix(uDarkRim, uSunRim, smoothstep(-.1, .45, vSunny)), lightOn(vAt)), mistOn(vAt))), 1.); }` }); };

export function makeRock(o) {
  const { look, size: [w, h, d], seed } = o, { planes, ledges } = planesOf(o), big = Math.max(.12, (w + d) / 2), sharp = look.round / big;
  const ico = new THREE.IcosahedronGeometry(1, w > 1 ? 28 : w > .4 ? 20 : 10), at = ico.getAttribute('position'), v = V(0, 0, 0);
  for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i).normalize(); const t = reach(planes, ledges, v, sharp); at.setXYZ(i, v.x * t, Math.max(-.12, v.y * t), v.z * t); }
  ico.deleteAttribute('uv'); ico.deleteAttribute('normal');
  // Corners that touch move together, so that the ink line has no gaps.
  const sums = new Map(), key = i => `${Math.round(at.getX(i) * 3e3)},${Math.round(at.getY(i) * 3e3)},${Math.round(at.getZ(i) * 3e3)}`; ico.computeVertexNormals(); const nn = ico.getAttribute('normal');
  for (let i = 0; i < at.count; i++) { const k = key(i), s = sums.get(k) ?? V(0, 0, 0); s.x += nn.getX(i); s.y += nn.getY(i); s.z += nn.getZ(i); sums.set(k, s); }
  const out = new Float32Array(at.count * 3), col = new Float32Array(at.count * 3), ink = new THREE.Color(look.tones[1]);
  for (let i = 0; i < at.count; i++) { sums.get(key(i)).clone().normalize().toArray(out, i * 3); ink.toArray(col, i * 3); }
  ico.setAttribute('aOut', new THREE.BufferAttribute(out, 3)); ico.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pad = (list, n) => Array.from({ length: n }, (_, i) => new THREE.Vector4(...(list[i] ?? [0, 0, 0, 0]))), small = !!o.pick, paint = look.pick && small ? { ...look, ...look.pick } : look;
  const splits = o.pick ? [] : splitsOf(planes, ledges, o, big, look), four = (f, none) => Array.from({ length: 4 }, (_, i) => (splits[i] ? f(splits[i]) : none));
  const u = { uSplits: splits.length, uSplit: pad(splits.map(q => [...q.n.toArray(), q.d]), 4), uRun: pad(splits.map(q => [...q.run.toArray(), q.end]), 4), uSplitDir: four(q => q.dir, V(0, 0, 0)), uSplitMid: four(q => q.mid, 0), uSplitOf: four(q => q.parent, -1), uSplitSide: four(q => q.side ?? 1, 1), uSplitWide: four(q => q.wide * .0155 * Math.sqrt(big), 0), uPlane: pad(planes, MOST), uCount: planes.length, uSide: pad(ledges.map(l => l.slice(0, 4)), NOTCH), uShelf: pad(ledges.map(l => l.slice(4)), NOTCH), uLedges: ledges.length,
    uTone: paint.tones.map(lin), uMoss: (paint.mossTones ?? [0x3f6d42, 0x6f9d48, 0xa3c25a]).map(lin), uWarm: V(...(paint.warm ?? [1.07, .99, .92])), uCool: V(...(paint.cool ?? [.92, .96, 1.06])), uLip: lin(paint.lip ?? 0xfaf0d8),
    uSoft: paint.soft / big, uWobble: paint.wobble * big, uUneven: paint.uneven, uEdge: paint.edge * Math.sqrt(big), uCrack: small ? 0 : paint.crack, uCrackSize: paint.crackSize ?? 1.9, uMossy: small ? (look.pick?.moss && o.speck ? look.pick.moss : 0) : (o.moss ?? 1) && paint.moss, uPatch: paint.patch, uPits: paint.pits, uLichen: small ? 0 : paint.lichen, uDamp: small ? 0 : paint.damp,
    uBig: big, uSeed: seed % 97, uFacet: paint.facet, uBands: paint.bands, uTall: h, uWet: o.wet ? 1 : 0, uStroke: paint.stroke, uShine: paint.shine ?? .62, uNear: pad([], NEAR), uNearSize: Array.from({ length: NEAR }, () => V(1, 1, 1)), uNears: 0 };
  const fill = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...INK_VALUES, ...Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])) }, ...marks(SOLID),
    vertexShader: `precision highp float; out vec3 vP, vAt; void main() { vP = position; vec4 w = modelMatrix*vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`, fragmentShader: GRAIN_GLSL + HEAD + NOISE + FRAGMENT });
  const group = new THREE.Group(); for (const m of [fill, rim(paint.tones, look.fine ?? .55), drape]) { const mesh = new THREE.Mesh(ico, m); group.add(mesh); mesh.frustumCulled = m !== drape; }
  group.position.set(o.x, (o.y ?? 0) - (o.sunk ?? 0), o.z);
  /** How high its top is over a place in the world, or null beside it. */
  const top = (x, z) => { const a = x - o.x, b = z - o.z; let y = 9; for (const [nx, ny, nz, q] of planes) { if (ny > .02) y = Math.min(y, (q - nx * a - nz * b) / ny); } for (const [nx, ny, nz, q] of planes) if (ny <= .02 && nx * a + ny * y + nz * b > q) return null; if (y < -.1) return null; return y - .02 * big + group.position.y; };
  /** Where its foot is, as an outline and as round spots for the plants to keep off. */
  const foot = Array.from({ length: 40 }, (_, i) => { const a = i / 40 * 6.283, y = (o.sunk ?? 0); let r = 0; for (const tilt of [0, .12, .25]) { v.set(Math.cos(a), tilt, Math.sin(a)).normalize(); const t = reach(planes, ledges, v, sharp); if (v.y * t >= y - .15) { r = Math.max(r, Math.hypot(v.x, v.z) * t); } } return [Math.cos(a) * r, Math.sin(a) * r]; });
  const inner = Math.min(...foot.map(f => Math.hypot(...f))), spots = [{ x: o.x, z: o.z, r: inner * .98 }];
  foot.forEach(([x, z], i) => { if (i % 2) return; const far = Math.hypot(x, z), r = Math.min(inner, far) * .42, k = (far - r) / far; spots.push({ x: o.x + x * k, z: o.z + z * k, r: r + .02 }); });
  return { group, fill, foot, spots, o, top, near: list => { u.uNears = 0; list.slice(0, NEAR).forEach((b, i) => { fill.uniforms.uNear.value[i].set(b.o.x, (b.o.y ?? 0) + b.o.size[1] * .2, b.o.z, 0); fill.uniforms.uNearSize.value[i].set(b.o.size[0] * .84, b.o.size[1] * .68, b.o.size[2] * .84); }); fill.uniforms.uNears.value = Math.min(NEAR, list.length); } };
}
