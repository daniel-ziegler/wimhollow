// Where Brightbeard is about to hit, without any red: the attack itself builds up in the ground (Tobias, in-game comment 1076).
// For Brightbeard the ground cracks open and radiance comes out of it. The Pandragon has signs of its own (panda-signs.ts). It starts dark and thin, and gets brighter and wider until it hits.
// Two things keep it as clear as the red shapes: a bright edge that is there at once, exactly where the rules have it, and a curtain of light that rises along that edge as the hit comes closer.
import * as THREE from 'three';
import type { Mark } from '../../../rules/features/bosses/marks';
import { ON_GROUND } from '../ink';

export type Power = 'radiance';
/** deep: the ground that it darkens first. warm: what fills it. line: the cracks or roots, and hot: how all of it is just before it hits. rim, ink: the edge, and the thin dark line around it. */
const PAINTS: Readonly<Record<Power, Record<'deep' | 'warm' | 'line' | 'hot' | 'rim' | 'ink', number>>> = {
  radiance: { deep: 0x7a4316, warm: 0xf3a52f, line: 0xffd566, hot: 0xfff6cf, rim: 0xfff0a8, ink: 0xa85a12 },
};
const SHAPES = ['lane', 'wedge', 'round'] as const;
const FRAGMENT = /* glsl */`varying vec2 vP, vW; uniform float uShare, uShow, uAge, uLong, uWide, uR, uArc, uHole, uN, uCount, uTurn; uniform vec3 uDeep, uWarm, uLine, uHot, uRim, uInk;
float h1(float n) { return fract(sin(n*91.7)*43758.5); }
float lean(float id, float n) { return id + .75*(h1(mod(id, n) + uN + 5.) - .5); }
float jag(float at, float n) { return .15*sin(at*1.9 + n*4.1) + .07*sin(at*4.7 + n*9.3) + .03*sin(at*11. + n*2.); }
void main() {
#if SHAPE == 0
  vec2 q = vec2(abs(vP.x) - uWide, abs(vP.y - uLong*.5) - uLong*.5); float d = max(q.x, q.y), way = vP.y, far = uLong;
  // One long crack with a few that branch off to both sides.
  float mid = abs(vP.x - jag(vP.y, uN)*min(1., uWide*1.6)), side = sign(vP.x + .0001), k = floor((vP.y - abs(vP.x))/2.3), fork = abs(fract((vP.y - abs(vP.x))/2.3) - (side > 0. ? .25 : .75))*2.3*.7 + jag(abs(vP.x)*2., k)*.5, thin = 1.;
  float border = min(mid, mix(fork + .03, 9., step(.75, h1(k*2. + side + uN))));
#elif SHAPE == 1
  float l = length(vP), off = abs(atan(vP.x, vP.y)) - uArc, d = max(l - uR, l*sin(min(off, 1.57))), way = l, far = uR;
  // Cracks that run out from the middle, and each opens into two on its way.
  float n = uCount, pace = uTurn/n, turn = atan(vP.x, vP.y), id = floor(turn/pace + .5), me = mod(id, n) + uN, part = l/uR, near = min(1., l*.8);
  float branch = pace*.5*smoothstep(.3, .8, part)*(h1(me) > .5 ? 1. : -1.), thin = (1. - .45*part)*(1. - smoothstep(.0, .22, part - .62 - .36*h1(me + 8.)));
  float border = min(abs((turn - lean(id, n)*pace)*l - jag(l, me)*near), part > .3 ? abs((turn - lean(id, n)*pace - branch)*l - jag(l, me + 3.)*near) : 9.), k = id;
  float other = id - (h1(me) > .5 ? -1. : 1.), om = mod(other, n) + uN; border = min(border, part > .3 ? abs((turn - lean(other, n)*pace - pace*.5*smoothstep(.3, .8, part)*(h1(om) > .5 ? 1. : -1.))*l - jag(l, om + 3.)*near) : 9.);
#else
  float l = length(vP), d = max(l - uR, uHole - l), way = uHole > 0. ? l - uHole : l, far = uR - uHole;
  // Cracks that run out from the middle, and each opens into two on its way.
  float n = uCount, pace = uTurn/n, turn = atan(vP.x, vP.y), id = floor(turn/pace + .5), me = mod(id, n) + uN, part = l/uR, near = min(1., l*.8);
  float branch = pace*.5*smoothstep(.3, .8, part)*(h1(me) > .5 ? 1. : -1.), thin = (1. - .45*part)*(1. - smoothstep(.0, .22, part - .62 - .36*h1(me + 8.)));
  float border = min(abs((turn - lean(id, n)*pace)*l - jag(l, me)*near), part > .3 ? abs((turn - lean(id, n)*pace - branch)*l - jag(l, me + 3.)*near) : 9.), k = id;
  float other = id - (h1(me) > .5 ? -1. : 1.), om = mod(other, n) + uN; border = min(border, part > .3 ? abs((turn - lean(other, n)*pace - pace*.5*smoothstep(.3, .8, part)*(h1(om) > .5 ? 1. : -1.))*l - jag(l, om + 3.)*near) : 9.);
#endif
  float px = max(fwidth(vP.x), fwidth(vP.y))*1.2, inside = 1. - smoothstep(-px, 0., d); if (inside <= 0.) discard;
  float s = uShare, hot = smoothstep(.72, 1., s);
  // It breaks open from where he stands, quickly, so that all of it shows long before it hits.
  float open = smoothstep(0., 1.2, far*s*3.2 + .6 - way);
  // Light runs along them, outward.
  float beat = pow(.5 + .5*sin(way*1.3 - uAge*9. + k*2.), 3.);
  float wide = open*thin*(mix(.035, .2, s*s) + .05*beat*s), crack = 1. - smoothstep(wide, wide + px + .015, border), halo = open*(.35 + .65*thin)*exp(-border*mix(3.4, 1.15, s))*(.3 + .7*s);
  vec3 c = mix(uDeep, uWarm, clamp(halo + .55*s*s + .22*beat*s, 0., 1.)); float a = mix(.24, .62, s);
  c = mix(c, mix(uLine, uHot, s), crack); a = max(a, crack*.96);
  // Along the edge it glows inward.
  float rim = inside*smoothstep(-.1 - px, -.1, d), ink = inside*smoothstep(-.035 - px, -.035, d), glow = exp(d*mix(5., 2.2, s))*(.35 + .5*s);
  c = mix(c, uWarm, glow*(1. - crack)*.7); c = mix(c, uHot, hot*.75); c = mix(c, uRim, rim); c = mix(c, uInk, ink);
  gl_FragColor = vec4(c, uShow*inside*max(a, rim));
  #include <colorspace_fragment>
}`;
/** The light that rises along the edge, in rays of different heights. */
const RISES = /* glsl */`varying vec2 vU; uniform float uShare, uShow, uAge; uniform vec3 uWarm, uHot;
float h(float n) { return fract(sin(n*127.1)*43758.5); }
float rays(float x, float t) { float i = floor(x), f = fract(x); f = f*f*(3. - 2.*f); return mix(.5 + .5*sin(h(i)*40. + t), .5 + .5*sin(h(i + 1.)*40. + t), f); }
void main() {
  float high = mix(.35, 1., .6*rays(vU.x*2.6, uAge*3.) + .4*rays(vU.x*6.1 + 9., uAge*5.)), up = vU.y/high, a = (1. - smoothstep(.0, 1., up)); a *= a;
  gl_FragColor = vec4(mix(uWarm, uHot, a*(.4 + .6*uShare)), a*uShow*mix(.3, .85, uShare));
  #include <colorspace_fragment>
}`;
const PLANE = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
/** The edge as one line, x and z, from the middle or the beginning of the shape. */
function edgeOf(mark: Mark): [number, number][] {
  const round = (r: number, from = -Math.PI, to = Math.PI) => { const n = Math.max(6, Math.ceil(r * (to - from) * 2)); return Array.from({ length: n + 1 }, (_, i) => { const g = from + (to - from) * i / n; return [Math.sin(g) * r, Math.cos(g) * r] as [number, number]; }); };
  switch (mark.shape) {
    case 'lane': return [[-mark.wide, 0], [-mark.wide, mark.long], [mark.wide, mark.long], [mark.wide, 0], [-mark.wide, 0]];
    case 'wedge': return [[0, 0], ...round(mark.radius, -mark.arc, mark.arc), [0, 0]];
    // Around what is safe in the middle, where people have to go, and not at the far end.
    case 'ring': return round(mark.safe?.[0]?.radius ?? mark.radius);
    case 'spot': return round(mark.radius);
  }
}
function curtain(mark: Mark) {
  const at: number[] = [], uv: number[] = [], index: number[] = []; let gone = 0;
  edgeOf(mark).forEach(([x, z], i, all) => { const was = all[i - 1]; if (was) gone += Math.hypot(x - was[0], z - was[1]); at.push(x, 0, z, x, 1, z); uv.push(gone, 0, gone, 1); if (i) { const a = i * 2; index.push(a - 2, a - 1, a, a - 1, a + 1, a); } });
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)).setIndex(index);
}
interface Coming { group: THREE.Group; ground: THREE.ShaderMaterial; light: THREE.ShaderMaterial; rises: THREE.Mesh; age: number; lands: number; off: number; fades: number; strong: number; /** Turns along with him until it hits. */ turns: Mark | null }
const FADES = 0.2, /** How high the light is when it hits, in tiles. */ HIGH = 1.15;

