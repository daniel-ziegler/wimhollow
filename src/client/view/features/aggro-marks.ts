// Which enemies you have to deal with (`yours` in client/aggro.ts): for a tank those that are getting away, and for everybody else those that are after them. Nothing is added to the screen for that: all other enemies step back instead.
// bars: their health bars get small and pale. pale: their bodies fade. both: the two together. Whatever attacks near you is never faded. The eye from the playtest is there to compare in /?test=aggro.
// Marks on the ground, at an enemy's feet or around your own, were tried in a fight with eight enemies and got lost: healing, honey and attacks are all there already.
import * as THREE from 'three';
import { BOSS_IDS, type Aggro } from '../../../rules/features/grudges';
import { fullHealth, kindOf, largerOf } from '../../../rules/features/kinds';
import { aggroLook, aggroOf, type Seen } from '../../aggro';
import { fightOf, type SeenImp } from '../../fight';
import type { Game } from '../../game';
import { INK } from '../palette';
import { cover } from '../fused';
import { PARTS } from '../ink';
import { barHeight } from './bar-height';
import { FACING } from './combat';
import { frameOver, wideFor } from './health-bar';
import { rankWays } from './rank-ways';

const CREAM = new THREE.Color(0xfff3c0), ORANGE = new THREE.Color(0xff9a3c), DARK = new THREE.Color(INK);
/** An arrow takes this long for its way, in milliseconds, and this long while the enemy turns. */
const BEAT = { usual: 1000, turns: 420 };
/** Signs are never drawn smaller or larger than on a screen where a tile is so many points wide. */
const TILE = { least: 53, most: 84 };
const STATES = { mine: 0, losing: 1, gaining: 2 } as const;

/** What the others' bodies fade toward, and how far. */
const PALE = { tone: 0x86ab78, much: 0.45 };
/** What an enemy does while it can't hurt anybody. In all else, also in what comes to the game later, its body is a warning, so whoever could be hit sees it at full strength: also when it is after somebody else. */
const HARMLESS: ReadonlySet<SeenImp['state']> = new Set(['sprout', 'idle', 'chase', 'tired', 'hurt', 'dead', 'lurk', 'gather', 'scoot', 'tumble', 'stunned', 'dizzy', 'topple']);
/** From so much further away than it begins an attack, and at least from so far, in tiles. */
const REACHES = { more: 3, least: 5 };
/** Milliseconds: how fast it is back at full strength, how long it stays so after an attack, and how fast it fades again. */
const BACK = { comes: 35, stays: 400, goes: 160 };
const PLANE = new THREE.PlaneGeometry(1, 1);
const color = (c: THREE.Color) => ({ value: c.clone() });

class Mark {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly u = { uHalf: { value: new THREE.Vector2(0.5, 0.1) }, uState: { value: 0 }, uClose: { value: 0 }, uBeat: { value: 0 }, uPop: { value: 0 }, uGlow: { value: 1 }, uTile: { value: 1 }, uColor: color(CREAM), uInk: color(DARK) };
  constructor() {
    this.mesh = new THREE.Mesh(PLANE, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: `varying vec2 vP; uniform vec2 uHalf;
void main() { vP = position.xy*2.*(uHalf + vec2(.95, .6)); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP, 0., 1.); }`,
      fragmentShader: `varying vec2 vP; uniform vec2 uHalf; uniform float uState, uClose, uBeat, uPop, uGlow, uTile; uniform vec3 uColor, uInk;
// Points to the right: long from its back at 0 to its tip, and so high to each side.
float arrow(vec2 q, float far, float high) { return max(-q.x, dot(vec2(q.x - far, abs(q.y)), normalize(vec2(high, far)))); }
void main() {
  float w = fwidth(vP.x)*.75, k = clamp(1./(fwidth(vP.x)*uTile), ${TILE.least}., ${TILE.most}.)*fwidth(vP.x)*uTile, d = 9., hole = 9.;
  float near = step(.5, uState), comes = step(1.5, uState);
  float wide = .18*k*(1. + uPop*.5), open = near > .5 ? mix(1. - uClose*.65, .35 + uClose*.65, comes) : 1., high = .118*k*(1. + uPop*.5)*open;
  vec2 q = vP - vec2(uHalf.x + .09 + .18*k, 0.);
  float r = (wide*wide + high*high)/(2.*high), a = max(length(q - vec2(0., r - high)), length(q + vec2(0., r - high))) - r;
  d = a; hole = length(q) - .068*k*mix(.5, 1., open);
  if (near > .5) { float x = q.x - .22*k, far = .14*k, on = uBeat*.08*k; d = min(d, arrow(vec2(comes > .5 ? .1*k + far - on - x : x - .03*k - on, q.y), far, .11*k)); }
  float ink = 1. - smoothstep(-w, w, d - .032*k), fill = (1. - smoothstep(-w, w, d))*smoothstep(-w, w, hole);
  gl_FragColor = vec4(mix(uInk, uColor, fill), ink*uGlow);
  #include <colorspace_fragment>
}`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5.5; this.mesh.quaternion.copy(FACING);
    this.mesh.onBeforeRender = renderer => { this.u.uTile.value = renderer.getPixelRatio(); };
  }
  /** Half of the bar. */
  show(seen: Seen, half: { wide: number; high: number }, now: number, still: boolean) {
    const { u } = this, near = seen.state !== 'mine', beat = seen.turns ? BEAT.turns : BEAT.usual, t = still ? 0.5 : (now % beat) / beat;
    u.uHalf.value.set(half.wide, half.high); u.uState.value = STATES[seen.state]; u.uClose.value = seen.close;
    // Out quickly and back slowly, so that each beat has a direction.
    u.uBeat.value = 1 - (1 - t) ** 3; u.uGlow.value = near && !still ? 1 - 0.2 * t ** 3 : 1;
    u.uPop.value = still ? 0 : Math.exp(-(now - seen.since) / 110);
    u.uColor.value.copy(seen.acts ? ORANGE : CREAM);
  }
  dispose() { this.mesh.material.dispose(); }
}

/** Lies over an enemy that isn't yours to deal with, face and all, so that it falls back toward the meadow behind it. As it attacks near you it is back at full strength, because its body warns of that. */
export class Pale {
  private readonly paint = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, defines: { ...PARTS.define }, uniforms: { ...PARTS.uniform(), uTone: { value: new THREE.Color(PALE.tone) }, uMuch: { value: 0 } },
    vertexShader: `${PARTS.place}
void main() { gl_Position = projectionMatrix*viewMatrix*PLACE*vec4(position, 1.); }`,
    fragmentShader: 'uniform vec3 uTone; uniform float uMuch; out vec4 o; void main() { o = linearToOutputTexel(vec4(uTone, uMuch)); }' });
  private readonly coats;
  constructor(figure: THREE.Object3D) { this.coats = cover(figure, this.paint, () => true); for (const c of this.coats) c.renderOrder = 1.95; }
  /** From 0 to 1. */
  show(much: number) { this.paint.uniforms.uMuch!.value = much * PALE.much; for (const c of this.coats) c.on = much > 0.02; }
  dispose() { this.paint.dispose(); }
}

