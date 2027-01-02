// Draws a dash: the body thrown forward, and a streak of air behind it.
import * as THREE from 'three';
import { DASH, RUN, STEP_MS } from '../../../rules/config';
import type { Game } from '../../game';
import { beganAt, fightOf } from '../../fight';
import { shareOf } from '../../others';
import { gaits, walkAll } from '../moves/gait';
import { Ether, GUST_LASTS } from '../ether';
import { COLORS } from '../palette';
import { tuned } from '../../tune';
import { FACING } from './combat';
import type { FeatureView, Scene } from './scene';

export const LASTS = DASH.steps.length * STEP_MS;
const LOOKS = tuned('leather_boots', 'Dash', { wide: 1, fade: 200, lean: 0.55, drop: 2.6, arms: 1.35 }, { wide: ['Width of the streak', 0, 4], fade: ['Time to fade, ms', 30, 800], lean: ['Leans forward', 0, 1.5], drop: ['Goes down', 0, 8], arms: ['Arms back', 0, 2.5] });
/** Others are drawn a moment behind the news. */
export const LATER = 2.5 * STEP_MS;

/** One tile long, from a thin tail to a round front at 0,0, lying flat. */
export function ribbon(wide: number, color: number, order: number) {
  const s = new THREE.Shape();
  s.moveTo(0, -1); s.quadraticCurveTo(wide * 0.9, -0.45, wide, -0.12); s.quadraticCurveTo(wide * 0.7, 0, 0, 0.02); s.quadraticCurveTo(-wide * 0.7, 0, -wide, -0.12); s.quadraticCurveTo(-wide * 0.9, -0.45, 0, -1);
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false }));
  mesh.renderOrder = order;
  return mesh;
}

/** In seconds: how long the air behind a dash takes to come apart. */
const AGES = 0.34;
/** In tiles: its strip ends so far in front of them, because it fades toward its end (view/ether.ts) and is to be bright right behind their back. */
const AHEAD = 0.8;

/** A run in place of a dash. opens: how long the longer, brighter streak of its start shows. seen, gold: how strongly its two colors show from then on. behind: how far the air trails, in milliseconds of the way there. */
const SPRINT = { lasts: RUN.steps * STEP_MS, opens: 260, behind: 230, fades: 220, longest: 1.35, seen: 0.75, gold: 0.6 } as const;
interface Sprint { at: number; tail: { x: number; z: number } | null; air: ReturnType<typeof ribbon>; gold: ReturnType<typeof ribbon> }

