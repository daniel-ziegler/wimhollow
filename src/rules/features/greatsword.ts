// The Wooden Greatsword takes both hands, so the right mouse button belongs to it too: it drives the blade into the ground, and thorns come up in a line ahead.
// Its blows are in WEAPONS in combat.ts.
import type { Adventure, Note } from '../adventure';
import type { ItemId } from '../items';
import { round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { buildOf, type Element, type SlotBuild } from './build';
import { enemiesNear, isDown, special, STRUCK, stun, SWUNG, WEAPONS, wield, type Foe } from './combat';
import type { Feature } from './feature';
import { glowOf } from './glow';
import type { Imp } from './imps';

/** Distances in tiles, times in milliseconds. from: where the line begins, far: where it ends. speed: tiles for each second. stuns: how long the thorns hold a small enemy. */
export const RIFT = { wait: 6000, from: 0.7, far: 5.2, wide: 0.55, speed: 17, stuns: 900 } as const;
/** Thorns come up from here, this way and this far. */
export interface RiftNews { by: number; x: number; z: number; dir: number; far: number; wide: number; element: Element | null }

interface Line { by: Player; x: number; z: number; dir: number; at: number; far: number; wide: number; damage: number; hit: Set<Imp | Foe> }
const lines = new WeakMap<Adventure, Line[]>();
const linesIn = (adventure: Adventure) => lines.get(adventure) ?? lines.set(adventure, []).get(adventure)!;
const might = (adventure: Adventure, player: Player, piece: SlotBuild) => piece.stronger * (piece.twice ? 1.5 : 1) * glowOf(adventure, player);

const rift: Ability = {
  wait: RIFT.wait,
  use(adventure, player, { dir }, piece) {
    return special(adventure, player, dir, () => {
      const { land } = adventure, { x, z } = player, most = RIFT.far * piece.bigger;
      // Trunks and walls stop it.
      let far: number = RIFT.from;
      while (far < most && !land.stopsShot(x + Math.sin(dir) * (far + 0.1), z + Math.cos(dir) * (far + 0.1), 0.1)) far += 0.1;
      const power = might(adventure, player, piece), wide = RIFT.wide * piece.bigger, damage = Math.round(WEAPONS.greatsword.special.damage * power * 10) / 10;
      linesIn(adventure).push({ by: player, x, z, dir, at: RIFT.from, far, wide, damage, hit: new Set() });
      adventure.news('greatsword', { by: player.id, x: round(x), z: round(z), dir: round(dir), far: round(far), wide: round(wide), element: piece.element } satisfies RiftNews as unknown as Note);
      for (const heard of SWUNG) heard(adventure, { player, damage, dir, move: WEAPONS.greatsword.moves.length - 1 });
    });
  },
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { greatsword: rift });

export const greatsword: Feature = {
  gear: true,
  left(adventure, player) { lines.set(adventure, linesIn(adventure).filter(l => l.by !== player)); },
  step(adventure) {
    const all = linesIn(adventure);
    for (const line of [...all]) {
      const { by, x, z, dir, wide, damage, hit } = line, to = Math.min(line.far, line.at + RIFT.speed / 20);
      if (!isDown(adventure, by) && buildOf(adventure, by).slots.weapon?.item === 'greatsword' && line.at < line.far) for (const who of enemiesNear(adventure, { x, z }, line.far + 1)) {
        const dx = who.x - x, dz = who.z - z, on = dx * Math.sin(dir) + dz * Math.cos(dir), body = 'radius' in who ? who.radius : 0.3;
        if (hit.has(who) || on < 0 || on - body > to || on + body < 0 || Math.abs(dx * Math.cos(dir) - dz * Math.sin(dir)) > wide + body) continue;
        const first = !hit.size;
        hit.add(who);
        stun(adventure, who, RIFT.stuns * (buildOf(adventure, by).slots.weapon?.efficacy ?? 1));
        wield(adventure, by, who, dir, { damage, stagger: WEAPONS.greatsword.special.stagger, push: 0, still: true });
        for (const heard of STRUCK) heard(adventure, { player: by, who, damage, dir, move: first ? WEAPONS.greatsword.moves.length - 1 : 0 });
      }
      line.at = to;
      if (to >= line.far) all.splice(all.indexOf(line), 1);
    }
  },
};
