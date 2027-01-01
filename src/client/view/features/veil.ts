// The mist over the first island of the mountain, which hides the far half of the bridge and leaves only an outline of what comes after it, and the light from the temple that floats beside whoever has one, wherever they go.
// A light works once: carried into the mist it flares up, goes out, and the mist opens from there until none is left, for good. Becca asked for that.
// Where it stops people is `veilAt` in rules/mountain.ts, and who has a light is in client/mist.ts.
import * as THREE from 'three';
import { CLIMB_BRIDGE, CLIMB_VEIL, fromMountain, onMountain, VEIL } from '../../../rules/mountain';
import { hasMender } from '../../../rules/mender';
import { between as smooth } from '../../../rules/numbers';
import type { Game } from '../../game';
import type { MistAround } from '../../mist';
import { heightAt } from '../mountain/ground';
import { COLORS } from '../palette';
import { LAMPLIGHT, SKY, type Lamp } from '../sky';
import { ballOf } from './mender-light';
import { Lights } from './goals';
import { MIST_GLSL } from './mist-close';

/** Its flat sheets, one above the other: how many, and the height of the lowest and the highest, in tiles. */
const SHEETS = { many: 7, low: 0.3, high: 6.4 } as const;
/** What they cover, in the mountain's own tiles. */
const OVER = { left: -52, right: 2, back: 16, front: 45 } as const;
/** The middle of the first island. */
const FIRST_ISLAND = { u: -8, v: 31 } as const;
/** The same for the bridge to the larger mountain, and its middle. */
const OVER_CLIMB = { left: -34, right: -2, back: -8, front: 26 } as const, CLIMB = { u: (CLIMB_BRIDGE.foot.u + CLIMB_BRIDGE.ends.u) / 2, v: (CLIMB_VEIL.from + CLIMB_VEIL.to) / 2 } as const;
/** The clear spot around a light: how far it is wide open, and how soft its edge is, in tiles. */
const SPOT = { open: 3.8, soft: 3.4 } as const;
/** Toward the camera along the ground for each tile of height, so that the spot is around the person in the picture for every sheet, also those above them. */
const SLANT = { x: 0.669 * 1.19, z: 0.743 * 1.19 } as const;
/** At most this many lights of other people make a hole in it. */
const HOLES = 6;
/** How near to the island a light begins to make a clear spot in the mist, in tiles. */
const PARTS = { from: 52, whole: 42 } as const;
/** From how far other people's lights are drawn, in tiles. */
const SEEN = 40;
/** How high a light floats over the ground beside someone, how big it is, and when it appears there after someone got it, in milliseconds. The one from the temple flies there first (temple-light.ts). */
export const BESIDE = { high: 2.35, size: 0.62, from: 520, whole: 750 } as const;
/** How a light goes out, in milliseconds: until it is brightest, and until it is gone. */
const OUT = { bright: 650, gone: 1900 } as const;
/** How the mist then opens from there: after how long, how long it takes, and how far it reaches, in tiles. */
const OPENS = { after: 450, takes: 4600, wide: 70, soft: 9 } as const;
/** The colors of the light, also where it is found (temple-light.ts). */
export const GOLD = { uPale: 0xfff3c4, uBlue: 0xffc65c, uGlow: 0xffd98a } as const;

export class Veil {
  readonly group = new THREE.Group();
  readonly lamps: Lamp[] = [];
  private readonly lights = new Lights();
  private readonly values = { uTime: { value: 0 }, uTint: SKY.uTint, uPale: { value: COLORS.mist.map(c => new THREE.Color(c)) }, uHoles: { value: Array.from({ length: HOLES }, () => new THREE.Vector3()) },
    /** From where the mist opens, and how far it has. Below 0 while it stays. */
    uOpen: { value: new THREE.Vector3(0, 0, -1) }, uClimb: { value: 0 } };
  /** Since when each person has a light, by their number. */
  private readonly since = new Map<number, number>();
  /** Where the light went out. */
  private from: { x: number; z: number } | null = null;
  private readonly sheets: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  private climb: boolean | null = null;