const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`, AIR = { glow: hex(COLORS.teals[2]), core: hex(COLORS.golds[3]) };
interface Run { /** The blade of a Flit (flit.ts) is there in place of the streak. */ flit: boolean; at: number; from: THREE.Vector3 | null; /** The air that it tears open, from where it began to the person, and which pattern that has. */ air: Ether; seed: number }

class DashScene implements Scene {
  readonly group = new THREE.Group();
  private readonly runs = new Map<number, Run>();
  private readonly sprints = new Map<number, Sprint>();
  /** Air of dashes that are over, for the next ones. */
  private readonly spare: Ether[] = [];
  private readonly here = new THREE.Vector3();
  private readonly eye = new THREE.Vector3(0, 0, -1).applyQuaternion(FACING);
  constructor(private readonly game: Game) {}

  private sprint(who: number, at: number) {
    let one = this.sprints.get(who);
    if (!one) { this.sprints.set(who, one = { at, tail: null, air: ribbon(0.24, COLORS.teals[2], 1), gold: ribbon(0.17, COLORS.golds[3], 2) }); this.group.add(one.air, one.gold); }
    one.at = at;
  }
  /** The air behind whoever runs. Strong as they set off and quieter from then on, and gone as they stand still. */
  private sprinting(now: number, elapsedMs: number) {
    for (const [id, one] of this.sprints) {
      const person = this.game.people.get(id), ms = now - one.at, gait = gaits.get(id), over = Math.max(0, ms - SPRINT.lasts) / SPRINT.fades;
      if (gait) gait.runs = ms >= 0 && ms < SPRINT.lasts && person !== undefined;
      if (!person || over >= 1) { for (const mesh of [one.air, one.gold]) { this.group.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); } this.sprints.delete(id); continue; }
      const { x, z } = person.shown, tail = one.tail ??= { x, z }, soon = 1 - Math.exp(-Math.min(100, elapsedMs) / SPRINT.behind);
      tail.x += (x - tail.x) * soon; tail.z += (z - tail.z) * soon;
      const dx = x - tail.x, dz = z - tail.z, far = Math.min(SPRINT.longest, Math.hypot(dx, dz)), start = Math.max(0, 1 - Math.max(0, ms) / SPRINT.opens);
      for (const [mesh, seen, long] of [[one.air, (SPRINT.seen + (1 - SPRINT.seen) * start) * (1 - over), far * (1 + start)], [one.gold, (SPRINT.gold + (1 - SPRINT.gold) * start) * (1 - over), far * (0.85 + start)]] as const) {
        mesh.visible = ms >= 0 && far > 0.1 && seen > 0.02; mesh.material.opacity = seen;
        mesh.position.set(x, 0.5, z); mesh.rotation.y = Math.atan2(dx, dz); mesh.scale.set(1, 1, long);
      }
    }
  }

  private begin(who: number, at: number, flit = false) {
    let run = this.runs.get(who);
    if (!run) {
      const air = this.spare.pop() ?? new Ether('gust', 1);
      this.group.add(air.mesh);
      this.runs.set(who, run = { flit, at, from: null, air, seed: 0 });
    }
    run.seed = Math.random() * 50;
    run.at = at; run.from = null; run.flit = flit;
  }

  frame(now: number, elapsedMs: number) {
    const { you, people } = this.game;
    walkAll(people);
    for (const h of fightOf(this.game).happened) if (h.t === 'dash') this.begin(h.who, h.who === you ? now : now + LATER, h.flit); else if (h.t === 'run') this.sprint(h.who, h.who === you ? now : now + LATER);
    this.sprinting(now, elapsedMs);
    for (const [id, run] of this.runs) {
      const person = people.get(id), ms = now - run.at, over = Math.max(0, ms - LASTS) / LOOKS.fade;
      if (!person || over >= 1) { run.air.mesh.visible = false; this.spare.push(run.air); this.runs.delete(id); continue; }
      run.air.mesh.visible = false;
      if (ms < 0) continue;
      const { x, z } = person.shown;
      // Others are seen a moment late, but their blows at once. One that came out of this dash is already on its way, so they don't dive anymore.
      if (!run.from) { run.from = new THREE.Vector3(x, 0.45, z); const swing = id === you ? null : fightOf(this.game).swings.get(id); if (!swing || beganAt(swing) < run.at - LATER) gaits.get(id)?.dash(); }
      const far = Math.hypot(x - run.from.x, z - run.from.z);
      // Each part of it tears and fades by how long ago they came through there, and after the dash all of it does so quickly.
      if (!run.flit && far > 0.1) run.air.show(run.from, this.here.set(x + (x - run.from.x) / far * AHEAD, 0.45, z + (z - run.from.z) / far * AHEAD), 0.95 * LOOKS.wide, this.eye, { much: (1 - over) * shareOf(id), seed: run.seed, now, on: far, speed: Math.max(0.5, far / Math.min(ms, LASTS) * 1000) * (1 - 0.5 * over) * AGES / GUST_LASTS, ...AIR });
      if (gaits.has(id)) continue;
      const k = Math.min(1, ms / 40) * (1 - over), was = person.pose;
      person.pose = {
        ...was, turn: person.shown.facing, lean: (was?.lean ?? 0) * (1 - k) + LOOKS.lean * k, twist: (was?.twist ?? 0) * (1 - k) - 0.2 * k, drop: (was?.drop ?? 0) * (1 - k) + LOOKS.drop * k,
        arms: [{ up: k, out: -LOOKS.arms * k }, { up: k, out: -LOOKS.arms * k }],
      };
    }
  }
}

export const dash = { live: game => new DashScene(game) } satisfies FeatureView;
