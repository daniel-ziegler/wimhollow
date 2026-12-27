// Paints rocks: stepped light, worn edges, splits and moss, all in one shader. page.js lays the finished ones out on a sheet.
import * as THREE from 'three';
import { cut, reach, rockShape, wideOf } from '../../src/client/view/forest/rocks';
import { LIGHT } from '../../src/client/view/palette';

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const MOST = 34, NOTCH = 4, NEAR = 7;
export const lin = hex => { const c = new THREE.Color(hex); return V(c.r, c.g, c.b); };
/** The look of all rocks, "Mossy Riverbank". Tones go from the shade to the sun. SMALL is for stones to pick up. */
export const LOOK = { soft: 34, facet: .22, uneven: .2, wobble: .09, bands: 4, edge: .02, patch: .8, damp: 1, stroke: .5, pits: .06, shine: .36, ragged: 0, tones: [0x4d4759, 0x716a7a, 0x9c918f, 0xc4b198, 0xdcc9aa], warm: [1.08, .97, .92], cool: [.93, .97, 1.04], lip: 0xf4e4c4 };
export const SMALL = { ...LOOK, damp: 0, tones: [0x5c5564, 0x80767f, 0xaa9d98, 0xcfbda4, 0xe2d1b3] };
export const GREEN = [0x3f6d42, 0x6f9d48, 0xa3c25a], BLUE = [0x2c5170, 0x3f7a90, 0x5fa3ab];

/** Where a rock has split. The first split runs in from the side of the rock and dies out on its face. The others start at one before them and run away from it, as real joints do. */
function splitsOf(shape, { seed, size: [w], splits }, big) {
  const many = w > .78 ? 3 : w > .5 ? 1.6 : 0, r = rng(seed * 7 + 3), between = (a, b) => a + (b - a) * r(), out = [], RIGHT = V(.743, 0, -.669);
  const lean = between(.12, .55) * (r() < .5 ? -1 : 1), from = r() < .5 ? -1 : 1;
  for (let i = 0; i < (splits ?? Math.floor(many + r())); i++) {
    const parent = i ? 0 : -1, side = i % 2 ? 1 : -1, across = i ? from * -between(.0, .42) + (i > 1 ? from * .5 : 0) : between(-.15, .15);
    const dir = V(.669 * .8, between(.8, 1.2), .743 * .8).addScaledVector(RIGHT, across).normalize(), at = dir.clone().multiplyScalar(reach(shape, dir, 60));
    const u = RIGHT.clone().addScaledVector(dir, -RIGHT.dot(dir)).normalize(), v = dir.clone().cross(u).normalize(); if (v.y < 0) v.negate();
    // Along the face: nearly level for the first one, and steep for those that break off from it.
    const a = i ? lean + 1.571 * -side + between(-.38, .38) : lean + (from > 0 ? 0 : Math.PI), run = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)).normalize(), n = run.clone().cross(dir).normalize();
    out.push({ n, d: n.dot(at), run, mid: run.dot(at), end: (i ? between(.8, 1.4) * (i > 1 ? .6 : 1) : between(.55, 1)) * big, parent, dir, wide: (i ? .72 : 1) * between(.85, 1.15) });
  }
  for (const s of out) if (s.parent >= 0) { const p = out[s.parent]; s.side = Math.sign(s.run.dot(p.n)) || 1; }
  return out;
}

