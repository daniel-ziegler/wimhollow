// What an element does to the blade itself, and what the blade leaves in the air. Each element has a trail of its own kind: a tongue of fire, a jagged bolt,
// a row of ice, thin streams of wind, three dark claws, a crown of rays, or something that grows.
import * as THREE from 'three';
import { onBlade, SIZE, tipOf, wielded } from '../view/people';
import type { Blade } from '../game';
import type { Elements } from '../elements';
import { cutOf, cutting, grownOf, poseOf, trailNow } from '../view/features/combat';
import { isWeapon, type WeaponName } from '../../rules/features/combat';
import { tuned } from '../tune';
import { Blaze, BLAZE_SHADER, type Swung } from './blaze';
import { ARROW_FIRE, ARROW_VERTEX, ArrowFire } from './arrow-fire';
import { BALL_FIRE, BALL_VERTEX, BallFire } from './ball-fire';
import { DROP_FIRE, DROP_VERTEX, FLYING_FIRE, FLYING_VERTEX, FlyingSlashes, SPROUT, WAKE_FIRE, WAKE_VERTEX } from './flying-slash';
import { linear, NOISE } from './field';
import { aside } from './fx';
import { LOOK, ORIGINAL, type Element, type Paint } from './look';
import { BOX_VERTEX, HEAT, HEATS, ONE_FLAME, OneFlame, UNDER } from './one-flame';
import { FURTHEST, silhouetteOf, type Silhouette } from './silhouette';
import { TOKEN } from './skins';
import { coreOf } from './stone';
import type { FlameBox } from '../view/flame-box';
import { clamp } from '../../rules/numbers';
import { fades, hush, isQuiet, share } from '../others';

type Stance = Parameters<typeof cutting>[3];
type Moves = Elements['cuts'][number]['moves'];
interface Spot { x: number; z: number }
/** The flames on a weapon. rest and swing: how far they stand out from it, in tiles, while it is still and while it strikes. */
export const FLAME = tuned('fire_pendant', 'Flames on the weapon', { small: 0.62, rest: 0.1, swing: 0.15, long: 0.46, torn: 1, over: 0.9, lean: 0.035, clear: 1.12, from: 0.2, thins: 0.72 }, {
  small: ['Size at rest, beside a swing', 0.3, 1.2], rest: ['Thickness at rest', 0, 0.3], swing: ['Thickness in a swing', 0, 0.3], long: ['Length of the tongues', 0, 0.8], torn: ['How torn they are', 0, 2.5], over: ['Flames across the blade', 0, 1], lean: ['Lag behind when it moves', 0, 0.15], clear: ['How solid at rest', 0.2, 1.2], from: ['Hottest point, from hand to tip', 0, 1], thins: ['How much it thins out from there', 0, 1],
});
/** Elements whose trail is what the weapon on its way leaves behind (blaze.ts). The others still draw an arc of their own. */
const WAKES: { readonly [E in Element]?: { readonly vertex: string; readonly fragment: string } } = { fire: BLAZE_SHADER };
export const hasWake = (e: Element) => !!WAKES[e];
/** What the sliders of a weapon and of an element make of the fire behind a swing. */
function swung(e: Element, weapon: WeaponName, move: number): Swung {
  const by = (key: 'size' | 'slash' | 'thick' | 'last' | 'rough' | 'rise' | 'tall' | 'embers' | 'amount' & keyof Paint) => LOOK[e][key] / (ORIGINAL[e][key] || 1), { wide, tail, fade, strong } = trailNow(weapon, move), size = by('size');
  return { wide: wide * size * by('slash'), full: tail * by('last'), out: fade * by('last'), strong, licks: size * by('tall'), thick: by('thick'), torn: by('rough'), rises: by('rise'), embers: Math.sqrt(by('embers')), many: by('amount') };
}
/** For each element: how long its trail is and how long it takes to go, in milliseconds, how much the blade itself shines, and which color it shines in. */
const EDGE: Record<Element, { tail: number; fade: number; glow: number; light: 'deep' | 'middle' | 'bright' | 'core' }> = {
  fire: { tail: 210, fade: 230, glow: 0.6, light: 'bright' }, lightning: { tail: 170, fade: 130, glow: 0.6, light: 'core' }, frost: { tail: 240, fade: 300, glow: 0.75, light: 'bright' },
  wind: { tail: 230, fade: 220, glow: 0.3, light: 'bright' }, shadow: { tail: 250, fade: 280, glow: 0.8, light: 'deep' }, radiance: { tail: 190, fade: 240, glow: 0.8, light: 'bright' }, life: { tail: 240, fade: 280, glow: 0.22, light: 'bright' },
};
const ORDER: Record<Element, number> = { fire: 0, lightning: 1, frost: 2, wind: 3, shadow: 4, radiance: 5, life: 6 };

