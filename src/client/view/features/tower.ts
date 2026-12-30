// The end of the alpha, in the ruined market: the old lantern tower lights up, warm light runs out over the square, and spirits of the old people come back to it and wave. They stay for as long as the world does.
import * as THREE from 'three';
import { fromMarket, TOWER, towerSpot } from '../../market-place';
import { between as smooth, clamp } from '../../../rules/numbers';
import type { Game } from '../../game';
import { SHINES, towerOf } from '../../tower';
import { custom } from '../ink';
import { heightAt } from '../mountain/ground';
import { LAMPLIGHT, type Lamp } from '../sky';
import { CRYSTAL, elderShape, RAISED, SHOULDER, towerShape, type Elder } from '../tower-shapes';
import { Lights } from './goals';
import type { FeatureView, Near, Scene } from './scene';
import { GOLD } from './veil';

/** From how far it is drawn, in tiles, how far its light reaches on the ground, and how many sparks rise from it. */
const SEEN = 26, WARM = 13, SPARKS = 22;
/** The old people, each with a place beside the tower: right and down on the screen from it. They are all taller than you, because you are still a child. */
const ELDERS: readonly (Elder & { r: number; u: number })[] = [
  { r: -3.1, u: 1.3, tall: 2.15, broad: 1, wears: 'bun' }, { r: 3.2, u: 1.0, tall: 2.35, broad: 1.12, wears: 'beard' }, { r: -4.6, u: -2.2, tall: 2.05, broad: 0.95, wears: 'braids' },
  { r: 4.9, u: -2.0, tall: 2.2, broad: 1.02, wears: 'hat' }, { r: -1.9, u: -3.4, tall: 2.3, broad: 1.05, wears: 'hood' },
];
/** The size that the shapes are made in. */
const MADE = 2.1;

const VERTEX = /* glsl */`in float aTone; uniform float uFloor, uTall; out vec3 vNormal, vAt; out float vTone, vHigh;
void main() { vTone = aTone; vNormal = mat3(modelMatrix)*normal; vec4 w = modelMatrix*vec4(position, 1.); vHigh = (w.y - uFloor)/uTall;
  // The hem drifts, as if there were always a little wind.
  w.xz += (1. - smoothstep(0., .45, vHigh))*.05*vec2(sin(w.x*5. + w.y*4. + uFlow), cos(w.z*5. + w.y*3. + uFlow*.8)); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`.replace('uniform float', 'uniform float uFlow,');
const EYE = new THREE.Vector3(0.43, 0.766, 0.478).normalize();
interface Values { [name: string]: THREE.IUniform; uFlow: { value: number }; uFloor: { value: number }; uTall: { value: number }; uShow: { value: number } }
/** First only how near they are, so that nobody's arm shines through their own robe, and then their light. */
const depth = (values: Values) => custom(VERTEX, /* glsl */`uniform float uShow; void main() { if (uShow < .02) discard; o = vec4(0.); }`, values, { transparent: true, colorWrite: false, depthWrite: true });
const light = (values: Values) => custom(VERTEX, /* glsl */`in vec3 vNormal, vAt; in float vTone, vHigh; uniform float uShow, uFlow; uniform vec3 uEye;
void main() { vec3 n = normalize(vNormal); float edge = smoothstep(.45, .95, 1. - abs(dot(n, uEye))), lit = smoothstep(-.05, .1, dot(n, uToSun));
  vec3 c = mix(vec3(.20, .55, .66), vec3(.62, .93, .90), vTone)*mix(.8, 1.08, lit); c = mix(c, vec3(1., .95, .78), edge*.85); if (vTone < .02) c = vec3(.07, .13, .25);
  float feet = smoothstep(-.02, .5, vHigh), drift = .5 + .5*sin(vAt.y*5. - uFlow*1.4 + vAt.x*2.);
  o = vec4(screen(c), uShow*mix(.08, 1., feet)*max(vTone < .02 ? .95 : .72 + .06*drift, edge*.95)); }`, { ...values, uEye: { value: EYE } }, { transparent: true, depthWrite: false });