export const NOISE = /* glsl */`
float h3(vec3 p) { p = fract(p*vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y)*p.z); }
vec3 h33(vec3 p) { p = fract(p*vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx)*p.zyx); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p) { return n3(p)*.55 + n3(p*2.1 + 7.)*.29 + n3(p*4.3 + 3.)*.16; }`;
/** How high the ground lies around a stone that has sunk into it, in uneven lumps. Stones that only stand on it have uBuried 0. */
export const LEVEL = /* glsl */`uniform float uBuried, uMossRim;
float level(vec2 p) { vec3 q = vec3(p.x, 0., p.y); return uBuried*(.006 + .05*smoothstep(.5, .78, n3(q*1.9 + 31.)) + .03*(n3(q*6.5) - .3) + .016*(n3(q*19.) - .5) + .008*(n3(q*46.) - .5)); }
`;
export const FRAGMENT = /* glsl */`
in vec3 vP, vAt; out vec4 o;
uniform vec4 uPlane[${MOST}], uSide[${NOTCH}], uShelf[${NOTCH}], uNear[${NEAR}]; uniform vec3 uNearSize[${NEAR}], uTone[5], uMoss[3], uWarm, uCool, uLip;
uniform int uCount, uLedges, uNears; uniform float uSoft, uWobble, uUneven, uEdge, uMossy, uPatch, uPits, uDamp, uBig, uSeed, uFacet, uBands, uTall, uStroke, uShine, uLayers, uRagged, uBreakWide; uniform vec4 uBreak; uniform vec3 uBreakRun;
uniform int uSplits, uSplitOf[4]; uniform vec4 uSplit[4], uRun[4]; uniform vec3 uSplitDir[4]; uniform float uSplitMid[4], uSplitSide[4], uSplitWide[4];
float kink(float x, float k) { float i = floor(x), f = x - i; return mix(h3(vec3(i, k, 1.)), h3(vec3(i + 1., k, 1.)), f); }
float line(float d, float w) { float a = min(fwidth(d)*.7, .012) + 1e-5; return 1. - smoothstep(w - a, w + a, d); }
float over(float v, float at) { float a = fwidth(v)*.7 + 1e-5; return smoothstep(at - a, at + a, v); }
float mossAt(vec3 p, float up, float hollow) { float s = 1.25/pow(uBig, .7), rough = fbm(p*s + uSeed*3.1), low = 1. - smoothstep(0., .5*uTall, p.y);
  return rough + (n3(p*17.) - .5)*.09 + (n3(p*41.) - .5)*.05 + hollow*.2 + up*.12 + low*.13; }
void main() {
  float above = vAt.y - level(vAt.xz); if (uBuried > 0. && above < 0.) discard;
  vec3 p = vP, q = p + uWobble*(vec3(n3(p*2.6 + uSeed), n3(p*2.6 + 9. + uSeed), n3(p*2.6 + 21. + uSeed)) - .5) + uWobble*.35*(vec3(n3(p*9.), n3(p*9. + 5.), n3(p*9. + 11.)) - .5);
  float a = -9., b = -9., dent = 9.; vec3 na = vec3(0, 1, 0), nb = na, soft = vec3(0); int which = 0;
  float h[${MOST + NOTCH}]; vec3 ns[${MOST + NOTCH}]; int n = uCount + uLedges;
  for (int i = 0; i < uCount; i++) { h[i] = dot(uPlane[i].xyz, q) - uPlane[i].w; ns[i] = uPlane[i].xyz; }
  for (int i = 0; i < uLedges; i++) { float s = dot(uSide[i].xyz, q) - uSide[i].w, t = dot(uShelf[i].xyz, q) - uShelf[i].w;
    // A break is never straight.
    if (uRagged > 0.) { float x = dot(cross(uSide[i].xyz, uShelf[i].xyz), p)/uBig, k = float(i)*9.7 + uSeed; t += uRagged*uBig*((kink(x*3.7 + k, k) - .5)*.13 + (kink(x*10.3, k + 2.) - .5)*.05 + (n3(p*23.) - .5)*.02/uBig); }
    h[uCount + i] = min(s, t); ns[uCount + i] = s < t ? uSide[i].xyz : uShelf[i].xyz; if (min(s, t) > -.05*uBig) dent = min(dent, abs(s - t)); }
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
  if (uLedges > 0) c = mix(c, uTone[0]*.8, line(dent, (.012 + .03*broken)*mix(1., 1.7*smoothstep(.3, .62, n3(p*5.5/uBig + 13. + uSeed)), uRagged))*.9);
  // Layers: level lines that wave a little, break off and come again, with every other layer a touch darker.
  if (uLayers > 0.) { float y = (p.y + (fbm(p*1.7/uBig + 11. + uSeed) - .5)*.16*uTall + (n3(p*13.) - .5)*.012*uBig)/uTall*uLayers, k = floor(y + .5), off = abs(y - k)/uLayers*uTall, side = 1. - smoothstep(.72, .9, N.y), w = .013*uBig*(.3 + 1.2*h3(vec3(k, uSeed, 3.)))*smoothstep(.3, .5, n3(vec3(p.xz*2.6/uBig, k*3.1 + uSeed)));
    c *= 1. - .07*step(.5, h3(vec3(floor(y + .5 + .5*sign(y - k)), uSeed, 8.)))*side; c = mix(c, c*vec3(.58, .54, .6), line(off, w)*step(.0012, w)*side); }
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
  // The break of a boulder in two halves. Both edges take the same turns, so the halves would still fit. It gapes where pieces fell out and nearly closes between them.
  if (uBreakWide > 0. && dot(p, vec3(.669, 1., .743)) > 0.) {
    float s = dot(uBreakRun, p)/uBig, k = uSeed, jag = (n3(vec3(s*1.5, k, 2.)) - .5)*.3 + (kink(s*3.3 + k, k) - .5)*.17 + (kink(s*8.7 + k, k + 4.) - .5)*.075 + (kink(s*21. + k, k + 6.) - .5)*.024 + (n3(p*31.) - .5)*.01;
    float flat_ = sqrt(max(.2, 1. - pow(dot(uBreak.xyz, na), 2.))), on = (dot(uBreak.xyz, p) - uBreak.w + jag*uBig)/flat_, sunny = sign(dot(uBreak.xyz, uToSun)); on *= sunny;
    float gape = .1 + 1.05*smoothstep(.36, .8, kink(s*4.3 + 3.1, k + 9.)) + .35*kink(s*11.3, k + 11.), w = uBreakWide*uBig*gape;
    // Chips off either edge, each side its own.
    float one = w*(.4 + 2.2*pow(kink(s*9.7 + 2., k + 14.), 4.)), two = w*(.4 + 2.8*pow(kink(s*8.3 + 7., k + 17.), 4.)), gap = max(-on - one, on - two);
    c *= 1. - .09*step(on, 0.)*(1. - smoothstep(0., .3*uBig, -on));
    float lip = line(abs(on + one + .007*uBig), .006*uBig)*lit*over(gape, .5)*(1. - hid); c = mix(c, min(c*1.2 + .015, uLip), lip*.55);
    float a = fwidth(on)*.7 + 1e-5, open = 1. - smoothstep(-a, a, gap); vec3 inner = mix(uTone[0]*.62, uTone[1]*.86, over(-on, one*.3)*over(gape, .55)); c = mix(c, inner, open);
    seam = max(seam, 1. - smoothstep(0., .09*uBig, abs(on)));
    // Short cracks that leave it.
    for (int j = 0; j < 3; j++) { float f = float(j), at = -.62 + f*.5 + .16*h3(vec3(f, k, 5.)), way = j == 1 ? -1. : 1., far = on*way/uBig, len = .2 + .2*h3(vec3(f, k, 7.)); if (far < 0. || far > len) continue;
      float e = abs(s - at - far*(h3(vec3(f, k, 8.)) - .5)*1.1 + (kink(far*13. + f*5., k + f) - .5)*.07 + (n3(p*37.) - .5)*.012)*uBig, wide = .0095*uBig*(1. - far/len)*(.5 + kink(far*17., k + f + 3.)); c = mix(c, c*vec3(.52, .48, .55), line(e, wide)*(1. - open)); }
  }
  if (uPits > 0.) { vec3 g = p*8.5/sqrt(uBig), i = floor(g); vec3 m = h33(i + uSeed); float r = length(g - i - .25 - m*.5); float s = step(1. - uPits, h3(i + 3.)); c = mix(c, c*.68, line(r, .05 + .11*m.x)*s); }
  // Damp and dark where it meets the ground.
  float low = p.y/uTall + (n3(p*3.) - .5)*.16 + (n3(p*11.) - .5)*.07;
  if (uDamp > 0.) { c = mix(c, c*vec3(.7, .82, .68), (1. - over(low, .15))*uDamp); c = mix(c, c*vec3(.7, .88, .66), (1. - over(low, .05))*uDamp); }
  if (uMossy > 0.) { float at = 1. - uMossy, m = mossAt(p, N.y, hollow + seam*.22), above = mossAt(p + vec3(0., .03, 0.), N.y, hollow + seam*.22);
    float on = over(m, at), under = over(above, at)*(1. - on); c = mix(c, c*.55, under*.8);
    float mt = t + (n3(p*24.) - .5)*.55 + (n3(p*9.) - .5)*.35; vec3 g = mix(uMoss[0], uMoss[1], over(mt, .12)); g = mix(g, uMoss[2], over(mt, .66)); g = mix(g, g*.74, 1. - over(m, at + .022)); c = mix(c, g, on); }
  // Moss grows in from the ground that covers it.
  if (uBuried > 0. && uMossRim > 0.) { float rim = above + (n3(vAt*5.) - .5)*.05 + (n3(vAt*17.) - .5)*.03 + (n3(vAt*41.) - .5)*.014, wide = .034*uMossRim, on = 1. - over(rim, wide);
    float mt = t + (n3(vAt*24.) - .5)*.55 + (n3(vAt*9.) - .5)*.35; vec3 g = mix(uMoss[0], uMoss[1], over(mt, .3)); g = mix(g, uMoss[2], over(mt, .86)); g = mix(g, g*.76, over(rim, wide - .004)); c = mix(c, g, on); }
  o = vec4(screen(c), 1.);
}`;

