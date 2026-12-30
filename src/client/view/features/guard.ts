// The shield on someone's arm, and who has aggro (aggro-marks.ts), or in its place the red line from before, from an enemy to whoever it turns to. Raising it shows nothing but the shield itself: only a Perfect Block has a ring.
import * as THREE from 'three';
import { BOSS_IDS, TAUNT } from '../../../rules/features/grudges';
import type { GuardNews } from '../../../rules/features/guard';
import { isQuiver, isShield } from '../../../rules/items';
import { GUARD } from '../../../rules/features/shield';
import { aggroLook } from '../../aggro';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { hex, LOOK } from '../../pack/look';
import { Ribbon } from '../../pack/vine';
import { tuned } from '../../tune';
import { AggroMarks } from './aggro-marks';
import { tinted } from '../wind/burst';
import { airOf } from '../wind/wind';
import type { FeatureView, Scene } from './scene';
import { clamp } from '../../../rules/numbers';

/** The line, from its edge in. */
const RED = ['#1d1830', '#e8322b', '#ff8069'];
/** The shield that was picked in the effects playground. */
const PICKED = LOOK.shield, ENERGY = [PICKED.deep, PICKED.middle, PICKED.bright, PICKED.core];
/** From the camera into the world. */
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ')));
const RINGS = tuned('acorn_shield', 'Ring on the ground', { block: 320, blockStrong: 0.9 }, { block: ['Perfect Block: time, ms', 100, 1200], blockStrong: ['Perfect Block: strength', 0, 1] });
/** How far up the shield stays while its arm makes room for a swing. */
const ASIDE = 0.12;
/** The line in milliseconds: one flash, and how long it takes to get there. */
const FLASH = 380, REACHES = 140;
/** The shield on one person's arm. lift: how far up it is. hit: when it last stopped something. */
interface Held { lift: number; hit: number }
interface Drawn { to: number; sure: boolean; since: number; line: Ribbon }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), shields = new Map<number, Held>(), lines = new Map<number, Drawn>();
  // A Perfect Block runs out from the shield: a ring of the same torn air as a slam's (view/wind/).
  const air = airOf(game), ring = (x: number, z: number, far: number, lasts: number, strong: number, colors: readonly [string, string]) => { const at = performance.now(); air.ring({ x, z, far, at, ends: at + lasts, from: 0.3 / far, early: 2, strong, tint: tinted([hex(colors[0]), hex(colors[1])]) }); };
  // Who has aggro. The red line is only there to compare, in ?test=aggro.
  const aggro = new AggroMarks(game); group.add(aggro.group);
  const drop = (foe: number) => { const d = lines.get(foe); if (d) { group.remove(d.line.mesh); d.line.dispose(); lines.delete(foe); } };
  return {
    group, early: true, first: () => aggro.samples(),
    welcome() { aggro.clear(); for (const foe of [...lines.keys()]) drop(foe); },
    news(news) {
      const m = news as GuardNews, now = performance.now();
      if ('block' in m) {
        const at = game.people.get(m.block)?.shown, held = shields.get(m.block);
        if (!at) return;
        const x = at.x - Math.sin(m.dir) * 0.8, z = at.z - Math.cos(m.dir) * 0.8;
        if (held) held.hit = now;
        if (m.clean && m.block === game.you) fight.answerUntil = now + GUARD.answers;
        fight.note({ t: m.clean ? 'block' : 'clink', by: m.block, x, z, dir: m.dir, weapon: 'fists', heavy: false });
        if (!m.clean) return;
        ring(at.x, at.z, GUARD.reach, RINGS.block, RINGS.blockStrong, [ENERGY[3]!, ENERGY[1]!]);
      } else if ('pulls' in m) { if (m.pulls !== game.you) fight.pulls(m.pulls);
      } else if ('taunt' in m) {
        fight.note({ t: 'taunt', who: m.taunt });
        if (m.taunt === game.you) fight.tauntAt = now + TAUNT.wait;
      } else {
        aggro.hear(m.aggro ?? []);
        fight.shields(new Set(m.raised), new Map(m.offhand), now);
        for (const foe of [...lines.keys()]) if (!m.lines.some(([id]) => id === foe)) drop(foe);
        for (const [foe, to, sure] of m.lines) {
          const old = lines.get(foe);
          if (old) { if (old.to !== to || old.sure !== (sure === 1)) { old.to = to; old.sure = sure === 1; old.since = now; } continue; }
          const line = new Ribbon(RED, 24);
          line.mesh.material.depthTest = false; line.mesh.visible = false; group.add(line.mesh);
          lines.set(foe, { to, sure: sure === 1, since: now, line });
        }
      }
    },
    frame(now, elapsed) {
      const k = 1 - Math.exp(-elapsed / 70);
      for (const who of shields.keys()) if (!game.people.has(who) || !fight.shieldOf(who)) shields.delete(who);
      for (const person of game.people.values()) {
        const item = fight.offhandOf(person.id);
        // A quiver hangs on the back and leaves the hand free.
        person.quiver = isQuiver(item) ? item : null;
        person.off = isShield(item) || person.quiver ? null : item;
        if (!isShield(item)) person.shield = null;
        if (!fight.shieldOf(person.id)) continue;
        let s = shields.get(person.id);
        if (!s) shields.set(person.id, s = { lift: 0, hit: -1e9 });
        // In front while it is raised, aside while they swing, and else at their side. people.ts straps it to the arm.
        const up = fight.isUp(person.id), swings = fight.busy(person.id, now);
        s.lift += ((up ? (swings ? ASIDE : 1) : 0) - s.lift) * k;
        // As a weapon it is in the other hand, and combat.ts moves it.
        if (isShield(item)) person.shield = { up: s.lift, hit: Math.max(0, 1 - (now - s.hit) / 260) };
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
