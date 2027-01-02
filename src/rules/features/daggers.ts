// The right click of the Nightglass Daggers sends out a figure of its owner in the color of the glass. It stands there for a while and copies each of their attacks. Pressed again meanwhile, they switch places with it, in the middle of anything, up to `SWITCHES` times, and each time both of them do two whole turns where they are then.
// The way there is in sent.ts. Their browser switches them at once and says so with their steps (`jump` in world.ts), so it needs no answer. It also draws the figure and its blows by itself from the swings of its owner (client/view/features/echoes.ts), `late` after them, and the rules hit then too. Its blows only do harm: they set off no patches and put no element on anyone.
import type { Adventure, Note } from '../adventure';
import type { ItemId } from '../items';
import { far as gap, round } from '../numbers';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { buildOf } from './build';
import { twiceOf } from './way-numbers';
import { cutShort, enemiesNear, flurry, isBehind, keepSafe, moveIn, special, SWUNG, weaponOf, WEAPONS, wield, type Weapon } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { glowOf } from './glow';
import { wrap } from './imps';
import { kindOf } from './kinds';
import { fades, goneAt, isThere, send, sentBy, sentTo, switched, whereIs, type Sending, type Sent, type Spot } from './sent';
import { isAway } from './shield';
import { dealsAs } from './sources';

/** How it gets there and for how long it stays, see sent.ts. */
export const FIGURE: Sending = { near: 1, far: 5.5, fast: 26, stays: 4000, safe: 260, walks: true };
/** So many times they may switch places with one figure. */
export const SWITCHES = 2;
/** part: so much of the damage of each blow its copy does. late: so long after yours it lands, in milliseconds. sees: how far beyond the reach of a blow it still turns toward somebody, in tiles. */
export const COPIES = { part: 0.4, late: 90, sees: 1.2 };
/** Where it goes. sees: how far away an enemy may be for it to come out behind them, up to their edge. homes: how far beside the mouse they may be, in radians. behind: how far past their edge it stands. alone: how far it goes with nobody there and no mouse. */
export const STANDS = { sees: 4.5, homes: 0.6, behind: 0.75, alone: 2.5 };
/** The two whole turns of a switch, counted on from the combo. Their damage also says how strong this right click is for whatever goes by that, such as patches. */
export const TURNS: readonly number[] = [WEAPONS.nightglass_daggers.moves.length + 1, WEAPONS.nightglass_daggers.moves.length + 2];

/** From one turn landing to the next, in milliseconds. */
const TURN = 150;
/** After how many milliseconds of one turn the next begins. */
export const turnLasts = (move: number, next: number) => Math.max(0, moveIn('nightglass_daggers', move).contact + TURN - moveIn('nightglass_daggers', next).contact);
/** After a switch the figure stays for so long at least, so that its own turns are never cut off. */
export const SPINS = 800;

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
export type DaggerNews = { t: 'sends'; by: number; x: number; z: number; dir: number; far: number } | { /** They switched places. x and z: where the figure stands now. story: on which story. left: how many more times, and ms: for how long it stays. */ t: 'switches'; by: number; x: number; z: number; story: number; left: number; ms: number; /** They didn't switch after all. */ refused?: true } | { t: 'fades'; by: number };
const tell = (adventure: Adventure, news: DaggerNews, to?: Player) => adventure.news('daggers', news as unknown as Note, to);
const moved = (sent: Sent, now: number, by: number): Extract<DaggerNews, { t: 'switches' }> => { const { x, z } = whereIs(sent, now); return { t: 'switches', by, x: round(x), z: round(z), story: sent.story ?? 0, left: sent.switches ?? 0, ms: Math.max(0, Math.round(goneAt(sent) - now)) }; };
/** Messages come unevenly, so while it flies it may be a little further on, or less far, on their screen: up to so many tiles. */
const UNEVEN = 3.5;
/** The spot on its way where their browser saw it, or null if that can't be. */
function whereSeen(sent: Sent, now: number, at: Spot): Spot | null {
  if (gap(whereIs(sent, now), at) > UNEVEN) return null;
  const on = Math.max(0, Math.min(sent.far, (at.x - sent.from.x) * Math.sin(sent.dir) + (at.z - sent.from.z) * Math.cos(sent.dir)));
  return { x: sent.from.x + Math.sin(sent.dir) * on, z: sent.from.z + Math.cos(sent.dir) * on };
}

