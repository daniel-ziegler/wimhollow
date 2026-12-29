// The ground that a swing, a thrust or a charge will hit: a fan in front of whoever swings, or a strip, which ends in a point for what stabs or runs at you.
// It fills up, and is drawn on the ground, never over people or trees. It is plain red, as every warning (land-marks.ts), and only its shape says what comes.
// The rules use the same shape. The older looks with blade strokes, claw marks and stitches are still here for the lab to compare, and the Tollstorm keeps its blue lightning.
import * as THREE from 'three';
import { ON_GROUND } from '../ink';
import { LAND, PLAIN_GLSL } from './land-marks';

export type StripMesh = THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
/** Strips: cut, a blade across it. paw, three claws. whirl, a spinning body. slam, a tower of caps that falls over. charge, furrows that tear open. shears, scissors that close.
 * crack, the ground that splits. seam, stitches one after another. thread, a needle that pulls its thread along. leap, the prints of paws.
 * Wedges: slash, a blade that goes around from one side to the other. claw, one with teeth. knit, crosses of wool. horns, lightning along the swing.
 * horns and bolt, a charge with lightning around it, are the Tollstorm's: blue, and never plain, also where the others are. */
export type StripLook = 'plain' | 'cut' | 'paw' | 'whirl' | 'slam' | 'charge' | 'shears' | 'seam' | 'thread' | 'leap' | 'slash' | 'claw' | 'knit' | 'horns' | 'bolt' | 'crack';
const LOOKS: readonly StripLook[] = ['plain', 'cut', 'paw', 'whirl', 'slam', 'charge', 'shears', 'seam', 'thread', 'leap', 'slash', 'claw', 'knit', 'horns', 'bolt', 'crack'];
/** Those that end in a point while they are plain red: what runs at you, and what stabs. */
const POINTED: readonly StripLook[] = ['charge', 'shears', 'thread'];
/** Those that keep a shape of their own while the rest is plain red: the ground that splits before the Grumpeak, and the caps of the Totterstack. */
const SOME_STRIPS: readonly StripLook[] = ['crack', 'slam'];
/** The Tollstorm's own. */
export const isStorm = (look: StripLook | undefined) => look === 'horns' || look === 'bolt';

