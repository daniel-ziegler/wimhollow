// Draws a dash: the body thrown forward, and a streak of air behind it.
import * as THREE from 'three';
import { DASH, STEP_MS } from '../../../rules/config';
import type { Game } from '../../game';
import { fightOf } from '../../fight';
import { gaits } from '../moves/gait';
import { COLORS } from '../palette';
import type { FeatureView, Scene } from './scene';

export const LASTS = DASH.steps.length * STEP_MS;
const FADE = 130, LONGEST = 1.7;
/** Others are drawn a moment behind the news. */
export const LATER = 2.5 * STEP_MS;

/** One tile long, from a thin tail to a round front at 0,0, lying flat. */
function ribbon(wide: number, color: number, order: number) {
  const s = new THREE.Shape();
  s.moveTo(0, -1); s.quadraticCurveTo(wide * 0.9, -0.45, wide, -0.12); s.quadraticCurveTo(wide * 0.7, 0, 0, 0.02); s.quadraticCurveTo(-wide * 0.7, 0, -wide, -0.12); s.quadraticCurveTo(-wide * 0.9, -0.45, 0, -1);
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false }));
  mesh.renderOrder = order;
  return mesh;
}

interface Run { at: number; from: { x: number; z: number } | null; streak: THREE.Group }

class DashScene implements Scene {
  readonly group = new THREE.Group();
  private readonly runs = new Map<number, Run>();
  constructor(private readonly game: Game) {}

  private begin(who: number, at: number) {
    let run = this.runs.get(who);
    if (!run) {
      const streak = new THREE.Group();
      streak.add(ribbon(0.3, COLORS.teals[2], 1), ribbon(0.17, COLORS.golds[3], 2));
      this.group.add(streak);
      this.runs.set(who, run = { at, from: null, streak });
    }
    run.at = at; run.from = null;
  }

  frame(now: number) {
    const { you, people } = this.game;
    for (const h of fightOf(this.game).happened) if (h.t === 'dash') this.begin(h.who, h.who === you ? now : now + LATER);
    for (const [id, run] of this.runs) {
      const person = people.get(id), ms = now - run.at, over = Math.max(0, ms - LASTS) / FADE;
      if (!person || over >= 1) { this.group.remove(run.streak); for (const mesh of run.streak.children as THREE.Mesh<THREE.ShapeGeometry, THREE.Material>[]) { mesh.geometry.dispose(); mesh.material.dispose(); } this.runs.delete(id); continue; }
      run.streak.visible = ms >= 0;
      if (ms < 0) continue;
      const { x, z } = person.shown;
      if (!run.from) { run.from = { x, z }; gaits.get(id)?.dash(); }
      const dx = x - run.from.x, dz = z - run.from.z, far = Math.min(LONGEST, Math.hypot(dx, dz)) * (1 - over);
      run.streak.visible = far > 0.1;
      run.streak.position.set(x, 0.5, z); run.streak.rotation.y = Math.atan2(dx, dz); run.streak.scale.set(1 - over * 0.6, 1, far);
      if (gaits.has(id)) continue;
      const k = Math.min(1, ms / 40) * (1 - over), was = person.pose;
      person.pose = {
        ...was, turn: person.shown.facing, lean: (was?.lean ?? 0) * (1 - k) + 0.55 * k, twist: (was?.twist ?? 0) * (1 - k) - 0.2 * k, drop: (was?.drop ?? 0) * (1 - k) + 2.6 * k,
        arms: [{ up: k, out: -1.35 * k }, { up: k, out: -1.35 * k }],
      };
    }
  }
}

export const dash = { live: game => new DashScene(game) } satisfies FeatureView;
