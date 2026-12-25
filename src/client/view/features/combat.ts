// Draws the fight: imps, fists, hits, and the strip of ground an imp is about to jump across.
import * as THREE from 'three';
import { IMP, wrap } from '../../../rules/features/imps';
import { WEAPONS, type WeaponName } from '../../../rules/features/combat';
import { fightOf, type SeenImp } from '../../fight';
import type { Game } from '../../game';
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
/** One mark on an imp's health bar is what a fist takes away. */
const EACH = WEAPONS.fists.moves[0].damage, PIPS = Math.ceil(IMP.hp / EACH);
class Marks {
  readonly group = new THREE.Group();
  private readonly pips: THREE.Mesh[] = [];
  private readonly bang = new THREE.Group();
  private readonly full = mark(HEART, 6); private readonly empty = mark(0x6a4a5e, 6); private readonly lost = mark(CREAM, 6);
  constructor() {
    const wide = PIPS * 0.095, back = new THREE.Mesh(new THREE.PlaneGeometry(wide + 0.07, 0.17), mark(INK, 5));
    back.renderOrder = 5; this.group.add(back);
    for (let i = 0; i < PIPS; i++) { const pip = new THREE.Mesh(PIP, this.full); pip.position.x = (i + 0.5) * 0.095 - wide / 2; pip.renderOrder = 6; this.pips.push(pip); this.group.add(pip); }
    for (const shape of BANG) for (const line of [true, false]) { const m = new THREE.Mesh(shape, line ? mark(INK, 5) : this.full); m.renderOrder = line ? 5 : 6; if (line) m.scale.set(1.6, shape === BANG[0] ? 1.16 : 1.6, 1); this.bang.add(m); }
    this.bang.position.y = 0.22; this.group.add(this.bang);
  }
  show(imp: SeenImp, now: number) {
    const alive = imp.hp > 0 && imp.state !== 'dead' && imp.state !== 'sprout', awake = imp.hp < IMP.hp || imp.state !== 'idle';
    this.group.visible = alive && awake;
    this.group.position.set(imp.x, 1.3, imp.z); this.group.quaternion.copy(FACING);
    // A lost mark lights up before it goes dark, and the whole bar jumps.
    const since = now - imp.hitAt, lit = since < 170;
    this.group.scale.setScalar(1 + 0.4 * Math.exp(-since / 70));
    this.pips.forEach((pip, i) => { pip.material = i * EACH < imp.hp ? this.full : lit && (i - 1) * EACH < imp.hp ? this.lost : this.empty; });
    this.bang.visible = imp.state === 'wind';
  }
}

