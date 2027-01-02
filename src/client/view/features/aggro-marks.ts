// Which enemies are after you (client/aggro.ts), shown at their health bars: a red glow around the bar and a small symbol at its right end. While that is about to change the glow blinks, and the symbol is there for as long as you still have it.
// Everyone sees only their own, and the bars themselves look the same for everybody. A boss has its health at the top of the screen, and the same there (ui/features/aggro-boss.ts).
import * as THREE from 'three';
import { BOSS_IDS, type Aggro } from '../../../rules/features/grudges';
import { fullHealth, kindOf, largerOf } from '../../../rules/features/kinds';
import { aggroOf, type Seen } from '../../aggro';
import { AGGRO_SIGN } from '../../aggro-sign';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { BARS, BIG_BOSS, countBars, legible, manyBars } from '../../legible';
import { MOST_LIGHT } from '../flames';
import { barHeight } from './bar-height';
import { makeRoom, orderOf, type Bar } from './bar-room';
import { FACING } from './combat';
import { frameOver, wideFor } from './health-bar';
import { besideBar } from './rank-badges';
import { rankWays } from './rank-ways';

/** The glow: its color, how far it reaches in tiles, and how wide its bright edge is. */
const GLOW = { color: 0xff2a1c, far: 0.17, edge: 0.05 };
/** One blink in milliseconds: while it may change, and while the enemy already turns. */
const BLINKS = { usual: 700, turns: 300 };
/** A symbol in tiles, on a screen where a tile is `usual` points wide. On smaller ones it gets larger, up to `most` times, so that it can still be read. */
const SIGN = { size: 0.35, usual: 60, most: 1.4 };

const PLANE = new THREE.PlaneGeometry(1, 1), PIXELS = 128;
let paint: THREE.MeshBasicMaterial | undefined;
function signPaint(): THREE.MeshBasicMaterial {
  if (paint) return paint;
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!, { lines, wide, color, ink } = AGGRO_SIGN; canvas.width = canvas.height = PIXELS;
  // A little room around it, so that nothing is cut off at the edge.
  c.scale(PIXELS / 38, PIXELS / 38); c.translate(3, 3); c.lineCap = c.lineJoin = 'round';
  for (const [stroke, w] of [[ink.color, wide + ink.wide], [color, wide]] as const) { c.strokeStyle = stroke; c.lineWidth = w; for (const line of lines) c.stroke(new Path2D(line)); }
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return paint = new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
}

class Mark {
  readonly group = new THREE.Group();
  private readonly u = { uHalf: { value: new THREE.Vector2(0.5, 0.1) }, uMuch: { value: 0 }, uColor: { value: new THREE.Color(GLOW.color) } };
  private readonly glow = new THREE.Mesh(PLANE, new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, uniforms: this.u,
    vertexShader: `varying vec2 vP; uniform vec2 uHalf; void main() { vP = position.xy*2.*(uHalf + ${GLOW.far.toFixed(2)}); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP, 0., 1.); }`,
    fragmentShader: `varying vec2 vP; uniform vec2 uHalf; uniform float uMuch; uniform vec3 uColor;
void main() {
  vec2 at = abs(vP) - uHalf; float d = length(max(at, 0.)) + min(max(at.x, at.y), 0.), w = fwidth(vP.y), far = clamp(1. - d/${GLOW.far.toFixed(2)}, 0., 1.);
  gl_FragColor = vec4(mix(uColor, vec3(1., .3, .16), far*far), max(far*sqrt(far)*.9, 1. - smoothstep(-w, w, d - ${GLOW.edge.toFixed(3)}))*uMuch);
  #include <colorspace_fragment>
}`,
  }));
  private readonly sign = new THREE.Mesh(PLANE, signPaint());
  private much = 0; private before = 0;
  constructor() {
    this.glow.frustumCulled = this.sign.frustumCulled = false; this.group.quaternion.copy(FACING); this.group.add(this.glow, this.sign);
  }
  /** wide, high: half of the bar. left: how far the sign of its rank stands out. tile: how many points a tile is wide on the screen. */
  show(seen: Seen, half: { wide: number; high: number; left: number }, tile: number, now: number, still: boolean, barred: boolean) {
    const has = seen.state !== 'gaining', near = seen.state !== 'mine', beat = seen.turns ? BLINKS.turns : BLINKS.usual;
    const wave = still ? 0.5 : 0.5 + 0.5 * Math.cos((now - seen.since) / beat * Math.PI * 2), much = (near ? 0.2 + 0.8 * wave : 1) * (manyBars() ? BARS.glow : 1);
    this.much += (much - this.much) * (1 - Math.exp(-Math.min(100, now - this.before) / 50)); this.before = now;
    this.u.uHalf.value.set(half.wide + half.left / 2, half.high); this.glow.position.x = -half.left / 2; this.u.uMuch.value = this.much;
    this.sign.visible = has; this.glow.visible = barred;
    const size = SIGN.size * Math.min(SIGN.most, Math.max(1, SIGN.usual / tile));
    // It pops up once, as the enemy turns to you.
    this.sign.position.x = barred ? half.wide + size * 0.5 : 0; this.sign.scale.setScalar(size * (1 + (still ? 0 : 0.6 * Math.exp(-(now - seen.since) / 110))));
  }
  /** Each glow is right behind its own bar and over those of everyone else, so that it is clear whose it is. */
  layer(front: number) { const order = orderOf(front); this.glow.renderOrder = order.glow; this.sign.renderOrder = order.sign; }
  meshes() { return [this.glow, this.sign]; }
  dispose() { this.glow.material.dispose(); }
}

