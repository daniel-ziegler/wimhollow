// The right click of the Nightglass Daggers sends out a figure of its owner in the color of the glass. It stands there for a while and copies each of their attacks. Pressed again meanwhile, they are gone and come out where it stands, in two whole turns with both blades out.
// The way there and the dash are in sent.ts. The browser draws the figure and its blows by itself from the swings of its owner (client/view/features/echoes.ts), `late` after them, and the rules hit then too. Its blows only do harm: they set off no patches and put no element on anyone.
import type { Adventure, Note } from '../adventure';
import type { ItemId } from '../items';
import { far as gap, round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { buildOf } from './build';
import { twiceOf } from './way-numbers';
import { enemiesNear, isBehind, moveIn, special, SWUNG, weaponOf, WEAPONS, wield, type Weapon } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { glowOf } from './glow';
import { wrap } from './imps';
import { kindOf } from './kinds';
import { dashTo, fades, isThere, send, sentBy, sentTo, whereIs, type Sending, type Sent, type Spot } from './sent';
import { dealsAs } from './sources';

/** How it gets there and for how long it stays, see sent.ts. */
export const FIGURE: Sending = { near: 1, far: 5.5, fast: 26, stays: 4000, safe: 260 };
/** part: so much of the damage of each blow its copy does. late: so long after yours it lands, in milliseconds. sees: how far beyond the reach of a blow it still turns toward somebody, in tiles. */
export const COPIES = { part: 0.35, late: 90, sees: 1.2 };
/** Where it goes. sees: how far away an enemy may be for it to come out behind them, up to their edge. homes: how far beside the mouse they may be, in radians. behind: how far past their edge it stands. alone: how far it goes with nobody there and no mouse. */
export const STANDS = { sees: 4.5, homes: 0.6, behind: 0.75, alone: 2.5 };
/** From one turn landing to the next, in milliseconds. */
const TURN = 150;
/** Which moves the two turns are, counted on from the combo. */
export const TURNS: readonly number[] = [WEAPONS.nightglass_daggers.moves.length + 1, WEAPONS.nightglass_daggers.moves.length + 2];
/** After how many milliseconds of one turn the next begins. */
export const turnLasts = (move: number, next: number) => Math.max(0, moveIn('nightglass_daggers', move).contact + TURN - moveIn('nightglass_daggers', next).contact);

/** Whom a blow from here is for, of those that somebody sees: the nearest one that it could reach or nearly reach. For both sides. */
export function facesFrom<T extends Spot>(at: Spot, reach: number, all: Iterable<T>, wide: (who: T) => number): T | null {
  let best: T | null = null, near = reach + COPIES.sees;
  for (const who of all) { const off = gap(who, at) - wide(who); if (off < near) { near = off; best = who; } }
  return best;
}

/** Which way a blow from here goes: toward the spot that its owner points at, seen from here, as their own blows do. Without one, as on phones, toward `foe`, and with nobody there the way that its owner strikes. For both sides. */
export const wayFrom = (at: Spot, points: Spot | null | undefined, foe: Spot | null, dir: number): number => {
  const to = points && gap(points, at) > 0.25 ? points : foe;
  return to ? Math.atan2(to.x - at.x, to.z - at.z) : dir;
};

/** It leaves from here, this way and this far. They dash to it, or its time is over. */
export type DaggerNews = { t: 'sends'; by: number; x: number; z: number; dir: number; far: number } | { t: 'dashes' | 'fades'; by: number };
const tell = (adventure: Adventure, news: DaggerNews) => adventure.news('daggers', news as unknown as Note);

interface Copy { at: number; player: Player; sent: Sent; damage: number; dir: number; move: number; points?: Spot | undefined }
/** How strong the right click was as they sent it, which holds for its copies and for the turns of the dash too. surge: how many times as strong a Surge made it. stronger: all of its weapon's strength then. */
const strength = new WeakMap<Sent, { surge: number; stronger: number }>();
/** The last blow of the combo. The right click counts as that once, as with every weapon. */
const LAST = WEAPONS.nightglass_daggers.moves.length - 1;
const waiting = new WeakMap<Adventure, Copy[]>();
const waitingIn = (adventure: Adventure) => waiting.get(adventure) ?? waiting.set(adventure, []).get(adventure)!;
type Enemy = ReturnType<typeof enemiesNear>[number];
const bodyOf = (who: Enemy) => ('kind' in who ? kindOf(who).target : who.radius);

SWUNG.push((adventure, { player, damage, dir, move, rang, points }) => {
  const sent = sentBy(adventure, player);
  if (!rang && damage > 0 && sent?.item === 'nightglass_daggers') waitingIn(adventure).push({ at: adventure.now + COPIES.late, player, sent, damage, dir, move, points });
});
function copies(adventure: Adventure, { player, sent, damage, dir, move, points }: Copy) {
  const weapon: Weapon = WEAPONS.nightglass_daggers, blow = weapon.moves[move], piece = buildOf(adventure, player).slots.weapon;
  if (!blow || !piece || sentBy(adventure, player) !== sent || !isThere(sent, adventure.now)) return;
  const at = whereIs(sent, adventure.now), reach = (blow.reach ?? weapon.reach) * piece.bigger, arc = blow.line ? 0.5 : blow.arc ?? weapon.arc, near = enemiesNear(adventure, at, reach + 3), way = wayFrom(at, points, facesFrom(at, reach, near, bodyOf), dir);
  const met = near.map(who => ({ who, off: gap(who, at) - bodyOf(who) })).filter(({ who, off }) => off <= reach + 0.15 && (off < 0.14 || Math.abs(wrap(Math.atan2(who.x - at.x, who.z - at.z) - way)) <= arc)).sort((a, b) => a.off - b.off).slice(0, weapon.most);
  for (const { who } of met) {
    const back = isBehind(who, at);
    dealsAs('patch', () => { wield(adventure, player, who, way, { damage: round(damage * COPIES.part * (strength.get(sent)?.surge ?? 1) * (back ? blow.back ?? 1 : 1)), stagger: blow.stagger / 2, push: 0, still: true, ...(back && { fromBack: true }) }); });
  }
}

const figure: Ability = {
  wait: 6000,
  use(adventure, player, { dir, at, power }, piece) {
    const to: Spot = at ?? { x: player.x + Math.sin(dir) * STANDS.alone, z: player.z + Math.cos(dir) * STANDS.alone };
    return special(adventure, player, dir, () => {
      const sent = sentTo(adventure.land, 'nightglass_daggers', FIGURE, player, to, adventure.now, dir, piece.bigger);
      send(adventure, player, sent); strength.set(sent, { surge: power, stronger: piece.stronger });
      tell(adventure, { t: 'sends', by: player.id, x: round(sent.from.x), z: round(sent.from.z), dir: round(sent.dir), far: round(sent.far) });
      for (const heard of SWUNG) heard(adventure, { player, damage: round(TURNS.reduce((sum, m) => sum + moveIn('nightglass_daggers', m).damage, 0) * piece.stronger * twiceOf(piece.twice) * glowOf(adventure, player)), dir: sent.dir, move: LAST, rang: true });
    });
  },
  again(adventure, player, { at }, piece) {
    const sent = sentBy(adventure, player), then = sent && strength.get(sent);
    if (then && weaponOf(wornBy(adventure, player)) === 'nightglass_daggers' && dashTo(adventure, player, at, 'nightglass_daggers', TURNS, Math.max(then.surge, then.stronger / piece.stronger), turnLasts)) tell(adventure, { t: 'dashes', by: player.id });
  },
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { nightglass_daggers: figure });

export const daggers: Feature = {
  gear: true,
  left(adventure, player) { waiting.set(adventure, waitingIn(adventure).filter(c => c.player !== player)); },
  step(adventure) {
    const all = waitingIn(adventure);
    if (all.length) { const due = all.filter(c => c.at <= adventure.now); waiting.set(adventure, all.filter(c => c.at > adventure.now)); for (const one of due) copies(adventure, one); }
    for (const player of fades(adventure, 'nightglass_daggers')) tell(adventure, { t: 'fades', by: player.id });
  },
};
