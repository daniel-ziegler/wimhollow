// Draws the dash of the Silver Spear: the light runs from the point over the whole body, which shoots forward flat behind the spear and leaves a streak of light.
import * as THREE from 'three';
import { moveIn, WEAPONS } from '../../../rules/features/combat';
import { LUNGE, rushCharge } from '../../../rules/features/spear';
import type { Game, More } from '../../game';
import { fightOf } from '../../fight';
import { tuned } from '../../tune';
import { DAWNLIGHT } from '../gear/dawnsilver';
import type { FeatureView, Scene } from './scene';
import { onBlade } from '../people';
import { ribbon } from './dash';

const FAR = tuned('edelweiss_spear', 'Dash of the right click', { ...LUNGE }, { one: ['How far with one stab, tiles', 0, 8], two: ['How far with two stabs, tiles', 0, 10], three: ['How far with three stabs, tiles', 0, 12], speed: ['Speed, tiles a second', 8, 66], homes: ['Bends towards an enemy, radians', 0, 1], stops: ['Stops this far from an enemy, tiles', 0.4, 3], gap: ['Between two stabs, ms', 50, 400], second: ['Second stab carries you, tiles', 0, 4], last: ['Last stab carries you, tiles', 0, 4], near: ['Carries you this close to an enemy, tiles', 0.3, 3] }, () => { Object.assign(LUNGE, FAR); });
const LIGHT = tuned('edelweiss_spear', 'Light of the dash', { glow: 0.8, charging: 0.35, flat: 1.15, high: 9, wide: 1, longest: 4, fade: 260, burst: 1.5 }, {
  glow: ['How bright the body is', 0, 1], charging: ['How bright it is while charging', 0, 1], flat: ['How flat the body lies', 0, 1.5], high: ['How high they fly', 0, 20],
  wide: ['Width of the streak', 0, 4], longest: ['Length of the streak, tiles', 0, 10], fade: ['Time to fade, ms', 30, 1000], burst: ['Ring at the start', 0, 4],
});
/** The great point of light that the stabs after the dash throw ahead. */
const POINT = tuned('edelweiss_spear', 'Light of the second and last stab', { long: 1.05, wide: 0.8, last: 1.4, body: 0.6, stays: 60, fade: 200, strong: 0.95 }, {
  long: ['Length', 0, 3], wide: ['Width', 0, 3], last: ['How much bigger the last is', 0.5, 3], body: ['How bright the body is', 0, 1], stays: ['How long you see it, ms', 0, 400], fade: ['Time to fade, ms', 30, 800], strong: ['Strength', 0, 1],
});
const LAST = WEAPONS.edelweiss_spear.moves.length + 2, SHOOTS = 45, RING = 240, STANDS = 110, STILL: More = { side: 0, x: 0, z: 0, give: 0, head: [0, 0, 0], free: { yaw: 0, elev: 0, far: 1, much: 0 }, feet: [[0, 0, 0, 0], [0, 0, 0, 0]] };
const spot = new THREE.Vector3(), mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** ends: when the first stab lands, which ends the dash. from: where they were as it began. */
interface Run { at: number; ends: number; from: { x: number; z: number } | null; streak: THREE.Group; ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> }

/** at: when the stab lands. */
interface Point { who: number; at: number; dir: number; big: number; light: THREE.Group }

class SpearScene implements Scene {
  readonly group = new THREE.Group();
  private readonly runs = new Map<number, Run>();
  private points: Point[] = [];
  constructor(private readonly game: Game) {}

