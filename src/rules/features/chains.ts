// Chains of patches: something in a fight sets off a patch, and that one sets off the next, one after another along the arrows. Only in worlds with gear.
// What starts a chain and what each patch in it does are parts that combine freely (ChainPart in patchwork.ts). Which patch points at which is in `chains` of work(), and this file runs them.
// Nothing goes on forever: one chain reaches each patch once, each that does something costs energy, and nothing here counts as using a piece or as a blow of a main hand.
import { TOUCH, WISP } from '../patch-touch';
import type { Adventure, Note } from '../adventure';
import { STEP_MS, WALK_SPEED } from '../config';
import { lacksQuiver, type ItemId, type WearSlot } from '../items';
import { CHAIN, ELEMENT_IDS, levelPower, type Element, type Link } from '../patchwork';
import { round } from '../numbers';
import type { Player } from '../world';
import { hurry, setOffBy } from './between';
import { lend, showSweeps } from './buckle';
import { jumpOn } from './jumps';
import { acted, buildOf, USED } from './build';
import { enemiesNear, harm, HURT, isDown, KILLED, STRUCK, type Foe, type Struck } from './combat';
import { strike, type Through } from './echoes';
import { addAll, castFree } from './elements';
import type { Feature } from './feature';
import { send } from './fireball';
import { wornBy } from './gear';
import { glowOf } from './glow';
import { sourceOr } from './sources';
import { CRITS } from './keen';
import type { Imp } from './imps';
import { canCast, FLIES, SPELLS } from './casts';
import { spend } from './spirit';
import { IDEAS, strengthsFrom } from '../patch-ideas';
import { TANK } from '../tank-trial';
import { BROKE } from './tough';
import { COSTS } from '../spirit';

/** What the browser hears for each patch that a chain gets to. back: the gear that began it. front: the gear that it used or helped. full: a Jam Jar that isn't full yet has this many of CHAIN.jar in it. */
export interface ChainNews { chain: { from: number; item: ItemId; back: WearSlot | null; front: WearSlot | null; full?: number; /** For a Daisy Chain: so many milliseconds sooner, and the patch in front of it if that is no gear. */ ms?: number; to?: number } }

