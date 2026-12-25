// Draws the fight: imps, fists, hits, and the strip of ground an imp is about to jump across.
import * as THREE from 'three';
import { IMP } from '../../../rules/features/imps';
import { WEAPONS } from '../../../rules/features/combat';
import { fightOf, type SeenImp } from '../../fight';
import type { Arm, Game } from '../../game';
import { ITEM_SHAPES } from '../items';
import { COLORS, INK } from '../palette';
import { Batch, PERSON } from '../ink';
import { ImpFigure } from './imp';
import type { FeatureView, Scene } from './scene';

const HEART = COLORS.corals[2], CREAM = COLORS.golds[3], GOLD = COLORS.golds[1];
/** Towards the camera, for marks that float above things. Copied from the camera at each picture. */
const FACING = new THREE.Quaternion();
const clamp = (v: number) => Math.max(0, Math.min(1, v)), out3 = (t: number) => 1 - (1 - t) ** 3;
/** Marks on top of everything, such as an imp's health. */
const mark = (color: number, order: number) => new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, side: THREE.DoubleSide, name: `mark ${order}` });

/** The strip where a pounce will land. It fills up, and is drawn on the ground but never over people. */
class Lane {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  constructor() {
    const long = IMP.leap + 1;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.06, long).rotateX(-Math.PI / 2).translate(0, 0.03, IMP.leap / 2), new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, stencilWrite: true, stencilRef: PERSON, stencilFuncMask: PERSON, stencilFunc: THREE.NotEqualStencilFunc, side: THREE.DoubleSide,
      uniforms: { uFill: { value: 0 }, uShow: { value: 0 }, uLong: { value: IMP.leap } },
      vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      fragmentShader: `varying vec2 vP; uniform float uFill, uShow, uLong;
void main() { float d = length(vec2(vP.x, vP.y - clamp(vP.y, 0., uLong))) - .5, w = fwidth(d);
  float inside = 1. - smoothstep(-w, w, d), edge = inside*smoothstep(-.05 - w, -.05 + w, d), full = step(vP.y, uFill*(uLong + 1.) - .5);
  gl_FragColor = vec4(mix(vec3(.87, .12, .07), vec3(.35, .03, .06), edge), inside*uShow*max(edge*.9, mix(.3, .62, full)));
  #include <colorspace_fragment>
}`,
    }));
    this.mesh.renderOrder = 3; this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  show(imp: SeenImp) {
    const jump = imp.state === 'pounce', wind = imp.state === 'wind', u = this.mesh.material.uniforms;
    this.mesh.visible = wind || jump;
    if (wind) { this.mesh.position.set(imp.x, 0, imp.z); this.mesh.rotation.y = imp.facing; }
    u.uFill!.value = jump ? 1 : imp.t / IMP.wind;
    u.uShow!.value = jump ? 1 - clamp(imp.t / IMP.pounce) : clamp(imp.t / 110);
  }
}

const PIP = new THREE.PlaneGeometry(0.075, 0.1), BANG = [new THREE.PlaneGeometry(0.1, 0.24).translate(0, 0.2, 0), new THREE.PlaneGeometry(0.1, 0.1)];
class Marks {
  readonly group = new THREE.Group();
  private readonly pips: THREE.Mesh[] = [];
  private readonly bang = new THREE.Group();
  private readonly full = mark(HEART, 6); private readonly empty = mark(0x6a4a5e, 6);
  constructor() {
    const wide = IMP.hp * 0.095, back = new THREE.Mesh(new THREE.PlaneGeometry(wide + 0.07, 0.17), mark(INK, 5));
    back.renderOrder = 5; this.group.add(back);
    for (let i = 0; i < IMP.hp; i++) { const pip = new THREE.Mesh(PIP, this.full); pip.position.x = (i + 0.5) * 0.095 - wide / 2; pip.renderOrder = 6; this.pips.push(pip); this.group.add(pip); }
    for (const shape of BANG) for (const line of [true, false]) { const m = new THREE.Mesh(shape, line ? mark(INK, 5) : this.full); m.renderOrder = line ? 5 : 6; if (line) m.scale.set(1.6, shape === BANG[0] ? 1.16 : 1.6, 1); this.bang.add(m); }
    this.bang.position.y = 0.22; this.group.add(this.bang);
  }
  show(imp: SeenImp) {
    const alive = imp.hp > 0 && imp.state !== 'dead' && imp.state !== 'sprout', awake = imp.hp < IMP.hp || imp.state !== 'idle';
    this.group.visible = alive && awake;
    this.group.position.set(imp.x, 1.3, imp.z); this.group.quaternion.copy(FACING);
    this.pips.forEach((pip, i) => { pip.material = i < imp.hp ? this.full : this.empty; });
    this.bang.visible = imp.state === 'wind';
  }
}