class Foe {
  readonly group = new THREE.Group();
  private readonly figure = new ImpFigure(); private readonly lane = new Lane(); private readonly marks = new Marks();
  constructor() { this.group.add(this.lane.mesh, this.figure.group, this.marks.group); }
  frame(imp: SeenImp, now: number, seconds: number) {
    this.figure.pose(imp, now, seconds); this.lane.show(imp); this.marks.show(imp, now);
  }
  dispose() { this.figure.dispose(); this.lane.mesh.material.dispose(); }
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t, smooth = (t: number) => t * t * (3 - 2 * t);
/** A body in a fight, in the terms of Pose: how it stands, and each arm's up and out. */
type Stance = [twist: number, lean: number, drop: number, stride: number, upL: number, outL: number, upR: number, outR: number];
const RELAXED: Stance = [0, 0, 0, 0, 0, 0, 0, 0];
/** Fists up, one foot forward, ready to go. */
const GUARD: Stance = [-0.18, 0.05, 0.8, 0.35, 1, 0.12, 1, -0.05];
/** For each punch: drawn back, landing, and the end of the follow-through. The third puts the whole body into it. */
const PUNCHES: readonly (readonly [Stance, Stance, Stance])[] = [
  [[-0.5, -0.04, 1.2, 0.2, 1, -0.45, 1, 0.1], [0.62, 0.2, 1.8, 1, 1, 1.15, 1, -0.4], [0.75, 0.22, 1.8, 1, 1, 1.05, 1, -0.45]],
  [[0.8, -0.02, 1.2, 0.5, 1, 0.1, 1, -0.5], [-0.66, 0.22, 1.8, -1, 1, -0.4, 1, 1.2], [-0.8, 0.24, 1.8, -1, 1, -0.45, 1, 1.1]],
  [[-1, -0.16, 2.6, -0.3, 1, -0.75, 1, 0.3], [0.85, 0.36, 2.8, 1.3, 1, 1.5, 1, -0.5], [1.05, 0.4, 2.6, 1.3, 1, 1.35, 1, -0.55]],
];
/** Where the body is `ms` into a punch that began from the stance `from`. It flows from one punch into the next without going back to rest. */
function punching(weapon: WeaponName, move: number, ms: number, from: Stance): Stance {
  const { contact, time } = WEAPONS[weapon].moves[move]!, [back, land, end] = PUNCHES[move]!, wind = contact * 0.45, follow = contact * 1.9;
  const [a, b, t] = ms < wind ? [from, back, out3(ms / wind)] as const
    : ms < contact ? [back, land, smooth((ms - wind) / (contact - wind))] as const
    : ms < follow ? [land, end, out3((ms - contact) / (follow - contact))] as const
    : [end, GUARD, smooth(clamp((ms - follow) / (time - follow)))] as const;
  return a.map((v, i) => mix(v, b[i]!, t)) as Stance;
}

/** The streak a fist leaves in the air, thin at the shoulder and wide at the knuckles. */
class Streak {
  readonly mesh: THREE.Mesh;
  private at = -1e9; private far = 1;
  constructor() {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.quadraticCurveTo(-0.13, 0.55, -0.2, 0.86); s.quadraticCurveTo(0, 1.2, 0.2, 0.86); s.quadraticCurveTo(0.13, 0.55, 0, 0);
    this.mesh = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: CREAM, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
    this.mesh.visible = false; this.mesh.renderOrder = 2;
  }
  show(x: number, z: number, dir: number, move: number, now: number) {
    const side = move % 2 ? 1 : -1;
    this.at = now; this.far = move === 2 ? 1.2 : 1;
    this.mesh.position.set(x + Math.cos(dir) * side * 0.13, 0.56, z - Math.sin(dir) * side * 0.13); this.mesh.rotation.y = dir;
  }
  frame(now: number) {
    const q = (now - this.at) / 150;
    this.mesh.visible = q >= 0 && q < 1;
    this.mesh.scale.set(this.far * (1 - q * q), 1, this.far);
    (this.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - q * q);
  }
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

/** What the drawing remembers of one person. from: the stance their punch began in. */
interface Held { lie: number; ready: number; turn: number | null; stance: Stance; from: Stance; swing: object | null; streak: Streak; thrown: boolean }

class CombatScene implements Scene {
  readonly group = new THREE.Group();
  private readonly fight;
  private readonly foes = new Map<number, Foe>();
  private readonly bits = new Bits();
  private readonly stars = [star(), star(), star()].map(mesh => ({ mesh, at: -1e9, size: 1 }));
  private nextStar = 0;
  private readonly tufts: { spot: THREE.Object3D; who: number; x: number; z: number; at: number }[] = [];
  private readonly tuft = new Batch(ITEM_SHAPES.thistle_tuft().solid!);
  private readonly held = new Map<number, Held>();
  /** Moves the picture for a moment when you hit or are hit. */
  readonly nudge = { x: 0, z: 0 };
  private kick = { x: 0, z: 0, at: -1e9 };
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');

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
    const since = now - this.kick.at, push = since < 260 ? Math.exp(-since / 60) * Math.cos(since / 24) : 0;
    this.nudge.x = this.kick.x * push; this.nudge.z = this.kick.z * push;
    this.bits.frame(seconds);
    for (const s of this.stars) {
      const q = (now - s.at) / 180;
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
    for (const [id, held] of this.held) if (!game.people.has(id)) { this.group.remove(held.streak.mesh); this.held.delete(id); }
    for (const person of game.people.values()) {
      const { shown } = person, swing = fight.swings.get(person.id), down = fight.down.has(person.id), busy = !down && swing !== undefined && fight.busy(person.id, now);
      let held = this.held.get(person.id);
      if (!held) {
        this.held.set(person.id, held = { lie: 0, ready: 0, turn: null, stance: RELAXED, from: RELAXED, swing: null, streak: new Streak(), thrown: true });
        this.group.add(held.streak.mesh);
      }
      const ease = (rate: number) => 1 - Math.exp(-seconds * rate);
      const fighting = busy || (!down && ((swing && now - swing.at < 700) || fight.nearest(shown.x, shown.z, 5, true) !== null));
      held.lie += ((down ? 1 : 0) - held.lie) * ease(14); held.ready += ((fighting ? 1 : 0) - held.ready) * ease(9);
      if (swing && swing !== held.swing) { held.swing = swing; held.from = held.stance; held.thrown = false; }
      if (busy) {
        const ms = now - swing.at, { contact } = WEAPONS[swing.weapon].moves[swing.move]!;
        held.stance = punching(swing.weapon, swing.move, ms, held.from);
        if (!held.thrown && ms >= contact * 0.6) { held.thrown = true; held.streak.show(shown.x + Math.sin(swing.dir) * 0.1, shown.z + Math.cos(swing.dir) * 0.1, swing.dir, swing.move, now); }
      } else {
        const bob = Math.sin(now / 170) * held.ready, rest = GUARD.map((v, i) => v * held.ready + (i === 2 ? bob * 0.35 : i === 5 || i === 7 ? bob * 0.04 : 0));
        held.stance = held.stance.map((v, i) => mix(v, rest[i]!, ease(18))) as Stance;
      }
      held.streak.frame(now);
      // Turns quickly into a punch, and gently back to the way you walk.
      const look = down ? undefined : fight.looks.get(person.id), to = look ?? shown.facing;
      held.turn ??= look === undefined ? null : shown.facing;
      if (held.turn !== null) {
        held.turn += wrap(to - held.turn) * ease(look === undefined ? 16 : 55);
        if (look === undefined && Math.abs(wrap(to - held.turn)) < 0.04) held.turn = null;
      }
      const [twist, lean, drop, stride, upL, outL, upR, outR] = held.stance;
      person.pose = held.turn === null && held.lie < 0.01 && held.ready < 0.01 ? null : {
        ...(held.turn !== null && { turn: held.turn }), lie: held.lie, twist, lean, drop, stride, arms: [{ up: upL, out: outL }, { up: upR, out: outR }],
      };
    }
  }