/** One chain on its way. boost: Efficacy that it picked up. met: the patches that it has been to. left: where the dash that began it set out. blow: the way of the blow that began it, for whatever flies. */
interface Spark { at: number; player: Player; id: number; boost: number; met: Set<number>; links: readonly Link[]; back: WearSlot | null; left: { x: number; z: number } | undefined; blow: number | null; /** The second time of something that goes off twice. */ again?: true; /** How strong each patch still is that far from the gear, on trial. */ fades?: ReadonlyMap<number, number> }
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
function useFree(adventure: Adventure, player: Player, slot: WearSlot, power: number, own: readonly Element[], left?: { x: number; z: number }, might = 1) {
  const has = buildOf(adventure, player).slots[slot], elements = has && own.length ? [...new Set([...has.elements, ...own])] : null, piece = has && elements ? { ...has, elements, element: elements[0]!, might: Math.max(might, has.might ?? 1) } : has;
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
/** Whoever walks is already further on their own screen, and the burst goes along with them there. So it hits around where they will be this many steps later, as fast as they walked in the last one. A dash already sets it off at its tip. */
const LEAD = { steps: 3, /** Further in one step is no walk. */ most: 0.5 };
const walked = new WeakMap<Player, { x: number; z: number; dx: number; dz: number }>();
function ahead(adventure: Adventure, player: Player): { x: number; z: number } {
  const was = walked.get(player), at = { x: player.x, z: player.z, story: player.story ?? 0, facing: player.facing }, far = was ? Math.hypot(was.dx, was.dz) : 0;
  if (!was || player.dash || far < 0.01 || far > LEAD.most) return at;
  const stride = WALK_SPEED * STEP_MS / 1000;
  for (let i = 0; i < LEAD.steps; i++) adventure.land.walk(at, { dx: was.dx / stride, dz: was.dz / stride });
  return at;
}
/** The Seed Pod: a burst around someone, with the element of an older pendant and those of the element patches that touch it. */
function burst(adventure: Adventure, player: Player, power: number, own: readonly Element[], might?: number) {
  const { pendant } = buildOf(adventure, player).slots, elements = [...new Set([...(pendant?.elements ?? []), ...own])], damage = round(CHAIN.burst.damage * power * glowOf(adventure, player)), at = ahead(adventure, player);
  showSweeps(adventure, { by: player.id, x: at.x, z: at.z, dir: player.facing, reach: CHAIN.burst.reach, arc: Math.PI, heals: false, pops: true }, elements);
  const found = enemiesNear(adventure, at, CHAIN.burst.reach);
  for (const who of found) harm(adventure, player, who, damage);
  const jumped = new Set(found.flatMap(who => jumpOn(adventure, player, who, damage, 'pod') ?? []));
  // Each gets a small burst of its own.
  for (const to of jumped) showSweeps(adventure, { by: player.id, x: to.x, z: to.z, dir: player.facing, reach: 0.9, arc: Math.PI, heals: false }, elements);
  addAll(adventure, player, elements, found, damage, power, might);
}
/** The Echo Shell: the last hit of their main hand once more, on whoever felt it. */
function echo(adventure: Adventure, player: Player, power: number, own: readonly Element[], might?: number) {
  const { last } = mineOf(adventure, player);
  if (!last || adventure.now - last.at > CHAIN.echo.lasts) return;
  const near = (who: Imp | Foe) => enemiesNear(adventure, who, 0.5).includes(who), [first] = last.hit;
  if (!last.hit.some(h => near(h.who))) return;
  const { weapon } = buildOf(adventure, player).slots, hit = [...last.hit], from = { x: player.x, z: player.z }, strikes = (through?: Through) => {
    const found = hit.filter(({ who }) => near(who)), part = CHAIN.echo.part * power;
    const one = (who: Imp | Foe) => { harm(adventure, player, who, round(found.find(h => h.who === who)!.damage * part)); }, all = found.map(h => h.who), then = () => { if (found[0]) addAll(adventure, player, own, all, found[0].damage * part, power, might); };
    if (through) through(from, all, one, then); else { all.forEach(one); then(); }
  };
  if (weapon) strike(adventure, player, { item: weapon.item, slot: 'weapon', move: first!.move, element: own[0] ?? weapon.element, dir: last.dir, to: { x: first!.who.x, z: first!.who.z } }, strikes); else strikes();
}

/** Whether this patch, or one that it leads to, throws something. Then nothing on the way there takes time, so that it leaves with the blow. */
function flies(links: readonly Link[], id: number, met = new Set<number>()): boolean {
  const link = links.find(l => l.from === id); if (!link || met.has(id)) return false;
  met.add(id); return (link.does === 'casts' && FLIES.includes(link.spell!)) || link.next.some(next => flies(links, next, met));
}
/** One patch does its part, and hands on what it got. */
function go(adventure: Adventure, { player, id, boost, met, links, back, left, blow, again, fades }: Spark) {
  const { chains, moments, daisies } = buildOf(adventure, player), mine = mineOf(adventure, player);
  // Whoever changes their patchwork ends what was on its way.
  if (chains !== links || !adventure.players.has(player.id) || isDown(adventure, player) || (met.has(id) && !again)) return;
  met.add(id);
  const tell = (item: ItemId, front: WearSlot | null, full?: number) => adventure.news('between', { chain: { from: id, item, back, front, ...(full !== undefined && { full }) } } satisfies ChainNews as unknown as Note, player);
  const on = (to: readonly number[], more: number) => { for (const next of to) if (!met.has(next)) worldOf(adventure).sparks.push({ at: adventure.now + (flies(links, next) ? 0 : CHAIN.step), player, id: next, boost: Math.min(CHAIN.most, more), met, links, back: null, left, blow, ...(fades && { fades }) }); };
  const moment = moments.find(m => m.from === id), link = links.find(l => l.from === id);
  if (moment) { if (setOffBy(adventure, player, moment, boost)) tell(moment.item, moment.front); return; }
  const daisy = daisies.find(d => d.from === id);
  if (daisy) { hurry(adventure, player, daisy, boost); return; }
  if (!link) return;
  const { item, does, much, next, fronts } = link, power = (much + boost) * levelPower(link.might) * (fades?.get(id) ?? 1);
  // Too little spirit energy, and the chain ends here.
  if (does === 'casts' && !canCast(adventure, player, link.spell!, enemiesNear(adventure, player, CHAIN.sees).length > 0)) return;
  // On trial, only what people press themselves costs energy.
  const costs = !TOUCH.on && !(WISP.on && link.spell === 'heals') && (does === 'uses' || does === 'bursts' || does === 'echoes' || does === 'casts');
  if (costs && !spend(adventure, player, COSTS[does], true)) return;
  acted(adventure, player, id);
  // The second time starts nothing new, because whatever comes after it has gone off in this chain already.
  if (link.twice && !again) worldOf(adventure).sparks.push({ at: adventure.now + IDEAS.apart, player, id, boost, met, links, back, left, blow, again: true, ...(fades && { fades }) });
  if (does === 'stores') {
    const full = (mine.jars.get(id) ?? 0) + 1;
    mine.jars.set(id, full % CHAIN.jar); tell(item, null, full);
    if (full >= CHAIN.jar) on(next, boost + CHAIN.stored * much);
    return;
  }
  tell(item, fronts[0] ?? null);
  if (does === 'uses') {
    for (const slot of fronts) {
      useFree(adventure, player, slot, power, link.elements, left, link.might);
      // Whatever has this piece at its back goes on.
      on([...links.filter(l => l.back === slot), ...moments.filter(m => m.back === slot)].map(o => o.from), boost);
    }
    return;
  }
  if (does === 'bursts') burst(adventure, player, power, link.elements, link.might); else if (does === 'echoes') echo(adventure, player, power, link.elements, link.might);
  else if (does === 'casts') SPELLS[link.spell!](adventure, player, aim(adventure, player), power, link.elements, blow, link.might ?? 1);
  on(next, boost + (does === 'grows' ? CHAIN.grows * much : does === 'bursts' || does === 'echoes' || does === 'casts' ? 0 : much - 1));
}
/** Begins a chain at each patch that this fits. It runs in the next step, because whatever happened may still be going on. */
function begin(adventure: Adventure, player: Player, which: (link: Link) => boolean, back: WearSlot | null = null, left?: { x: number; z: number }, blow: number | null = null) {
  const { chains } = buildOf(adventure, player);
  if (!chains.length || isDown(adventure, player)) return;
  // On trial, all that gear sets off is one chain: each patch goes off once, also where two touch the gear and each other.
  const all = new Set<number>(), fades = IDEAS.on ? strengthsFrom(chains, chains.filter(which).map(l => l.from)) : undefined;
  for (const link of chains) if (which(link)) worldOf(adventure).sparks.push({ at: adventure.now, player, id: link.from, boost: 0, met: TOUCH.on ? all : new Set(), links: chains, back, left, blow, ...(fades && { fades }) });
}

USED.push((adventure, player, slot, left) => { begin(adventure, player, l => l.back === slot, slot, left); });
KILLED.push((adventure, player) => {
  const { last } = mineOf(adventure, player);
  // On trial only the weapon that the patch touches counts, with what its element burns. What patches, a dash or Shift beat doesn't.
  if (TOUCH.on && last?.at !== adventure.now && !ELEMENT_IDS.some(e => e === sourceOr('patch'))) return;
  begin(adventure, player, l => l.starts === 'kills', null, undefined, last?.at === adventure.now ? last.dir : null);
});
// A plate takes one hit, and comes with a Finisher, so nobody has more than three of these at once, and nothing that they set off brings a new plate.
BROKE.push((adventure, player) => { if (TANK.breaks) begin(adventure, player, l => l.starts === 'breaks'); });
// What a chain does is never a blow of the main hand, so it has no critical hits of its own and this can't go round in circles.
CRITS.push((adventure, player) => { if (TANK.crits) begin(adventure, player, l => l.starts === 'crits'); });
HURT.push((adventure, player) => { begin(adventure, player, l => l.starts === 'hurt'); });
STRUCK.push((adventure, struck) => {
  if (!buildOf(adventure, struck.player).chains.length) return;
  const mine = mineOf(adventure, struck.player), { now } = adventure;
  if (mine.last?.at === now) mine.last.hit.push(struck); else mine.last = { at: now, dir: struck.dir, hit: [struck] };
  // One swing is one hit, however many it meets.
  if (mine.hitAt === now) return;
  mine.hitAt = now;
  if (CHAIN.apart && now < (mine.pecked ?? -Infinity) + CHAIN.apart) return;
  if (++mine.hits % CHAIN.hits === 0) { mine.pecked = now; begin(adventure, struck.player, l => l.starts === 'hits', 'weapon', undefined, struck.dir); }
});

export const chains: Feature = {
  gear: true,
  left(adventure, player) { const world = worldOf(adventure); world.people.delete(player); world.sparks = world.sparks.filter(s => s.player !== player); },
  step(adventure) {
    const world = worldOf(adventure);
    for (const player of adventure.players.values()) { const { x, z } = player, was = walked.get(player); walked.set(player, { x, z, dx: was ? x - was.x : 0, dz: was ? z - was.z : 0 }); }
    if (!world.sparks.length) return;
    // What takes no time goes on in the same step. No chain comes to a patch twice, so this ends.
    for (;;) {
      const due = world.sparks.filter(s => s.at <= adventure.now); if (!due.length) return;
      world.sparks = world.sparks.filter(s => s.at > adventure.now);
      for (const spark of due) go(adventure, spark);
    }
  },
};