const HEAD = /* glsl */`precision highp float; out vec4 o; ${NOISE}
uniform float uTime, uLeft, uWide, uRough, uGrain, uCore, uSolid, uStep, uLit; uniform vec3 uColors[4];
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
#if KIND >= 40
${TOKEN}
#endif
/** The better of two things that lie over each other: x says how far inside, y how bright. */
vec2 over(vec2 a, vec2 b) { return b.x > 0. ? b : a; }
float jag(float u, float row) { return (nl(vec2(u, row)) - .5)*.72 + (nl(vec2(u*2.7, row + 31.)) - .5)*.28; }
float kite(vec2 p, float w, float h) { float m = h*.4; return min(w*(p.y < m ? mix(.55, 1., p.y/m) : (h - p.y)/(h - m)) - abs(p.x), p.y); }
float star(vec2 p, float r) { p = abs(p)/r; return 1. - pow(p.x, .5) - pow(p.y, .5); }
vec2 leaf(vec2 p) { p.y -= .12*sin(p.x*2.); float d = .4*(1. - p.x*p.x) - abs(p.y); return vec2(d, abs(p.y) < .05 ? .1 : p.y > 0. ? .75 : .4); }
/** Where one color ends and the next begins, without steps between the points of the screen. */
float part(float at, float x) { float w = min(fwidth(x), .1)*.75 + 1e-5; return smoothstep(at - w, at + w, x); }
void paint(float x) { x = clamp(x, 0., 1.); vec3 c = mix(mix(mix(uColors[0], uColors[1], part(.3, x)), uColors[2], part(.56, x)), uColors[3], part(1. - .16*uCore, x)); o = vec4(screen(c), uSolid); }
${HEAT}
`;
const TRAIL_VERTEX = /* glsl */`in vec2 aWay; out vec2 vAt; void main() { vAt = aWay; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }`;
/** x runs along the way of the tip in tiles, y from the tip toward the hand. */
const TRAIL = /* glsl */`in vec2 vAt; uniform float uFrom, uTo, uCame;
/** How much each part of a slash that flies flares up on its way: it runs through noise that lies still in the world, so it is never a picture that is moved along. */
float flare(float i) { return FLIES == 1 ? .45 + 1.1*ns(vec2(i*3.7 + 2., uCame*.9)) : 1.; }
void main() {
#if FLIES
  // A slash that flies is pointed at both ends, and fullest in its middle.
  float s = vAt.x, y = vAt.y + .34*(ns(vec2(s*1.7, uCame*.7 + 5.)) - .5) + .12*(ns(vec2(s*5., uCame*1.5)) - .5), u = .86*smoothstep(0., 1., min(s - uFrom, uTo - s)/1.2), W = uWide, T = uTime, end = min(1., (1. - u)*14.); vec2 r = vec2(-1., 0.);
#else
  float s = vAt.x, y = vAt.y, u = clamp((s - uFrom)/max(.01, uTo - uFrom), 0., 1.), W = uWide, T = uTime, end = min(1., (1. - u)*14.); vec2 r = vec2(-1., 0.);
#endif
#if ELEMENT == 0
  // One body of fire, whose outer side licks up into tongues that lean back.
  float lick = pow(ns(vec2(s*3.4 + y*2.6 + T*3.2, 4.)), 1.4), outer = -.06 - .4*lick*(1. - .55*u)*(.5 + .5*uRough), inner = W*.62*pow(u, .6)*(.6 + .7*ns(vec2(s*2.4 + T*2., 9.)));
  float h = min(y - outer, (inner - y)*.8)/(.3*W), n = ns(vec2(s*4.2 + T*4., y*3.6 + 3.)); h = h*.95 + (n - .5)*.5*uRough + (u - .55)*.35 - (1. - uLeft)*1.1; h *= end; r = vec2(h - .06, h);
#elif ELEMENT == 1
  // A bolt that jumps along the edge, a thinner one that crosses it, and a few sparks that jump off.
  for (int k = 0; k < 2; k++) { float K = float(k), c = (k == 0 ? .03 : .3*W) + jag(s*4.6 + uStep*7.3, K*9. + uStep)*(k == 0 ? .3 : .62)*uRough, half_ = (k == 0 ? .062 : .036)*(.35 + .65*u)*uLeft*end*min(1., u*12.)*flare(s*.5 + K*7.), d = half_ - abs(y - c)*.8; r = over(r, vec2(d, d > half_*.42 ? 1. : .1)); }
  float i = floor(s/.55), f = s - (i + .5)*.55; if (h1(vec2(i, uStep + 3.)) > .5) { float far = clamp(-y/.4, 0., 1.), d = .026*(1. - far)*uLeft - abs(f + y*.7 + jag(y*9., i + uStep)*.16)*.8; if (y < .03 && y > -.4) r = over(r, vec2(d, d > .009 ? 1. : .1)); }
#elif ELEMENT == 2
  // Ice stands out of the way of the blade, one splinter after the other, and breaks off from the oldest.
  float D = .19/uGrain; for (int k = -1; k <= 1; k++) { float i = floor(s/D) + float(k), a = h1(vec2(i, 3.)), b = h1(vec2(i, 8.)), at = (i + .5)*D, age = (uTo - at)*2.6, own = clamp(age + .25, 0., 1.)*clamp((at - uFrom)*5., 0., 1.)*clamp(uLeft*1.7 - .7*b, 0., 1.); if (at > uTo || own < .05) continue;
    float tall = (.38 + .5*a)*own*sqrt(W), w = D*(.55 + .25*b)*own; vec2 p = rot((b - .5)*.7 + .3)*vec2(s - at, .24 - y); float d = kite(p, w, tall); vec2 v = vec2(d, p.x > w*.18 ? .2 : p.x > -w*.45 ? .75 : 1.); if (d > 0. && (r.x < 0. || a > .5)) r = v; }
  vec2 g = vec2(s, y)*7.; vec3 c = cell(g); float snow = (.1 + .16*c.z)*uLeft*u - length(c.xy - g)*.62; if (r.x < 0. && y > .14 && y < .75*W && c.z > .45) r = vec2(snow, .8);
#elif ELEMENT == 3
  // Thin streams side by side, each with a length of its own, and a few leaves that they carry.
  for (int k = 0; k < 5; k++) { float K = float(k), a = h1(vec2(K, 5.)), from = .5*a, t = clamp((u - from)/(1. - from), 0., 1.), c = -.1 + .19*K*W + .05*sin(s*3.4 + K*2.1 - T*4.)*(1. - u), half_ = (k == 1 ? .05 : .026 + .014*a)*sqrt(t)*min(1., (1. - u)*5. + .15)*uLeft, d = u > from ? half_ - abs(y - c) : -1.; r = over(r, vec2(d, k == 1 ? 1. : k == 4 ? .4 : .7)); }
  for (int k = 0; k < 3; k++) { float K = float(k); vec2 p = vec2(s - mix(uFrom, uTo, .3 + .24*K), y - (.02 + .24*K*W)); vec2 v = leaf(rot(K*1.7 + T*5.)*p/.115); r = over(r, vec2(v.x*uLeft - (1. - uLeft)*.2, v.y*.5)); }
#elif ELEMENT == 4
  // Three dark claws that lag behind the blade and come apart into wisps.
  for (int k = 0; k < 3; k++) { float K = float(k), t = clamp((u - .1*K)/(1. - .1*K), 0., 1.), c = (.0 + .3*K)*W + .13*(1. - t)*sin(s*3.2 + K*2. - T*2.4) + .1*(1. - t), n = ns(vec2(s*4.4 + T*2.6, y*5. + K*7.)), half_ = .15*W*(1. - .16*K)*pow(t, .7)*flare(s*.45 + K*5.)*min(1., (1. - u)*4. + .1), d = half_ - abs(y - c) - (n - .3)*.2*uRough*(1. - .75*t) - (1. - uLeft)*.17; r = over(r, vec2(d, .12 + d/(.15*W)*1.05)); }
#elif ELEMENT == 5
  // A clean arc of light with a second one inside it, and rays that point outward.
  float half_ = .15*sqrt(W)*pow(u, .9)*uLeft*min(1., (1. - u)*7.), d = half_ - abs(y - .07); r = vec2(d, d > half_*.35 ? 1. : .6);
  float thin = .02*uLeft*smoothstep(0., .3, u) - abs(y - .36*W); r = over(r, vec2(thin, .7));
  float D = .2/uGrain, i = floor(s/D), f = s - (i + .5)*D, tall = (mod(i, 2.) < 1. ? .42 : .2)*u*uLeft*flare(i), up = -y + .02; if (up > 0. && up < tall) r = over(r, vec2(D*.27*(1. - up/tall) - abs(f), .72));
#else
  float live = uLeft*smoothstep(0., .25, u)*min(1., (1. - u)*8. + .25);
#if KIND == 24
  // Two strands of light, wound around each other.
  for (int k = 0; k < 2; k++) { float turn = s*5.6 - T*2. + float(k)*3.1416, c = .2*W - .19*W*sin(turn), half_ = (.052 + .02*cos(turn))*live, d = half_ - abs(y - c)*.72; if (d > 0. && (r.x < 0. || cos(turn) > 0.)) r = vec2(d, d > half_*.45 ? 1. : .2); }
#elif KIND == 46
  // Fireflies that drift along on both sides, each with a short tail.
  for (int k = -1; k <= 1; k++) { float i = floor(s/.26) + float(k), a = h1(vec2(i, 5.)), side = mod(i, 2.) < 1. ? -1. : 1., at = (i + .3 + .4*a)*.26; if (at > uTo || at < uFrom) continue; vec2 p = vec2(s - at, y - W*(.2 + side*(.33 + .14*a)) - .04*sin(T*4. + a*9.)); float big = (.075 + .05*a)*live + .001, tail = .02*live*(1. + p.x/.2) - abs(p.y); if (p.x < 0. && p.x > -.2) r = over(r, vec2(tail, .65)); r = over(r, token(p/big)); }
#elif KIND == 42
  // A wave: foam on its outer side, clear water behind it, and drops that it throws.
  float crest = -.08 - .1*sin(s*6.5 - T*5.) - .05*sin(s*13. + T*4.), low = .5*W*pow(u, .7)*uLeft, d = min(y - crest, low - y)*step(.02, live), hole = length(fract(vec2(s*2.2 + T*.6, y*3.4)) - .5) - .2*(1.5 - u); d = y > .16 ? min(d, hole*.3) : d; r = vec2(d, y - crest < .07 ? 1. : y - crest < .18 ? .7 : .42);
  float j = floor(s/.3), a = h1(vec2(j, 4.)); vec2 v = token(vec2(s - (j + .5)*.3, -(y + .28 + .12*a))/(.09*live + .001)); r = over(r, v);
#else
  float thin = (KIND == 41 ? .05 : KIND == 43 ? .012 : KIND == 40 ? 0. : .018)*live - abs(y - .16*W - (KIND == 41 ? .07*sin(s*5.) : 0.)); if (thin > 0.) r = vec2(thin, KIND == 41 ? (thin < .016 ? .1 : .4) : .5);
  float D = KIND == 41 ? .24 : KIND == 43 || KIND == 45 ? .3 : .21; for (int row = 0; row < 2; row++) for (int k = -1; k <= 1; k++) { float R = float(row); if (FLIES == 1 && R > .5) continue; float i = floor(s/D + R*.5) + float(k), a = h1(vec2(i, R + 2.)), at = (i + .5 - R*.5)*D; if (at > uTo || at < uFrom) continue;
    float big = (KIND == 43 ? .055 + .05*a : .12 + .05*a)*live*(KIND == 41 ? 1.15 : 1.)*flare(i), side = R*2. - 1.; if (big < .01) continue; float turn = KIND == 45 ? 3.1416 + (a - .5)*.6 : KIND == 41 ? side*.9 : KIND == 43 ? 0. : (a - .5)*1.6 + T*(a - .5)*5.;
    vec2 v = token(rot(turn)*vec2(s - at, y - W*(.16 + side*(KIND == 41 ? .13 : .1 + .16*a)))/big); r = over(r, v); }
#endif
#endif
  // Whatever an element draws, it is gone before the strip is.
  r.x = min(r.x, min(min(y + OUT, IN - y), min(s - uFrom, uTo - s) + .03)*.8 - .02);
  if (r.x <= 0.) discard; paint(r.y);
}`.replace(/\bOUT\b/, '0.75').replace(/\bIN\b/, '1.02');
/** How much room the picture has around the weapon. Flames say themselves how much they need (`room` in the shader, `reaches` here), so that they are never cut off at its edge. */
const AIR = 0.5;
/** How far flames get from the weapon at most, in tiles. goes: how fast it moves. It must not be less than what the shader works out. */
const reaches = (thin: number, rough: number, goes: number) => FLAME.long * Math.max(1, FLAME.small) * Math.min(1.9, 0.8 * (1 + goes) + 0.45) * 1.55 + thin + 0.12 + 0.25 * rough;
/** It stands exactly where the weapon does, because it is placed by the same matrix, and turns around it to face the eye. */
const COAT_VERTEX = /* glsl */`${UNDER} uniform vec4 uBox; uniform float uThick, uNear, uTongue, uThin, uRough; uniform vec3 uGoes; out vec2 vAt; flat out vec4 vRoom; flat out float vReach; flat out vec2 vStands; flat out vec4 vDeep; flat out float vDepth; flat out float vAcross, vShort, vSlant, vBlur; flat out vec2 vDrift;
void main() {
  mat3 own = mat3(modelMatrix)/${SIZE}; vec3 X = own[0], Y = own[1], Z = own[2], eye = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]), side = cross(Y, eye); vStands = vec2(modelMatrix[3].y, Y.y); float seen = length(side); side = seen > .01 ? side/seen : normalize(X);
  // A flat blade is narrower from its edge, and mirrored from behind.
  float a = dot(side, X); vAcross = (a < 0. ? -1. : 1.)*max(abs(a), uThick);
  // Flames go up and toward the tip, and stay behind when it moves.
  vec3 along = normalize(Y - eye*dot(Y, eye) + eye*1e-4), up = vec3(0., 1., 0.) - uGoes; 
  // A weapon that points at the eye is short in the picture. Everything is measured as it is seen, so that its flames aren't squeezed together with it.
  vShort = max(seen, .06); { float own1 = dot(X, along), part1 = abs(a)/abs(vAcross); vSlant = own1*part1; vBlur = abs(own1)*(1. - part1);
    // How deep each point of the weapon is in the picture: along x, along y, more for the nearer side of a weapon that is seen from its edge, and where its hand is.
    vec4 hand = projectionMatrix*viewMatrix*vec4(modelMatrix[3].xyz, 1.); vDepth = projectionMatrix[2][2]; vDeep = vec4(dot(X, eye), dot(Y, eye), (1. - part1)*min(3., abs(dot(X, eye)) + abs(own1*dot(Y, eye))/vShort), hand.z*.5 + .5); } vDrift = vec2(dot(side, up)*.8, dot(along, up)*.8 + .45*vShort);
  float half1 = max(abs(uBox.x), abs(uBox.y)), full = smoothstep(.15, .75, vShort), near = uNear; vec2 less = vec2(${AIR.toFixed(2)}), more = less; vReach = 0.;
#if ELEMENT == 0 || ELEMENT == 4
  // As far as the longest tongue gets, and only to the side that they go to.
  vReach = uTongue*clamp(length(vDrift), .5, mix(1., 1.9, full))*mix(.5, 1., full); vec2 room = normalize(vDrift)*vReach*1.55; less = more = vec2(uThin + .12 + .25*uRough); less += max(-room, 0.); more += max(room, 0.);
#endif
  float wide = half1*abs(vAcross), slant = half1*(abs(vSlant) + vBlur); vRoom = vec4(-wide - less.x, uBox.z*vShort - slant - less.y, wide + more.x, uBox.w*vShort + slant + more.y);
  float end = uv.y < .5 ? uBox.z : uBox.w, air = uv.y < .5 ? -slant - less.y : slant + more.y; vAt = vec2(mix(vRoom.x, vRoom.z, uv.x), end*vShort + air);
  vec3 at = modelMatrix[3].xyz + Y*end + along*air + side*vAt.x; vec4 v = viewMatrix*vec4(at, 1.); v.z += near; gl_Position = projectionMatrix*v; vUnder = under(at.y, near);
}`;
/** x runs across the blade and y along it, in tiles. What strikes goes from .2 to L, whatever the weapon is, and x is 0 in its middle and as wide as on a sword. FRONT is what lies over it, and the rest burns behind it. */
const COAT = /* glsl */`in vec2 vAt; in float vUnder; flat in vec4 vRoom; flat in float vReach; flat in vec2 vStands; flat in vec4 vDeep; flat in float vDepth; flat in float vAcross, vShort, vSlant, vBlur; flat in vec2 vDrift; uniform sampler2D uMap; uniform vec4 uBox; uniform vec2 uEnds; uniform float uThin, uTongue, uOver, uLift, uThick, uSource, uThins, uSmall; uniform vec3 uHigh, uLow;
/** From the picture to the weapon's own measures. One side of a blade that points at the eye is higher in the picture than the other (vSlant), and seen from its edge both sides lie over each other (vBlur). */
float blur;
vec2 straight(vec2 p) { p.y -= clamp(p.y - .5*(uBox.z + uBox.w)*vShort, -blur, blur); float x = p.x/vAcross; return vec2(x, (p.y - clamp(x, uBox.x, uBox.y)*vSlant)/vShort); }
/** The fire has one hottest point, not far from the hand. How hot it still is at this height of the weapon, from 0 to 1. Both ends of a bow or a staff get colder away from the hand. */
float hot(float y) { vec3 e = y < 0. ? uLow : uHigh; float v = clamp((abs(y) - e.x)/max(.05, e.y - e.x), 0., 1.), far = v > uSource ? (v - uSource)/max(.05, 1. - uSource) : (uSource - v)*.55; return e.z*(1. - uThins*(1. - .55*uLeft)*smoothstep(0., 1., far*.55 + .45*sqrt(far))); }
/** How far outside the weapon a point is, in tiles as they are seen. heat1 is how hot the weapon is there. */
float heat1;
/** A hook, like a sickle's, goes on to the side, so its tip is further from the hand than its height says and would else burn by itself. */
float along1(vec2 at) { return at.y + (at.y < 0. ? -1. : 1.)*3.*max(0., abs(clamp(at.x, uBox.x, uBox.y)) - .26); }
float outside(vec2 p) { vec2 at = straight(p); heat1 = hot(along1(at)); vec2 in1 = clamp(at, uBox.xz + .013, uBox.yw - .013); float d = (texture(uMap, (in1 - uBox.xz)/(uBox.yw - uBox.xz)).r - .5)*${(FURTHEST * 2).toFixed(2)}; d = d*mix(min(abs(vAcross), vShort), 1., .5) + length((at - in1)*vec2(abs(vAcross), vShort)); 
  // What is stuck in the ground doesn't burn. So the flames begin at what can be seen, instead of being cut off there.
  float under1 = (uLift - vStands.x - vStands.y*at.y)*vShort/max(abs(vStands.y), .15); return max(d, under1); }
void main() {
  // Where it is wide, its two sides are further apart.
  float across = uBox.y - uBox.x; blur = 0.; float up = straight(vAt).y; vec3 row = texture(uMap, vec2(.5, (clamp(up, uBox.z, uBox.w) - uBox.z)/(uBox.w - uBox.z))).rgb; blur = vBlur*row.b*across*.8; up = straight(vAt).y;
  float A = uLeft, x = (vAt.x - (uBox.x + row.g*across)*vAcross)/clamp(row.b*across*abs(vAcross)/.12, .8, 2.2), y = up - uEnds.x + .2, T = uTime, L = uEnds.y - uEnds.x + .2, in1 = clamp((y - .16)/.12, 0., 1.), W = .75 + .25*uWide; vec2 r = vec2(-1., 0.);
#if ELEMENT == 0 || ELEMENT == 4
  // The weapon's own outline burns. Each point looks back against the way the flames go: whatever it finds there reaches up to here, the less the further it is. Noise that streams along tears that into tongues.
  vec2 p = vAt, way = normalize(vDrift), over1 = vec2(way.y, -way.x); float full = smoothstep(.15, .75, vShort), fine = mix(.5, 1., full)/uSmall, reach = vReach*uLit, thin = uThin + .02*uSmall*(1. - full), pull = ELEMENT == 4 ? 3. : 5.;
  // Seen from its tip there is little room, so it has fewer and rounder tongues.
  float d = outside(p), warm = heat1, n = 1., n2 = 1.;
  // Whatever tears a tongue nearer to the weapon also tears it further out. So each tongue hangs together with the fire, and no loose bits fly over it.
  for (int k = 0; k < 4; k++) { vec2 q = p - way*max(d, 0.)*float(k)/3.; n = min(n, ns(vec2(dot(q, over1)*6.4*fine, dot(q, way)*2.*fine - T*pull*.7))); n2 = min(n2, ns(vec2(dot(q, over1)*10.*fine + 9., dot(q, way)*4.4*fine - T*pull*1.2))); }
  float tear = (mix(n, n*.85 + n2*.15, full) - .42)*uRough*mix(.55, 1., full);
#if FRONT
  if (d > .06) discard;
#endif
  // Where the noise is high the fire reaches further, which makes tongues with round valleys between them.
  reach *= mix(1., mix(.3, 1.55, smoothstep(.25, .75, n)), min(1., uRough))*(.72 + .28*ns(vec2(T*1.7, 21.))); // The looks back melt into each other, the more the further they are apart, or each would show as a step.
  float apart = reach/15., melt = 1./(.034*uSmall + 1.3*apart), all = 0.; for (int k = 0; k < 16; k++) { float t = float(k)/15.; float o1 = outside(p - way*reach*t);
    // What is colder has shorter tongues and lies closer.
    all += exp(melt*(thin*uLit*(1. - .8*t)*(.2 + .8*heat1) - o1 - .5*thin*t - reach*max(0., t - heat1)*.9)); }
  float h = log(max(all, 1e-6))/melt - log(1. + 1./(melt*max(apart, .004)))/melt - .008;
  h += tear*(.09*uSmall + (tear > 0. ? 0. : 1.)*clamp(d, 0., .34))*mix(tear > 0. ? .35 : .8, 1., warm)*smoothstep(-.22*uSmall, -.1*uSmall, h);
  // It reaches up the weapon to here and there, never the same for long. What is further out than that is bare.
  h -= (1. - warm)*.015*uSmall + .14*uSmall*smoothstep(0., .3, .08 + .55*ns(vec2(dot(p, over1)*3. + 40., T*1.5)) - warm);
  vec2 left = min(p - vRoom.xy, vRoom.zw - p); h = min(h, min(left.x, left.y) - .01); // There is room for all of it. If there ever weren't, it would end in a flame's own edge.
  // Its inside isn't one bright area. Hotter streaks go up through it, as they do in the trail.
  float deep = h/(uThin + .03*uSmall)*.8, streak = ns(vec2(dot(p, over1)*9.*fine*uSmall + 4., dot(p, way)*2.6*fine*uSmall - T*pull*.8)), x1 = .08 + min(deep, .5 + .12*(1. - exp(-max(deep - .5, 0.)*2.)) + (streak - .45)*.9*smoothstep(.3, .9, deep)); x1 *= mix(.6, 1., warm); x1 += (.22 + .3*(1. - uSmall))*smoothstep(.72, 1., warm)*smoothstep(.25, .7, deep); r = vec2(h, x1);
#if FRONT
  // The very same fire goes on in front of the weapon, thinner toward its middle. So the weapon is inside of it, and nowhere is there an edge between the two.
  float room = max(.03, row.b*across*min(abs(vAcross), vShort)), rim = 1. - clamp(-d/room, 0., 1.), over2 = clamp(uOver*(.75 + .4*A), 0., 1.), veil = mix(over2*(.6 + .6*smoothstep(.35, .75, streak)), 1., rim*rim*(3. - 2.*rim)*min(1., over2*1.6))*mix(.4, 1., warm);
  if (h <= 0.) discard;
  // It lies right in front of the weapon at every point, and isn't a flat sheet that the weapon could stick out of.
  vec2 on = clamp(straight(p), uBox.xz, uBox.yw); gl_FragDepth = clamp(vDeep.w + .5*vDepth*(on.x*vDeep.x + on.y*vDeep.y + row.b*across*vDeep.z + .1 + uThick*across*.5), 0., 1.);
  paint(.01 + x1); o.a *= clamp(veil, 0., 1.)*uLit*smoothstep(.06, .03, d); return;
#endif
#elif ELEMENT == 1 && FRONT
  // Now and then a small spark jumps along a part of the blade. At rest that is rare.
  for (int k = 0; k < 2; k++) { float K = float(k), a = h1(vec2(uStep + K*31., 4.)), b = h1(vec2(uStep, 9. + K)); if (b > mix(.1, .75 - .35*K, A)) continue; float from = .3 + (L - .45)*a, t = (y - from)/.3; if (t < 0. || t > 1.) continue;
    float half_ = .02*min(1., min(t, 1. - t)*5.), d = half_ - abs(x - (jag(y*9. + uStep*5.1, uStep + K*13.)*.3 + (a - .5)*.1))*.8; r = over(r, vec2(d, d > .008 ? 1. : .1)); }
#elif ELEMENT == 2 && FRONT
  // Splinters of ice along both edges, that point to the tip.
  for (int k = 0; k < 7; k++) { float K = float(k), side = mod(K, 2.) < 1. ? 1. : -1., a = h1(vec2(K, 7.)), at = .3 + .115*K*L, w = (.05 + .012*a)*(.4 + .6*A); vec2 p = vec2(x*side - .035, y - at); p = rot(-.62)*p; float d = kite(vec2(p.x, p.y + .03), w, (.24 + .1*a)*(.4 + .6*A)); r = over(r, vec2(d, p.x > w*.15 ? .2 : p.x > -w*.4 ? .75 : 1.)); }
  float d = kite(vec2(x, y - L + .2), .085*(.4 + .6*A), .42*(.6 + .4*A)); r = over(r, vec2(d, x > .02 ? .25 : x > -.04 ? .75 : 1.));
#elif ELEMENT == 3
  // Two streams that wind around the blade.
  for (int k = 0; k < 2; k++) { float turn = y*7.5 - T*7. + float(k)*3.1416, c = (.17 + .05*y)*sin(turn), near = cos(turn), d = .024*(.4 + .6*A)*in1*smoothstep(L + .3, L - .2, y) - abs(x - c)*.6; if ((near > 0.) == (FRONT == 1)) r = over(r, vec2(d, k == 0 ? 1. : .65)); }
#elif ELEMENT == 5
#if FRONT
  float g = star(vec2(x, y - mix(.4, L + .05, fract(T*.45))), .19*sin(fract(T*.45)*3.1416) *(.4 + .6*A) + .001); r = vec2(g, 1.);
#else
  // A clear edge of light, and short rays along it.
  float half_ = (.09 + .06*A)*in1*(y > L - .22 ? max(0., 1. - (y - L + .22)/.38) : 1.), d = half_ - abs(x); r = vec2(d, d > .035 ? 1. : .55);
  float i = floor(y/.17), f = y - (i + .5)*.17, far = abs(x) - .17, tall = (.12 + .05*sin(T*3. + i*2.))*W*A; if (far > 0. && far < tall && y > .3 && y < L) r = over(r, vec2(.034*(1. - far/tall) - abs(f - far*.5), .7));
#endif
#elif ELEMENT == 6
  // Something that grows winds around the blade.
  float turn = y*8.2 + (KIND == 41 || KIND == 40 ? 0. : -T*2.2), c = .125*sin(turn), near = cos(turn), show = (.45 + .55*A)*in1*smoothstep(L + .12, L - .1, y), wide = KIND == 41 ? .042 : KIND == 24 ? .034 : KIND == 42 ? .036 : KIND == 43 || KIND == 46 ? .01 : .018, d = wide*show - abs(x - c)*.68; if ((near > 0.) == (FRONT == 1)) r = vec2(d, d > wide*.5 ? (KIND == 41 ? .45 : 1.) : .15);
#if FRONT && KIND >= 40
  for (int k = 0; k < 6; k++) { float K = float(k), a = h1(vec2(K, 3.)), side = mod(K, 2.) < 1. ? 1. : -1., big = ((KIND == 43 || KIND == 46) ? .05 + .025*a : KIND == 42 ? .07 : .105 + .025*a); vec2 at = vec2(side*((KIND == 43 || KIND == 46) ? .14 + .06*sin(T*2. + K) : .13), .36 + .14*K*L + ((KIND == 43 || KIND == 46) || KIND == 42 ? .05*sin(T*2.6 + K*2.) : 0.)); vec2 p = vec2(x, y) - at; p = rot(KIND == 45 ? side*.5 : KIND == 42 || (KIND == 43 || KIND == 46) ? 0. : side > 0. ? -.75 : -2.4)*p; big *= k < 2 ? .7 + .3*A : A; if (big < .01) continue; vec2 v = token(p/big); r = over(r, v); }
#endif
#endif
#if ELEMENT == 0 && !FRONT
  heat(r.y - .08, uSolid, vUnder); return;
#endif
  if (r.x <= 0.) discard; paint(r.y);
#if ELEMENT != 0 && ELEMENT != 4
  o.a *= uLit;
#endif
}`;
const names = ['uTime', 'uLeft', 'uWide', 'uRough', 'uGrain', 'uCore', 'uSolid', 'uStep', 'uFrom', 'uTo', 'uNear', 'uLit', 'uThick', 'uThin', 'uTongue', 'uCame', 'uOver', 'uLong', 'uTorn', 'uLicks', 'uEmbers', 'uMany', 'uFuller', 'uTaper', 'uLift', 'uSource', 'uThins', 'uSmall', 'uAcross', 'uInner'] as const;
function paints(e: Element, vertexShader: string, fragment: string, front = 0, flies = false) {
  const hot = !!WAKES[e] && !front && fragment !== TRAIL && fragment !== ONE_FLAME;
  const kind = LOOK[e].kind === 47 ? 43 : LOOK[e].kind; // A moonbeam's sword has the fireflies' edge.
  return fades(new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, defines: { ELEMENT: ORDER[e], KIND: e === 'life' ? kind : 0, FRONT: front, FLIES: Number(flies) }, vertexShader, fragmentShader: HEAD + fragment, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...(hot && HEATS),
    uniforms: { ...Object.fromEntries(names.map(n => [n, { value: 0 }])), uColors: { value: [0, 0, 0, 0].map(() => new THREE.Vector3()) }, uMap: { value: null }, uHeat: { value: null }, uBox: { value: new THREE.Vector4(-1, 1, 0, 1) }, uEnds: { value: new THREE.Vector2(0.2, 1) }, uGoes: { value: new THREE.Vector3() }, uHigh: { value: new THREE.Vector3(0, 1, 1) }, uLow: { value: new THREE.Vector3(0, 1, 1) } },
  }), hot ? 'whole' : 'clear');
}
/** The sliders, and the clock. Lightning jumps a few times a second, and the rest flows. */
function tune({ uniforms: u }: THREE.ShaderMaterial, e: Element, ms: number, left = 1) {
  const l = LOOK[e]; u.uTime!.value = ms / 1000 * l.speed * (0.6 + 0.4 * Math.min(1, l.flicker)); u.uLeft!.value = left; u.uWide!.value = Math.max(0.6, Math.min(1.5, Math.sqrt(l.thick) * (0.6 + 0.4 * l.size))); u.uRough!.value = l.rough; u.uGrain!.value = l.grain; u.uCore!.value = l.coreSize; u.uSolid!.value = l.opacity;
  u.uStep!.value = Math.floor(ms / 85) % 97; u.uColors!.value = [l.deep, l.middle, l.bright, l.core].map(linear);
}
/** One material for each look, made when it is first needed. */
class Paints {
  private readonly all = new Map<string, THREE.ShaderMaterial>();
  /** Whose they are is known now, and not any more when one is first needed. */
  private readonly quiet = isQuiet();
  constructor(private readonly vertex: string, private readonly fragment: string, private readonly front = 0) {}
  of(e: Element) { const key = `${e} ${e === 'life' ? LOOK[e].kind : 0}`; let m = this.all.get(key); if (!m) { const was = isQuiet(); hush(this.quiet); this.all.set(key, m = aside(() => paints(e, this.vertex, this.fragment, this.front))); hush(was); } return m; }
}