class Foe {
  readonly group = new THREE.Group();
  private readonly figure = new ImpFigure(); private readonly lane = new Lane(); private readonly marks = new Marks();
  constructor() { this.group.add(this.lane.mesh, this.figure.group, this.marks.group); }
  frame(imp: SeenImp, now: number, seconds: number) {
    this.figure.pose(imp, now, seconds); this.lane.show(imp); this.marks.show(imp);
  }
  dispose() { this.figure.dispose(); this.lane.mesh.material.dispose(); }
}

/** Fists held up, and thrown one after the other. ready: how far they are up. ms: how long ago the punch began. */
function fists(ready: number, swing: { move: number; ms: number } | null, now: number): [Arm, Arm] {
  const arm = (i: number): Arm => {
    const rest = { up: ready, out: Math.sin(now / 160 + i * 1.6) * 0.03 * ready };
    if (!swing) return rest;
    const { contact, time } = WEAPONS.fists.moves[swing.move]!, last = swing.move === 2;
    // Drawn back, thrown out, held for a moment where it lands, and back up. The third is the biggest.
    const back = clamp(swing.ms / (contact * 0.55)), out = out3(clamp((swing.ms - contact * 0.5) / (contact * 0.5))), home = clamp((swing.ms - contact - 50) / (time - contact - 50));
    const reach = out * (1 - home * home * (3 - 2 * home));
    return i === swing.move % 2 ? { up: 1, out: reach * (last ? 1.35 : 1) - 0.4 * back * (1 - out) } : { up: 1, out: -0.25 * reach };
  };
  return [arm(0), arm(1)];
}

interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; size: number; spin: number; puff: boolean }
const MOST_BITS = 120;
/** Petals and puffs of dust. */
class Bits {
  readonly mesh: THREE.InstancedMesh;
  private list: Bit[] = [];
  private readonly colors: THREE.Color[] = [];
  private readonly spot = new THREE.Object3D();
  constructor() {
    this.mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 1), new THREE.MeshBasicMaterial(), MOST_BITS);
    this.mesh.setColorAt(0, new THREE.Color()); this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.renderOrder = 1;
  }
  throw(count: number, x: number, z: number, dir: number, spread: number, speed: number, colors: readonly number[], puff = false) {
    for (let i = 0; i < count; i++) {
      const a = dir + (Math.random() * 2 - 1) * spread, v = speed * (0.45 + Math.random() * 0.7);
      if (this.list.length >= MOST_BITS) { this.list.shift(); this.colors.shift(); }
      this.list.push({ x, y: puff ? 0.08 : 0.6, z, vx: Math.sin(a) * v, vy: puff ? 0.5 : 1.2 + Math.random() * 2.4, vz: Math.cos(a) * v, age: 0, life: puff ? 0.25 + Math.random() * 0.2 : 0.45 + Math.random() * 0.35, size: puff ? 0.09 + Math.random() * 0.06 : 0.055 + Math.random() * 0.05, spin: 7 + Math.random() * 9, puff });
      this.colors.push(new THREE.Color(colors[Math.floor(Math.random() * colors.length)]));
    }
  }
  frame(seconds: number) {
    for (let i = this.list.length - 1; i >= 0; i--) if ((this.list[i]!.age += seconds) > this.list[i]!.life) { this.list.splice(i, 1); this.colors.splice(i, 1); }
    this.list.forEach((b, i) => {
      if (!b.puff) b.vy -= 9 * seconds;
      const drag = Math.exp(-seconds * (b.puff ? 5 : 2.6)); b.vx *= drag; b.vz *= drag;
      b.x += b.vx * seconds; b.z += b.vz * seconds; b.y = Math.max(0.04, b.y + b.vy * seconds);
      const left = 1 - b.age / b.life, size = b.size * (b.puff ? Math.sin(Math.PI * Math.min(1, 0.25 + 0.75 * (1 - left))) : Math.min(1, left * 2.2));
      this.spot.position.set(b.x, b.y, b.z); this.spot.rotation.set(b.age * b.spin, b.age * b.spin * 0.6, 0); this.spot.scale.set(size, b.puff ? size : size * 0.3, b.puff ? size : size * 1.7);
      this.spot.updateMatrix(); this.mesh.setMatrixAt(i, this.spot.matrix); this.mesh.setColorAt(i, this.colors[i]!);
    });
    this.mesh.count = this.list.length;
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true;
  }
}

