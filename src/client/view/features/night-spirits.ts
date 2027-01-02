// Pale blue and green spirit forms among the giant flowers, only at night. They rise out of the ground, stand there swaying, and are gone again, and they fade when you walk up to them.
// They hint at the great spirit that sleeps there. Nobody can do anything with them yet, so the rules know nothing of them.
import * as THREE from 'three';
import { hardGround } from '../../../rules/hard-places';
import { between as smooth, clamp } from '../../../rules/numbers';
import type { Game } from '../../game';
import { heightAt } from '../mountain/ground';
import { LOOK_FROM, RIGHT, UP } from '../ruin/picture';
import { LAMPLIGHT, SKY, type Lamp } from '../sky';
import type { Near } from './scene';
import { own, PAINT } from './wim';

/** The meadow is laid out in squares this many tiles wide, and each has at most one form at a time. */
const APART = 7;
/** How many squares around you count, how many of the rounds of a square bring a form, and how long a round is at least and at most, in seconds. */
const AROUND = 4, OFTEN = 0.8, ROUND = [15, 25] as const;
/** Seconds that one takes to come and to go. */
const COMES = 4, GOES = 4.5;
/** Half their width at least and at most. They are 3.2 times as tall, so at least twice as tall as a person. */
const SIZE = [1, 1.35] as const;
/** Closer to you than the first they are gone, and further away than the second you see all of them. */
const SHY = [1.7, 4.2] as const;
/** Lights that rise around each form, and how many forms light up the flowers beside them. */
const MOTES = 5, LIT = 4;
/** How long one of those lights takes to come and go as other forms get closer to you, in seconds: none goes on or off at once. */
const HANDS_OVER = 0.4;
const MOST = 400;
const FORM = 0, MOTE = 1, VEIL = 2;

const FRAGMENT = /* glsl */`in vec2 vAt; flat in vec4 vOwn; uniform float uTime; out vec4 o;
float dot2(vec2 i, vec2 f) { float a = fract(sin(dot(i, vec2(127.1, 311.7)))*43758.5453)*6.2832; return dot(vec2(cos(a), sin(a)), f); }
float noise(vec2 p) { vec2 i = floor(p), f = p - i, k = f*f*(3. - 2.*f);
  return 1.4*mix(mix(dot2(i, f), dot2(i + vec2(1, 0), f - vec2(1, 0)), k.x), mix(dot2(i + vec2(0, 1), f - vec2(0, 1)), dot2(i + vec2(1), f - vec2(1)), k.x), k.y); }
float melt(float a, float b, float r) { float m = clamp(.5 + .5*(b - a)/r, 0., 1.); return mix(b, a, m) - r*m*(1. - m); }
const vec3 BLUE = vec3(.5, .78, 1.), GREEN = vec3(.47, .95, .74);
void main() {
  float n = vOwn.y*40., shown = vOwn.z, hue = vOwn.w; vec3 c = mix(BLUE, GREEN, hue);
  if (vOwn.x > 1.5) { // A low veil of mist.
    float edge = max(0., 1. - dot(vAt, vAt)), a = edge*edge*clamp(.5 + 1.1*noise(vAt*vec2(2.6, 1.3) + vec2(uTime*.07, n)), 0., 1.)*.26*shown; o = vec4(c*a, a*.6); return; }
  if (vOwn.x > .5) { float d = length(vAt); if (d > 1.) discard; float a = (.55*(1. - d)*(1. - d) + smoothstep(.3, .05, d)*.6)*shown; o = vec4(mix(c, vec3(1.), .35)*a, a*.6); return; }
  vec2 p = vAt*vec2(1., 1.6), q = p; float low = smoothstep(.7, -1.5, p.y), side = fract(n*7.3) < .5 ? -1. : 1.;
  q.x -= side*(.13*sin(p.y*1.7 + uTime*.55 + n)*(.25 + low) + .16*low*low);
  q += vec2(noise(p*vec2(2.3, 1.5) + vec2(n, -uTime*.32)), noise(p*2.1 + vec2(n + 9., -uTime*.27)))*(.05 + .13*low);
  // One soft flowing shape, as Wim's is: a round head that ends in a bent tip, no shoulders and no face, and a body that thins out into a tail.
  float slim = fract(n*3.7), y = clamp(q.y, -1.45, .6), wide = .05 + mix(.17, .29, slim)*smoothstep(.62, -.12, y)*smoothstep(-1.5, -.1, y);
  float d = (length(vec2(max(abs(q.x) - wide, 0.), q.y - y)) + min(abs(q.x) - wide, 0.))*.85;
  d = melt(d, length((q - vec2(side*.02, .66))*vec2(1., .92)) - .235, .2);
  for (int i = 0; i < 4; i++) { float k = float(i)/3.; d = melt(d, length(q - vec2(side*(.04 + .27*k*k + .04*sin(uTime*.9 + n)*k), .84 + .34*k)) - .15*(1. - .72*k), .12); }
  // Veils that trail from it, a long one and a short one.
  for (int i = 0; i < 2; i++) { float s = i == 0 ? side : -side, end = i == 0 ? -1.05 : -.6, v = clamp(q.y, end, .3), k = (.3 - v)/(.3 - end), x = s*(.06 + (i == 0 ? .56 : .42)*k*k + .07*k*sin(k*4. - uTime*.7 + n + s));
    d = melt(d, (length(vec2(q.x - x, q.y - v)) - .15*(1. - .62*k))*.75, .14); }
  // Pieces that come off the tip and float away.
  for (int i = 0; i < 3; i++) { float k = fract(uTime*.11 + n + float(i)*.37); vec2 at = vec2(side*(.32 + .2*k) + .12*sin(k*5. + n + float(i)*2.), 1.1 + .32*k); d = melt(d, length((p - at)*vec2(1., .7)) - (.05 + .02*float(i))*sin(k*3.14), .08); }
  float fold = noise(vec2(q.x*5.5 + n, q.y*1.1 - uTime*.22)), inside = smoothstep(.03, -.07, d), rim = smoothstep(-.17, -.02, d);
  // It comes and goes in patches, from below.
  float patchy = .5 + .5*noise(p*vec2(2.4, 1.7) + vec2(n + 4., uTime*.12)), there = smoothstep(0., .45, shown*1.45 - .6*patchy - .35*(p.y + 1.6)/3.2);
  float body = inside*(.56 + .08*rim + .22*fold)*(1. - smoothstep(-.3, -1.4, p.y)), halo = .24*pow(max(0., 1. - max(d, 0.)*2.6), 3.)*(1. - low*.6);
  float a = clamp(body + halo*(1. - inside), 0., .85)*there*smoothstep(1., .72, abs(vAt.x))*smoothstep(1., .86, abs(vAt.y));
  if (a < .003) discard;
  c = mix(mix(c, mix(GREEN, BLUE, hue), .55*low), vec3(1.), .3*smoothstep(0., 1.1, p.y)*inside + .1*rim*inside); o = vec4(c*a, a*.72); }`;