/** The one fire of all weapons. Call `frame` in each picture, after the weapons. */
export function oneFlame() {
  const fire = aside(() => new OneFlame(paints('fire', BOX_VERTEX, ONE_FLAME)));
  return Object.assign(fire, { frame(now: number) { fire.mesh.visible = fire.burning.size > 0; if (fire.mesh.visible) tune(fire.mesh.material, 'fire', now); } });
}
/** The flames of all burning arrows. Call `frame` in each picture. */
export function arrowFire() { const all = aside(() => new ArrowFire(paints('fire', ARROW_VERTEX, ARROW_FIRE))); return Object.assign(all, { frame(now: number) { tune(all.mesh.material, 'fire', now); all.mesh.material.uniforms.uSolid!.value = 1; } }); }
/** The fire of all flying fireballs. Call `frame` in each picture, once they are where they belong. */
export function ballFire() {
  const fire = oneFlame(), paint = aside(() => paints('fire', BALL_VERTEX, BALL_FIRE)), all = new BallFire(fire, paint);
  return Object.assign(all, { frame(now: number, seconds: number) { all.step(seconds); tune(paint, 'fire', now); paint.uniforms.uSolid!.value = 1; fire.frame(now); } });
}
/** The slashes that fly, with what their elements make of them. Fire goes into `fire`, the one of all weapons. Call `frame` in each picture. */
export const flyingSlashes = (fire: OneFlame) => new FlyingSlashes(fire, e => aside(() => (e === 'fire' ? paints(e, FLYING_VERTEX, FLYING_FIRE) : paints(e, TRAIL_VERTEX, TRAIL, 0, true))), aside(() => paints('fire', WAKE_VERTEX, WAKE_FIRE)), aside(() => ({ fire: paints('fire', DROP_VERTEX, DROP_FIRE), life: paints('life', DROP_VERTEX, SPROUT) })), tune);
/** One of each, to make them ready before anybody swings. */
export function edges(): THREE.Object3D[] {
  const square = new THREE.PlaneGeometry(1, 1), strip = new THREE.PlaneGeometry(1, 1); strip.setAttribute('aWay', strip.getAttribute('uv')); strip.deleteAttribute('uv'); strip.deleteAttribute('normal');
  return (['fire', 'lightning', 'life'] as const).flatMap(e => [new THREE.Mesh(strip, paints(e, TRAIL_VERTEX, TRAIL)), ...[0, 1].map(front => new THREE.Mesh(square, paints(e, COAT_VERTEX, COAT, front)))]).concat(Object.entries(WAKES).map(([e, { vertex, fragment }]) => { const g = new THREE.PlaneGeometry(1, 1); g.setAttribute('aWay', new THREE.BufferAttribute(new Float32Array(16), 4)); g.deleteAttribute('uv'); g.deleteAttribute('normal'); return new THREE.Mesh(g, paints(e as Element, vertex, fragment)); }), [new THREE.Mesh(square, paints('fire', BOX_VERTEX, ONE_FLAME)), arrowFire().mesh]);
}