  private jolt(dir: number, tiles: number, now: number) {
    if (!this.calm.matches) this.kick = { x: Math.sin(dir) * tiles, z: Math.cos(dir) * tiles, at: now };
  }

  private happen(h: (typeof this.fight.happened)[number], now: number) {
    const { bits } = this;
    switch (h.t) {
      case 'hit': {
        if (h.by === this.game.you) this.jolt(h.dir, 0.11, now);
        const s = this.stars[this.nextStar++ % this.stars.length]!;
        s.at = now; s.size = 0.54; s.mesh.position.set(h.x - Math.sin(h.dir) * 0.4, 0.62, h.z - Math.cos(h.dir) * 0.4); s.mesh.quaternion.copy(FACING); s.mesh.rotateZ(Math.random() * 6);
        bits.throw(13, h.x, h.z, h.dir, 0.85, 4.8, FLUFF); bits.throw(4, h.x, h.z, h.dir, 0.7, 1.6, DUST, true);
        break;
      }
      case 'beaten': if (h.by === this.game.you) this.jolt(h.dir, 0.15, now); bits.throw(26, h.x + Math.sin(h.dir) * 0.6, h.z + Math.cos(h.dir) * 0.6, 0, Math.PI, 3.6, [...FLUFF, CREAM]); bits.throw(8, h.x, h.z, 0, Math.PI, 2, DUST, true); break;
      case 'pounce': bits.throw(4, h.x, h.z, 0, Math.PI, 1.6, DUST, true); break;
      case 'tired': case 'sprout': bits.throw(6, h.x, h.z, 0, Math.PI, 1.9, DUST, true); break;
      case 'bit': case 'fell': case 'woke': {
        const at = this.game.people.get(h.who)?.shown;
        if (h.t !== 'woke' && h.who === this.game.you) this.jolt(h.dir, 0.18, now);
        if (at) bits.throw(h.t === 'woke' ? 12 : 7, at.x, at.z, h.t === 'woke' ? 0 : h.dir, h.t === 'woke' ? Math.PI : 0.9, h.t === 'woke' ? 2.4 : 3.6, h.t === 'woke' ? FRESH : WARM);
        break;
      }
      case 'tuft': {
        this.tufts.push({ spot: new THREE.Object3D(), who: h.who, x: h.x, z: h.z, at: now });
        break;
      }
      case 'dash': {
        const at = this.game.people.get(h.who)?.shown;
        if (at) bits.throw(7, at.x, at.z, 0, Math.PI, 2, DUST, true);
        break;
      }
      case 'swing': case 'wind': break;
    }
  }
}

export const combat = { live: game => new CombatScene(game) } satisfies FeatureView;
