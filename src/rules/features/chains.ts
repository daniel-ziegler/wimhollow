// Chains of patches: something in a fight sets off a patch, and that one sets off the next, one after another along the arrows. Only in worlds with gear.
// What starts a chain and what each patch in it does are parts that combine freely (ChainPart in patchwork.ts). Which patch points at which is in `chains` of work(), and this file runs them.
// Nothing goes on forever: one chain reaches each patch once, each that does something costs energy, and nothing here counts as using a piece or as a blow of a main hand.
import type { Adventure, Note } from '../adventure';
import { lacksQuiver, type ItemId, type WearSlot } from '../items';
import { CHAIN, type Element, type Link, type Spell } from '../patchwork';
import { round } from '../numbers';
import type { Player } from '../world';
import { setOffBy } from './between';
import { lend, showSweeps } from './buckle';
import { buildOf, USED } from './build';
import { enemiesNear, harm, HURT, isDown, KILLED, STRUCK, type Foe, type Struck } from './combat';
import { strike, type Through } from './echoes';
import { addAll, castFree } from './elements';
import type { Feature } from './feature';
import { send } from './fireball';
import { wornBy } from './gear';
import { glowOf } from './glow';
import type { Imp } from './imps';
import { canCast, SPELLS } from './casts';
import { canSpend, spend } from './spirit';
import { COSTS } from '../spirit';

/** What the browser hears for each patch that a chain gets to. back: the gear that began it. front: the gear that it used or helped. full: a Jam Jar that isn't full yet has this many of CHAIN.jar in it. */
export interface ChainNews { chain: { from: number; item: ItemId; back: WearSlot | null; front: WearSlot | null; full?: number } }

/** One chain on its way. boost: Efficacy that it picked up. met: the patches that it has been to. left: where the dash that began it set out. */
interface Spark { at: number; player: Player; id: number; boost: number; met: Set<number>; links: readonly Link[]; back: WearSlot | null; left: { x: number; z: number } | undefined }
interface Mine { jars: Map<number, number>; hits: number; hitAt: number; last: { at: number; dir: number; hit: Struck[] } | null; /** When it was last enough hits. */ pecked?: number }
interface World { sparks: Spark[]; people: Map<Player, Mine> }
const worlds = new WeakMap<Adventure, World>();
const worldOf = (adventure: Adventure): World => worlds.get(adventure) ?? worlds.set(adventure, { sparks: [], people: new Map() }).get(adventure)!;
const mineOf = (adventure: Adventure, player: Player): Mine => { const { people } = worldOf(adventure); return people.get(player) ?? people.set(player, { jars: new Map(), hits: 0, hitAt: 0, last: null }).get(player)!; };