export const HEAD = /* glsl */`precision highp float; uniform vec3 uToSun; vec3 screen(vec3 c) { c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)); }`;
export const sun = V(...LIGHT.from).normalize();
/** One rock. `rim` is how far its own outline reaches, in tiles, or 0. `beside` are rocks whose shadow may fall on it. */
export function paintRock(rock, { look = LOOK, moss = GREEN, rim = 0, spread = 0, beside = [] } = {}) {
  look = { ...look, ...rock.paint };
  const shape = cut(rock), { planes } = shape, ledges = shape.ledges.map(([a, b]) => [...a, ...b]), big = Math.max(.12, wideOf(rock)), [, h] = rock.size, form = rockShape({ ...rock, x: 0, z: 0 }, 40);
  const pad = (list, n) => Array.from({ length: n }, (_, i) => new THREE.Vector4(...(list[i] ?? [0, 0, 0, 0]))), splits = splitsOf(shape, rock, big), four = (f, none) => Array.from({ length: 4 }, (_, i) => (splits[i] ? f(splits[i]) : none));
  const [way = 0] = rock.broke ?? [], snap = V(Math.cos(way), .06, Math.sin(way)).normalize().applyAxisAngle(V(0, 1, 0), rock.turn ?? 0);
  const near = beside.slice(0, NEAR), u = { uToSun: sun, uSplits: splits.length, uSplit: pad(splits.map(q => [...q.n.toArray(), q.d]), 4), uRun: pad(splits.map(q => [...q.run.toArray(), q.end]), 4), uSplitDir: four(q => q.dir, V(0, 0, 0)), uSplitMid: four(q => q.mid, 0), uSplitOf: four(q => q.parent, -1), uSplitSide: four(q => q.side ?? 1, 1), uSplitWide: four(q => q.wide * .0155 * Math.sqrt(big), 0),
    uPlane: pad(planes, MOST), uCount: planes.length, uSide: pad(ledges.map(l => l.slice(0, 4)), NOTCH), uShelf: pad(ledges.map(l => l.slice(4)), NOTCH), uLedges: ledges.length, uTone: look.tones.map(lin), uMoss: moss.map(lin), uWarm: V(...look.warm), uCool: V(...look.cool), uLip: lin(look.lip),
    uSoft: look.soft / big, uWobble: look.wobble * big, uUneven: look.uneven, uEdge: look.edge * Math.sqrt(big), uMossy: rock.moss ?? 0, uPatch: look.patch, uPits: look.pits, uDamp: look.damp, uBig: big, uSeed: rock.seed % 97, uFacet: look.facet, uBands: look.bands, uTall: h, uLayers: rock.layers ?? 0, uStroke: look.stroke, uShine: look.shine, uRagged: look.ragged, uBreak: new THREE.Vector4(...snap.toArray(), .02 * big), uBreakRun: V(.669, .8, .743).cross(snap).normalize(), uBreakWide: rock.broke?.[1] ?? 0,
    uNear: Array.from({ length: NEAR }, (_, i) => { const b = near[i]; return b ? new THREE.Vector4(b.x ?? 0, (b.y ?? 0) + b.size[1] * .2, b.z ?? 0, 0) : new THREE.Vector4(); }), uNearSize: Array.from({ length: NEAR }, (_, i) => { const b = near[i]; return b ? V(b.size[0] * .84, b.size[1] * .68, b.size[2] * .84) : V(1, 1, 1); }), uNears: near.length };
  const uniforms = Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])), fill = more => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...uniforms, uSpread: { value: 0 } }, ...more,
    vertexShader: `precision highp float; uniform float uSpread; out vec3 vP, vAt; void main() { vP = position; vec4 w = modelMatrix*vec4(position + normal*uSpread, 1.); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`, fragmentShader: HEAD + NOISE + LEVEL + FRAGMENT });
  const group = new THREE.Group(), add = paint => group.add(new THREE.Mesh(form, paint));
  add(fill({}));
  // Its own colors again past its edge, so that nothing else shows where the game's simpler shape is a little wider.
  if (spread) { const wide = fill({ side: THREE.BackSide }); wide.uniforms.uSpread.value = spread; add(wide); }
  if (rim) add(new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, uniforms: { uToSun: { value: sun }, uDark: { value: lin(look.tones[0]).multiplyScalar(.8) }, uSunny: { value: lin(look.tones[2]).multiplyScalar(.62) } },
    vertexShader: `precision highp float; uniform vec3 uToSun; out float vSun; void main() { vSun = dot(normal, uToSun); gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position + normal*${rim}, 1.); }`,
    fragmentShader: HEAD + `in float vSun; uniform vec3 uDark, uSunny; out vec4 o; void main() { o = vec4(screen(mix(uDark, uSunny, smoothstep(-.1, .45, vSun))), 1.); }` }));
  group.position.set(rock.x ?? 0, rock.y ?? 0, rock.z ?? 0);
  return group;
}