/** The warm light on the ground: a glow around the tower, and while it lights up a bright edge that runs out. It lies over the painted market and under everyone. */
class Warmth {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly values = { uWarm: { value: 0 }, uRing: { value: 0 }, uRim: { value: 0 } };
  constructor() {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(WARM * 2, WARM * 2).rotateX(-Math.PI / 2), custom(/* glsl */`out vec2 vOn; void main() { vOn = position.xz/${WARM.toFixed(1)}; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`,
      /* glsl */`in vec2 vOn; uniform float uWarm, uRing, uRim; void main() { float d = length(vOn); if (d > 1.) discard; float room = 1. - smoothstep(.8, 1., d), here = smoothstep(uRing, uRing - .12, d), glow = (1. - d)*(1. - d)*uWarm*here, e = (d - uRing)/.05, rim = exp(-e*e)*uRim;
  o = vec4(vec3(1., .66, .26)*(glow*.42 + rim*.5)*room, 1.); }`, this.values, { blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false }));
    // After the market's pictures, which are drawn at -3 and -2.
    this.mesh.renderOrder = -1.5; this.mesh.frustumCulled = false;
  }
  set(warm: number, ring: number, rim: number) { this.values.uWarm.value = warm; this.values.uRing.value = ring; this.values.uRim.value = rim; }
}

class Spirit {
  readonly group = new THREE.Group();
  private readonly arm = new THREE.Group();
  private readonly values: Values = { uFlow: { value: 0 }, uFloor: { value: 0 }, uTall: { value: 1 }, uShow: { value: 0 } };
  readonly at: { x: number; z: number };
  private turn = 0.73;
  constructor(readonly elder: (typeof ELDERS)[number], private readonly own: number) {
    this.at = fromMarket(TOWER.r + elder.r, TOWER.u + elder.u);
    const { body, arm } = elderShape(elder), paints = [depth(this.values), light(this.values)];
    paints.forEach((paint, i) => { for (const [shape, into] of [[body, this.group], [arm, this.arm]] as const) { const mesh = new THREE.Mesh(shape, paint); mesh.renderOrder = 4 + i; mesh.frustumCulled = false; into.add(mesh); } });
    this.arm.position.set(SHOULDER.x * elder.broad, SHOULDER.y, 0.02); this.group.add(this.arm);
    this.values.uTall.value = elder.tall;
  }
  /** ms: how long ago this one began to appear. */
  frame(ms: number, now: number, seconds: number, me: { x: number; z: number } | undefined) {
    const { group, values, at, elder, own } = this, show = smooth(0, SHINES.fades, ms), t = now / 1000 + own * 2.1;
    group.visible = show > 0;
    if (!group.visible) return;
    const floor = heightAt(at.x, at.z) + 0.06 + 0.05 * Math.sin(t * 1.1);
    group.position.set(at.x, floor - (1 - show) * 0.35, at.z); group.scale.setScalar(elder.tall / MADE);
    // They look at you, but never turn their backs to the picture.
    const to = me && Math.hypot(me.x - at.x, me.z - at.z) > 0.8 ? Math.atan2(me.x - at.x, me.z - at.z) - 0.73 : 0, aim = 0.73 + Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(to), Math.cos(to))));
    this.turn += (aim - this.turn) * (1 - Math.exp(-seconds * 2.2)); group.rotation.y = this.turn;
    // A long wave as they come, and a short one now and then.
    const round = (t + own * 3.7) % 17, waves = Math.max(smooth(700, 1500, ms) * (1 - smooth(6200, 7000, ms)), smooth(0, 0.7, round) * (1 - smooth(2.6, 3.4, round)) * (ms > 9000 ? 1 : 0));
    this.arm.rotation.z = waves * (2.45 + 0.22 * Math.sin(t * 6.5)) + 0.04 * Math.sin(t * 0.9);
    values.uFlow.value = t * 1.6 % 1000; values.uFloor.value = floor; values.uShow.value = show * (0.93 + 0.07 * Math.sin(t * 1.7));
  }
}

