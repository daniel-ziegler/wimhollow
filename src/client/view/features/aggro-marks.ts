// Which enemies are after you, about to leave you and about to turn to you (client/aggro.ts), drawn at their health bars. A boss has its health at the top of the screen, and its sign there (ui/features/aggro-boss.ts). Three looks to compare in /?test=aggro.
// The shape says what happens and the color whether to act, so nobody has to tell colors apart: arrows go toward the bar when it is about to be yours, and away from it when you are about to lose it.
// Orange is for what you should do something about, which is the other way around for a tank. Never red or a "!", because those warn of an attack.
import * as THREE from 'three';
import { BOSS_IDS, type Aggro } from '../../../rules/features/grudges';
import { fullHealth, kindOf, largerOf } from '../../../rules/features/kinds';
import { aggroLook, aggroOf, type Seen } from '../../aggro';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { INK } from '../palette';
import { barHeight } from './bar-height';
import { FACING } from './combat';
import { frameOver, wideFor } from './health-bar';
import { besideBar } from './rank-badges';
import { rankWays } from './rank-ways';

const CREAM = new THREE.Color(0xfff3c0), ORANGE = new THREE.Color(0xff9a3c), DARK = new THREE.Color(INK);
/** An arrow takes this long for its way, in milliseconds, and this long while the enemy turns. */
const BEAT = { usual: 1000, turns: 420 };
/** Signs are never drawn smaller or larger than on a screen where a tile is so many points wide. */
const TILE = { least: 53, most: 84 };
const STATES = { mine: 0, losing: 1, gaining: 2 } as const, WAYS = { frame: 0, eye: 1, line: 2, before: 0 } as const;

const PLANE = new THREE.PlaneGeometry(1, 1);
const color = (c: THREE.Color) => ({ value: c.clone() });