/** Towards the nearest enemy, or the way they look. */
function aim(adventure: Adventure, player: Player): number {
  const [to] = enemiesNear(adventure, player, CHAIN.sees);
  return to ? Math.atan2(to.x - player.x, to.z - player.z) : player.facing;
}
/** Uses a piece once for free. It never calls used(), so it sets off nothing by itself. */
function useFree(adventure: Adventure, player: Player, slot: WearSlot, power: number, own: readonly Element[], left?: { x: number; z: number }) {
  const has = buildOf(adventure, player).slots[slot], elements = has && own.length ? [...new Set([...has.elements, ...own])] : null, piece = has && elements ? { ...has, elements, element: elements[0]! } : has;
  if (!piece || (slot === 'weapon' && lacksQuiver(wornBy(adventure, player)))) return;
  if (slot === 'boots') {
    const { boots } = player;
    if (!boots || player.charge >= boots.charges) return;
    player.charge = Math.min(boots.charges, player.charge + 1);
    adventure.news('dash', { sooner: boots.recharge }, player);
    return;
  }
  const [to] = enemiesNear(adventure, player, CHAIN.sees), dir = aim(adventure, player);
  if (slot === 'pendant') strike(adventure, player, { item: piece.item, slot, element: piece.element, dir, to: to ? { x: to.x, z: to.z } : null }, () => {
    const now = aim(adventure, player);
    if (piece.item === 'fire_pendant') send(adventure, player, now, piece.bigger, power); else castFree(adventure, player, now, piece, power);
  });
  else lend(adventure, player, { ...piece, stronger: piece.stronger * power, efficacy: piece.efficacy * power }, 'pendant', player, dir, left);
}
/** The Firecracker: a burst around someone, with the element of their pendant and those of the patches that point at it. */
function burst(adventure: Adventure, player: Player, power: number, own: readonly Element[]) {
  const { pendant } = buildOf(adventure, player).slots, elements = [...new Set([...(pendant?.elements ?? []), ...own])], damage = round(CHAIN.burst.damage * power * glowOf(adventure, player));
  showSweeps(adventure, { by: player.id, x: player.x, z: player.z, dir: player.facing, reach: CHAIN.burst.reach, arc: Math.PI, heals: false, pops: true }, elements);
  const found = enemiesNear(adventure, player, CHAIN.burst.reach);
  for (const who of found) harm(adventure, player, who, damage);
  addAll(adventure, player, elements, found, damage, power);
}
/** The Echo Shell: the last hit of their main hand once more, on whoever felt it. */
function echo(adventure: Adventure, player: Player, power: number, own: readonly Element[]) {
  const { last } = mineOf(adventure, player);
  if (!last || adventure.now - last.at > CHAIN.echo.lasts) return;
  const near = (who: Imp | Foe) => enemiesNear(adventure, who, 0.5).includes(who), [first] = last.hit;
  if (!last.hit.some(h => near(h.who))) return;
  const { weapon } = buildOf(adventure, player).slots, hit = [...last.hit], from = { x: player.x, z: player.z }, strikes = (through?: Through) => {
    const found = hit.filter(({ who }) => near(who)), part = CHAIN.echo.part * power;
    const one = (who: Imp | Foe) => { harm(adventure, player, who, round(found.find(h => h.who === who)!.damage * part)); }, all = found.map(h => h.who), then = () => { if (found[0]) addAll(adventure, player, own, all, found[0].damage * part, power); };
    if (through) through(from, all, one, then); else { all.forEach(one); then(); }
  };
  if (weapon) strike(adventure, player, { item: weapon.item, slot: 'weapon', move: first!.move, element: own[0] ?? weapon.element, dir: last.dir, to: { x: first!.who.x, z: first!.who.z } }, strikes); else strikes();
}

/** One patch does its part, and hands on what it got. */
function go(adventure: Adventure, { player, id, boost, met, links, back, left }: Spark) {
  const { chains, moments } = buildOf(adventure, player), mine = mineOf(adventure, player);
  // Whoever changes their patchwork ends what was on its way.
  if (chains !== links || !adventure.players.has(player.id) || isDown(adventure, player) || met.has(id)) return;
  met.add(id);
  const tell = (item: ItemId, front: WearSlot | null, full?: number) => adventure.news('between', { chain: { from: id, item, back, front, ...(full !== undefined && { full }) } } satisfies ChainNews as unknown as Note, player);
  const on = (to: readonly number[], more: number) => { for (const next of to) if (!met.has(next)) worldOf(adventure).sparks.push({ at: adventure.now + CHAIN.step, player, id: next, boost: Math.min(CHAIN.most, more), met, links, back: null, left }); };
  const moment = moments.find(m => m.from === id), link = links.find(l => l.from === id);
  if (moment) { if (setOffBy(adventure, player, moment, boost)) tell(moment.item, moment.front); return; }
  if (!link) return;
  const { item, does, much, next, fronts } = link, power = much + boost;
  // Too little spirit energy, and the chain ends here.
  if (does === 'casts' && !canCast(adventure, player, link.spell!, enemiesNear(adventure, player, CHAIN.sees).length > 0)) return;
  const costs = does === 'uses' || does === 'bursts' || does === 'echoes' || does === 'casts';
  if (costs && !spend(adventure, player, COSTS[does], true)) return;
  if (does === 'stores') {
    const full = (mine.jars.get(id) ?? 0) + 1;
    mine.jars.set(id, full % CHAIN.jar); tell(item, null, full);
    if (full >= CHAIN.jar) on(next, boost + CHAIN.stored * much);
    return;
  }
  tell(item, fronts[0] ?? null);
  if (does === 'uses') {
    for (const slot of fronts) {
      useFree(adventure, player, slot, power, link.elements, left);
      // Whatever has this piece at its back goes on.
      on([...links.filter(l => l.back === slot), ...moments.filter(m => m.back === slot)].map(o => o.from), boost);
    }
    return;
  }
  if (does === 'bursts') burst(adventure, player, power, link.elements); else if (does === 'echoes') echo(adventure, player, power, link.elements);
  else if (does === 'casts') SPELLS[link.spell!](adventure, player, aim(adventure, player), power, link.elements);
  on(next, boost + (does === 'grows' ? CHAIN.grows * much : does === 'bursts' || does === 'echoes' || does === 'casts' ? 0 : much - 1));
}
/** Begins a chain at each patch that this fits. It runs in the next step, because whatever happened may still be going on. */
function begin(adventure: Adventure, player: Player, which: (link: Link) => boolean, back: WearSlot | null = null, left?: { x: number; z: number }) {
  const { chains } = buildOf(adventure, player);
  if (!chains.length || isDown(adventure, player)) return;
  for (const link of chains) if (which(link)) worldOf(adventure).sparks.push({ at: adventure.now, player, id: link.from, boost: 0, met: new Set(), links: chains, back, left });
}