interface Copy { at: number; player: Player; sent: Sent; damage: number; dir: number; move: number; points?: Spot | undefined; /** It is one of the two turns, which have the strength of the right click already. */ turns: boolean }
/** How strong the right click was as they sent it, which holds for all of its copies. surge: how many times as strong a Surge made it. stronger: all of its weapon's strength then. */
const strength = new WeakMap<Sent, { surge: number; stronger: number }>();
/** The last blow of the combo. The right click counts as that once, as with every weapon. */
const LAST = WEAPONS.nightglass_daggers.moves.length - 1;
const waiting = new WeakMap<Adventure, Copy[]>();
const waitingIn = (adventure: Adventure) => waiting.get(adventure) ?? waiting.set(adventure, []).get(adventure)!;
type Enemy = ReturnType<typeof enemiesNear>[number];
const bodyOf = (who: Enemy) => ('kind' in who ? kindOf(who).target : who.radius);

SWUNG.push((adventure, { player, damage, dir, move, rang, points, then }) => {
  const sent = sentBy(adventure, player);
  if (!rang && damage > 0 && sent?.item === 'nightglass_daggers') waitingIn(adventure).push({ at: adventure.now + COPIES.late, player, sent, damage, dir, move: then ?? move, points, turns: then !== undefined });
});
function copies(adventure: Adventure, { player, sent, damage, dir, move, points, turns }: Copy) {
  const weapon: Weapon = WEAPONS.nightglass_daggers, blow = moveIn('nightglass_daggers', move), piece = buildOf(adventure, player).slots.weapon, now = sentBy(adventure, player);
  if (!piece || !now || strength.get(now) !== strength.get(sent) || !isThere(now, adventure.now)) return;
  const at = whereIs(now, adventure.now), reach = (blow.reach ?? weapon.reach) * piece.bigger, arc = blow.line ? 0.5 : blow.arc ?? weapon.arc, near = enemiesNear(adventure, at, reach + 3), way = wayFrom(at, points, facesFrom(at, reach, near, bodyOf), dir);
  const met = near.map(who => ({ who, off: gap(who, at) - bodyOf(who) })).filter(({ who, off }) => off <= reach + 0.15 && (off < 0.14 || Math.abs(wrap(Math.atan2(who.x - at.x, who.z - at.z) - way)) <= arc)).sort((a, b) => a.off - b.off).slice(0, weapon.most);
  const then = strength.get(sent), more = then && !turns ? Math.max(then.surge, then.stronger / piece.stronger) : 1;
  for (const { who } of met) {
    const back = isBehind(who, at);
    dealsAs('patch', () => { wield(adventure, player, who, way, { damage: round(damage * COPIES.part * more * (back ? blow.back ?? 1 : 1)), stagger: blow.stagger / 2, push: 0, still: true, ...(back && { fromBack: true }) }); });
  }
}

const figure: Ability = {
  wait: 6000,
  use(adventure, player, { dir, at, power }, piece) {
    const to: Spot = at ?? { x: player.x + Math.sin(dir) * STANDS.alone, z: player.z + Math.cos(dir) * STANDS.alone };
    return special(adventure, player, dir, () => {
      const sent = { ...sentTo(adventure.land, 'nightglass_daggers', FIGURE, player, to, adventure.now, dir, piece.bigger), switches: SWITCHES };
      send(adventure, player, sent); strength.set(sent, { surge: power, stronger: piece.stronger });
      tell(adventure, { t: 'sends', by: player.id, x: round(sent.from.x), z: round(sent.from.z), dir: round(sent.dir), far: round(sent.far) });
      for (const heard of SWUNG) heard(adventure, { player, damage: round(TURNS.reduce((sum, m) => sum + moveIn('nightglass_daggers', m).damage, 0) * piece.stronger * twiceOf(piece.twice) * glowOf(adventure, player)), dir: sent.dir, move: LAST, rang: true });
    });
  },
  again(adventure, player, { at, dir }, piece) {
    const sent = sentBy(adventure, player), to = sent && at && whereSeen(sent, adventure.now, at);
    if (!sent?.switches || !to || weaponOf(wornBy(adventure, player)) !== 'nightglass_daggers' || isAway(adventure, player) || adventure.land.caveBetween(player, to, player) || !adventure.land.on(sent.story).canWalk(to.x, to.z)) { if (sent) tell(adventure, { ...moved(sent, adventure.now, player.id), refused: true }, player); else tell(adventure, { t: 'fades', by: player.id }, player); return; }
    adventure.mayJump(player, { ...to, story: sent.story ?? 0 }, from => {
      const now = sentBy(adventure, player); if (!now || now !== sent) return;
      const next = switched(sent, from, adventure.now + SPINS), then = strength.get(sent)!; send(adventure, player, next); strength.set(next, then);
      keepSafe(adventure, player, FIGURE.safe);
      tell(adventure, moved(next, adventure.now, player.id));
      // Whatever they were in the middle of ends for it, also the turns of the switch before.
      cutShort(adventure, player); flurry(adventure, player, dir, TURNS, turnLasts, () => 0, Math.max(then.surge, then.stronger / piece.stronger));
    });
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