/** The comic star where a hit lands. */
function star(): THREE.Group {
  const group = new THREE.Group();
  [[1, GOLD], [0.62, CREAM]].forEach(([size, color], i) => {
    const s = new THREE.Shape();
    for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2, r = size! * (k % 2 ? 0.42 : 0.8 + (k * 7 % 5) * 0.08); s[k ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r); }
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), mark(color!, 7 + i)); m.renderOrder = 7 + i; group.add(m);
  });
  group.visible = false;
  return group;
}

const FLUFF = [0xe27fa6, 0xeda0bd, 0xc94f86, 0x8b78d8], DUST = [0xe6d9ba], WARM = [0xf0634a, 0xff9a68, 0xfff3c0], FRESH = [0xa3c763, 0xcfe07c, 0x8fd8c4];

class CombatScene implements Scene {
  readonly group = new THREE.Group();
  private readonly fight;
  private readonly foes = new Map<number, Foe>();
  private readonly bits = new Bits();
  private readonly stars = [star(), star(), star()].map(mesh => ({ mesh, at: -1e9, size: 1 }));
  private nextStar = 0;
  private readonly tufts: { spot: THREE.Object3D; who: number; x: number; z: number; at: number }[] = [];
  private readonly tuft = new Batch(ITEM_SHAPES.thistle_tuft().solid!);
  private readonly held = new Map<number, { lie: number; ready: number }>();

  constructor(private readonly game: Game) {
    this.fight = fightOf(game);
    this.bits.mesh.onBeforeRender = (_renderer, _scene, camera) => { FACING.copy(camera.quaternion); };
    this.group.add(this.tuft.group, this.bits.mesh, ...this.stars.map(s => s.mesh));
  }
  welcome() { this.fight.welcome(); }
  news(news: unknown) { this.fight.receive(news, performance.now()); }

  frame(now: number, elapsedMs: number) {
    const { fight, game } = this, seconds = Math.min(elapsedMs, 100) / 1000;
    fight.frame(now, elapsedMs);
    for (const [id, foe] of this.foes) if (!fight.imps.has(id)) { this.group.remove(foe.group); foe.dispose(); this.foes.delete(id); }
    for (const imp of fight.imps.values()) {
      let foe = this.foes.get(imp.id);
      if (!foe) { this.foes.set(imp.id, foe = new Foe()); this.group.add(foe.group); }
      foe.frame(imp, now, seconds);
    }
    this.people(now, seconds);
    for (const h of fight.happened) this.happen(h, now);
    this.bits.frame(seconds);
    for (const s of this.stars) {
      const q = (now - s.at) / 140;
      s.mesh.visible = q < 1;
      s.mesh.scale.setScalar(s.size * (q < 0.35 ? 0.55 + q * 1.6 : 1.1 - (q - 0.35) * 0.55));
    }
    // A won tuft hops from the imp to whoever won it.
    for (const tuft of [...this.tufts]) {
      const q = (now - tuft.at) / 900, to = game.people.get(tuft.who)?.shown;
      if (q >= 1 || !to) { this.tufts.splice(this.tufts.indexOf(tuft), 1); continue; }
      const e = clamp((q - 0.35) / 0.65) ** 2;
      tuft.spot.position.set(tuft.x + (to.x - tuft.x) * e, 0.3 + Math.sin(Math.min(1, q * 1.4) * Math.PI) * 0.9 + e * 0.4, tuft.z + (to.z - tuft.z) * e);
      tuft.spot.rotation.y = q * 9; tuft.spot.scale.setScalar(1.7 * (1 - e * 0.6)); tuft.spot.updateMatrix();
    }
    this.tuft.place(this.tufts.map(t => t.spot.matrix));
  }