interface Cell { readonly x: number; readonly z: number; readonly own: number; readonly y: number }
export class NightSpirits {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly spots = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private readonly owns = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private readonly time = { value: 0 };
  /** Whether a square is among the giant flowers, for the land in `land`. */
  private readonly cells = new Map<string, Cell | null>(); private land: unknown = null;
  private count = 0;
  /** How much of its light each form has, by its square, and when that was. */
  private readonly lights = new Map<number, number>(); private last = 0;

  constructor(private readonly game: Game) {
    const flat = new THREE.PlaneGeometry(2, 2), shape = new THREE.InstancedBufferGeometry();
    shape.index = flat.index; shape.setAttribute('position', flat.getAttribute('position')); shape.setAttribute('aSpot', this.spots); shape.setAttribute('aOwn', this.owns); shape.instanceCount = 0;
    this.mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
      ...PAINT, uniforms: { uR: { value: RIGHT }, uU: { value: UP }, uV: { value: LOOK_FROM }, uTime: this.time },
      // A form is taller than wide, a veil wider than tall.
      vertexShader: /* glsl */`in vec4 aSpot, aOwn; uniform vec3 uR, uU, uV; out vec2 vAt; flat out vec4 vOwn;
        void main() { vAt = position.xy; vOwn = aOwn; vec2 s = aSpot.w*(aOwn.x > 1.5 ? vec2(1., .3) : aOwn.x > .5 ? vec2(1.) : vec2(1., 1.6));
          gl_Position = projectionMatrix*viewMatrix*vec4(aSpot.xyz + uR*vAt.x*s.x + uU*vAt.y*s.y + uV*.35, 1.); }`,
      fragmentShader: FRAGMENT,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false;
  }

