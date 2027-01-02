// What the abilities of pendants do to the ground and leave in the air (powers.ts): ground that breaks into plates under a heavy blow, where somebody in the air comes down, earth scraped open by whoever is dragged along, the light around a banner, and the mist that is left of somebody who vanished.
// None of it is an element, so broken ground is earth and not light. Only a giant's blow is warm in its cracks for a moment.
import * as THREE from 'three';
import { clamp } from '../../../rules/numbers';
import { fades, share } from '../../others';
import { ON_GROUND } from '../ink';
import { heightAt } from '../mountain/ground';
import { FACING } from './combat';

const NOISE = /* glsl */`float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); } vec2 h2(vec2 p) { return vec2(h1(p), h1(p + 41.3)); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1.)), f.x), f.y); }`;
const KINDS = {
  /** uMuch: how hot its cracks are. */
  broken: /* glsl */`
  float l = length(vP), turn = atan(vP.x, vP.y), lim = uR*(.62 + .38*ns(vec2(cos(turn), sin(turn))*2.3 + uSeed)), shut = smoothstep(.75, 1.35, uAge), part = l/max(.01, lim*(1. - pow(1. - clamp(uAge/.1, 0., 1.), 3.))); if (part >= 1.) discard;
  // Plates of earth, larger toward the outside.
  vec2 p = vP/(.42 + .12*l) + .35*vec2(ns(vP*2.6 + uSeed), ns(vP*2.6 + uSeed + 9.)) + uSeed*7., cell = floor(p), f = fract(p), near = vec2(0.), at = vec2(0.); float best = 9.;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), r = g + .15 + .7*h2(cell + g) - f; float d = dot(r, r); if (d < best) { best = d; near = r; at = cell + g; } }
  float e = 9.; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = vec2(float(i), float(j)), r = g + .15 + .7*h2(cell + g) - f; if (dot(near - r, near - r) > .0001) e = min(e, dot(.5*(near + r), normalize(r - near))); }
  // Most cracks run out before the edge, and some plates hold together.
  float holds = smoothstep(.3, .62, ns(vP*1.9 + uSeed*3.) + .75*(1. - part) - .12), wide = .2*pow(1. - part, .8)*(1. - shut)*holds, px = fwidth(p.x) + .01, crack = 1. - smoothstep(wide, wide + px, e), lip = (1. - smoothstep(wide + .07, wide + .07 + px, e))*step(.02, wide)*holds;
  // Each plate lies a little askew, so some catch the light and some don't.
  float askew = h1(at + 3.), plate = (1. - smoothstep(.3, .8, part))*(1. - shut), hot = uMuch*(1. - smoothstep(.12, .6, uAge));
  vec3 c = askew > .5 ? vec3(.93, .8, .56) : vec3(.3, .2, .15); float a = plate*(askew > .5 ? .26 : .34);
  c = mix(c, vec3(.96, .86, .66), lip*.8); a = max(a, lip*.5*(1. - part)); c = mix(c, mix(vec3(.2, .13, .11), mix(vec3(1., .62, .16), vec3(1., .95, .7), 1. - part), hot), crack); a = max(a, crack*.9*step(.012, wide));`,
  /** uMuch: how far they are, from taking off to coming down. */
  landing: /* glsl */`
  float l = length(vP), turn = atan(vP.x, vP.y), lim = uR*(.9 + .1*ns(vec2(cos(turn), sin(turn))*4. + uSeed)), rays = smoothstep(.35, .75, ns(vec2(turn*5. + uSeed, l*.7 + uAge*5.)));
  // Their shadow gathers as they come down, and the air that they push ahead of them presses the grass outward.
  float body = 1. - smoothstep(mix(.1, .42, uMuch), mix(1.1, .62, uMuch), l), press = smoothstep(lim - 1.3, lim - .1, l)*(1. - smoothstep(lim - .08, lim, l))*(.35 + .65*rays);
  vec3 c = mix(vec3(1., .96, .82), vec3(.1, .08, .17), body); float a = max(body*mix(.2, .5, uMuch), press*mix(.3, .75, uMuch))*smoothstep(0., .07, uAge);`,
  /** uMuch: how much brighter it is for whoever stands in it. */
  around: /* glsl */`
  float l = length(vP), turn = atan(vP.x, vP.y), d = uR - l; if (d < 0.) discard;
  // Light that lies along the edge and licks inward in slow tongues. The ground inside stays free.
  float flow = ns(vec2(cos(turn), sin(turn))*3.6 + vec2(uAge*.16, uSeed)), lick = ns(vec2(turn*7. + uSeed, uAge*.5)), tongue = .18 + 1.25*flow*flow*(.45 + .9*lick), come = smoothstep(0., .2, uAge*2.2 - abs(turn)/3.14159);
  // Here and there it nearly goes out, and comes back elsewhere, so it never looks like a drawn circle.
  float strong = .16 + 1.1*smoothstep(.25, .8, flow*.65 + lick*.45), glow = pow(max(0., 1. - d/tongue), 1.3)*smoothstep(0., .16, d)*strong, line = smoothstep(0., .04, d)*(1. - smoothstep(.02 + .1*flow*lick, .07 + .16*flow*lick, d))*smoothstep(.42, .66, flow*.6 + lick*.5)*.6;
  vec3 c = mix(uColor, vec3(1.), .25*glow + .45*line); float a = (glow*(.5 + .35*uMuch) + line*(.5 + .4*uMuch) + .1*smoothstep(0., .05, d)*(1. - smoothstep(.05, .5, d)))*come;`,
  /** uMuch: how far along they are. */
  furrow: /* glsl */`
  float on = vP.y/uR, x = vP.x + .06*(ns(vec2(vP.y*2., uSeed)) - .5), torn = ns(vec2(vP.x*9. + uSeed, vP.y*2.2)); if (on < 0. || on > uMuch) discard;
  float deep = .2*smoothstep(0., .25, on)*(.6 + .6*torn), in1 = 1. - smoothstep(deep - .03, deep, abs(x)), bank = (1. - smoothstep(deep + .03, deep + .07, abs(x))) - in1;
  vec3 c = mix(vec3(.3, .2, .15), vec3(.93, .8, .56), bank); float a = (in1*.5 + bank*.5)*(1. - smoothstep(.25, .8, uAge));`,
} as const;
type Kind = keyof typeof KINDS;
const PLANE = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
export interface MarkOnGround { readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; at: number; /** When it goes by itself, in milliseconds after it began. */ lasts: number; much: number; shown: number }
const paintOf = (kind: Kind, r: number, much: number, color: string) => fades(new THREE.ShaderMaterial({
  transparent: true, ...ON_GROUND, uniforms: { uR: { value: r }, uAge: { value: 0 }, uSeed: { value: Math.random() * 20 }, uMuch: { value: much }, uShown: { value: 1 }, uColor: { value: new THREE.Color(color).convertLinearToSRGB() } },
  vertexShader: `varying vec2 vP; uniform float uR; void main() { vP = ${kind === 'furrow' ? 'vec2(position.x*.4, (position.z + 1.)*.5*uR)' : 'position.xz*uR'}; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`,
  fragmentShader: `varying vec2 vP; uniform float uR, uAge, uSeed, uMuch, uShown; uniform vec3 uColor; ${NOISE} void main() { ${KINDS[kind]} if (a < .006) discard; gl_FragColor = vec4(c, min(1., a)*uShown); }`,
}));