  constructor() {
    const shape = new THREE.BufferGeometry();
    this.sheets = new THREE.Mesh(shape, new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, uniforms: this.values, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: /* glsl */`out vec3 vAt; out vec2 vOn; void main() { vAt = position; vOn = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`,
      fragmentShader: /* glsl */`${MIST_GLSL} uniform vec3 uHoles[${HOLES}], uOpen; uniform float uClimb; in vec3 vAt; in vec2 vOn; out vec4 o;
        void main() {
          float high = (vAt.y - ${SHEETS.low})/${(SHEETS.high - SHEETS.low).toFixed(2)}, wave = (ns(vOn*vec2(.16, .3) + uTime*.04) - .5)*3.;
          // From the middle of the first bridge to the middle of the second, and not as far back as the plateau, so none lies on the bigger islands.
          float v = vOn.y - (vAt.y - .3)*.95, deep = min(min((39.2 - v + wave)/3.6, (v - 21. + wave)/4.), min((vOn.x + 46. + wave*2.)/14., (${(VEIL.right + 2).toFixed(2)} - vOn.x + wave*.8)/3.5));
          // Over the bridge to the larger mountain, between its two ends.
          if (uClimb > .5) deep = min(min((${CLIMB_VEIL.from.toFixed(1)} - v + wave*.6)/2.6, (v - ${CLIMB_VEIL.to.toFixed(1)} + wave*.6)/2.6), (8.5 - abs(vOn.x - ${CLIMB_BRIDGE.foot.u.toFixed(2)} - (v - ${CLIMB_BRIDGE.foot.v.toFixed(2)})*${((CLIMB_BRIDGE.ends.u - CLIMB_BRIDGE.foot.u) / (CLIMB_BRIDGE.ends.v - CLIMB_BRIDGE.foot.v)).toFixed(4)}) + wave)/3.5);
          for (int i = 0; i < ${HOLES}; i++) if (uHoles[i].z > 0.) deep = min(deep, mix(1.3, (distance(vAt.xz - vAt.y*vec2(${SLANT.x.toFixed(3)}, ${SLANT.z.toFixed(3)}), uHoles[i].xy) - ${SPOT.open.toFixed(2)})/${SPOT.soft.toFixed(2)}, uHoles[i].z));
          deep = min(deep, 1.35);
          if (uOpen.z >= 0.) deep = min(deep, (distance(vAt.xz - vAt.y*vec2(${SLANT.x.toFixed(3)}, ${SLANT.z.toFixed(3)}), uOpen.xy) - uOpen.z + wave*1.5)/${OPENS.soft.toFixed(2)});
          float c = deep + (billow(vAt.xz*.8 + high*17.) - .62)*.8 - high*.3, e = fwidth(c) + 1e-4, a = smoothstep(-e, e, c);
          if (a < .01) discard;
          vec3 color = mix(uPale[0], uPale[1], smoothstep(.12 - e, .12 + e, high + (.2 - c)*.35)); color = mix(uPale[2], color, smoothstep(.05 - e, .05 + e, c));
          o = vec4(screen(dim(color)), a*mix(.16, .42, smoothstep(.1, 1.1, deep))); }`,
    }));
    this.sheets.renderOrder = 59; this.sheets.frustumCulled = false;
    const { uniforms } = this.lights.mesh.material;
    for (const [name, color] of Object.entries(GOLD)) uniforms[name] = { value: new THREE.Color(color) };
    this.lights.mesh.renderOrder = 61;
    this.group.add(this.sheets, this.lights.mesh);
  }

  /** Its sheets over this mountain's first bridge. */
  private lay(climb: boolean) {
    const at: number[] = [], uv: number[] = [], index: number[] = [], over = climb ? OVER_CLIMB : OVER, shape = this.sheets.geometry;
    this.climb = climb; this.values.uClimb.value = climb ? 1 : 0;
    for (let i = 0; i < SHEETS.many; i++) {
      const y = SHEETS.low + (SHEETS.high - SHEETS.low) * i / (SHEETS.many - 1), n = i * 4;
      for (const [u, v] of [[over.left, over.back], [over.left, over.front], [over.right, over.front], [over.right, over.back]] as const) { const { x, z } = fromMountain(u, v); at.push(x, y, z); uv.push(u, v); }
      index.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); shape.setIndex(index);
  }

  frame(game: Game, mist: MistAround, now: number) {
    const rolls = hasMender(game.land.map);
    const me = game.me?.shown, { mountain } = game.land.map;
    // How long ago a light cleared it, or null while the mist is there.
    const ago = mist.clearedAt === null ? null : now - mist.clearedAt, open = ago === null ? 0 : Math.min(1, Math.max(0, (ago - OPENS.after) / OPENS.takes));
    this.lamps.length = 0; this.group.visible = Boolean(mountain && me && open < 1);
    if (ago === null || open >= 1) this.from = null;
    if (!mountain || !me || open >= 1) return;
    if (this.climb !== (mountain === 'climb')) this.lay(mountain === 'climb');
    const ISLAND = this.climb ? CLIMB : FIRST_ISLAND;
    const mine = onMountain(me.x, me.z), far = Math.hypot(mine.u - ISLAND.u, mine.v - ISLAND.v);
    this.sheets.visible = far < 75;
    // The whole scene is lifted to where you stand, but the mist stays where it is.
    this.sheets.position.y = -heightAt(me.x, me.z);
    const { uTime, uHoles, uOpen } = this.values;
    uTime.value = now / 1000 % 5000;
    for (const hole of uHoles.value) hole.z = 0;
    if (ago !== null) this.from ??= { ...(game.people.get(mist.clearedBy ?? -1)?.shown ?? me) };
    if (this.from) { const y = heightAt(this.from.x, this.from.z); uOpen.value.set(this.from.x - y * SLANT.x, this.from.z - y * SLANT.z, open > 0 ? OPENS.wide * open ** 1.6 : -1); } else uOpen.value.z = -1;
    // It flares up, rises a little and is gone, while its sparks fly apart.
    const flare = ago === null ? 0 : smooth(0, OUT.bright, ago), out = ago === null ? 0 : smooth(OUT.bright, OUT.gone, ago);
    let n = 0, holes = 0;
    for (const who of this.since.keys()) if (!mist.light.has(who)) this.since.delete(who);
    for (const who of mist.light) {
      const at = game.people.get(who)?.shown;
      if (!this.since.has(who)) this.since.set(who, now);
      if (!at || Math.hypot(at.x - me.x, at.z - me.z) > SEEN) continue;
      const on = onMountain(at.x, at.z), parts = smooth(PARTS.from, PARTS.whole, Math.hypot(on.u - ISLAND.u, on.v - ISLAND.v)), shows = smooth(BESIDE.from, BESIDE.whole, now - this.since.get(who)!);
      if (parts > 0 && holes < HOLES) { const y = heightAt(at.x, at.z); uHoles.value[holes++]!.set(at.x - y * SLANT.x, at.z - y * SLANT.z, parts); }
      // It circles slowly over their head, with a few sparks around it. Lights are drawn at their real height, but lamps are lifted to where you stand.
      const t = now / 1000, turn = t * 0.7 + who * 2, left = shows * (1 - out), ball = rolls ? ballOf(game, who) : null, x = ball?.x ?? at.x + Math.cos(turn) * 0.55, z = ball?.z ?? at.z + Math.sin(turn) * 0.55, y = (rolls ? 0.3 : BESIDE.high + 0.09 * Math.sin(t * 1.9)) + 0.5 * flare + 0.7 * out, high = heightAt(at.x, at.z);
      // The Mender's is a ball of yarn that rolls along (mender-light.ts). Its light only leaves it where it clears the mist.
      if (!rolls || flare > 0) this.lights.put(n++, x, y + high, z, BESIDE.size * (1 + 0.05 * Math.sin(t * 5.3)) * (1 + 0.9 * flare) * (1 - 0.85 * out), left);
      if (out > 0 && out < 1) for (let i = 0; i < 14; i++) { const a = i * 2.4, far = (0.5 + (i % 4) * 0.55) * (1 - (1 - out) ** 2) * 1.6; this.lights.put(n++, x + Math.cos(a) * far, y + high + ((i % 5) - 1.5) * 0.4 * out, z + Math.sin(a) * far, 0.2 * (1 - out * 0.6), shows * (1 - out)); }
      if (!rolls) for (let i = 0; i < 4; i++) { const k = (t / 1.6 + i / 4) % 1, a = i * 1.9 + Math.floor(t / 1.6 + i / 4) * 2.4; this.lights.put(n++, x + Math.cos(a) * 0.4 * k, y + high + 0.5 * k, z + Math.sin(a) * 0.4 * k, 0.12, left * Math.min(1, k * 5, (1 - k) * 2)); }
      this.lamps.push({ x: ball?.x ?? at.x, y: (ball ? 0.5 : 1.4) + high - heightAt(me.x, me.z), z: ball?.z ?? at.z, wide: 4.5 * left * (1 + 0.8 * flare), color: LAMPLIGHT.gold });
    }
    this.lights.done(n);
  }
}