  /** One drawn once behind the loading screen, so that the first real one doesn't hold up the picture. */
  sample() { const mesh = this.mesh.clone(); mesh.geometry = this.mesh.geometry.clone(); mesh.geometry.instanceCount = 1; mesh.visible = true; return mesh; }
  private cell(a: number, b: number): Cell | null {
    const { land } = this.game, key = `${a} ${b}`;
    if (this.land !== land.map) { this.land = land.map; this.cells.clear(); }
    let one = this.cells.get(key);
    if (one === undefined) {
      const x = (a + 0.5) * APART, z = (b + 0.5) * APART;
      this.cells.set(key, one = hardGround(land, x, z) === 'flowers' ? { x, z, own: own(a * 57 + b, 3), y: heightAt(x, z) } : null);
    }
    return one;
  }
  private put(kind: number, x: number, y: number, z: number, size: number, mine: number, shown: number, hue: number) {
    if (this.count === MOST || shown < 0.01) return;
    this.spots.setXYZW(this.count, x, y, z, size); this.owns.setXYZW(this.count++, kind, mine, shown, hue);
  }

  frame(near: Near | undefined, lamps: Lamp[]) {
    const me = this.game.me?.shown, dark = smooth(0.5, 0.95, SKY.uDark.value);
    this.count = 0; this.mesh.visible = false;
    if (!me || dark <= 0) return;
    // By the clock, so that friends see the same ones.
    const t = Date.now() / 1000 % 86400, a = Math.floor(me.x / APART), b = Math.floor(me.z / APART), mine = heightAt(me.x, me.z);
    this.time.value = t % 3600;
    const lit: (Lamp & { far: number; id: number })[] = [];
    for (let j = b - AROUND; j <= b + AROUND; j++) for (let i = a - AROUND; i <= a + AROUND; i++) {
      const cell = this.cell(i, j);
      if (!cell || !(near?.(cell.x, cell.z, APART) ?? true)) continue;
      const round = ROUND[0] + (ROUND[1] - ROUND[0]) * cell.own, at = t / round + cell.own * 9, turn = Math.floor(at), age = (at - turn) * round, id = i * 131 + j * 17 + turn % 997;
      this.put(VEIL, cell.x + Math.sin(t * 0.05 + cell.own * 6) * 2, cell.y + 0.35, cell.z + Math.cos(t * 0.04 + cell.own * 9) * 2, 3.4, cell.own, dark, own(i * 131 + j * 17, 5) > 0.5 ? 1 : 0); // always the same color, because it never goes
      if (own(id, 1) > OFTEN) continue;
      const x = cell.x + (own(id, 2) - 0.5) * APART * 0.75, z = cell.z + (own(id, 4) - 0.5) * APART * 0.75, y = heightAt(x, z), far = Math.hypot(x - me.x, z - me.z);
      const shown = dark * clamp(Math.min(age / COMES, (round - age) / GOES)) * smooth(SHY[0], SHY[1], far), size = SIZE[0] + (SIZE[1] - SIZE[0]) * own(id, 6), hue = own(id, 7) < 0.5 ? 0.08 : 0.92;
      const up = 1.5 * size + 0.1 * Math.sin(t * 0.8 + id);
      this.put(FORM, x + UP.x * up, y + UP.y * up, z + UP.z * up, size, own(id, 8), shown, hue);
      for (let m = 0; m < MOTES; m++) {
        const k = (t / (5 + m * 0.7) + own(id, 10 + m)) % 1, turned = m * 2.4 + t * 0.2;
        this.put(MOTE, x + Math.cos(turned) * (0.5 + 0.2 * m), y + 0.3 + k * 3, z + Math.sin(turned) * (0.5 + 0.2 * m), 0.1 + 0.03 * (m % 3), 0, shown * Math.min(1, k * 5, (1 - k) * 2.5) * 0.8, m % 2 ? 1 - hue : hue);
      }
      const color = hue > 0.5 ? LAMPLIGHT.mint : LAMPLIGHT.blue;
      if (shown > 0.02) lit.push({ x, y: y - mine + 0.9, z, wide: 3.4, color: [color[0] * 0.55 * shown, color[1] * 0.55 * shown, color[2] * 0.55 * shown], far, id: i * 4096 + j });
    }
    const part = 1 - Math.exp(-clamp(t - this.last) / HANDS_OVER), was = new Map(this.lights); this.last = t; this.lights.clear();
    lit.sort((p, q) => p.far - q.far).forEach(({ id, color, x, y, z, wide }, i) => {
      const before = was.get(id) ?? 0, much = before + ((i < LIT ? 1 : 0) - before) * part;
      if (much < 0.001) return;
      this.lights.set(id, much); lamps.push({ x, y, z, wide, color: [color[0] * much, color[1] * much, color[2] * much] });
    });
    this.mesh.geometry.instanceCount = this.count; this.mesh.visible = this.count > 0;
    this.spots.needsUpdate = this.owns.needsUpdate = true;
  }
}