const STEPS = 44, OUT = 0.75, IN = 1.02;
class Trail {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; e: Element = 'fire';
  private readonly paints = new Paints(TRAIL_VERTEX, TRAIL);
  private readonly at = new THREE.BufferAttribute(new Float32Array((STEPS + 1) * 6), 3); private readonly way = new THREE.BufferAttribute(new Float32Array((STEPS + 1) * 4), 2);
  private move = -1; private weapon: WeaponName = 'thorn_sword'; private from!: Stance; private fromBlade!: Blade; private moves: Moves = null; private ms = 0; private where: Spot & { turn: number } = { x: 0, z: 0, turn: 0 }; private readonly spot = new THREE.Vector3();
  constructor() {
    const shape = new THREE.BufferGeometry(), index: number[] = []; for (let i = 0; i < STEPS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
    shape.setAttribute('position', this.at); shape.setAttribute('aWay', this.way); shape.setIndex(index);
    this.mesh = new THREE.Mesh(shape, this.paints.of('fire')); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 8;
  }
  begin(e: Element, weapon: WeaponName, move: number, from: Stance, fromBlade: Blade, moves: Moves = null) { this.moves = moves; this.e = e; this.weapon = weapon; this.move = move; this.from = from; this.fromBlade = fromBlade; this.ms = 0; }
  stop() { this.move = -1; this.mesh.visible = false; }
  /** Moves it on, and says where its light is and how strong. */
  frame(ms: number, now: number, me: Spot, turn: number) {
    if (this.move < 0) return null;
    this.ms += ms; const core = coreOf(this.weapon), blade = core ? core.y + 0.04 : tipOf(this.weapon), grown = grownOf(this.weapon), cut = cutOf(this.weapon, this.move), end = cut.from + cut.for, { tail, fade } = EDGE[this.e], t = this.ms;
    if (t < end) this.where = { x: me.x, z: me.z, turn };
    if (t > end + fade) { this.stop(); return null; }
    this.mesh.visible = t > cut.from + 8; if (!this.mesh.visible) return null;
    // It is as long as the whole cut, and shrinks from its beginning once the blade has stopped.
    const last = Math.min(t, end), first = Math.max(cut.from, Math.min(end - 25, cut.from + Math.max(0, t - cut.from - tail) * 0.55)), left = 1 - clamp((t - end) / fade) ** 1.6, { x, z } = this.where;
    let along = 0, px = 0, py = 0, pz = 0, from = 0;
    for (let i = 0; i <= STEPS; i++) {
      // The way is always cut into the same parts, so that nothing in it slides while it grows.
      const when = cut.from + (last - 0.01 - cut.from) * i / STEPS, held = this.moves?.(when) ?? { ...cutting(this.weapon, this.move, when, this.from, this.fromBlade), spin: 0, more: null }, pose = poseOf(held.stance, held.blade, this.where.turn + (held.spin ?? 0), 0, held.hop, held.more);
      [-OUT, IN].forEach((y, k) => { onBlade(this.where, pose, blade + 0.03 - y / grown, this.spot); const qx = x + (this.spot.x - x) * grown, qy = Math.max(0.03, this.spot.y), qz = z + (this.spot.z - z) * grown; this.at.setXYZ(i * 2 + k, qx, qy, qz); });
      onBlade(this.where, pose, blade + 0.03, this.spot); const qx = x + (this.spot.x - x) * grown, qy = this.spot.y, qz = z + (this.spot.z - z) * grown;
      if (i) along += Math.hypot(qx - px, qy - py, qz - pz); px = qx; py = qy; pz = qz;
      if (cut.from + (last - cut.from) * i / STEPS <= first) from = along;
      this.way.setXY(i * 2, along, -OUT); this.way.setXY(i * 2 + 1, along, IN);
    }
    this.at.needsUpdate = this.way.needsUpdate = true; this.mesh.material = this.paints.of(this.e); tune(this.mesh.material, this.e, now, left);
    const { uFrom, uTo, uWide } = this.mesh.material.uniforms; if (core) uWide!.value *= 0.45; uFrom!.value = from; uTo!.value = along;
    return { x: px, y: Math.max(0.3, py), z: pz, power: 0.8 * left };
  }
}
/** The trails of the last cuts. One can still fade while the next begins. */
export class Trails {
  readonly group = new THREE.Group(); private readonly all = [new Trail(), new Trail(), new Trail()]; private next = 0;
  constructor() { this.group.add(...this.all.map(t => t.mesh)); }
  begin(...a: Parameters<Trail['begin']>) { if (WAKES[a[0]]) return; this.all[this.next++ % 3]!.begin(...a); }
  clear() { this.next = 0; for (const t of this.all) t.stop(); }
  frame(ms: number, now: number, me: Spot, turn: number) { return this.all.map(t => t.frame(ms, now, me, turn)).filter(l => l !== null); }
}

/** What lies on the weapon and around it, and what that leaves in the air. It has no idea of poses or swings: it sits on the thing that is drawn in the hand, wherever that is. */
export class Coat {
  readonly group = new THREE.Group();
  private readonly parts = [0, 1].map(front => { const paint = new Paints(COAT_VERTEX, COAT, front), mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), paint.of('fire')); mesh.frustumCulled = false; mesh.renderOrder = front ? 7 : 1; mesh.matrixAutoUpdate = mesh.matrixWorldAutoUpdate = false; return { paint, mesh, front }; });
  /** One for each part of the weapon that burns, such as both ends of a staff. */
  private wakes: { all: Blaze[] } | null = null; private how!: Swung; private move = 0;
  private who = -1; private e: Element | null = null; private ms = 0; private now = 0; private fresh = false; private much = 0; private sure = false; private traced: Silhouette | null = null;
  private readonly body = new THREE.Vector3(); private readonly low = new THREE.Vector3(); private readonly tip = new THREE.Vector3(); private readonly was = new THREE.Vector3(); private readonly goes = new THREE.Vector3();
  /** What is hot goes there, to become one fire with everything else that burns. */
  private readonly hot = new THREE.Group();
  private readonly bound = (box: FlameBox) => { const far = this.far; box.add(this.low.x, this.low.y, this.low.z, far); box.add(this.tip.x, this.tip.y, this.tip.z, far); if (this.ends) for (const p of this.ends) box.add(p.x, p.y, p.z, far); for (const w of this.wakes?.all ?? []) w.bound(box); };
  private ends: THREE.Vector3[] | null = null;
  /** How far from the weapon's middle line something can burn. */
  private get far() { const { uThin, uRough, uBox } = this.parts[0]!.mesh.material.uniforms, box = uBox!.value as THREE.Vector4; return Math.max(-box.x, box.y) + reaches(uThin!.value as number, uRough!.value as number, this.goes.length()); }
  constructor(private readonly fire: OneFlame) {
    // The weapon gets its place only after everyone is posed, which is after `frame`. This is asked for its own place later than that, so nothing here is ever a picture behind.
    const follower = new THREE.Object3D(); follower.updateMatrixWorld = () => this.follow();
    this.group.add(follower, ...this.parts.map(p => p.mesh)); this.group.visible = false;
  }
  /** Takes it out of the fire that everyone shares. */
  end() { this.fire.burning.delete(this.bound); this.fire.scene.remove(this.hot); }
  static light(e: Element) { return LOOK[e][EDGE[e].light]; }
  static glow(e: Element) { return EDGE[e].glow; }
  /** e: null for nothing. ms: since the last picture, and 0 while a blow stands still. move: which hit they are doing, if any. trails: whether a blow leaves fire in the air. Returns where its light is. */
  frame(e: Element | null, now: number, who: number, me: Spot, roused: number, ms: number, move?: number, trails = true) {
    const held = e ? wielded.get(who) : undefined, weapon = held && isWeapon(held.item) ? held.item : null;
    this.group.visible = !!held && !!weapon;
    // A stone has its own look (stone.ts). Only what a swing leaves in the air is part of the one fire, and nothing is there at rest.
    const stone = !!weapon && !!coreOf(weapon); for (const { mesh } of this.parts) mesh.visible = !stone;
    const hot = this.group.visible && !!WAKES[e!] && (!stone || roused > 0.05 || !!this.wakes?.all.some(w => w.mesh.visible)); if (hot !== this.fire.burning.has(this.bound)) { if (hot) { this.fire.burning.add(this.bound); this.fire.scene.add(this.hot); } else this.end(); }
    if (!e || !held || !weapon) { if (this.e) { this.e = null; this.sure = false; for (const w of this.wakes?.all ?? []) w.clear(); } return null; }
    const shape = silhouetteOf(weapon, held.shape), { box, map, thick, parts } = shape;
    if (shape !== this.traced || e !== this.e) { this.traced = shape; this.sure = false; this.wake(e, parts.length); }
    const back = this.parts[0]!.mesh, home = hot ? this.hot : this.group; if (back.parent !== home) home.add(back);
    this.who = who; this.e = e; this.move = move ?? this.move; this.how = swung(e, weapon, this.move); this.ms += ms; this.now += Math.max(ms, 0); this.fresh = true; this.body.set(me.x, 0.7, me.z);
    // It catches fire on the way from the back to the hand.
    const lit = clamp((held.drawn - 0.35) / 0.65); // Only a blow leaves fire in the air. Someone who turns around or walks only bends the flames.
    this.much = trails && held.drawn >= 1 ? clamp(roused * 1.6 - 0.15) : 0;
    // Until it strikes it is the same fire, only smaller: its thickness, its tongues and the pattern that tears them.
    const small = e === 'fire' ? FLAME.small + (1 - FLAME.small) * roused : 1;
    for (const { paint, mesh, front } of this.parts) {
      mesh.material = paint.of(e); tune(mesh.material, e, now, roused); const u = mesh.material.uniforms, burns = e === 'fire';
      u.uSolid!.value = burns ? Math.min(1, u.uSolid!.value * (FLAME.clear + (1 - FLAME.clear) * roused)) : u.uSolid!.value * (0.35 + 0.65 * roused); u.uNear!.value = front ? 0.16 : -0.06; u.uLit!.value = lit; if (burns) u.uRough!.value *= FLAME.torn;
      u.uMap!.value = map; u.uBox!.value = box; u.uThick!.value = thick; u.uSmall!.value = small; u.uThin!.value = (FLAME.rest + (FLAME.swing - FLAME.rest) * roused) * small; u.uTongue!.value = FLAME.long * small; u.uOver!.value = FLAME.over; u.uGoes!.value = this.goes;
      (u.uEnds!.value as THREE.Vector2).set(parts[0]![0], parts.at(-1)![1]);
      // Where it burns above the hand and below it, and how hot that gets: the shorter end of a staff stays colder.
      const high = parts.at(-1)!, low = parts[0]!, share = low[1] <= 0 ? Math.min(1, (low[1] - low[0]) / (high[1] - high[0])) : 1; (u.uHigh!.value as THREE.Vector3).set(high[0], high[1], 1);
      if (low[1] <= 0) (u.uLow!.value as THREE.Vector3).set(-low[1], -low[0], share); else (u.uLow!.value as THREE.Vector3).set(0, 1, 1);
      u.uSource!.value = FLAME.from; u.uThins!.value = FLAME.thins;
    }
    for (const w of this.wakes?.all ?? []) { tune(w.mesh.material, e, now); const solid = w.mesh.material.uniforms.uSolid!; solid.value = Math.min(1, solid.value * FLAME.clear) * share(); }
    return { x: (this.low.x + this.tip.x) / 2, y: Math.max(0.2, (this.low.y + this.tip.y) / 2), z: (this.low.z + this.tip.z) / 2, wake: this.trail };
  }
  /** How strong the fire is that it leaves in the air now. */
  private trail = 0;
  private wake(e: Element, many: number) {
    for (const w of this.wakes?.all ?? []) { this.hot.remove(w.mesh); w.mesh.geometry.dispose(); w.mesh.material.dispose(); }
    const way = WAKES[e]; this.wakes = way ? { all: Array.from({ length: many }, () => aside(() => new Blaze(paints(e, way.vertex, way.fragment)))) } : null;
    for (const w of this.wakes?.all ?? []) this.hot.add(w.mesh);
  }
  private follow() {
    const held = this.e && this.fresh ? wielded.get(this.who) : undefined; if (!held || !this.traced) return;
    this.fresh = false; held.joint.updateWorldMatrix(true, false);
    const { matrixWorld } = held.joint, { parts } = this.traced; for (const { mesh } of this.parts) mesh.matrixWorld.copy(matrixWorld);
    this.trail = 0; this.ends = parts.length > 1 ? parts.flatMap(p => p.map(y => new THREE.Vector3(0, y / SIZE, 0).applyMatrix4(matrixWorld))) : null;
    let lift = 0; const height = (y: number) => matrixWorld.elements[13]! + matrixWorld.elements[5]! * y / SIZE;
    parts.forEach(([from, to], i) => {
      // The lower end of a staff points the other way.
      const [near, far] = to <= 0 ? [to, from] : [from, to]; this.low.set(0, near / SIZE, 0).applyMatrix4(matrixWorld); this.tip.set(0, far / SIZE, 0).applyMatrix4(matrixWorld);
      // An end that is nearly or fully stuck in the ground goes out little by little.
      const a = height(from), b = height(to), high = Math.max(a, b), low = Math.min(a, b); if (low < 0) lift = Math.max(lift, Math.min(0.35, 0.3 - high / Math.max(0.01, high - low) * (to - from)));
      const wake = this.wakes?.all[i]; if (wake) this.trail = Math.max(this.trail, wake.frame(this.ms, this.body, this.low, this.tip, this.much, this.how, this.fire.eye));
    });
    for (const { mesh } of this.parts) mesh.material.uniforms.uLift!.value = lift;
    // How it moves, in tiles a second, evened out a little.
    const seconds = this.now / 1000; this.now = 0;
    if (this.sure && seconds > 0) { const k = 1 - Math.exp(-seconds * 18); this.was.subVectors(this.tip, this.was).multiplyScalar(FLAME.lean / seconds).clampLength(0, 2.2); this.goes.lerp(this.was, k); } else if (!this.sure) this.goes.set(0, 0, 0);
    this.was.copy(this.tip); this.sure = true;
  }
}