class TowerScene implements Scene {
  readonly group = new THREE.Group();
  readonly grounded = true;
  lamps: readonly Lamp[] = [];
  private readonly lights = new Lights();
  private warmth: Warmth | null = null;
  private spirits: Spirit[] = [];
  private get spot() { return towerSpot(); }
  /** When you saw it light up, or long ago. null: it is dark. */
  private litAt: number | null = null;
  private dark = false;

  constructor(private readonly game: Game) {
    for (const [name, color] of Object.entries(GOLD)) this.lights.mesh.material.uniforms[name] = { value: new THREE.Color(color) };
    this.group.add(this.lights.mesh);
  }
  welcome() { this.litAt = null; this.dark = false; }
  frame(now: number, elapsedMs: number, near?: Near) {
    const { spot, lights } = this, tower = towerOf(this.game), shows = tower !== null && (near?.(spot.x, spot.z, SEEN) ?? true);
    this.lamps = [];
    if (!tower) { this.group.visible = false; return; }
    if (tower.state.lit !== true) { this.dark = true; this.litAt = null; } else this.litAt ??= this.dark ? now : -Infinity;
    this.group.visible = shows && this.litAt !== null;
    if (!this.group.visible) return;
    if (!this.warmth) { this.warmth = new Warmth(); this.spirits = ELDERS.map((e, i) => new Spirit(e, i)); this.group.add(this.warmth.mesh, ...this.spirits.map(s => s.group)); }
    const ms = now - this.litAt!, t = now / 1000, up = heightAt(spot.x, spot.z), glow = smooth(0, 700, ms), way = clamp((ms - SHINES.from) / SHINES.takes), ring = 1 - (1 - way) ** 2, flash = Math.exp(-Math.max(0, ms - 300) / 700) * smooth(0, 300, ms), calm = 1 + 0.03 * Math.sin(t * 1.9);
    this.warmth.mesh.position.set(spot.x, up + 0.05, spot.z); this.warmth.set(glow * calm, ring * 1.15, way < 1 ? (1 - way) * smooth(0, 0.08, way) : 0);
    let n = 0;
    lights.put(n++, spot.x + EYE.x, up + RAISED + CRYSTAL + EYE.y, spot.z + EYE.z, (1.75 + 1.5 * flash) * calm, glow * 0.75);
    for (let i = 0; i < SPARKS; i++) {
      const s = (t / (3 + (i % 4) * 0.7) + i * 0.618) % 1, a = i * 2.4 + t * 0.18, far = 0.7 + (i * 0.37 % 1) * 3.4;
      lights.put(n++, spot.x + Math.cos(a) * far, up + 0.2 + s * 3.4, spot.z + Math.sin(a) * far, 0.1 + (i % 3) * 0.03, glow * Math.min(1, s * 5, (1 - s) * 2.5));
    }
    // A few lights gather where each of them is about to stand.
    this.spirits.forEach((spirit, i) => {
      const since = ms - SHINES.spirits - i * SHINES.apart; spirit.frame(since, now, elapsedMs / 1000, this.game.me?.shown);
      const k = clamp((since + 700) / 1700); if (k <= 0 || k >= 1) return;
      const floor = heightAt(spirit.at.x, spirit.at.z);
      for (let j = 0; j < 7; j++) { const a = j * 0.9 + k * 5, far = 0.75 * (1 - k * 0.6); lights.put(n++, spirit.at.x + Math.cos(a) * far, floor + 0.2 + k * (1 + j * 0.2), spirit.at.z + Math.sin(a) * far, 0.15, Math.sin(k * Math.PI)); }
    });
    lights.done(n);
    this.lamps = [{ x: spot.x, y: up + 2.4, z: spot.z, wide: 9 * glow, color: LAMPLIGHT.gold }, ...this.spirits.filter(s => s.group.visible).map(({ at }) => ({ x: at.x, y: heightAt(at.x, at.z) + 1.1, z: at.z, wide: 1.8, color: LAMPLIGHT.mint }))];
  }
}

export const tower = { shapes: { lantern_tower: { look: state => (state.lit ? 'lit' : 'dark'), draw: look => towerShape(look === 'lit') } }, live: game => new TowerScene(game) } satisfies FeatureView;