export class GroundPower {
  readonly group = new THREE.Group();
  readonly all = new Map<number, Coming>();

  private next = -1;

  /** A slam that gave no warning on the ground: the ground breaks open in exactly what it hits, all at once, and goes out again. */
  hits(mark: Mark, power: Power, fades: number, /** How bright, up to 1. Quick swings get less than a slam. */ strong: number) { const id = this.next--; this.add(id, mark, 0.001, power); const c = this.all.get(id)!; c.age = 1; c.off = 0; c.fades = fades; c.strong = strong; }
  add(id: number, mark: Mark, lands: number, power: Power, turns = false) {
    const group = new THREE.Group(), colors = Object.fromEntries(Object.entries(PAINTS[power]).map(([name, c]) => [`u${name[0]!.toUpperCase()}${name.slice(1)}`, { value: new THREE.Color(c) }]));
    const shape = mark.shape === 'lane' || mark.shape === 'wedge' ? mark.shape : 'round', long = mark.shape === 'lane' ? mark.long : 0, radius = mark.shape === 'lane' ? 0 : mark.radius;
    const clock = { uShare: { value: 0 }, uShow: { value: 0 }, uAge: { value: 0 } };
    const ground = new THREE.ShaderMaterial({
      transparent: true, ...ON_GROUND, defines: { SHAPE: SHAPES.indexOf(shape) }, fragmentShader: FRAGMENT,
      vertexShader: 'varying vec2 vP, vW; uniform float uShift; void main() { vec4 w = modelMatrix*vec4(position, 1.); vW = w.xz; vP = position.xz*vec2(length(modelMatrix[0].xyz), length(modelMatrix[2].xyz)) + vec2(0., uShift); gl_Position = projectionMatrix*viewMatrix*w; }',
      uniforms: { ...clock, ...colors, uShift: { value: long / 2 }, uLong: { value: long }, uWide: { value: mark.shape === 'lane' ? mark.wide : 0 }, uR: { value: radius }, uN: { value: id * 1.7 % 37 }, uCount: { value: mark.shape === 'wedge' ? Math.max(1, Math.round(mark.arc * 2 * radius / 4.2)) : Math.max(4, Math.round(radius * 1.15)) }, uTurn: { value: mark.shape === 'wedge' ? mark.arc * 2 : Math.PI * 2 }, uArc: { value: mark.shape === 'wedge' ? mark.arc : 0 }, uHole: { value: mark.shape === 'ring' ? mark.safe?.[0]?.radius ?? 0 : 0 } },
    });
    const flat = new THREE.Mesh(PLANE, ground); flat.renderOrder = -4; flat.frustumCulled = false;
    if (mark.shape === 'lane') { flat.scale.set(mark.wide + 0.1, 1, long / 2 + 0.1); flat.position.z = long / 2; } else flat.scale.set(radius + 0.1, 1, radius + 0.1);
    const light = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fragmentShader: RISES, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', uniforms: { ...clock, uWarm: colors.uWarm!, uHot: colors.uLine! } });
    const rises = new THREE.Mesh(curtain(mark), light); rises.frustumCulled = false;
    group.add(flat, rises); group.position.set(mark.x, 0.05, mark.z); if ('way' in mark) group.rotation.y = mark.way;
    this.group.add(group); this.all.set(id, { group, ground, light, rises, age: 0, lands, off: -1, fades: turns ? 0.5 : FADES, strong: 1, turns: turns ? mark : null });
  }
  off(ids: readonly number[]) { for (const id of ids) { const c = this.all.get(id); if (c && c.off < 0) c.off = 0; } }
  clear() { for (const id of [...this.all.keys()]) this.drop(id); }
  private drop(id: number) { const c = this.all.get(id)!; this.group.remove(c.group); c.ground.dispose(); c.light.dispose(); c.rises.geometry.dispose(); this.all.delete(id); }
  /** boss: where he is drawn, for what turns with him. */
  frame(seconds: number, boss: { x: number; z: number; facing: number } | null = null) {
    for (const [id, c] of this.all) {
      c.age += seconds; if (c.off >= 0) c.off += seconds; else if (c.age >= c.lands) c.off = 0;
      if (c.turns && 'way' in c.turns && boss && c.off < 0) { const { z, way } = c.turns; c.group.position.set(boss.x + Math.sin(boss.facing) * z, 0.05, boss.z + Math.cos(boss.facing) * z); c.group.rotation.y = boss.facing + way; }
      if (c.off > c.fades) { this.drop(id); continue; }
      const share = Math.min(c.strong, c.age / c.lands), u = c.ground.uniforms;
      u.uShare!.value = share; u.uShow!.value = Math.min(1, c.age / 0.12) * (c.off < 0 ? 1 : 1 - c.off / c.fades); u.uAge!.value = c.age;
      c.rises.scale.y = HIGH * (0.18 + 0.82 * share ** 1.6) * (c.off < 0 ? 1 : 1 + c.off * 4);
    }
  }
}
