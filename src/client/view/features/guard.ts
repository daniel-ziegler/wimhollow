// What everyone has in their off-hand, and who has aggro (aggro-marks.ts), or in its place the red line from before, from an enemy to whoever it turns to.
import * as THREE from 'three';
import { BOSS_IDS } from '../../../rules/features/grudges';
import type { GuardNews } from '../../../rules/features/guard';
import { isQuiver, isShield } from '../../../rules/items';
import { aggroLook } from '../../aggro';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { Ribbon } from '../../pack/vine';
import { AggroMarks } from './aggro-marks';
import type { FeatureView, Scene } from './scene';
import { clamp } from '../../../rules/numbers';

/** The line, from its edge in. */
const RED = ['#1d1830', '#e8322b', '#ff8069'];
/** From the camera into the world. */
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ')));
/** The line in milliseconds: one flash, and how long it takes to get there. */
const FLASH = 380, REACHES = 140;
interface Drawn { to: number; sure: boolean; since: number; line: Ribbon }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), lines = new Map<number, Drawn>();
  // Who has aggro. The red line is only there to compare, in ?test=aggro.
  const aggro = new AggroMarks(game); group.add(aggro.group);
  const drop = (foe: number) => { const d = lines.get(foe); if (d) { group.remove(d.line.mesh); d.line.dispose(); lines.delete(foe); } };
  return {
    group, early: true, first: () => aggro.samples(),
    welcome() { aggro.clear(); for (const foe of [...lines.keys()]) drop(foe); },
    news(news) {
      const m = news as GuardNews, now = performance.now();
      aggro.hear(m.aggro ?? []);
      fight.offhand = new Map(m.offhand);
      for (const foe of [...lines.keys()]) if (!m.lines.some(([id]) => id === foe)) drop(foe);
      for (const [foe, to, sure] of m.lines) {
        const old = lines.get(foe);
        if (old) { if (old.to !== to || old.sure !== (sure === 1)) { old.to = to; old.sure = sure === 1; old.since = now; } continue; }
        const line = new Ribbon(RED, 24);
        line.mesh.material.depthTest = false; line.mesh.visible = false; group.add(line.mesh);
        lines.set(foe, { to, sure: sure === 1, since: now, line });
      }
    },
    frame(now) {
      for (const person of game.people.values()) {
        const item = fight.offhandOf(person.id);
        // A quiver hangs on the back and leaves the hand free.
        person.quiver = isQuiver(item) ? item : null;
        person.off = isShield(item) || person.quiver ? null : item;
        // As a weapon it is in the other hand, and combat.ts moves it.
        person.shield = isShield(item) ? { up: 0, hit: 0 } : null;
      }
      aggro.frame(now);
      // It flashes toward whoever an enemy may turn to next, stays while it turns, and is gone until the next time.
      for (const [foe, { to, sure, since, line }] of lines) {
        const big = foe <= 0, at = big ? (fight.boss && BOSS_IDS[fight.boss.name] === foe ? fight.boss : null) : fight.imps.get(foe), feet = game.people.get(to)?.shown, age = now - since;
        line.mesh.visible = false;
        if (aggroLook.way !== 'before' || !at || !feet || (!sure && age % FLASH > FLASH * 0.55)) continue;
        const from = new THREE.Vector3(at.x, big ? 2.1 : 0.9, at.z), end = new THREE.Vector3(feet.x, 0.75, feet.z), high = 0.5 + from.distanceTo(end) * 0.16;
        line.show(q => from.clone().lerp(end, q).add(new THREE.Vector3(0, high * 4 * q * (1 - q), 0)), 0, sure ? clamp(age / REACHES) : 1, () => (big ? 0.085 : 0.06), EYE);
      }
    },
  };
}

export const guard = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