const FRAGMENT = /* glsl */`varying vec2 vP; uniform float uFill, uShow, uLong, uWide, uArc, uAge, uSide, uBox, uPoint, uSome; uniform int uLook;
const vec3 RED = vec3(.87, .12, .14), RIM = vec3(1., .87, .5), DARK = vec3(.24, .07, .09), CREAM = vec3(1., .95, .84);
float h1(float n) { return fract(sin(n*127.1)*43758.5); }
float jag(float s, float step, float seed) { float i = floor(s/step), f = fract(s/step); return mix(h1(i + seed), h1(i + 1. + seed), f)*2. - 1.; }
float line(float off, float wide, float px) { return 1. - smoothstep(wide, wide + px, abs(off)); }
/** One stroke of a blade from a to b, thick in the middle and pointed at both ends. grow: how far it has come. */
float stroke(vec2 p, vec2 a, vec2 b, float grow, float wide, float px) {
  vec2 way = b - a; float far = length(way), t = dot(p - a, way)/(far*far), off = dot(p - a, vec2(way.y, -way.x)/far) - .16*far*(t*(1. - t));
  float g = clamp(grow, 0., 1.);
  return step(0., t)*step(t, g)*line(off, wide*sqrt(max(0., 1. - pow(2.*t/max(g, .01) - 1., 2.))), px)*step(.02, g);
}
${PLAIN_GLSL}
void main() {
  float a = vP.x, s = vP.y, L = uLong, W = uWide, px = max(fwidth(vP.x), fwidth(vP.y))*1.2, d, full, ink = 0., glow = 0., wide = .06;
  vec3 inkOf = DARK, glowOf = CREAM, rim = RIM, base = RED; float weak = .54, strong = .76;
  if (uArc > 0.) {
    float l = length(vP), t = atan(a, s)*uSide, u = (t/uArc + 1.)*.5, R = L;
    if (uLook == 0) { d = -min(R - l, l*sin(clamp(uArc - abs(t), -1.57, 1.57))); full = step(l, uFill*R); }
    else {
      // A swing goes around, so it fills from the side where it begins.
      float head = uFill*1.04, tail = clamp(u/max(head, .01), 0., 1.), on = step(u, head)*step(0., u); full = on;
      if (uLook == 11) R -= .075*R*abs(fract(u*9.) - .5)*2.; else if (uLook == 12) R -= .1*abs(fract(u*uArc*R*2.6) - .5)*2.; else R *= 1. - .05*pow(abs(2.*u - 1.), 4.);
      d = -min(R - l, l*sin(clamp(uArc - abs(t), -1.57, 1.57)));
      if (uLook == 10) for (int i = 0; i < 3; i++) { float r = L*(.46 + .2*float(i)); glow = max(glow, on*line(l - r - .05*L*sin(u*3.14), .085*L*.4*tail*(.7 + .3*float(i)), px)); }
      else if (uLook == 11) {
        // Both halves of a claw, with teeth that face each other.
        float teeth = abs(fract(u*11.) - .5)*2., th = .06*L*tail;
        ink = on*max(1. - smoothstep(0., px, abs(l - L*.82) - th*(l < L*.82 ? .55 + .75*teeth : .8)), 1. - smoothstep(0., px, abs(l - L*.5) - th*(l > L*.5 ? .5 + .7*(1. - teeth) : .7)));
        glow = on*max(line(l - L*.82 - th*.8, .025, px), line(l - L*.5 + th*.7, .025, px)); glowOf = RIM;
      } else if (uLook == 12) {
        float rows = L/3.; for (int i = 1; i < 3; i++) { float r = rows*(float(i) + .55), n = floor(uArc*2.*r/.5), f = (fract(u*n) - .5)*uArc*2.*r/n, k = l - r; glow = max(glow, on*step(abs(k), .15)*step(abs(f), .15)*max(line(f - k, .04, px), line(f + k, .04, px))); }
      } else {
        float beat = mod(floor(uAge*14.), 5.)*13.;
        for (int i = 0; i < 2; i++) glow = max(glow, on*line(l - L*(.58 + .27*float(i)) - .1*L*jag(u*uArc*L, .34, beat + float(i)*7.), .055*tail + .015, px)); 
      }
    }
  } else {
    float round_ = length(vec2(a, s - clamp(s, 0., L))) - W, q = uBox > .5 ? s/L : (s + W)/(L + 2.*W), from = uBox > .5 ? 0. : -W, all = uBox > .5 ? L : L + 2.*W, m = from + all*.5, on = step(q, uFill); full = on;
    d = uBox > .5 ? max(abs(a) - W, max(-s, s - L)) : round_;
    if (uPoint > 0.) {
      // It ends in a point, for whatever runs or stabs that way. The point only ever adds to what the rules use.
      float x = abs(a), e = s - L, full_ = L + uPoint - from; q = (s - from)/full_; full = step(q, uFill);
      if (uBox > .5) d = max(max(x - W, -s), (x*uPoint + e*W - W*uPoint)/length(vec2(uPoint, W)));
      else { float up = W/uPoint, over = sqrt(1. - up*up); if (e*over > x*up) d = x*over + e*up - W; }
    }
    if (uLook == 1) {
      float h = min(all*.42, W*1.5);
      vec2 p = vec2(a*uSide, s), A = vec2(W*.8, m - h), B = vec2(-W*.75, m + h);
      glow = stroke(p, A, B, uFill, .13, px); ink = max(stroke(p, A, B, 1., .06, px)*.7, .8*stroke(p - vec2(.17, .05), A, B, uFill, .05, px));
    } else if (uLook == 2) {
      for (int i = -1; i < 2; i++) { float x = float(i)*W*.5, e = all*(.44 - .06*abs(float(i))); vec2 A = vec2(x*1.1 - .1*W, m - e), B = vec2(x*1.1 + .1*W, m + e); ink = max(ink, stroke(vP, A, B, uFill, .1, px)); glow = max(glow, stroke(vP - vec2(.045, 0.), A, B, uFill, .028, px)); }
      d += .05*W*abs(jag(s + sign(a)*30., .3, 3.));
    } else if (uLook == 3) {
      float f = s*4.4/max(W*1.6, .3), spin = uAge*11.;
      for (int i = 0; i < 2; i++) { float w = sin(f*.8 - spin + 3.1416*float(i)), slope = cos(f*.8 - spin + 3.1416*float(i)); glow = max(glow, on*line((a - .66*W*w)*.75, .05*(.6 + .4*abs(slope)) , px)); }
      d += .12*W*abs(fract(s/.36) - .5)*2.*step(W*.6, abs(a));
    } else if (uLook == 4) {
      // The caps of its tower, one after the other, each with its spots.
      float gap = W*.72, n = max(1., ceil(L/gap)), g = L/n, k = clamp(floor(s/g + .5), 0., n); vec2 o = vec2(a, s - k*g); float r = length(o), near = step(k/max(n, 1.), uFill*1.02);
      d = r - W; full = near; float next = length(vec2(a, s - min(n, k + 1.)*g));
      ink = near*max(.85*line(r - W*.66, .035, px), 0.); float w = atan(o.x, o.y) + k*1.3, dots = length(vec2(r - W*.36, (fract(w/6.2832*5.) - .5)*6.2832/5.*W*.36));
      glow = near*(1. - smoothstep(W*.13, W*.13 + px, dots));
    } else if (uLook == 5) {
      float rough = .09*jag(s, .3, 4.) + .05*jag(s, .12, 9.);
      d += .09*abs(jag(s + sign(a)*50., .26, 2.));
      ink = on*line(abs(a) - W*.58 - rough, .1*(.6 + .4*jag(s + sign(a)*9., .5, 6.)) + .02, px);
      // Hoofs that ran here already, faster and faster toward the end.
      float row = 1.05, k = (s - uAge*2.4)/row, f = (fract(k) - .5)*row; glow = smoothstep(.1, .5, s)*smoothstep(L + .1, L - .5, s)*line((f + abs(a)*.75 - .16)*.8, .065, px)*step(abs(a), W*.34); glowOf = RIM;
    } else if (uLook == 6) {
      // Two blades that close until it cuts.
      float open = (1. - uFill)*.8, x = abs(a), e = W*open*clamp(s/L, 0., 1.);
      ink = step(.3, s)*step(s, L*.97)*(1. - smoothstep(0., px, max(x - e - .2*(1. - s/L) - .03, e - x)))*.9; glow = step(.3, s)*step(s, L*.97)*line(x - e, .03, px);
      d += .1*(1. - abs(fract(s/.3) - .5)*2.);
    } else if (uLook == 7) {
      float n = .42, i = floor(s/n), f = fract(s/n), sewn = step((i + 1.)*n, uFill*L + .01), side = mod(i, 2.) > .5 ? 1. : -1.;
      glow = sewn*step(.14, f)*step(f, .86)*line(a - side*W*.42*(f*2. - 1.), .055, px); ink = 1. - smoothstep(.05, .05 + px, length(vec2(abs(a) - W*.42, (fract(s/n + .5) - .5)*n)));
      d += .07*(1. - abs(fract(s/.24) - .5)*2.);
    } else if (uLook == 8) {
      float tip = uFill*(L - .15), calm = smoothstep(tip, tip - 1.4, s), x = a - .3*W*sin(s*3.2 - uAge*7.)*calm; glow = step(.3, s)*step(s, tip - .5)*line(x, .05, px); glowOf = vec3(1., .3, .28);
      // The needle in front.
      float k = (tip - s)/.95; float body = step(0., k)*step(k, 1.)*(1. - smoothstep(0., px, abs(a) - .085*min(1., k*3.)))*(1. - step(.72, k)*step(k, .9)*step(abs(a), .03)); if (body > .1) { glow = body; glowOf = CREAM; }
    } else if (uLook == 9) {
      float n = max(2., floor(all/.62)), g = all/n, i = floor((s - from)/g), f = (fract((s - from)/g) - .5)*g, x = a - (mod(i, 2.) - .5)*W*.72, near = step((i + .6)/n, uFill);
      float pad = length(vec2(x, (f + .05)*1.15)) - .125; for (int j = -1; j < 2; j++) pad = min(pad, length(vec2(x - float(j)*.115, f - .13 + .035*abs(float(j)))) - .05);
      ink = near*(1. - smoothstep(0., px, pad));
    } else if (uLook == 15) {
      // Splits open from its hands on, with smaller cracks to both sides.
      float r = .2*jag(s, .55, 3.) + .07*jag(s, .19, 8.), thin = clamp((uFill*all - (s - from))*.6, 0., 1.);
      ink = on*line(a - r, .17*thin, px);
      float g = .8, i = floor(s/g), to = h1(i + 5.) > .5 ? 1. : -1., b = (a - r)*to, far = W*(.45 + .4*h1(i + 9.));
      ink = max(ink, on*step(0., b)*step(b, far)*line((fract(s/g) - .3)*g - b*.55 - .08*jag(b, .2, i), .075*(1. - b/far)*thin + .01, px));
      d += .07*abs(jag(s + sign(a)*40., .33, 6.));
    } else if (uLook == 14) {
      float beat = mod(floor(uAge*12.), 5.)*13., q1 = abs(a) - W*.68 - .16*W*jag(s + sign(a)*50., .42, beat);
      d += .08*abs(jag(s + sign(a)*50., .26, beat));
      ink = on*line(q1, .12, px); glow = on*line(q1, .05, px);
      // Which way it goes, faster and faster.
      float row = 1.5, k = (s - uAge*3.)/row, f = (fract(k) - .5)*row, arrow = smoothstep(.1, .5, s)*smoothstep(L + .1, L - .5, s)*step(abs(a), W*.36); glow = max(glow, arrow*line((f + abs(a)*.8 - .18)*.78, .07, px));
    }
  }
  if (uLook == 13 || uLook == 14) { base = vec3(.1, .2, 1.); inkOf = vec3(.06, .2, .9); glowOf = vec3(.93, .99, 1.); rim = vec3(.5, .84, 1.); weak = .32; strong = .5; wide = .09; }
  float inside = 1. - smoothstep(-px, 0., d), edge = inside*smoothstep(-wide - px, -wide, d);
  if (uLook == 0) gl_FragColor = plain(d, full, px, uShow);
  else if (uSome > 0.) gl_FragColor = plainWith(d, full, px, uShow, uLook == 4 ? 0. : ink, 0.);
  else { vec3 c = mix(mix(mix(base, inkOf, ink), glowOf, glow), rim, edge); gl_FragColor = vec4(c, uShow*inside*max(max(edge*.95, mix(weak, strong, full)), max(ink*.85, glow*.95))); }
  #include <colorspace_fragment>
}`;

