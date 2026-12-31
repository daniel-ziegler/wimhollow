// Flat shapes that an element fills: slashes, rings, balls, bolts, standing marks, beams and pools. They follow the game's own fireball (view/features/fireball-looks.ts):
// no line around them, four clean colors that get brighter toward the heart, and everything streams away from the heart and tears toward the end.
import * as THREE from 'three';
import { ROOM } from '../view/room';
import { linear, NOISE } from './field';
import { LOOK } from './look';
import type { Stuff } from './look';
import { fades } from '../others';

export const SHAPES = { band: 0, ball: 1, bolt: 2, mark: 3, pool: 4, beam: 5, shell: 6, pillar: 7, bit: 8 } as const;
type Three = THREE.Vector3Like;

const VERTEX = /* glsl */`uniform vec3 uAt, uA, uB; uniform vec4 uBox; uniform float uNear; out vec2 vAt;
void main() { vAt = mix(uBox.xz, uBox.yw, uv); vec4 v = viewMatrix*vec4(uAt + uA*vAt.x + uB*vAt.y, 1.); v.z += uNear; gl_Position = projectionMatrix*v; }`;
/** For KIND 40 and up. */
export const TOKEN = /* glsl */`/** The one small thing that a life effect is made of: a leaf, a drop, a light, a petal or a heart. About 1 to each side. */
vec2 token(vec2 p) {
#if KIND < 42 || KIND == 50 || KIND == 51
  p.y -= .16*sin(p.x*2.2); float t = clamp((p.x + 1.)*.5, 0., 1.), w = .8*pow(t, .6)*pow(1. - t, .8)*1.45, d = min(w - abs(p.y), 1. - abs(p.x)); return vec2(d*.8, d < .07 || abs(p.y) < .045 ? .1 : p.y > 0. ? .65 : .4);
#elif KIND == 42 || KIND == 52
  float y = p.y + .28, d = .62 - length(vec2(p.x*(1. + max(0., y)*.95), y*(y > 0. ? .62 : 1.))), g = .15 - length(p - vec2(-.2, -.12)); return g > 0. ? vec2(d, 1.) : vec2(d, d < .1 ? .1 : p.x > .12 ? .4 : .65);
#elif KIND == 43 || KIND == 46 || KIND == 53 || KIND == 56
  float r = length(p); return vec2(.86 - r, r < .42 ? 1. : r < .62 ? .65 : .3);
#elif KIND == 44 || KIND == 54
  float t = clamp((p.x + 1.)*.5, 0., 1.), w = .78*pow(t, .75)*pow(1. - t, .36)*1.25, d = min(w - abs(p.y), 1. - .16*smoothstep(.2, 0., abs(p.y)) - p.x); return vec2(p.x < -1. ? -1. : d*.8, d < .06 ? .1 : t < .3 ? .4 : abs(p.y) < .05 && t < .7 ? .45 : p.y > 0. ? .9 : .65);
#else
  vec2 q = vec2(abs(p.x), p.y + .92)*.6; float d = q.y + q.x > 1. ? length(q - vec2(.25, .75)) - .35355 : sqrt(min(dot(q - vec2(0., 1.), q - vec2(0., 1.)), dot(q - .5*max(q.x + q.y, 0.), q - .5*max(q.x + q.y, 0.))))*sign(q.x - q.y); d = -d*1.6; return vec2(d, d < .1 ? .1 : length(p - vec2(-.4, .3)) < .17 ? 1. : p.x > 0. ? .45 : .7);
#endif
}
`;
const FRAGMENT = /* glsl */`precision highp float; in vec2 vAt; out vec4 o; ${NOISE}
uniform float uMelt, uTime, uSeed, uR, uHalf, uWide, uCount, uQ, uRough, uGrain, uCore, uFlat, uSolid, uLong; uniform vec3 uColors[4];
uniform vec4 uBox; ${ROOM}
const float TAU = 6.28318;
/** Noise that comes round again after \`per\`, for rings. */
float nsp(vec2 p, float per) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); float a = mod(i.x, per), b = mod(i.x + 1., per); return mix(mix(h1(vec2(a, i.y)), h1(vec2(b, i.y)), f.x), mix(h1(vec2(a, i.y + 1.)), h1(vec2(b, i.y + 1.)), f.x), f.y); }
/** A jagged line, new each time. */
float zig(float u, float per, float row) { float i = floor(u); return mix(h1(vec2(mod(i, per), row)), h1(vec2(mod(i + 1., per), row)), fract(u)); }
float zag(float u, float per, float row) { return zig(u, per, row)*.68 + zig(u*3., per*3., row + 31.)*.32 - .5; }
float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.)/k; return min(a, b) - h*h*k*.25; }
/** Below 0 inside a flame that is round in front and runs out to a point behind. */
float flame(vec2 p, vec2 from, float r, float len, float bend) { p -= from; float t = clamp(-p.x/len, 0., 1.); p.y -= bend*t*t; return p.x > 0. ? length(p) - r : abs(p.y) - r*(1. - t)*(1. + .35*t) + max(0., -p.x - len); }
/** The game's fireball. s is 1 for the whole flame, and less for the brighter ones inside, which are shorter and further to the front. */
float comet(vec2 p, float s, float beat) {
  float wag = sin(beat*2.4), wag2 = sin(beat*3.7 + 1.), back = clamp(-p.x*.4 + .1, 0., 1.);
  vec2 at = vec2((1. - s)*.22, 0.), root = at - vec2(.35, 0.), all = p, q = vec2(p.x*.95 + beat*.62, p.y*1.9)*uGrain;
  float tear = (ns(q + 9.)*.75 + ns(q*2.2 + 21.)*.25 - .46)*uRough; p.y += sin(p.x*1.5 + beat*1.7)*.34*back;
  float d = flame(p, at, s, (4.6 + wag)*uLong*s*s + .5, wag2*.25); if (s < .5) return d + tear*(.12 + .95*back);
  d = melt(d, flame(p, root, .74*s, (3.1 + wag2*1.2)*uLong*s*s + .4, .8 + wag*.4), .4); d = melt(d, flame(p, root, .74*s, (3.1 - wag2*1.2)*uLong*s*s + .4, -.8 + wag*.4), .4); d += tear*(.08 + .75*back);
  for (int i = 0; i < 4; i++) { float k = float(i), t = beat*.11 + k*.25, go = fract(t), r = (.4 - .3*go)*s; if (go < .12) continue; d = min(d, flame(all, vec2((-2.6 - go*3.8)*uLong, (h1(vec2(floor(t), k)) - .5)*(.5 + 1.3*go)) + at*r, r, r*3.4, 0.)); }
  return d;
}
/** A splinter of ice from a to b. x: how far inside, y: how bright that side is. */
vec2 shard(vec2 p, vec2 a, vec2 b, float w) {
  vec2 d = b - a; float l = length(d); d /= l; p -= a; float y = dot(p, d), x = dot(p, vec2(d.y, -d.x)), m = l*.62, room = w*mix(y < m ? mix(.62, 1., y/m) : (l - y)/(l - m), 1.25*sqrt(max(0., 1. - (y/l)*(y/l))), uMelt), in1 = min(room - abs(x), y);
  float tone = x > w*.22*(1. - y/l) ? .3 : x > -w*.42 ? .72 : 1.; tone = mix(tone, .62, uMelt*.8); return vec2(in1, y < l*.16 && tone > .5 ? .5 : tone);
}
vec2 best(vec2 a, vec2 b) { return b.x > 0. && b.x > min(a.x, 0.) ? b : a.x > b.x ? a : b; }
/** A four-pointed star. */
float star(vec2 p, float r) { p = abs(p)/r; return 1. - pow(p.x, .5) - pow(p.y, .5); }

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float tri(float u) { return 1. - abs(fract(u) - .5)*2.; }
/** Round lumps in a row. */
vec2 lumps(float x, float a, float W, float n, float keep) { float len = TAU*uR/n, u = a/TAU*n, D = -9., H = 0.; for (int k = -1; k <= 1; k++) { float i = floor(u) + float(k), rnd = h1(vec2(mod(i, n), uSeed)), rad = min(len*.72, W*1.1)*(.62 + .45*rnd*uRough)*keep; vec2 q = vec2((u - i - .5)*len, x - W*(.35 + .3*rnd)); float d = rad - length(q); if (d > D) { D = d; H = .12 + .5*d/rad + (q.x*.3 - q.y)*.35/rad; } } return vec2(D, H); }
vec2 leaf(vec2 p) { p.y -= .12*sin(p.x*2.); float w = .4*(1. - p.x*p.x)*(1. - .25*p.x), d = w - abs(p.y); return vec2(d, abs(p.y) < .05 ? .1 : p.y > 0. ? .75 : .4); }
vec2 feather(vec2 p) { p.y -= .22*(p.x*p.x - .4); float s = clamp((p.x + 1.)*.5, 0., 1.), w = .3*pow(s, .45)*pow(1. - s, .35)*1.35, cutIn = step(.5, h1(vec2(floor(p.x*5. + abs(p.y)*7.), uSeed)))*smoothstep(.12, .2, abs(p.y))*.09*uRough, d = min(w - abs(p.y) - cutIn, 1. - abs(p.x)); float quill = .035 - abs(p.y); if (p.x > -1.25 && p.x < .85 && quill > 0.) return vec2(max(d, quill), .1); return vec2(d, abs(p.y) > w*.55 ? .4 : .95); }
vec2 flake(vec2 p) { float r = length(p), a = atan(p.y, p.x) + uSeed; a = mod(a + TAU/12., TAU/6.) - TAU/12.; vec2 q = r*vec2(cos(a), abs(sin(a))); float d = min(.1 - q.y, 1. - q.x); vec2 b = q - vec2(.52, 0.); float al = dot(b, vec2(.5, .866)); d = max(d, min(.085 - abs(dot(b, vec2(.866, -.5))), min(al, .42 - al))); return vec2(max(d, .22 - r), 1.); }
/** A line that rolls up into a curl, with its middle in 0. */
vec2 curl(vec2 p, float wide) { float r = length(p), a = atan(p.x, p.y), D = -1.; for (int k = 0; k < 3; k++) { float turn = a + TAU*float(k), rr = .1 + .125*turn; if (turn > .2 && rr < 1.) D = max(D, wide*(.35 + .65*min(1., turn/7.)) - abs(r - rr)); } return vec2(D, .3 + D/wide*.9); }
#if KIND >= 40
${TOKEN}#endif
vec2 inky(float d, float rim) { return vec2(d, d < rim ? .1 : 1.); }
#if SHAPE == 0
vec2 bandMore(float x, float a, float W, float t) {
  float T = uTime, s = clamp(a/min(uHalf, 3.1416), -1., 1.), whole = step(3.1416, uHalf);
#if KIND >= 40
  float n = max(3., floor(uCount*(KIND == 44 ? .62 : KIND == 45 ? .4 : KIND == 46 ? .62 : .5))), u = a/TAU*n + n, i = mod(floor(u), n), len = TAU*uR/n, rnd = h1(vec2(i, uSeed)), end = whole > .5 ? 1. : sqrt(max(0., 1. - s*s)); vec2 q = vec2((fract(u) - .5)*len, x - W*.5);
#if KIND == 42
  // A wave with foam on its front, and holes toward the back.
  float L = W*(.75 + .3*sin(a*floor(n*.6) - T*5.) + .18*sin(a*n + T*3.)), d = min(L - x, x), hole = length((fract(vec2(u*1.5, x/W*2. - T*.8)) - .5)) - .22; d = x > W*.35 ? min(d, hole*W*.6) : d; return vec2(d, x < W*.14 ? 1. : x < W*.3 ? .65 : .4);
#elif KIND == 41
  float c = W*(.5 + .16*sin(a*floor(n*.5) + uSeed)), d = W*.13*end - abs(x - c), side = mod(i, 2.) < 1. ? 1. : -1.; vec2 v = token(rot(side*.9)*(q - vec2(0., side*W*.32))/(W*.42*end + .001)); v.x *= W*.42; return d > v.x ? vec2(d, d < W*.035 ? .1 : .4) : v;
#else
  float big = min(W*.62, len*(KIND == 44 ? .72 : .5))*(.75 + .4*rnd)*end + .001; float turn = KIND == 45 ? 3.1416 : (KIND == 43 || KIND == 46) ? 0. : KIND == 44 ? 1.5708 + (rnd - .5)*.6 : (rnd - .5)*1.3; vec2 v = token(rot(turn)*q/big); v.x *= big; float thin = W*(KIND == 45 ? .045 : KIND == 43 ? .03 : 0.)*end - abs(x - W*.5); return thin > v.x ? vec2(thin, .5) : v;
#endif
#elif KIND == 24
  // Two strands that twine around each other.
  float n = max(2., floor(uCount*.26)), u = a/TAU*TAU*n - T*5., end = whole > .5 ? 1. : sqrt(max(0., 1. - s*s)), c1 = W*(.5 + .24*sin(u)), c2 = W*(.5 - .3*sin(u)), w1 = W*.2*end, w2 = W*.1*end, d = w1 - abs(x - c1), e = w2 - abs(x - c2); return d > e ? vec2(d, .12 + d/max(w1, .001)*.95) : vec2(e, .1 + e/max(w2, .001)*.6);
#elif KIND == 6
  float n = max(3., floor(uCount*.32)), u = a/TAU*n + n + x/W*.22, i = mod(floor(u), n), k = pow(tri(u), 1.6), L = W*(.62 + 2.1*uRough*k*(.65 + .35*sin(T*7. + i*2.3))); return vec2(min(L - x, x + W*.04), 1.12*(1. - max(x, 0.)/L));
#elif KIND == 7
  float d = W*.1 - abs(x - W*.1), n = nsp(vec2(a/TAU*uCount*2. + uCount*2., x/W*2.6 - T*5.), uCount*2.), e = (n - .52 - x/W*.3/max(uRough, .2))*.2; e = x > W*.2 && x < W*1.7 ? e : -1.; return d > e ? vec2(d, .55 + d/(W*.1)*.6) : vec2(e, .35);
#elif KIND == 8
  float n = max(8., floor(uCount*.36)), c = W*(.45 + (tri(a/TAU*n + n) - .5)*1.1*uRough), w = W*.34, d = w - abs(x - c)*.72; return vec2(d, d < W*.07 ? .1 : .34 + d/w*.6);
#elif KIND == 9
  float d = W*.17 - abs(x - W*.18), e = W*.06 - abs(x - W*(.72 + .08*sin(a*6. + T*9.)*(1. - whole))); return d > e ? vec2(d, .25 + d/(W*.17)*.9) : vec2(e, .35);
#elif KIND == 10 || KIND == 15
  return lumps(x, a, W, max(5., floor(uCount*.42)), 1.);
#elif KIND == 11
  float n = max(5., floor(uCount*.45)), u = a/TAU*n + n, i = mod(floor(u), n), f = fract(u), L = W*(1. + .75*uRough*mix(h1(vec2(i, uSeed)), h1(vec2(mod(i + 1., n), uSeed)), f)); return vec2(min(L - x, x), x < W*.14 ? 1. : f*W*1.4 > x ? (mod(i, 2.) < 1. ? .4 : .7) : (h1(vec2(i, 3.)) < .4 ? .15 : .45));
#elif KIND == 12 || KIND == 13
  float D = -1., H = 0.; for (int k = 0; k < (KIND == 13 ? 1 : 3); k++) { float K = float(k), v = whole > .5 ? fract(a/TAU*2. - T*.45 + K*.37) : clamp(s*.5 + .5 + (K - 1.)*.1, 0., 1.), tp = pow(max(0., sin(3.1416*pow(v, .75))), .8), w = W*(KIND == 13 ? .06 : .15 - .035*K)*tp, d = w - abs(x - W*(.12 + K*.52) - W*.25*K*(v - .5)); if (d > D) { D = d; H = k == 0 ? .3 + d/max(w, .001)*.8 : .3 + d/max(w, .001)*.4; } } return vec2(D, H);
#elif KIND == 14
  if (whole > .5) { // Three blades that chase each other round, each running out toward the middle.
    float D = -1., H = 0.; for (int k = 0; k < 2; k++) { float K = float(k), v = fract(T*.55 - a/TAU*3. + 6. - K*.13), w = W*(k == 0 ? 1.15 : .34)*pow(max(0., sin(3.1416*pow(v, .5))), .75), y = x - W*(3.1*pow(v, 1.25) + K*1.35), d = min(w - y, y); if (d > D) { D = d; H = k == 1 ? 1. : y < w*.24 ? 1. : y < w*.62 ? .45 : .1; } } return vec2(D, H);
  }
  return vec2(min(W*1.25 - x, x), x < W*.22 ? 1. : x < W*.62 ? .45 : .1);
#elif KIND == 16
  float n = max(4., floor(uCount*.4)), u = a/TAU*n + n, i = mod(floor(u), n), f = abs(fract(u) - .5), drop = h1(vec2(i, uSeed)), L = W*(.6 + 1.7*uRough*drop*smoothstep(.46, .06, f)); float d = min(L - x, x); return x > W*.16 && x < W*.24 && t > .3 ? vec2(d, .1) : inky(d, .022);
#elif KIND == 17
  if (whole > .5) { float n = floor(uCount*.8), u = a/TAU*n + n, i = mod(floor(u), n), k = tri(u), F = W*1.5*k*(.4 + .8*h1(vec2(i, uSeed)))*uRough, d = min(W*.3 - x, x + F); return vec2(d, d < .02 ? .1 : fract(u) > .55 ? .45 : 1.); }
  float D = -1., w0 = W; for (int k = 0; k < 3; k++) { float K = float(k) - 1., v = clamp(s*1.05 + K*.14, -1., 1.), w = W*.27*(1. - v*v)*(.8 + .4*v), d = w - abs(x - W*(.55 + K*.72)); if (d > D) { D = d; w0 = w; } } return vec2(D, D < w0*.3 ? .1 : D < w0*.5 ? .4 : 1.);
#elif KIND == 18
  return inky(min(W*.95 - x, x), W*.09 + .008);
#elif KIND == 19
  float n = max(6., floor(uCount*.55)), d = W*.085 - abs(x - W*.09), e = W*.04 - abs(x - W*.8), b = W*.1 - length(vec2((fract(a/TAU*n + n) - .5)*TAU*uR/n, x - W*.45)); float D = max(d, max(e, b)); return vec2(D, D == e ? .35 : D == b ? .7 : 1.);
#else
  float n = max(6., floor(uCount*.62)), u = a/TAU*n + n + x/W*.45, i = mod(floor(u), n), f = abs(fract(u) - .5)*2., L = W*(1.1 + .9*uRough*h1(vec2(i, uSeed)) - .7*s*s*(1. - whole))*(1. - pow(f, 3.)*.6); return vec2(min(L - x, x), f > .9 ? .35 : x < W*.16 ? 1. : f < .16 ? .6 : .95 - .5*x/L);
#endif
}
#endif
#if SHAPE == 1
vec2 ballMore(vec2 p) {
  float r = length(p), a = atan(p.y, p.x), T = uTime, s = clamp(-p.x/(5.5*uLong), 0., 1.), back = step(p.x, 0.)*step(s, .999);
#if KIND >= 40
  vec2 v = token(rot(KIND == 42 ? 1.5708 : KIND == 45 ? 1.2 + .3*sin(T*5.) : KIND == 43 || KIND == 46 ? 0. : T*6.)*p/1.05); v.x *= 1.05; for (int k = 0; k < 4; k++) { float K = float(k), go = fract(T*1.5 + K*.25); vec2 c = vec2(-(.8 + 3.8*go)*uLong, .5*sin(K*2.6 + T*4. + go*3.)); vec2 g = token(rot(K*2. + T*4.)*(p - c)/(.62*(1. - go) + .02)); g.x *= .62*(1. - go); if (g.x > max(0., v.x)) v = g; } return v;
#elif KIND == 24
  float d = .74 - length(p*vec2(.86, 1.)); float D = d, H = .12 + d*1.5; for (int k = 0; k < 2; k++) { float K = float(k)*2. - 1., len = 4.6*uLong, q = clamp(-p.x/len, 0., 1.), w = (k == 0 ? .3 : .19)*(1. - q), c = K*.5*sin(p.x*1.5 + T*9.)*smoothstep(0., .3, q), e = p.x < 0. && q < 1. ? w - abs(p.y - c) : -1.; if (e > D) { D = e; H = .12 + e/max(w, .001)*.8; } } return vec2(D, H);
#elif KIND == 7
  float d = .62 - r, w = .3*(1. - s)*back, e = back > 0. ? w - abs(p.y - .12*sin(p.x*1.5 + T*14.)*s*3.) : -1.; return d > e ? vec2(d, .3 + d*1.6) : vec2(e, .1 + .5*(1. - s));
#elif KIND == 8
  float d = (1.05 - abs(p.x)*.8 - abs(p.y))*.7, w = .36*(1. - s), e = back > 0. ? (w - abs(p.y - (tri(p.x*.42 + .5) - .5)*1.25*uRough*smoothstep(.0, .2, s))*.75) : -1.; float D = max(d, e); return vec2(D, D < .12 ? .1 : d > e ? .45 + d : .5);
#elif KIND == 9
  float d = .58 + .05*sin(T*22.) - r, e = .08 - abs(r - .98), w = .13*(1. - s), g = back > 0. && p.x < -1. ? w - abs(p.y - sin(p.x*1.4 + T*16.)*.4*min(1., s*4.)) : -1.; return d > max(e, g) ? vec2(d, .5 + d*1.1) : vec2(max(e, g), .35);
#elif KIND == 10 || KIND == 15
  float D = -9., H = 0.; for (int k = 0; k < 5; k++) { float K = float(k), go = fract(T*1.6 + K*.25); vec2 c = k == 0 ? vec2(0.) : vec2(-(.7 + 3.6*go)*uLong, (h1(vec2(K, uSeed)) - .5)*1.1); float rad = k == 0 ? .95 : .78*(1. - go) + .02, d = rad - length(p - c); if (d > D) { D = d; H = dot(p - c, vec2(.2, 1.))/rad > -.4 ? 1. : .1; } } return vec2(D, H);
#elif KIND == 11
  return shard(p.yx, vec2(0., -2.4), vec2(0., 1.9), .8);
#elif KIND == 12
  vec2 v = curl(p*vec2(1., 1.)*.8, .13); for (int k = 0; k < 2; k++) { float K = float(k)*2. - 1., len = (4.4 - K)*uLong, q = -(p.x + .1)/len, w = .13*smoothstep(0., .15, q)*(1. - q), d = q > 0. && q < 1. ? w - abs(p.y + .62*K*(1. - q*.5)) : -1.; if (d > v.x) v = vec2(d, .4); } return v;
#elif KIND == 13
  vec2 v = leaf(rot(T*9.)*p/1.25); float w = .05*(1. - s), d = back > 0. ? w - abs(p.y - .5 - .2*sin(p.x)) : -1.; return v.x > d ? v : vec2(d, 1.);
#elif KIND == 14
  float o1 = 1.7 - length(p + vec2(.7, 0.)), i1 = length(p + vec2(1.9, 0.)) - 1.95, d = min(o1, i1); return vec2(d, o1 < .2 ? 1. : o1 < .42 ? .45 : .1);
#elif KIND == 16
  float d = r - .86 - .07*sin(a*3. + T*11.); for (int k = 0; k < 4; k++) { float K = float(k), go = fract(T*1.5 + K*.25); d = melt(d, length(p - vec2(-(.9 + 3.4*go)*uLong, .35*sin(K*2.4 + uSeed)*(.5 + go))) - .5*(1. - go), .45); } float shine = .16 - length((p - vec2(.18, .42))*vec2(.6, 1.2)); return shine > 0. ? vec2(shine, .1) : inky(-d, .1);
#elif KIND == 17
  float n = 9., k = tri(a/TAU*n + n + .2*r), d = .5 + .75*uRough*pow(k, 1.5) - r, w = .26*(1. - s), e = back > 0. ? w - abs(p.y) : -1.; float D = max(d, e); return vec2(D, D < .1 ? .1 : 1.);
#elif KIND == 18
  float d = .95 - r, w = .3*(1. - s)*(1. - s), e = back > 0. ? w - abs(p.y) : -1.; return d > e ? inky(d, .15) : vec2(e, .1);
#elif KIND == 19
  float d = .11 - abs(r - .92), c = .36 - r, w = .09*(1. - s), e = back > 0. && p.x < -.95 ? w - abs(p.y) : -1.; return vec2(max(d, max(c, e)), max(d, c) > e ? 1. : .5);
#else
  return feather(vec2(p.x*.42 + .35, p.y*.62));
#endif
}
#endif
#if SHAPE == 3
vec2 markMore(vec2 p) {
  float T = uTime, r = length(p - vec2(0., .55)); vec2 q = p - vec2(0., .55);
#if KIND == 24
  // A sprout with two leaves, and a drop of light between them.
  float D = -1., H = 0.; for (int k = 0; k < 2; k++) { float K = float(k)*2. - 1.; vec2 g = p - vec2(0., .34); g.x *= K; g = rot(k == 0 ? -.62 : -.85)*g/(k == 0 ? .5 : .42); float t = g.x*.5; if (t < 0. || t > 1.) continue; float w = .34*pow(sin(3.1416*pow(t, .8)), .8), d = (w - abs(g.y))*.45; if (d > D) { D = d; H = d < .03 ? .1 : abs(g.y) < .045 ? .35 : g.y > 0. ? .95 : .65; } }
  float stem = p.y > 0. && p.y < .4 ? .045 - abs(p.x - .05*sin(p.y*7. + uSeed)) : -1.; if (stem > D) { D = stem; H = stem < .018 ? .1 : .5; } float drop = .12 - length(p - vec2(0., .62 + .03*sin(T*3. + uSeed))); if (drop > D) { D = drop; H = drop < .025 ? .1 : 1.; } return vec2(D, H);
#elif KIND == 25
  // A flower that opens and lets go from the middle.
  float R = length(p), k = tri(atan(p.x, p.y)/TAU*6. + .5 + 6.), lim = .96*(.34 + .66*pow(k, .5)), hole = 1.02*smoothstep(.42, 1., uQ), d = min(lim - R, R - hole*lim); return vec2(d, d < .05 ? .1 : R < .2 ? 1. : k > .93 && R < lim*.8 ? .4 : R < lim*.62 ? .95 : .6);
#elif KIND >= 50
  // What opens on the ground around somebody, or where a beam ends. It lets go from the middle.
  float R = length(p), an = atan(p.x, p.y)/TAU, hole = 1.05*smoothstep(.45, 1., uQ); vec2 v = vec2(-1., 0.);
#if KIND == 50
  for (int k = 0; k < 2; k++) { float K = float(k), n = 7., u = an*n + n + K*.5; vec2 q = rot((floor(u) + .5 - K*.5 - n)/n*TAU)*p; vec2 g = token((vec2(q.y, q.x) - vec2(k == 0 ? .66 : .36, 0.))/(k == 0 ? .3 : .25)); g.x *= .28; if (g.x > max(0., v.x)) v = g; }
#elif KIND == 51
  float c = .74 + .045*sin(an*TAU*6. + uSeed), d = .035 - abs(R - c), n = 12., u = an*n + n, side = mod(floor(u), 2.) < 1. ? 1. : -1.; q = rot((floor(u) + .5 - n)/n*TAU)*p; v = vec2(d, d < .01 ? .1 : .4); vec2 g = token(rot(side*.8)*vec2(q.x, q.y - .74 - side*.1)/.17); g.x *= .17; if (g.x > max(0., v.x)) v = g; float m = 4., w = an*m + m; q = rot((floor(w) + .5 - m)/m*TAU)*p - vec2(0., .74); float pet = .13*(.62 + .38*cos(atan(q.y, q.x)*5.)) - length(q); if (pet > 0.) v = vec2(pet, length(q) < .045 ? .6 : 1.);
#elif KIND == 52
  for (int k = 0; k < 3; k++) { float K = float(k), go = fract(uQ*2.4 + K/3.), d = .055*(1. - go) + .008 - abs(R - .95*go); if (d > v.x) v = vec2(d, go < .55 ? 1. : .65); } return vec2(min(v.x, 1. - R), v.y);
#elif KIND == 53 || KIND == 56
  float n = 14., u = an*n + n + uQ*3., i = mod(floor(u), n), tw = .55 + .45*sin(uQ*30. + i*2.4); q = vec2((fract(u) - .5)*TAU*R/n, R - .8 - .06*sin(i*2.1)); v = token(q/(.095*tw)); v.x *= .095; float d = KIND == 53 ? .012 - abs(R - .8) : -1.; if (d > max(0., v.x)) v = vec2(d, .4);
#elif KIND == 54
  for (int k = 0; k < 3; k++) { float K = float(k), n = k == 2 ? 5. : 8., u = an*n + n + (k == 1 ? .5 : 0.), z = k == 0 ? .62 : k == 1 ? .46 : .27; vec2 q = rot((floor(u) + .5 - (k == 1 ? .5 : 0.) - n)/n*TAU)*p; vec2 g = token((vec2(q.y, q.x) - vec2(z, 0.))/vec2(z*.62, z*.5)); g.x *= z*.5; if (g.x > 0.) v = g; } if (R < .1) v = vec2(.1 - R, 1.);
#else
  float n = 4., u = an*n + n; q = rot((floor(u) + .5 - n)/n*TAU)*p; v = token((q - vec2(0., .52))/.42); v.x *= .42; if (v.x > 0. && abs(q.x) < .022 && q.y < .62) v.y = .9; 
#endif
  return vec2(min(v.x, R - hole), v.y);
#elif KIND >= 40
  // Something small on a stem.
  float sway = .05*sin(T*2. + uSeed + p.y*3.), top = .62 + .16*sin(uSeed), stem = KIND != 46 && p.y > 0. && p.y < top ? .035 - abs(p.x - sway*p.y) : -1.; vec2 h = p - vec2(sway*top, top), v = vec2(stem, stem < .012 ? .1 : .4);
#if KIND == 42
  float r2 = length((p - vec2(0., .1))*vec2(1., 2.6)), rip = .035 - abs(r2 - .3 - .3*fract(uQ*2.)); vec2 g = token((p - vec2(0., .35 + .5*abs(sin(uQ*5. + uSeed))))/.17); g.x *= .17; return g.x > 0. ? g : vec2(rip, 1.);
#elif KIND == 43 || KIND == 46
  vec2 g = token(h/(.2 + .025*sin(T*5. + uSeed))); g.x *= .2; if (g.x > 0.) v = g;
#elif KIND == 44
  float an = atan(h.x, h.y)/TAU*6. + 6.; q = rot((floor(an) - 5.5)/6.*TAU)*h; vec2 g = token((vec2(q.y, q.x) - vec2(.17, 0.))/vec2(.17, .15)); g.x *= .16; if (length(h) < .075) g = vec2(.075 - length(h), 1.); if (g.x > 0.) v = g; else v.y = .1;
#elif KIND == 45
  vec2 g = token(h/.24); g.x *= .24; if (g.x > 0.) v = g;
#else
  for (int k = 0; k < 4; k++) { float K = float(k), side = mod(K, 2.)*2. - 1.; vec2 g = token(rot(side > 0. ? -.6 : -2.54)*(p - vec2(side*.17 + sway*.5, .3 + K*.15))/.21); g.x *= .21; if (g.x > max(0., v.x)) v = g; }
#endif
  return v;
#elif KIND == 6
  p.x -= (sin(T*6. + p.y*3.4 + uSeed)*.1 + .04)*p.y*(.4 + uRough); float y = p.y/1.2, w = y < .26 ? .33*sqrt(max(0., 1. - pow(1. - y/.26, 2.))) : .33*pow(max(0., 1. - (y - .26)/.74), .82), side = .26 - length((p - vec2(.27*sin(uSeed + 1.), .2))*vec2(1.4, .8)); float d = min(w - abs(p.x), y); return y > 1. ? vec2(-1., 0.) : vec2(max(d, side*.6), max(.05 + d/.33*(1.65 - y*1.1), side*1.6));
#elif KIND == 7
  float d = .13 - length((p - vec2(0., .1))*vec2(1., 1.3)); return vec2(d, .3 + d*7.);
#elif KIND == 8
  float y = p.y/1.4; if (y < 0. || y > 1.) return vec2(-1., 0.); float w = .035 + .14*y, d = (w - abs(p.x - (tri(y*1.7 + .25) - .5)*.62*uRough))*.8; return vec2(d, d < .026 ? .1 : .34 + d*4.);
#elif KIND == 9
  float d = .2 + .015*sin(T*20.) - r, e = .028 - abs(length(q*vec2(1., 1. + .5*sin(T*5.))) - .36); return d > e ? vec2(d, .5 + d*3.) : vec2(e, .35);
#elif KIND == 10
  return flake(q/.42)*vec2(.42, 1.);
#elif KIND == 15
  float D = -9., H = 0.; for (int k = 0; k < 3; k++) { float K = float(k); vec2 c = k == 0 ? vec2(-.27, .2) : k == 1 ? vec2(.27, .17) : vec2(.02, .36 + .25*uQ); float rad = (k == 2 ? .3 : .22)*(.85 + .3*h1(vec2(K, uSeed))), d = rad - length(p - c); if (d > D) { D = d; H = dot(p - c, vec2(-.35, 1.))/rad > -.42 ? 1. : .1; } } return vec2(D, H);
#elif KIND == 11
  float a = h1(vec2(uSeed, 1.)), b = h1(vec2(uSeed, 2.)); return best(shard(p, vec2(.2, 0.), vec2(.42, .5 + .2*b), .11), shard(p, vec2(0.), vec2((a - .5)*.35*uRough, 1.2 + .2*b), .24));
#elif KIND == 12
  vec2 v = curl((q - vec2(.0, .1))/.4*vec2(sin(uSeed) > 0. ? 1. : -1., 1.), .13); v.x *= .4; float y = p.y/.5, d = y > 0. && y < 1. ? .045*y - abs(p.x - (sin(uSeed) > 0. ? -1. : 1.)*(.4*(1. - (1. - y)*(1. - y)) - .02)) : -1.; return v.x > d ? v : vec2(d, .4);
#elif KIND == 13
  return leaf(rot(T*5. + uSeed)*q/.36)*vec2(.36, 1.);
#elif KIND == 14
  float D = -1., H = 0.; for (int k = 0; k < 2; k++) { float K = float(k), R = .26 + .2*K, w = .035*(.4 + .6*tri(p.x*.8 + T*2. + K*.4)), d = w - abs(length((p - vec2(0., .16 + .5*K))*vec2(1., 2.6)) - R)*.7; if (d > D) { D = d; H = 1.; } } return vec2(D, H);
#elif KIND == 16
  float y = p.y/1.1; if (y < 0. || y > 1.) return vec2(-1., 0.); float c = (.22*sin(y*4. + T*3. + uSeed) + .08*sin(uSeed*3.))*y*uRough, w = .15*pow(1. - y, .6) + .13*exp(-y*9.) + .02*smoothstep(.7, .9, y); return p.x - c < -w*.25 && p.x - c > -w*.55 && y > .1 && y < .7 ? vec2(.1, .1) : inky((w - abs(p.x - c))*.9, .022);
#elif KIND == 17
  float side = sin(uSeed*2.7) > 0. ? 1. : -1., y = p.y/1.15; if (y < 0. || y > 1.) return vec2(-1., 0.); float c = side*.36*uRough*y*y, w = .15*(1. - y)*sqrt(min(1., y*14.)), d = w - abs(p.x - c); vec2 v = vec2(d, d < .016 ? .1 : (p.x - c)*side > w*.2 ? .45 : 1.); float y2 = p.y/.5, c2 = -side*(.14 + .22*y2*y2), w2 = .085*(1. - y2)*sqrt(min(1., y2*8.)), d2 = y2 < 1. ? w2 - abs(p.x - c2) : -1.; return d2 > max(d, 0.) ? vec2(d2, d2 < .014 ? .1 : 1.) : v;
#elif KIND == 18
  return inky(.4 - r, .04);
#elif KIND == 19
  float d = .028 - abs(r - .37), e = .014 - abs(r - .48), s = star(q, .3)*.12; return vec2(max(d, max(e, s)), e > max(d, s) ? .4 : 1.);
#else
  return feather(rot(1.1 + .35*sin(T*2.4 + uSeed))*q/.5)*vec2(.5, 1.);
#endif
}
#endif
#if SHAPE == 4
vec2 poolMore(vec2 p) {
  float r = length(p)/uR, a = atan(p.y, p.x);
#if KIND == 7
  float n = nsp(vec2(a/TAU*13. + 13., uSeed), 13.), e = 1. - n*.4*uRough; return vec2((e - r)*uR, r > e - .06 ? 1. : ns(p*6.*uGrain + uSeed) > .74 ? .6 : .2);
#elif KIND == 10 || KIND == 15
  float e = 1. - .13*uRough*abs(sin(a*3.5 + uSeed)); return vec2((e - r)*uR, r > e - .16 ? 1. : .2);
#elif KIND == 16
  float e = .86 + uRough*(.09*sin(a*3. + uSeed) + .05*sin(a*5. + uSeed*2.)); float shine = .035 - abs(length((p/uR - vec2(-.05, .05))*vec2(1., 1.)) - .62); if (shine > 0. && abs(a - 2.3) < .5) return vec2(shine, 1.); return vec2((e - r)*uR, r > e - .035 ? 1. : .2);
#elif KIND == 17
  float n = 7., u = a/TAU*n + n, i = mod(floor(u), n), L = .6 + .4*h1(vec2(i, uSeed)), off = abs(fract(u) - .5 + .12*sin(r*9. + i*2.)*uRough)*TAU/n*r, d = min(.085*(1. - r/L) - off, L - r); return vec2(max(d, .16 - r)*uR, .2);
#elif KIND == 23
  float n = max(9., floor(uR*13.*uGrain)), u = a/TAU*n + n, i = mod(floor(u), n), f = 1. - abs(fract(u) - .5)*2., k = h1(vec2(i, uSeed)), e = 1. - (.05 + .16*k*uRough)*(1. - pow(f, 1.3)), in1 = (.1 + .2*k)*pow(1. - abs(fract(u + .5) - .5)*2., 2.2)/max(.5, uR); return vec2((e - r)*uR, r > e - .05/max(.4, uR) - in1 ? 1. : r > .62 + .06*sin(a*5. + uSeed) ? .55 : .2);
#elif KIND == 18
  return vec2((.96 - r)*uR, r > .96 - .05/uR ? 1. : .2);
#elif KIND == 19
  float d = max(.022 - abs(r - .92), .012 - abs(r - .74)), b = .035 - length(vec2((fract(a/TAU*12. + uTime*.15 + 12.) - .5)*TAU*r/12., r - .83)); return vec2(max(d, b)*uR, 1.);
#elif KIND == 6
  float e = .9 + .08*sin(a*5. + uSeed)*uRough; return vec2((e - r)*uR, r > e - .07 ? 1. : .2);
#else
  return vec2((.03 - abs(r - .9))*uR, 1.);
#endif
}
#endif
#if SHAPE == 2
vec2 boltMore(vec2 p, float t, float pin) {
#if KIND == 8
  float n = max(1., floor(uR*.62*uGrain + .5)), w = uWide*2.1*(1. - uQ*.6)*(.4 + .6*t), c = (tri(t*n + .25 + .5*step(.5, fract(uSeed*.5))) - .5)*1.2*uRough, d = (w - abs(p.y - c))*.72; return vec2(d, d < w*.2 ? .1 : .34 + .75*d/w);
#elif KIND == 9
  float w = uWide*1.1*(1. - uQ*.6), c = (sin(p.x*1.5*uGrain - uTime*16. + uSeed) + .5*sin(p.x*3.1 + uTime*11.))*.24*uRough*pin, d = w - abs(p.y - c); return vec2(d, .1 + d/w);
#else
  float D = -1., H = 0.; for (int k = 0; k < 2; k++) { float K = float(k)*2. - 1., s = clamp(t*1.5 - uQ*1.6 + .55 - K*.1, 0., 1.), w = uWide*.75*sin(3.1416*s), d = w - abs(p.y - K*.17*sin(3.1416*t)); if (d > D) { D = d; H = .3 + .8*d/max(w, .001); } } return vec2(D, H);
#endif
}
#endif
#if SHAPE == 8
vec2 bitOf(vec2 p) {
#if KIND >= 40
  return token(p);
#elif KIND == 13 || KIND == 24
  return leaf(p);
#elif KIND == 20
  return feather(p);
#elif KIND == 10
  return flake(p);
#elif KIND == 16
  float d = .8 - length(p); return length(p - vec2(-.25, .3)) < .2 ? vec2(d, .1) : inky(d, .16);
#else
  float d = .9 - length(p); return vec2(d, .2 + d);
#endif
}
#endif
#if SHAPE == 0
vec2 band(vec2 p) {
  p.x += uR*step(uHalf, 3.1); float r = length(p), a = atan(p.y, p.x), t = uHalf < 3.1 ? 1. - (a*a)/(uHalf*uHalf) : 1.; if (t <= 0.) return vec2(-1., 0.);
  float W = uWide*pow(t, .6), x = uR - r, u = a/TAU*uCount + uCount, T = uTime;
#if KIND > 5
  return bandMore(x, a, W, t);
#endif
  if (KIND == 0 || KIND == 4) {
    u += sin(x/W*2.2 - T*7. + floor(uCount*.5)*a)*.16*clamp(x/W, 0., 1.5)*(KIND == 4 ? 2.2 : 1.);
    float n = nsp(vec2(u, x/W*.7 - T*4.2 + uSeed), uCount)*.7 + nsp(vec2(u*2., x/W*1.5 - T*7. + uSeed), uCount*2.)*.3, L = W*(.42 + 3.*uRough*n*n), H = 1. - pow(max(x, 0.)/L, .85); H = min(H, (x + W*.13)/(W*.13));
    return vec2(H*W*.6, H*1.12);
  }
  if (KIND == 1) {
    float tick = floor(T*9.) + uSeed, D = -1., H = 0.;
    for (int k = 0; k < 2; k++) { float K = float(k), row = K*17. + tick*5.3; if (k > 1 && h1(vec2(mod(floor(u*.34), ceil(uCount*.34)), row)) < .42) continue;
      float c = W*(.1 + .34*K) + zag(u, uCount, row)*W*.85*uRough, w = max(.028, W*(k == 0 ? .17 : .085)*(.6 + .8*zig(u*.5, ceil(uCount*.5), row + 5.))), d = w - abs(x - c)*.8; if (d > D) { D = d; H = .12 + 1.*d/w; } }
    return vec2(D, H);
  }
  if (KIND == 2) {
    float i = floor(u), f = fract(u), rnd = h1(vec2(mod(i, uCount), uSeed)), m = .3 + .4*h1(vec2(mod(i, uCount), uSeed + 4.)), tri = f < m ? f/m : (1. - f)/(1. - m), L = W*(.45 + 1.9*uRough*rnd*tri), F = W*.42*uRough*tri*(.4 + rnd);
    float D = min(L - x, x + F); return vec2(D, x < W*.1 ? 1. : f < m ? .74 : x > W*.5 ? .1 : .42);
  }
  if (KIND == 3) {
    float D = -1., H = 0., n4 = max(1., floor(uCount*.25));
    for (int k = 0; k < 6; k++) { float K = float(k), v = a/TAU*n4 - T*(.75 + .13*K) + K*.37, s = fract(v), tp = smoothstep(0., .75, s)*smoothstep(1., .93, s), c = W*(K*.36 - .05) + sin(a*n4 + K*2. + T*3.)*W*.1*uRough, w = W*.17*tp*(1. - K*.1), d = w - abs(x - c); if (d > D) { D = d; H = (k == 0 ? .45 : .12) + .85*d/max(w, .001); } }
    return vec2(D, H);
  }
  if (KIND == 5) {
    float i = floor(u*2.), f = abs(fract(u*2.) - .5)*2., rnd = h1(vec2(mod(i, uCount*2.), uSeed)), L = W*(.4 + (1.9*rnd*(.75 + .25*sin(T*9. + rnd*40.)))*uRough*pow(1. - f, 1.4)), H = 1. - pow(max(x, 0.)/L, .7); H = min(H, (x + W*.1)/(W*.1));
    return vec2(H*W*.5, .1 + H*1.15);
  }
  float H = min(1. - max(x, 0.)/(W*.8), (x + W*.12)/(W*.12)); return vec2(H*W*.5, H);
}
#endif
#if SHAPE == 1
vec2 ballOf(vec2 p) {
#if KIND > 6
  return ballMore(p);
#endif
  float T = uTime*14., r = length(p), a = atan(p.y, p.x), breath = .07*sin(T*1.7);
  if (KIND == 0 || KIND == 4 || KIND == 6) { if (KIND == 4) T *= .7; vec2 q = p/vec2(1. + breath, 1. - breath*.7); float d = comet(q, 1., T), m = comet(q, .72, T), c = comet(q, .42*uCore + breath*.5, T); return vec2(-d, c < 0. ? 1. : m < -.06 ? .7 : d < -.2 ? .45 : .1); }
  if (KIND == 1) {
    float t = floor(uTime*16.) + uSeed, D = .62 + zag(a/TAU*9. + 9., 9., t)*.75*uRough - r, H = .2 + D*1.7;
    for (int k = 0; k < 6; k++) { float K = float(k), way = (h1(vec2(K, t)) - .5)*(k < 3 ? 1.1 : 6.28) + (k < 3 ? 3.1416 : 0.), len = k < 3 ? (2.6 + 3.4*h1(vec2(K, t + 2.)))*uLong : 1.3 + .9*h1(vec2(K, t + 2.)); vec2 d = vec2(cos(way), sin(way)); float y = dot(p, d), x = dot(p, vec2(d.y, -d.x)) - zag(y*1.5 + 20., 99., K*7. + t)*uRough*min(1., y); float w = .17*(1. - y/len), e = y > 0. && y < len ? w - abs(x) : -1.; if (e > D) { D = e; H = .15 + e/max(w, .01); } }
    return vec2(D, H);
  }
  if (KIND == 2) { vec2 v = shard(p.yx*vec2(1., 1.), vec2(0., -1.9), vec2(0., 1.6), .82); v = best(shard(p.yx, vec2(.35, -1.2), vec2(1.15*uRough, -2.7), .3), v); v = best(shard(p.yx, vec2(-.35, -1.0), vec2(-1.1*uRough, -2.3), .28), v);
    for (int k = 0; k < 5; k++) { float K = float(k), go = fract(uTime*1.7 + K*.2), y = (h1(vec2(K, uSeed)) - .5)*2.; vec2 c = vec2(y*(.5 + go), (-2.4 - go*4.4)*uLong); v = best(v, shard(p.yx, c - vec2(0., .5*(1. - go)), c + vec2(.1*y, .5*(1. - go)), .24*(1. - go) + .01)); } return v; }
  if (KIND == 3) { float D = -1., H = 0.; for (int k = 0; k < 3; k++) { float K = float(k), an = fract((a + uTime*13. - r*2.1)/TAU + K/3.), w = .3*(1. - an)*smoothstep(1.35, .5, r), d = (w*r*2. + .03) - an*1.1*r; d = min(d, 1.2 - r); if (d > D) { D = d; H = .3 + 1.4*d; } }
    float c = .34 - r; if (c > 0.) { D = max(D, c); H = 1.; }
    for (int k = 0; k < 5; k++) { float K = float(k) - 2., x = p.y - K*.42 - sin(p.x*1.3 + uTime*12. + K)*.14*uRough, len = (4.6 - abs(K))*uLong, s = -p.x/len, w = .12*smoothstep(0., .2, s)*(1. - s), d = s > 0. && s < 1. ? w - abs(x) : -1.; if (d > D) { D = d; H = .1 + .7*d/max(w, .01); } } return vec2(D, H); }
  float s = star(p, 2.*(1. + breath*1.4)), body = .78 + breath - r, D = max(s*.6, body), H = max(.15 + s*1.6, .3 + body*1.25); float t = clamp(-p.x/(6.4*uLong), 0., 1.), w = .56*(1. - t), tail = p.x < 0. && t < 1. ? w - abs(p.y) : -1.; if (tail > D) { D = tail; H = .1 + .8*tail/max(w, .01)*(1. - t*.6); }
  return vec2(D, H);
}
#endif
#if SHAPE == 2
vec2 boltOf(vec2 p) { // From 0 to uR along x.
  float t = p.x/uR, D = -1., H = 0.; if (t < 0. || t > 1.) return vec2(-1., 0.);
#if KIND > 5
  return boltMore(p, t, min(1., min(t, 1. - t)*uR*1.6));
#endif
  if (KIND == 3) { for (int k = 0; k < 4; k++) { float K = float(k) - 1.5, s = fract(t*.8 - uTime*2.4 + K*.31), w = uWide*.5*sin(3.1416*t)*smoothstep(0., .7, s)*smoothstep(1., .9, s), c = K*.24*sin(3.1416*t)*(1.3 - .3*uRough), d = w - abs(p.y - c); if (d > D) { D = d; H = .15 + .9*d/max(w, .001); } } return vec2(D, H); }
  float tick = floor(uQ*2.99) + uSeed, pin = min(1., min(t, 1. - t)*uR*2.5);
  for (int k = 0; k < 2; k++) { float K = float(k), row = K*13. + tick*3.7, c = zag(p.x*1.35*uGrain + 40., 999., row)*(k == 0 ? 1.05 : 1.9)*uRough*pin, w = uWide*(k == 0 ? 1. : .42)*(1. - uQ*.6), d = w - abs(p.y - c)*.75; if (k > 0 && abs(t - .35 - .3*h1(vec2(row, 1.))) > .14) continue; if (d > D) { D = d; H = .1 + 1.*d/w; } }
  return vec2(D, H);
}
#endif
#if SHAPE == 3
vec2 markOf(vec2 p) { // Stands on y = 0, about 1 tall.
#if KIND > 5
  return markMore(p);
#endif
  if (KIND == 1) { float tick = floor(uTime*15.) + uSeed, D = -1., H = 0.; for (int k = 0; k < 3; k++) { float K = float(k), top = .55 + .75*h1(vec2(K, tick)), lean = (h1(vec2(K, tick + 4.)) - .5)*.9, y = p.y/top; if (y < 0. || y > 1.) continue; float c = lean*y + zag(p.y*4.*uGrain + 9., 99., K*5. + tick)*.42*uRough*min(1., y*3.), w = .075*(1. - y*.75), d = w - abs(p.x - c)*.8; if (d > D) { D = d; H = .1 + d/w; } } return vec2(D, H); }
  if (KIND == 2) { float a = h1(vec2(uSeed, 1.)), b = h1(vec2(uSeed, 2.)), c = h1(vec2(uSeed, 3.)); vec2 v = shard(p, vec2(-.13, 0.), vec2(-.42 - .16*a*uRough, .5 + .3*b), .1 + .04*c); v = best(v, shard(p, vec2(.13, 0.), vec2(.36 + .2*b*uRough, .42 + .35*c), .1 + .04*a)); return best(v, shard(p, vec2(0.), vec2((a - .5)*.3*uRough, .95 + .35*c), .15 + .05*b)); }
  if (KIND == 3) { float D = -1., H = 0., y0 = p.y, sway = sin(uTime*7. + p.y*4. + uSeed)*.07*p.y; p.x -= sway; for (int k = 0; k < 8; k++) { float K = float(k), h = fract((K + uTime*1.5)/8.), y = .06 + h*1.12, R = .1 + .42*pow(h, 1.2), s = p.x/R; if (abs(s) > 1.) continue; float c = y - sqrt(1. - s*s)*R*.34, dash = fract(s*.5 - uTime*(3. + .2*K) + h1(vec2(K, uSeed))), w = .052*(.5 + h)*smoothstep(0., .55, dash)*smoothstep(1., .86, dash)*smoothstep(0., .12, h)*smoothstep(1., .85, h), d = w - abs(y0 - c); if (d > D) { D = d; H = .2 + .9*d/max(w, .001); } float cb = y + sqrt(1. - s*s)*R*.26, wb = w*.6; d = wb - abs(y0 - cb); if (d > D) { D = d; H = .1; } } return vec2(D, H); }
  float pulse = .85 + .15*sin(uTime*11. + uSeed), s = star(p - vec2(0., .5), .62*pulse), s2 = star((p - vec2(0., .5))*mat2(.707, -.707, .707, .707), .3*pulse), ray = (.05*(1. - p.y/1.25) - abs(p.x))*step(0., p.y); float D = max(max(s, s2)*.25, ray), H = max(.15 + 1.9*max(s, s2), ray > 0. ? .35 : 0.); return vec2(D, H);
}
#endif
#if SHAPE == 4
vec2 poolOf(vec2 p) {
#if KIND > 5 && KIND != 11
  return poolMore(p);
#endif
  float along = p.x; p.x -= clamp(p.x, -uQ, uQ); // A strip as long as uQ to each side.
  float r = length(p)/uR, a = atan(p.y, p.x);
  if (KIND == 2 || KIND == 11) { if (KIND == 11) { float e = .9 + .1*uRough*(h1(vec2(floor((a/TAU + .5)*9.), uSeed)) - .5)*2.; vec2 k = p + uSeed; float c1 = abs(p.y*.8 - p.x*.35 - .1*uR), c2 = abs(p.x*.9 + p.y*.25 + .2*uR); return vec2((e - r)*uR, r > e - .07 ? 1. : min(c1, c2) < .012*(1. - uMelt) ? 1. : p.x*.6 + p.y > .15*uR ? .55 : .2); } vec3 c = cell(p*2.6*uGrain + uSeed); float edge = 1. - length(c.xy - uSeed)/(2.6*uGrain)/uR - (c.z - .5)*.3*uRough, near = 9.; vec2 q = p*2.6*uGrain + uSeed, i = floor(q); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 b = i + vec2(x, y), g = b + .15 + .7*vec2(h1(b), h1(b + 57.)); if (length(g - c.xy) > .01) near = min(near, dot(q - (g + c.xy)*.5, normalize(c.xy - g))); } return vec2(edge > .06 ? near*.3 : -1., near < .055*(1. - uMelt) ? 1. : c.z > .7 ? .55 : .2); }
  float n = nsp(vec2(a/TAU*9. + 9., uSeed), 9.)*.6 + nsp(vec2(a/TAU*21. + 21., uSeed + uTime*(KIND == 4 ? 1.3 : 0.)), 21.)*.4, e = 1. - (n)*.42*uRough;
  if (uQ > 0.) e = 1. - ns(vec2(along*2.6 + uSeed, step(0., p.y)*7.))*.42*uRough;
  if (KIND == 5) { float ring = .045 - abs(r - .86), in1 = .02 - abs(r - .68), ray = fract(a/TAU*12. + uTime*.12), w = (.5 - abs(ray - .5))*2., d = r > .7 && r < .86 ? (w - .55)*.1 : -1.; float D = max(max(ring, in1), d); return vec2(D*uR, 1.); }
  return vec2((e - r)*uR, r > e - .09 ? 1. : .2);
}
#endif
#if SHAPE == 5
vec2 beamOf(vec2 p) { // A cone of light toward +x.
  float r = length(p)/uR, a = atan(p.y, p.x)/uHalf; if (abs(a) > 1. || r > 1. || p.x < 0.) return vec2(-1., 0.);
  float i = a*4.5*uGrain + sin(uTime*2.2)*.35, n = nl(vec2(i, uSeed + uTime*1.6))*.65 + nl(vec2(i*2.6, uSeed + 9. - uTime*2.6))*.35, reach = .72 + .28*n*uRough, H = (1. - pow(abs(a), 2.2))*(1. - r/reach*.62)*(.5 + n*.95); return vec2(r < reach ? (1. - abs(a))*.3 : -1., H*1.25);
}
#endif
#if SHAPE == 6
vec2 shellOf(vec2 p) { // Ice around somebody.
  vec2 c = vec2(0., .55); float D = 9.; vec2 q = p - c; float a = atan(q.x, q.y), k = floor(a/TAU*8. + .5), an = k*TAU/8.; D = (.74 + .14*h1(vec2(k, uSeed))) - dot(q, vec2(sin(an), cos(an)))*vec2(1.12, 1.).x; vec3 f = cell(q*2.1 + uSeed + 5.); return vec2(D, D < .07 ? 1. : f.z > .62 ? .72 : f.z > .3 ? .42 : .15);
}
#endif
#if SHAPE == 7
vec2 pillarOf(vec2 p) { // Light from the sky. y goes up.
  float open = smoothstep(0., .16, uQ)*(1. - smoothstep(.55, 1., uQ)), n = nl(vec2(p.x*7. + uSeed, uTime*2.))*.3*uRough, w = uWide*open*(1. + .1*p.y), H = 1. - abs(p.x)/max(w, .001); float foot = 1. - length(vec2(p.x/(uWide*1.7*open + .001), p.y/.34)); H = max(H + n*H, foot*1.1); return vec2(H*uWide*.5, .06 + H*1.25);
}
#endif
void main() {
#if SHAPE == 0
  vec2 v = band(vAt);
#elif SHAPE == 1
  vec2 v = ballOf(vAt);
#elif SHAPE == 2
  vec2 v = boltOf(vAt);
#elif SHAPE == 3
  vec2 v = markOf(vAt);
#elif SHAPE == 4
  vec2 v = poolOf(vAt);
#elif SHAPE == 5
  vec2 v = beamOf(vAt);
#elif SHAPE == 6
  vec2 v = shellOf(vAt);
#elif SHAPE == 7
  vec2 v = pillarOf(vAt);
#elif SHAPE == 8
  vec2 v = bitOf(vAt);
#endif
  float px = length(vec2(dFdx(vAt.x), dFdy(vAt.x))) + 1e-4, a = smoothstep(-px, px, v.x); if (a < .02) discard;
  float x = v.y < .28 ? v.y : .28 + (v.y - .28)*uCore, e = .018; vec3 flat1 = uColors[0]; flat1 = mix(flat1, uColors[1], smoothstep(.28 - e, .28 + e, x)); flat1 = mix(flat1, uColors[2], smoothstep(.56 - e, .56 + e, x)); flat1 = mix(flat1, uColors[3], smoothstep(.84 - e, .84 + e, x));
  vec3 soft = mix(uColors[0], uColors[1], smoothstep(.05, .45, x)); soft = mix(soft, uColors[2], smoothstep(.4, .75, x)); soft = mix(soft, uColors[3], smoothstep(.7, 1.05, x));
  if (SHAPE == 7) a *= (1. - smoothstep(.6, 6.2, vAt.y))*mix(.5, 1., smoothstep(.25, .8, x));
  if (SHAPE == 5) a *= mix(.28, .95, smoothstep(.1, .8, x));
  if (KIND == 14 && SHAPE != 3) a *= x > .8 ? 1. : x > .3 ? .6 : .34;
  if ((KIND == 2 || KIND == 11) && uMelt > 0.) a *= 1. - .35*uMelt;
  a *= uSolid*room((vAt - .5*(uBox.xz + uBox.yw))/(.5*(uBox.yw - uBox.xz))); o = vec4(screen(mix(soft, flat1, smoothstep(0., .8, uFlat))), a);
}`;
/** Two that are made of others: a gale is clear blades of air that carry leaves, and sunlit halos are halos with beams. */
const drawnAs = (kind: number, shape: keyof typeof SHAPES) => kind === 22 ? (shape === 'bit' ? 13 : 14) : kind === 21 ? 19 : kind === 47 ? 43 : kind;
const sheet = new THREE.PlaneGeometry(1, 1);
/** The game's fireball is a little lighter than its flames. */
const LIFT = [[1.0875, 1.69, 1.5], [1, 1.5, 1.875], [1, 1.276, 2.67], [1, 1.02, 1.2]] as const;
const PLAIN = ['#b28bb6', '#e9d3e6', '#fdf6ea', '#ffffff'];