/** Somebody in a hood who comes apart into mist, seen from the camera. */
const MIST = { lasts: 720, wide: 1.5, high: 2.3 };
const mistPaint = () => fades(new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uSeed: { value: Math.random() * 20 } },
  vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
  fragmentShader: `varying vec2 vAt; uniform float uT, uSeed; ${NOISE}
  void main() {
    vec2 p = vec2((vAt.x - .5)*${MIST.wide.toFixed(2)}, vAt.y*${MIST.high.toFixed(2)}); float up = p.y/1.45, curl = ns(vec2(p.x*2.4 + uSeed, p.y*2. - uT*2.6)) - .5;
    // It is torn from the top down, and what comes loose rises and curls.
    p.x += curl*(.15 + 1.5*uT*uT)*(.3 + up); p.y -= uT*.55*(.2 + up);
    float hood = length((p - vec2(0., .98))*vec2(1., .86)) - .31, cloak = max(abs(p.x) - mix(.4, .2, clamp(p.y/.9, 0., 1.)), max(p.y - .95, .04 - p.y)), d = min(hood, cloak) + curl*.12*uT;
    float torn = ns(p*vec2(5., 3.4) + vec2(uSeed, -uT*3.))*.65 + ns(p*11. + uSeed)*.35, holds = smoothstep(uT*1.25 - .25, uT*1.25, torn + .25*(1. - up)), body = (1. - smoothstep(-.05, .05 + .2*uT, d))*holds;
    float rim = body*smoothstep(-.14, -.02, d); vec3 c = mix(vec3(.5, .43, .86), vec3(.9, .87, 1.), max(rim, .5*torn)); float a = body*(.5 + .35*rim)*(1. - uT*uT);
    if (a < .006) discard; gl_FragColor = vec4(c, a);
  }`,
}));
const BOARD = new THREE.PlaneGeometry(MIST.wide, MIST.high).translate(0, MIST.high / 2, 0);