  private people(now: number, seconds: number) {
    const { fight, game } = this;
    for (const id of this.held.keys()) if (!game.people.has(id)) this.held.delete(id);
    for (const person of game.people.values()) {
      const swing = fight.swings.get(person.id), down = fight.down.has(person.id), ms = swing ? now - swing.at : 0;
      const busy = swing && ms < WEAPONS.fists.moves[swing.move]!.time;
      const held = this.held.get(person.id) ?? { lie: 0, ready: 0 }, fighting = busy || (!down && fight.nearest(person.shown.x, person.shown.z, 5, true) !== null);
      this.held.set(person.id, held);
      held.lie += ((down ? 1 : 0) - held.lie) * Math.min(1, seconds * 14); held.ready += ((fighting ? 1 : 0) - held.ready) * Math.min(1, seconds * 10);
      // You go on facing the way you punched for a moment, unless you walk.
      const turn = swing && (busy || !person.walking) ? swing.dir : undefined;
      person.pose = turn === undefined && held.lie < 0.01 && held.ready < 0.01 ? null : {
        ...(turn !== undefined && { turn }), lie: held.lie, lean: busy ? 0.22 * Math.sin(clamp(ms / 200) * Math.PI) : 0,
        arms: fists(held.ready, busy ? { move: swing.move, ms } : null, now),
      };
    }
  }

  private happen(h: (typeof this.fight.happened)[number], now: number) {
    const { bits } = this;
    switch (h.t) {
      case 'hit': {
        const s = this.stars[this.nextStar++ % this.stars.length]!;
        s.at = now; s.size = 0.42; s.mesh.position.set(h.x - Math.sin(h.dir) * 0.25, 0.62, h.z - Math.cos(h.dir) * 0.25); s.mesh.quaternion.copy(FACING); s.mesh.rotateZ(Math.random() * 6);
        bits.throw(8, h.x, h.z, h.dir, 0.75, 4.2, FLUFF); bits.throw(3, h.x, h.z, h.dir, 0.7, 1.6, DUST, true);
        break;
      }
      case 'beaten': bits.throw(26, h.x + Math.sin(h.dir) * 0.6, h.z + Math.cos(h.dir) * 0.6, 0, Math.PI, 3.6, [...FLUFF, CREAM]); bits.throw(8, h.x, h.z, 0, Math.PI, 2, DUST, true); break;
      case 'pounce': bits.throw(4, h.x, h.z, 0, Math.PI, 1.6, DUST, true); break;
      case 'tired': case 'sprout': bits.throw(6, h.x, h.z, 0, Math.PI, 1.9, DUST, true); break;
      case 'bit': case 'fell': case 'woke': {
        const at = this.game.people.get(h.who)?.shown;
        if (at) bits.throw(h.t === 'woke' ? 12 : 7, at.x, at.z, h.t === 'woke' ? 0 : h.dir, h.t === 'woke' ? Math.PI : 0.9, h.t === 'woke' ? 2.4 : 3.6, h.t === 'woke' ? FRESH : WARM);
        break;
      }
      case 'tuft': {
        this.tufts.push({ spot: new THREE.Object3D(), who: h.who, x: h.x, z: h.z, at: now });
        break;
      }
      case 'swing': case 'wind': break;
    }
  }
}

export const combat = { live: game => new CombatScene(game) } satisfies FeatureView;