export class AggroMarks {
  readonly group = new THREE.Group();
  private readonly watch; private readonly fight; private readonly marks = new Map<number, Mark>();
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)'); private before = 0;
  /** By enemy: when it was last in the middle of an attack that could reach you. */
  private readonly warned = new Map<number, number>();
  constructor(private readonly game: Game) { this.watch = aggroOf(game); this.fight = fightOf(game); }
  /** For the shaders to be ready before the first fight. */
  samples() { return [new Mark().mesh]; }
  hear(all: readonly Aggro[]) { this.watch.hear(all); }
  clear() { this.watch.clear(); }

  frame(now: number) {
    const { fight, watch } = this, { boss, imps } = fight, { way } = aggroLook, elapsed = Math.min(100, now - this.before); this.before = now;
    watch.frame(now, boss && !boss.resting ? BOSS_IDS[boss.name] : null);
    if (way !== 'eye') { for (const one of this.marks.values()) { this.group.remove(one.mesh); one.dispose(); } this.marks.clear(); }
    const k = 1 - Math.exp(-elapsed / 90), me = this.game.position;
    for (const id of this.warned.keys()) if (!imps.has(id)) this.warned.delete(id);
    for (const imp of imps.values()) {
      if (way !== 'before') imp.fought = watch.knows(imp.id);
      const others = watch.together && !watch.yours.has(imp.id), to = (was: number | undefined, on: boolean) => (was === undefined ? Number(on) : was + (Number(on) - was) * k);
      imp.quiet = to(imp.quiet, others && (way === 'bars' || way === 'both'));
      const { range, leap } = kindOf(imp);
      if (!HARMLESS.has(imp.state) && Math.hypot(imp.x - me.x, imp.z - me.z) < Math.max(REACHES.least, range + leap + REACHES.more)) this.warned.set(imp.id, now);
      const fades = others && (way === 'pale' || way === 'both') && now - (this.warned.get(imp.id) ?? -1e9) > BACK.stays, was = imp.pale ?? Number(fades);
      imp.pale = was + (Number(fades) - was) * (1 - Math.exp(-elapsed / (fades ? BACK.goes : BACK.comes)));
    }
    if (way === 'eye') this.eyes(now);
  }

  private eyes(now: number) {
    const { fight: { imps }, watch: { seen }, marks } = this;
    for (const [id, one] of marks) if (!seen.has(id)) { this.group.remove(one.mesh); one.dispose(); marks.delete(id); }
    for (const [id, s] of seen) {
      const imp = imps.get(id);
      if (!imp) continue;
      let mark = marks.get(id);
      if (!mark) { marks.set(id, mark = new Mark()); this.group.add(mark.mesh); }
      const rank = rankWays.tier === 'body' ? imp.rank : 0, wide = wideFor(fullHealth(kindOf(imp), imp, !!imp.gear), rank), high = frameOver(rank);
      mark.mesh.visible = !!imp.barred; mark.mesh.position.set(imp.x, barHeight(imp), imp.z); mark.mesh.scale.setScalar(rankWays.tier === 'body' ? largerOf(imp) : 1);
      mark.show(s, { wide: wide / 2 + high - 0.06 + 0.02, high }, now, this.calm.matches);
    }
  }
}