export class PowerMarks {
  readonly group = new THREE.Group();
  private readonly all = new Set<MarkOnGround>(); private readonly mists: { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; at: number }[] = [];
  add(kind: Kind, x: number, z: number, r: number, now: number, { lasts = 1e9, much = 0, color = '#ffffff', dir = 0 }: { lasts?: number; much?: number; color?: string; /** Which way a furrow goes. */ dir?: number } = {}): MarkOnGround {
    const mesh = new THREE.Mesh(PLANE, paintOf(kind, r, much, color)), mark: MarkOnGround = { mesh, at: now, lasts, much, shown: kind === 'broken' || kind === 'furrow' ? Math.max(0.6, share()) : share() };
    mesh.position.set(x, heightAt(x, z) + 0.04, z); mesh.renderOrder = kind === 'landing' ? 1.95 : kind === 'around' ? 1.86 : 1.9;
    if (kind === 'furrow') { mesh.scale.set(0.4, 1, r / 2); mesh.rotation.y = dir; mesh.position.x += Math.sin(dir) * r / 2; mesh.position.z += Math.cos(dir) * r / 2; } else mesh.scale.set(r, 1, r);
    this.group.add(mesh); this.all.add(mark); return mark;
  }
  drop(mark: MarkOnGround) { if (this.all.delete(mark)) { this.group.remove(mark.mesh); mark.mesh.material.dispose(); } }
  mist(x: number, z: number, now: number) {
    const mesh = new THREE.Mesh(BOARD, mistPaint()); mesh.position.set(x, heightAt(x, z), z); mesh.quaternion.copy(FACING); mesh.renderOrder = 2.2; this.group.add(mesh); this.mists.push({ mesh, at: now });
  }
  /** One of each, for the samples that are drawn behind the loading screen. */
  samples(): THREE.Object3D[] { return [...(Object.keys(KINDS) as Kind[]).map(kind => new THREE.Mesh(PLANE, paintOf(kind, 1, 0.5, '#ffffff'))), new THREE.Mesh(BOARD, mistPaint())]; }
  clear() { for (const m of [...this.all]) this.drop(m); for (const m of this.mists.splice(0)) { this.group.remove(m.mesh); m.mesh.material.dispose(); } }
  frame(now: number) {
    for (const m of [...this.all]) { const ms = now - m.at, u = m.mesh.material.uniforms; if (ms > m.lasts) { this.drop(m); continue; } u.uAge!.value = Math.max(0, ms) / 1000; u.uMuch!.value = m.much; u.uShown!.value = m.shown; }
    for (let i = this.mists.length - 1; i >= 0; i--) { const m = this.mists[i]!, t = clamp((now - m.at) / MIST.lasts); if (t >= 1) { this.group.remove(m.mesh); m.mesh.material.dispose(); this.mists.splice(i, 1); } else m.mesh.material.uniforms.uT!.value = t; }
  }
}