export class Skin {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  constructor(shape: keyof typeof SHAPES, readonly element: Stuff | null, seed: number, order: number, more: { kind?: number; opacity?: number; colors?: readonly string[] } = {}) {
    const u = (value: unknown) => ({ value }), l = element && LOOK[element], colors = (more.colors ?? (l ? [l.deep, l.middle, l.bright, l.core] : PLAIN)).map(linear);
    if (element === 'fire' && shape === 'ball') colors.forEach((c, i) => c.multiply(new THREE.Vector3(...LIFT[i]!)).clampScalar(0, 1));
    this.mesh = new THREE.Mesh(sheet, fades(new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, defines: { SHAPE: SHAPES[shape], KIND: more.kind ?? (l ? drawnAs(l.kind, shape) : -1) }, vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: {
        uSeed: u(Math.floor(seed * 97) % 97), uColors: u(colors), uAt: u(new THREE.Vector3()), uA: u(new THREE.Vector3(1, 0, 0)), uB: u(new THREE.Vector3(0, 0, 1)), uBox: u(new THREE.Vector4(-1, 1, -1, 1)), uNear: u(0), uMelt: u(0),
        uTime: u(0), uQ: u(0), uR: u(1), uHalf: u(4), uWide: u(0.3), uCount: u(16), uLong: u(1), uRough: u(l?.rough ?? 1), uGrain: u(l?.grain ?? 1), uCore: u(l?.coreSize ?? 1), uFlat: u(l?.flat ?? 0.8), uSolid: u((l?.opacity ?? 1) * (more.opacity ?? 1)),
      },
    })));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  set(values: Partial<Record<'uTime' | 'uQ' | 'uR' | 'uHalf' | 'uWide' | 'uCount' | 'uLong' | 'uNear' | 'uMelt' | 'uSolid', number>>) { for (const [k, v] of Object.entries(values)) this.mesh.material.uniforms[k]!.value = v; }
  box(x0: number, x1: number, y0: number, y1: number) { this.mesh.material.uniforms.uBox!.value.set(x0, x1, y0, y1); }
  /** Where it is, and which way its x and its y go. Their length is its size. */
  lay(at: Three, a: Three, b: Three) { const u = this.mesh.material.uniforms; u.uAt!.value.copy(at); u.uA!.value.copy(a); u.uB!.value.copy(b); }
  dispose() { this.mesh.material.dispose(); }
}
/** The paint of many small things at once (many.ts), each with a place and a seed of its own. It is the same as a `Skin` of the shape `bit`. */
export function bitPaint(element: Stuff | null, colors?: readonly string[]): THREE.ShaderMaterial {
  const one = new Skin('bit', element, 0, 0, colors ? { colors } : {}).mesh.material;
  one.vertexShader = `in vec4 iAt, iA; in vec3 iB; uniform vec4 uBox; out vec2 vAt; flat out float uSeed;
void main() { uSeed = iA.w; vAt = mix(uBox.xz, uBox.yw, uv); vec4 v = viewMatrix*vec4(iAt.xyz + iA.xyz*vAt.x + iB*vAt.y, 1.); v.z += iAt.w; gl_Position = projectionMatrix*v; }`;
  one.fragmentShader = FRAGMENT.replace('uTime, uSeed, uR', 'uTime, uR').replace('out vec4 o;', 'flat in float uSeed; out vec4 o;');
  one.uniforms.uBox!.value.set(-1.4, 1.4, -1.2, 1.2);
  return one;
}