class Mark {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly u = { uHalf: { value: new THREE.Vector2(0.5, 0.1) }, uLeft: { value: 0 }, uWay: { value: 0 }, uState: { value: 0 }, uClose: { value: 0 }, uBeat: { value: 0 }, uPop: { value: 0 }, uGlow: { value: 1 }, uTile: { value: 1 }, uColor: color(CREAM), uInk: color(DARK) };
  constructor() {
    this.mesh = new THREE.Mesh(PLANE, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: `varying vec2 vP; uniform vec2 uHalf; uniform float uLeft;
void main() { vP = position.xy*2.*(uHalf + vec2(uLeft + .95, .6)); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP, 0., 1.); }`,
      fragmentShader: `varying vec2 vP; uniform vec2 uHalf; uniform float uLeft, uWay, uState, uClose, uBeat, uPop, uGlow, uTile; uniform vec3 uColor, uInk;
// Points to the right: long from its back at 0 to its tip, and so high to each side.
float arrow(vec2 q, float far, float high) { return max(-q.x, dot(vec2(q.x - far, abs(q.y)), normalize(vec2(high, far)))); }
void main() {
  float w = fwidth(vP.x)*.75, k = clamp(1./(fwidth(vP.x)*uTile), ${TILE.least}., ${TILE.most}.)*fwidth(vP.x)*uTile, d = 9., hole = 9.;
  float near = step(.5, uState), comes = step(1.5, uState);
  if (uWay < .5) {
    vec2 at = vec2(abs(vP.x), abs(vP.y)) - uHalf - .052*k - uPop*.09;
    // A border right behind the bar, which hides the middle of it.
    float ring = length(max(at, 0.)) + min(max(at.x, at.y), 0.) - .016*k;
    // Both grow from the ends of the bar. It closes in the middle as you get it, and opens there as you lose it.
    float from = near*mix(uClose*.85, 1. - uClose, comes)*(uHalf.x + .07);
    d = max(ring, from - abs(vP.x));
    if (near > .5) {
      float out1 = abs(vP.x) - uHalf.x - .1 - (vP.x < 0. ? uLeft : 0.), far = .15*k, on = uBeat*.1*k;
      d = min(d, arrow(vec2(comes > .5 ? .17*k + far - on - out1 : out1 - .05*k - on, vP.y), far, .11*k));
    }
  } else if (uWay < 1.5) {
    float wide = .18*k*(1. + uPop*.5), open = near > .5 ? mix(1. - uClose*.65, .35 + uClose*.65, comes) : 1., high = .118*k*(1. + uPop*.5)*open;
    vec2 q = vP - vec2(uHalf.x + .09 + .18*k, 0.);
    float r = (wide*wide + high*high)/(2.*high), a = max(length(q - vec2(0., r - high)), length(q + vec2(0., r - high))) - r;
    d = a; hole = length(q) - .068*k*mix(.5, 1., open);
    if (near > .5) { float x = q.x - .22*k, far = .14*k, on = uBeat*.08*k; d = min(d, arrow(vec2(comes > .5 ? .1*k + far - on - x : x - .03*k - on, q.y), far, .11*k)); }
  } else {
    float high = .15*k*(1. + uPop*.5);
    vec2 q = vec2(-(vP.y + uHalf.y + .07*k), vP.x);
    d = arrow(q, high, .13*k); if (comes > .5) hole = d + .035*k;
  }
  float ink = 1. - smoothstep(-w, w, d - .032*k), fill = (1. - smoothstep(-w, w, d))*smoothstep(-w, w, hole);
  gl_FragColor = vec4(mix(uInk, uColor, fill), ink*uGlow);
  #include <colorspace_fragment>
}`,
    }));
    this.mesh.frustumCulled = false; this.mesh.quaternion.copy(FACING);
    this.mesh.onBeforeRender = renderer => { this.u.uTile.value = renderer.getPixelRatio(); };
  }
  /** wide, high: half of the bar. left: how far the sign of its rank stands out. */
  show(seen: Seen, way: number, half: { wide: number; high: number; left: number }, now: number, still: boolean) {
    // The border is behind all bars, and signs are in front of them, where enemies stand close together.
    this.mesh.renderOrder = way === WAYS.frame ? 4.5 : 5.5;
    const { u } = this, near = seen.state !== 'mine', beat = seen.turns ? BEAT.turns : BEAT.usual, t = still ? 0.5 : (now % beat) / beat;
    u.uHalf.value.set(half.wide, half.high); u.uLeft.value = half.left; u.uWay.value = way; u.uState.value = STATES[seen.state]; u.uClose.value = seen.close;
    // Out quickly and back slowly, so that each beat has a direction.
    u.uBeat.value = 1 - (1 - t) ** 3; u.uGlow.value = near && !still ? 1 - 0.2 * t ** 3 : 1;
    u.uPop.value = still ? 0 : Math.exp(-(now - seen.since) / 110);
    u.uColor.value.copy(seen.acts ? ORANGE : CREAM);
  }
  dispose() { this.mesh.material.dispose(); }
}