/** Whose spells fly from the blade, and which feature draws them. */
const FLIES: { readonly [S in Spell]?: 'fireball' | 'offhands' } = { fireball: 'fireball', knives: 'offhands' };
/** Tells everyone at the blow what the patches will throw a moment later, so that it comes off the blade in time. It changes nothing: whatever a chain can't pay for by then doesn't come. */
function announce(adventure: Adventure, player: Player) {
  const { chains } = buildOf(adventure, player), met = new Set<number>(); let row = chains.filter(l => l.starts === 'hits'), costs = 0;
  for (let step = 0; row.length; step++) {
    const next: Link[] = [];
    for (const link of row) {
      if (met.has(link.from)) continue; met.add(link.from);
      const { does, spell } = link; if (does === 'uses' || does === 'stores') continue; // A Jam Jar may not be full, and a piece of gear throws in its own way.
      if (does === 'bursts' || does === 'echoes' || does === 'casts') { costs += COSTS[does]; if (!canSpend(adventure, player, costs)) return; }
      const feature = does === 'casts' ? FLIES[spell!] : undefined; if (feature) adventure.news(feature, { t: 'soon', by: player.id, ms: step * CHAIN.step });
      next.push(...chains.filter(l => link.next.includes(l.from)));
    }
    row = next;
  }
}

USED.push((adventure, player, slot, left) => { begin(adventure, player, l => l.back === slot, slot, left); });
KILLED.push((adventure, player) => { begin(adventure, player, l => l.starts === 'kills'); });
HURT.push((adventure, player) => { begin(adventure, player, l => l.starts === 'hurt'); });
STRUCK.push((adventure, struck) => {
  if (!buildOf(adventure, struck.player).chains.length) return;
  const mine = mineOf(adventure, struck.player), { now } = adventure;
  if (mine.last?.at === now) mine.last.hit.push(struck); else mine.last = { at: now, dir: struck.dir, hit: [struck] };
  // One swing is one hit, however many it meets.
  if (mine.hitAt === now) return;
  mine.hitAt = now;
  if (CHAIN.apart && now < (mine.pecked ?? -Infinity) + CHAIN.apart) return;
  if (++mine.hits % CHAIN.hits === 0) { mine.pecked = now; announce(adventure, struck.player); begin(adventure, struck.player, l => l.starts === 'hits', 'weapon'); }
});

export const chains: Feature = {
  gear: true,
  left(adventure, player) { const world = worldOf(adventure); world.people.delete(player); world.sparks = world.sparks.filter(s => s.player !== player); },
  step(adventure) {
    const world = worldOf(adventure);
    if (!world.sparks.length) return;
    const due = world.sparks.filter(s => s.at <= adventure.now);
    world.sparks = world.sparks.filter(s => s.at > adventure.now);
    for (const spark of due) go(adventure, spark);
  },
};
