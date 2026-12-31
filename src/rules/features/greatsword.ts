// The Wooden Greatsword takes both hands, so the right mouse button belongs to it too: it digs the blade under everyone in front, and tosses them over the head of whoever holds it. They come down behind them, dizzy, on whoever stands there.
// Its blows are in WEAPONS in combat.ts.
import type { Adventure, Note } from '../adventure';
import type { ItemId } from '../items';
import { round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { type Element, type SlotBuild } from './build';
import { enemiesNear, isDown, special, STRUCK, SWUNG, toss, WEAPONS, wield, type Foe } from './combat';
import type { Feature } from './feature';
import { glowOf } from './glow';
import type { Imp } from './imps';
import { kindOf } from './kinds';
import { endOf } from './kinds/thrown';
import { TWICE } from './way-numbers';

/** Distances in tiles, times in milliseconds. The blade reaches as far and as wide as WEAPONS.greatsword.special says.
 * flies: how long they are in the air. behind: how far behind the person they come down. spread: how much of their distance to each other they keep. part: how much of the blow's damage the fall does, and splash: the same for whoever they land on. near: how close those stand. dizzy: how long they lie there. */
export const TOSS = { wait: 6000, flies: 620, behind: 2.3, spread: 0.75, part: 1.5, splash: 1, near: 1.1, dizzy: 900 };
export type TossNews =
  /** The blade comes up. who: everyone it lifts, each with where they come down, and until when they fly. */
  | { t: 'up'; by: number; x: number; z: number; dir: number; ms: number; ends: number; who: [id: number, x: number, z: number][]; element: Element | null }
  | { t: 'down'; by: number; x: number; z: number; dir: number; element: Element | null };

interface Flight { by: Player; who: Imp; to: { x: number; z: number }; dir: number; at: number; damage: number; splash: number; near: number; element: Element | null }
const flights = new WeakMap<Adventure, Flight[]>();
const flightsIn = (adventure: Adventure) => flights.get(adventure) ?? flights.set(adventure, []).get(adventure)!;
const might = (adventure: Adventure, player: Player, piece: SlotBuild) => piece.stronger * (piece.twice ? 1 + TWICE.part : 1) * glowOf(adventure, player);
const tenth = (n: number) => Math.round(n * 10) / 10;
const tell = (adventure: Adventure, news: TossNews) => adventure.news('greatsword', news as unknown as Note);
const LAST = WEAPONS.greatsword.moves.length - 1;

const scoop: Ability = {
  wait: TOSS.wait,
  use(adventure, player, { dir }, piece) {
    return special(adventure, player, dir, () => {
      const { special: own } = WEAPONS.greatsword, { x, z } = player, { now, land } = adventure, power = might(adventure, player, piece), damage = tenth(own.damage * power), reach = own.reach * piece.bigger, sin = Math.sin(dir), cos = Math.cos(dir);
      const up: TossNews & { t: 'up' } = { t: 'up', by: player.id, x: round(x), z: round(z), dir: round(dir), ms: TOSS.flies, ends: now + TOSS.flies, who: [], element: piece.element };
      let first = true;
      for (const who of enemiesNear(adventure, { x, z }, reach + 1.5)) {
        const dx = who.x - x, dz = who.z - z, gap = Math.hypot(dx, dz), body = 'kind' in who ? kindOf(who).target : who.radius, off = Math.atan2(dx * cos - dz * sin, dx * sin + dz * cos);
        if (gap - body > reach || Math.abs(off) > own.arc && gap > body + 0.2) continue;
        // Straight over the person, and as far apart as they stood. Trees, walls and water stop them.
        const side = Math.max(-1.6, Math.min(1.6, dx * cos - dz * sin)) * TOSS.spread, far = TOSS.behind + 0.35 * Math.max(0, Math.min(1.5, gap - 1)), aim = { x: x - sin * far + cos * side, z: z - cos * far - sin * side }, way = Math.atan2(aim.x - who.x, aim.z - who.z);
        const to = endOf(land, who, way, Math.hypot(aim.x - who.x, aim.z - who.z)), flies = 'kind' in who && toss(adventure, who, to, TOSS.flies, TOSS.dizzy * (piece.efficacy ?? 1));
        if (flies) {
          flightsIn(adventure).push({ by: player, who, to, dir: way, at: up.ends - 40, damage: tenth(damage * TOSS.part), splash: tenth(damage * TOSS.splash), near: TOSS.near * piece.bigger, element: piece.element });
          up.who.push([who.id, round(to.x), round(to.z)]);
        }
        // Whoever is too big or too well dug in takes all of it at once.
        const did = flies ? damage : tenth(damage * (1 + TOSS.part));
        wield(adventure, player, who, dir, { damage: did, stagger: own.stagger, push: 0, still: true });
        for (const heard of STRUCK) heard(adventure, { player, who, damage: did, dir, move: first ? LAST : 0 });
        first = false;
      }
      tell(adventure, up);
      for (const heard of SWUNG) heard(adventure, { player, damage, dir, move: LAST });
    });
  },
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { greatsword: scoop });

/** Some of them come down. Whoever stands near one is hit too, but once, however many fall there. */
function land(adventure: Adventure, down: readonly Flight[]) {
  const met = new Set<Imp | Foe>(down.map(f => f.who));
  for (const { by, who, to, dir, damage, splash, near, element } of down) {
    tell(adventure, { t: 'down', by: by.id, x: round(to.x), z: round(to.z), dir: round(dir), element });
    if (isDown(adventure, by)) continue;
    wield(adventure, by, who, dir, { damage, stagger: 0, push: 0, still: true });
    for (const other of enemiesNear(adventure, to, near + 1.5)) {
      const body = 'kind' in other ? kindOf(other).target : other.radius;
      if (met.has(other) || Math.hypot(other.x - to.x, other.z - to.z) - body > near) continue;
      met.add(other);
      const way = Math.atan2(other.x - to.x, other.z - to.z);
      wield(adventure, by, other, way, { damage: splash, stagger: WEAPONS.greatsword.special.stagger, push: 2.4 });
      for (const heard of STRUCK) heard(adventure, { player: by, who: other, damage: splash, dir: way, move: 0 });
    }
  }
}

export const greatsword: Feature = {
  gear: true,
  left(adventure, player) { flights.set(adventure, flightsIn(adventure).filter(f => f.by !== player)); },
  step(adventure) {
    const all = flightsIn(adventure), down = all.filter(f => adventure.now >= f.at);
    if (!down.length) return;
    flights.set(adventure, all.filter(f => !down.includes(f)));
    for (const by of new Set(down.map(f => f.by))) land(adventure, down.filter(f => f.by === by));
  },
};