const VIEW = new THREE.Vector3(0, 0, -1).applyQuaternion(FACING);
/** From an enemy to you, only while it is about to turn: thin, straight, pale, and made of small dashes that run the way it turns. */
class Line {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly u = { uLong: { value: 1 }, uClose: { value: 0 }, uRuns: { value: 0 }, uColor: color(CREAM), uInk: color(DARK) };
  private readonly along = new THREE.Vector3(); private readonly side = new THREE.Vector3(); private readonly to = new THREE.Vector3();
  constructor() {
    this.mesh = new THREE.Mesh(PLANE, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: 'varying vec2 vP; uniform float uLong; void main() { vP = vec2((position.x + .5)*uLong, position.y*.14); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: `varying vec2 vP; uniform float uLong, uClose, uRuns; uniform vec3 uColor, uInk;
void main() {
  float w = fwidth(vP.y)*.75, at = fract((vP.x - uRuns)/.34)*.34, dash = max(abs(at - .17) - .1, abs(vP.y) - .014), end = uLong*uClose;
  float d = max(dash, vP.x - end);
  d = min(d, length(vec2(vP.x - end + .05, vP.y)) - .045);
  gl_FragColor = vec4(mix(uInk, uColor, 1. - smoothstep(-w, w, d)), (1. - smoothstep(-w, w, d - .016))*.8);
  #include <colorspace_fragment>
}`,
    }));
    this.mesh.renderOrder = 4; this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false;
  }
  show(seen: Seen, from: THREE.Vector3, you: THREE.Vector3, now: number, still: boolean) {
    const { u, along, side, to, mesh } = this, long = from.distanceTo(you);
    along.copy(you).sub(from); side.crossVectors(VIEW, along).normalize().multiplyScalar(0.14); to.copy(from).add(you).multiplyScalar(0.5);
    mesh.matrix.makeBasis(along, side, VIEW).setPosition(to); mesh.matrixWorldNeedsUpdate = true;
    u.uLong.value = long; u.uClose.value = seen.state === 'gaining' ? 0.25 + 0.75 * seen.close : 1 - 0.6 * seen.close;
    u.uRuns.value = still ? 0 : (seen.state === 'gaining' ? 1 : -1) * now / (seen.turns ? 300 : 700) % 0.34;
    u.uColor.value.copy(seen.acts ? ORANGE : CREAM);
  }
  dispose() { this.mesh.material.dispose(); }
}

export class AggroMarks {
  readonly group = new THREE.Group();
  private readonly watch; private readonly fight; private readonly marks = new Map<number, Mark>(); private readonly lines = new Map<number, Line>();
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  constructor(private readonly game: Game) { this.watch = aggroOf(game); this.fight = fightOf(game); }
  /** For the shaders to be ready before the first fight. */
  samples() { return [new Mark().mesh, new Line().mesh]; }
  hear(all: readonly Aggro[]) { this.watch.hear(all); }
  clear() { this.watch.clear(); }
  private keep<T extends { mesh: THREE.Mesh; dispose(): void }>(all: Map<number, T>, id: number, make: () => T) {
    let one = all.get(id);
    if (!one) { all.set(id, one = make()); this.group.add(one.mesh); }
    return one;
  }
  private drop(all: Map<number, { mesh: THREE.Mesh; dispose(): void }>, has: (id: number) => boolean) {
    for (const [id, one] of all) if (!has(id)) { this.group.remove(one.mesh); one.dispose(); all.delete(id); }
  }

  frame(now: number) {
    const { fight, watch, game } = this, { boss, imps } = fight, { way } = aggroLook, on = way !== 'before', { seen } = watch;
    watch.frame(now, boss && !boss.resting ? BOSS_IDS[boss.name] : null);
    this.drop(this.marks, id => on && seen.has(id)); this.drop(this.lines, id => way === 'line' && !!seen.get(id) && seen.get(id)!.state !== 'mine');
    if (!on) return;
    for (const imp of imps.values()) imp.fought = watch.knows(imp.id);
    for (const [id, s] of seen) {
      const big = id <= 0, imp = big ? undefined : imps.get(id), at = big ? boss : imp;
      if (!at) continue;
      if (imp) {
        const mark = this.keep(this.marks, id, () => new Mark());
        const rank = rankWays.tier === 'body' ? imp.rank : 0, wide = wideFor(fullHealth(kindOf(imp), imp, !!imp.gear), rank), larger = rankWays.tier === 'body' ? largerOf(imp) : 1, high = frameOver(rank);
        mark.mesh.visible = !!imp.barred; mark.mesh.position.set(imp.x, barHeight(imp), imp.z); mark.mesh.scale.setScalar(larger);
        // The quad has the size of what is on it, so the shader makes it as wide as it needs to be.
        mark.show(s, WAYS[way], { wide: wide / 2 + high - 0.06 + 0.02, high, left: rank ? 2 * (-wide / 2 - besideBar(wide, rank)) : 0 }, now, this.calm.matches);
      }
      if (way !== 'line' || s.state === 'mine') continue;
      const me = game.position;
      this.keep(this.lines, id, () => new Line()).show(s, new THREE.Vector3(at.x, big ? 1.4 : 0.5, at.z), new THREE.Vector3(me.x, 0.5, me.z), now, this.calm.matches);
    }
  }
}