  private begin(who: number, now: number) {
    this.end(who);
    const streak = new THREE.Group(), ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: DAWNLIGHT[1], transparent: true, depthWrite: false }));
    streak.add(ribbon(0.36, DAWNLIGHT[0], 1), ribbon(0.2, DAWNLIGHT[1], 2)); ring.renderOrder = 1; ring.visible = streak.visible = false;
    this.group.add(streak, ring);
    this.runs.set(who, { at: now, ends: now, from: null, streak, ring });
  }
  private end(who: number) {
    const run = this.runs.get(who);
    if (!run) return;
    this.group.remove(run.streak, run.ring);
    for (const mesh of [...run.streak.children, run.ring] as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) { mesh.geometry.dispose(); mesh.material.dispose(); }
    this.runs.delete(who);
  }

  /** From behind the hands to well past the point, wide at the back and sharp at the front. */
  private point(who: number, at: number, dir: number, big: number) {
    const light = new THREE.Group();
    light.add(ribbon(0.62, DAWNLIGHT[0], 3), ribbon(0.36, DAWNLIGHT[1], 4)); light.rotation.y = dir + Math.PI; light.visible = false;
    this.group.add(light); this.points.push({ who, at, dir, big, light });
  }
  private glows(now: number) {
    this.points = this.points.filter(({ who, at, dir, big, light }) => {
      const person = this.game.people.get(who), ms = now - at, over = Math.max(0, ms - POINT.stays) / POINT.fade, paints = light.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[];
      if (!person || over >= 1) { this.group.remove(light); for (const { geometry, material } of paints) { geometry.dispose(); material.dispose(); } return false; }
      // It shoots out in the last moment before the stab lands, and drifts on a little as it goes.
      const out = Math.min(1, Math.max(0, (ms + SHOOTS) / SHOOTS)), on = 0.65 + 0.7 * over * big, { x, z } = person.shown;
      light.visible = out > 0; light.position.set(x + Math.sin(dir) * on, Math.max(0.35, person.pose ? onBlade(person.shown, person.pose, 0.6, spot).y + 0.05 : 0), z + Math.cos(dir) * on); light.scale.set(POINT.wide * big * (1 - 0.75 * over), 1, 2.9 * POINT.long * big * (0.35 + 0.65 * out));
      for (const { material } of paints) material.opacity = POINT.strong * (1 - over);
      if (person.pose) person.pose = { ...person.pose, glow: Math.max(person.pose.glow ?? 0, POINT.body * out * (1 - over)) };
      return true;
    });
  }

  frame(now: number) {
    const { game } = this, fight = fightOf(game);
    for (const h of fight.happened) {
      if (h.t === 'dash') { const run = this.runs.get(h.who); if (run) run.ends = Math.min(run.ends, now); }
      // Only the first stab has a dash.
      if (h.t !== 'swing' || h.weapon !== 'edelweiss_spear') continue;
      const swing = fight.swings.get(h.who);
      if (swing && swing.holds === undefined && swing.move > LAST - 3) this.point(h.who, now + moveIn(swing.weapon, swing.move).contact / swing.quick, swing.dir, swing.move === LAST ? POINT.last : 1);
      if (!swing?.holds) continue;
      this.begin(h.who, now); this.runs.get(h.who)!.ends = now + swing.holds + moveIn(swing.weapon, swing.move).contact / swing.quick;
    }
    for (const [who, since] of fight.charging) {
      const person = game.people.get(who);
      if (person?.pose && person.holds === 'edelweiss_spear') person.pose = { ...person.pose, glow: LIGHT.charging * rushCharge(now - since) ** 2 };
    }
    this.glows(now);
    for (const [who, run] of this.runs) {
      const person = game.people.get(who), over = Math.max(0, now - run.ends) / LIGHT.fade, ms = now - run.at;
      if (!person || over >= 1) { this.end(who); continue; }
      const { x, z, facing } = person.shown, from = run.from ??= { x, z }, dx = x - from.x, dz = z - from.z, gone = Math.hypot(dx, dz), was = person.pose, turn = was?.turn ?? facing;
      const far = Math.min(LIGHT.longest, gone + 0.3) * (1 - over);
      run.streak.visible = gone > 0.15; run.streak.position.set(x, 0.5, z); run.streak.rotation.y = gone > 0.15 ? Math.atan2(dx, dz) : turn; run.streak.scale.set((1 - over * 0.7) * LIGHT.wide, 1, far);
      const q = Math.min(1, ms / RING);
      run.ring.visible = q < 1 && LIGHT.burst > 0; run.ring.position.set(from.x, 0.06, from.z); run.ring.scale.setScalar(LIGHT.burst * (0.25 + 0.75 * (1 - (1 - q) ** 3))); run.ring.material.opacity = 0.9 * (1 - q);
      // The body is flat at once, and stands up again as the first stab lands.
      const up = Math.min(1, ms / 40), k = up * (1 - Math.min(1, Math.max(0, now - run.ends) / STANDS)) ** 2, flat = LIGHT.flat * k, more = was?.more ?? STILL;
      person.pose = { ...was, turn, glow: Math.max(was?.glow ?? 0, LIGHT.glow * up * (1 - over)), lean: mix(was?.lean ?? 0, LIGHT.flat, k), drop: mix(was?.drop ?? 0, 0, k), hop: mix(was?.hop ?? 0, LIGHT.high, k), flies: k,
        ...(was?.blade && { blade: { ...was.blade, glow: Math.max(was.blade.glow ?? 0, 0.9 * k) } }), more: { ...more, z: more.z - 15 * Math.sin(flat), head: [more.head[0], more.head[1] + 0.35 * flat, more.head[2]] } };
    }
  }
}

export const spear = { live: game => new SpearScene(game) } satisfies FeatureView;
