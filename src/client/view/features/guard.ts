// The shield on someone's arm, and who has aggro (aggro-marks.ts). Raising it shows nothing but the shield itself: only a Perfect Block has a ring.
import * as THREE from 'three';
import { TAUNT } from '../../../rules/features/grudges';
import type { GuardNews } from '../../../rules/features/guard';
import { isQuiver, isShield } from '../../../rules/items';
import { GUARD } from '../../../rules/features/shield';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { hex, LOOK } from '../../pack/look';
import { tuned } from '../../tune';
import { AggroMarks } from './aggro-marks';
import { tinted } from '../wind/burst';
import { airOf } from '../wind/wind';
import type { FeatureView, Scene } from './scene';

/** The shield that was picked in the effects playground. */
const PICKED = LOOK.shield, ENERGY = [PICKED.deep, PICKED.middle, PICKED.bright, PICKED.core];
const RINGS = tuned('acorn_shield', 'Ring on the ground', { block: 320, blockStrong: 0.9 }, { block: ['Perfect Block: time, ms', 100, 1200], blockStrong: ['Perfect Block: strength', 0, 1] });
/** How far up the shield stays while its arm makes room for a swing. */
const ASIDE = 0.12;
/** The shield on one person's arm. lift: how far up it is. hit: when it last stopped something. */
interface Held { lift: number; hit: number }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), shields = new Map<number, Held>();
  // A Perfect Block runs out from the shield: a ring of the same torn air as a slam's (view/wind/).
  const air = airOf(game), ring = (x: number, z: number, far: number, lasts: number, strong: number, colors: readonly [string, string]) => { const at = performance.now(); air.ring({ x, z, far, at, ends: at + lasts, from: 0.3 / far, early: 2, strong, tint: tinted([hex(colors[0]), hex(colors[1])]) }); };
  const aggro = new AggroMarks(game); group.add(aggro.group);
  return {
    group, early: true, first: () => aggro.samples(),
    welcome() { aggro.clear(); },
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
    },
  };
}

export const guard = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