export class AggroMarks {
  readonly group = new THREE.Group();
  private readonly watch; private readonly fight; private readonly marks = new Map<number, Mark>();
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  /** How many points a tile is wide. The glow of one enemy measures it as it is drawn. */
  private tile = SIGN.usual; private readonly size = new THREE.Vector2();
  constructor(game: Game) { this.watch = aggroOf(game); this.fight = fightOf(game); }
  /** For the shaders to be ready before the first fight. */
  samples() { return new Mark().meshes(); }
  hear(all: readonly Aggro[]) { this.watch.hear(all); }
  clear() { this.watch.clear(); }

  /** Bars that would cover each other make room, also those of enemies that are after somebody else. */
  private room(now: number) {
    const bars: Bar[] = [], body = rankWays.tier === 'body', size = SIGN.size * Math.min(SIGN.most, Math.max(1, SIGN.usual / this.tile)), { seen } = this.watch;
    for (const imp of this.fight.imps.values()) {
      const rank = body ? imp.rank : 0, wide = wideFor(fullHealth(kindOf(imp), imp, !!imp.gear), rank), high = frameOver(rank), scale = body ? largerOf(imp) : 1, s = seen.get(imp.id);
      bars.push({ imp, shows: !!imp.barred && imp.hp > 0, yours: !!s, left: (wide / 2 + high + (rank ? besideBar(0, rank) * -1 : 0)) * scale, right: (wide / 2 + high + (s && s.state !== 'gaining' ? size : 0)) * scale, high: high * scale });
    }
    makeRoom(bars, now - this.before); this.before = now;
  }
  private before = 0;

  frame(now: number) {
    const { fight: { boss, imps }, watch, marks } = this, { seen } = watch;
    watch.frame(now, boss && !boss.resting ? BOSS_IDS[boss.name] : null);
    for (const imp of imps.values()) imp.fought = watch.knows(imp.id);
    for (const [id, one] of marks) if (!seen.has(id) || !imps.has(id)) { this.group.remove(one.group); one.dispose(); marks.delete(id); }
    countBars(); this.room(now);
    const most = legible.big && this.fight.boss && !this.fight.boss.resting ? BIG_BOSS.shine : 1; MOST_LIGHT.value += (most - MOST_LIGHT.value) * 0.06;
    for (const [id, s] of seen) {
      const imp = imps.get(id);
      if (!imp) continue;
      let mark = marks.get(id);
      if (!mark) {
        marks.set(id, mark = new Mark()); this.group.add(mark.group);
        mark.meshes()[0]!.onBeforeRender = (renderer, _, camera) => { this.tile = camera.projectionMatrix.elements[0]! * renderer.getSize(this.size).x / 2; };
      }
      const body = rankWays.tier === 'body', rank = body ? imp.rank : 0, wide = wideFor(fullHealth(kindOf(imp), imp, !!imp.gear), rank), high = frameOver(rank);
      mark.group.visible = !!imp.barred || (manyBars() && imp.hp > 0); mark.group.position.set(imp.x, barHeight(imp), imp.z); mark.group.scale.setScalar(body ? largerOf(imp) : 1);
      mark.layer(imp.front ?? 0); mark.show(s, { wide: wide / 2 + high - 0.04, high, left: rank ? Math.max(0, -wide / 2 - besideBar(wide, rank)) : 0 }, this.tile, now, this.calm.matches, !!imp.barred);
    }
  }
}