/** From 0 to 1 along it and from -1 to 1 across. It is stretched to whatever the strip needs, so that no size of enemy cuts off the round ends. */
export function stripMesh(long = 1): StripMesh {
  const mesh: StripMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 1).rotateX(-Math.PI / 2).translate(0, 0.03, 0.5), new THREE.ShaderMaterial({
    transparent: true, ...ON_GROUND, side: THREE.DoubleSide, fragmentShader: FRAGMENT,
    uniforms: { uFill: { value: 0 }, uShow: { value: 0 }, uLong: { value: long }, uWide: { value: 0.5 }, uArc: { value: 0 }, uAge: { value: 0 }, uSide: { value: 1 }, uBox: { value: 0 }, uPoint: { value: 0 }, uSome: { value: 0 }, uLook: { value: 0 } },
    // A wedge can reach a little behind whoever strikes.
    vertexShader: 'varying vec2 vP; uniform float uLong, uWide, uArc, uPoint; void main() { float r = uWide + .1, far = uLong + .1; vP = uArc > 0. ? vec2(position.x*far, mix(uArc > 1.5 ? -far : -.1, far, position.z)) : vec2(position.x*r, mix(-r, uLong + max(r, uPoint + .1), position.z)); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP.x, position.y, vP.y, 1.); }',
  }));
  mesh.renderOrder = 3; mesh.frustumCulled = false; mesh.visible = false;
  return mesh;
}
/** More about one: how it looks, how old it is in seconds, the half angle of a wedge, which way a swing goes (as before when left out), and whether a strip has square ends. */
export interface StripMore { look?: StripLook; age?: number; arc?: number; side?: 1 | -1; box?: boolean }
/** fill: how close the attack is, and show: how clearly it can be seen, both from 0 to 1. For a wedge, `long` is its radius. */
export function stretch({ material: { uniforms: u } }: StripMesh, long: number, wide: number, fill: number, show: number, { look = 'plain', age = 0, arc = 0, side, box = false }: StripMore = {}) {
  u.uLong!.value = long; u.uWide!.value = wide; u.uFill!.value = Math.min(1, fill); u.uShow!.value = show;
  const drawn = LAND.on || isStorm(look); const some = !drawn && LAND.some && SOME_STRIPS.includes(look); u.uLook!.value = drawn || some ? LOOKS.indexOf(look) : 0; u.uSome!.value = Number(some); u.uPoint!.value = !drawn && !arc && POINTED.includes(look) ? wide * (box ? 1 : 1.6) : 0; u.uAge!.value = age; u.uArc!.value = arc; if (side) u.uSide!.value = side; u.uBox!.value = Number(box);
}
