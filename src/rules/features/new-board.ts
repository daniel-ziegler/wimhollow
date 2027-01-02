// What the patches of the board on trial do in a fight (rules/new-board.ts has the rules and what each patch is). Everywhere else nothing of this runs: each way in asks NEW.on.
// The Finisher, the right click, Shift and the dash set patches off. Each patch goes off at most once for each of those, or two that touch would set each other off without end. What goes off never counts as one of the four itself.
import type { Adventure, Note } from '../adventure';
import { ITEMS, type Dashing, type ItemId } from '../items';
import { rightWait } from '../clicks';
import { HITS, NEW, patchOf, POWER, pushOf, readPlaced, STEP, useNewBoard, type More, type Read } from '../new-board';
import { round } from '../numbers';
import { RELEASES, type Energy } from '../spirit';
import type { Element } from '../patchwork';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { showSweeps } from './buckle';
import { FOR_NOW, USED, type Build } from './build';
import { enemiesNear, harm, healthOf, HURTS, impsIn, isDown, isWeapon, STRUCK, SWUNG, WEAPONS, weaponOf, type Struck, type Weapon } from './combat';
import { strike } from './echoes';
import { addAll, hurtNear } from './elements';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { BRIGHTER, glowOf } from './glow';
import { heal, HEALED, WAVED } from './healing';
import type { WispNews } from './healing-wisp';
import { CRITS } from './keen';
import { boardOf } from './patchwork';
import { dealsAs } from './sources';
import type { ToughNews } from './tough';

/** The four things that set patches off. */
export type Act = 'finisher' | 'right' | 'shift' | 'dash';
/** per: an action that people can do every so many seconds counts as one whole. shift: the wait of every pendant here, in milliseconds.
 * apart: until the next patch goes off, and again: until a shell repeats one. sees: how far a crow sees. burst, lands: how far a Seed Pod and a pendant with an element reach. puts: so many stacks for a whole action.
 * fades: a plate loses half of what it takes in this time. flies: a healing light is on its way for so long. back: what somebody throws is back by then. pays: what the Mosquito drinks comes this often, so that it is one number and not ten, and mends: how often hearts heal. alsoHeals: a staff is worth so many times what its damage says, because it heals as much. */
export const TIMES = { per: 4, shift: 8000, apart: 130, again: 260, sees: 9, burst: 2.6, lands: 2.6, puts: 1, fades: 5000, flies: 450, back: 4000, pays: 500, mends: 2000, alsoHeals: { cloud_staff: 2 } as const };
/** How many seconds there are between two of these with this gear, for somebody who does only that whenever they can. A faster weapon doesn't change it, so what makes it faster brings more. */
export function secondsOf(act: Act, weapon: ItemId | null, boots: ItemId | null): number {
  if (act === 'shift') return TIMES.shift / 1000;
  if (act === 'dash') return boots ? ((ITEMS[boots] as { dash?: Dashing }).dash?.recharge ?? 0) / 1000 : 0;
  if (!weapon || !isWeapon(weapon)) return 0;
  return (act === 'right' ? rightWait(weapon) : WEAPONS[weapon].moves.reduce((sum, m) => sum + m.time, 0)) / 1000;
}
/** How strong what goes off with one of these is. */
export const partOf = (act: Act, weapon: ItemId | null, boots: ItemId | null): number => Math.round(secondsOf(act, weapon, boots) / TIMES.per * 100) / 100;

/** Patches that went off right now, for whoever has their board open. */
export interface NewBoardNews { went: number[] }

interface Spot { x: number; z: number }
interface Mine { /** What a plate still takes, and when that was counted. */ plate: number; at: number; element: Element | null; told: number; /** Health that the Mosquito drank. */ drunk: number; paysAt: number; /** Whose turn it is where there are two elements, and parts of a stack that wait for the rest. */ turns: Map<string, number>; rest: Map<string, number>; /** Blows and healing that an Echo Shell repeats in the next step. */ hit: Struck[]; healed: { friend: Player; much: number }[]; lastHit: number; mendsAt: number; /** Until when the next Finisher that the game tells of is really a right click: what the Silver Sword and the shields throw counts as one elsewhere. */ thrown: number }
interface Due { at: number; player: Player; run: () => void }
const worlds = new WeakMap<Adventure, { due: Due[]; people: Map<Player, Mine> }>();
const worldOf = (adventure: Adventure) => worlds.get(adventure) ?? worlds.set(adventure, { due: [], people: new Map() }).get(adventure)!;
const mineOf = (adventure: Adventure, player: Player): Mine => { const { people } = worldOf(adventure); return people.get(player) ?? people.set(player, { plate: 0, at: 0, element: null, told: 0, drunk: 0, paysAt: 0, turns: new Map(), rest: new Map(), hit: [], healed: [], lastHit: 0, mendsAt: 0, thrown: 0 }).get(player)!; };
const later = (adventure: Adventure, player: Player, ms: number, run: () => void) => { worldOf(adventure).due.push({ at: adventure.now + ms, player, run }); };
const readOf = (adventure: Adventure, player: Player): Read => readPlaced(boardOf(adventure, player).pieces);

/** Whose turn it is of two elements, and the next time the other one's. */
function turnOf(mine: Mine, key: string, elements: readonly Element[], goesOn = true): Element | null {
  const n = mine.turns.get(key) ?? 0; if (goesOn) mine.turns.set(key, n + 1);
  return elements.length ? elements[n % elements.length]! : null;
}
/** Puts an element on enemies. Shadow and Radiance count in whole stacks, so a part of one waits for the rest. */
function put(adventure: Adventure, player: Player, key: string, element: Element | null, on: readonly Struck['who'][], damage: number, stacks: number) {
  if (!element || !on.length) return;
  if (element === 'fire') { addAll(adventure, player, [element], on, damage, 1, stacks); return; }
  const { rest } = mineOf(adventure, player), all = (rest.get(key) ?? 0.5) + stacks, whole = Math.floor(all + 1e-6);
  rest.set(key, all - whole);
  for (let i = 0; i < whole; i++) addAll(adventure, player, [element], on, damage / whole, 1, 1);
}
function plateOf(adventure: Adventure, mine: Mine): number { mine.plate *= 0.5 ** ((adventure.now - mine.at) / TIMES.fades); mine.at = adventure.now; if (mine.plate < 0.5) mine.plate = 0; return mine.plate; }
function tellPlate(adventure: Adventure, player: Player, mine: Mine, broke = false) {
  const plates = Math.min(3, Math.ceil(mine.plate / 12)); if (plates === mine.told && !broke) return;
  mine.told = plates; adventure.news('tough', { by: player.id, plates, burrs: 0, dares: 0, ...(broke && { broke }) } satisfies ToughNews as unknown as Note);
}

/** One patch does what it does. power: how much of it. spot: where, if that isn't where they stand. */
function go(adventure: Adventure, player: Player, at: number, power: number, spot: Spot | null, left: readonly unknown[]) {
  const read = readOf(adventure, player), p = read.pieces[at], info = p && patchOf(p.id);
  // Whoever changes their patchwork ends what was on its way.
  if (!info?.does || read.pieces !== left || !adventure.players.has(player.id) || isDown(adventure, player)) return;
  const mine = mineOf(adventure, player), { crits, steals, wider } = read.helped[at]!, element = turnOf(mine, `p${at}`, read.elements[at]!), key = `p${at}`, here = spot ?? { x: player.x, z: player.z };
  // A chance above 1 is one sure critical hit and the rest of it for another.
  const lucky = Math.floor(crits) + (adventure.random() < crits % 1 ? 1 : 0), much = POWER[info.does] * power * read.strength[at]! * (1 + lucky), star = (who: Spot) => { if (lucky) adventure.news('keen', { crit: [round(who.x), round(who.z)] }, player); };
  adventure.news('newBoard', { went: [at] } satisfies NewBoardNews as unknown as Note, player);
  const hits = (found: readonly Struck['who'][], reach: number, where: Spot, pops: boolean) => dealsAs('patch', () => {
    const damage = round(much * glowOf(adventure, player)), dir = Math.atan2(where.x - player.x, where.z - player.z) || player.facing;
    showSweeps(adventure, { by: player.id, x: round(where.x), z: round(where.z), dir, reach, arc: Math.PI, heals: false, ...(pops && { pops: true }) }, element ? [element] : []);
    for (const who of found) { harm(adventure, player, who, damage); star(who); }
    mine.drunk += damage * found.length * steals;
    put(adventure, player, key, element, found, damage, power * TIMES.puts);
  });
  const reach = TIMES.burst * (1 + wider);
  if (info.does === 'bursts') hits(enemiesNear(adventure, here, reach), reach, here, true);
  else if (info.does === 'dives') { const [to] = enemiesNear(adventure, here, TIMES.sees); if (to) hits([to], 1.1, { x: to.x, z: to.z }, false); }
  else if (info.does === 'plates') { plateOf(adventure, mine); mine.plate += much; mine.element = element; tellPlate(adventure, player, mine); }
  else {
    const to = hurtNear(adventure, player) ?? (element ? player : null); if (!to) return;
    adventure.news('healingWisp', { by: player.id, to: to.id, ms: TIMES.flies + 350 } satisfies WispNews as unknown as Note);
    later(adventure, player, TIMES.flies, () => {
      if (!adventure.players.has(to.id) || isDown(adventure, to)) return;
      heal(adventure, player, to, round(much), 'balm', null);
      if (!element) return;
      const found = enemiesNear(adventure, to, reach);
      showSweeps(adventure, { by: player.id, x: round(to.x), z: round(to.z), dir: to.facing, reach, arc: Math.PI, heals: true }, [element]);
      put(adventure, player, key, element, found, much, power * TIMES.puts);
    });
  }
}
/** How many more times this piece goes off now, for the Twin Cherry: parts of a time wait until they are a whole one. */
function againOf(adventure: Adventure, player: Player, at: number | undefined): number {
  const read = readOf(adventure, player), more = at === undefined ? 0 : read.twice[at]!; if (!more) return 0;
  const { rest } = mineOf(adventure, player), key = `twice${at}`, all = (rest.get(key) ?? 0) + more, whole = Math.floor(all + 1e-6);
  rest.set(key, all - whole);
  if (whole) adventure.news('newBoard', { went: read.prices.filter(p => p.to === at && patchOf(read.pieces[p.at]!.id)!.price === 'twice').map(p => p.at) } satisfies NewBoardNews as unknown as Note, player);
  return whole;
}
/** Sets off all that these lead to, one step after another, and what a shell repeats. */
function setOff(adventure: Adventure, player: Player, slot: 'weapon' | 'boots' | 'pendant', part: number, spot: Spot | null, wait = 0, again = false) {
  const read = readOf(adventure, player), { pieces, shells } = read;
  for (const { at, step } of read.sets[slot] ?? []) {
    const power = part * STEP ** step, much = power * pushOf(read, slot, at, again), ms = wait + step * TIMES.apart;
    later(adventure, player, ms, () => go(adventure, player, at, much, spot, pieces));
    for (const s of shells) if (s.of === at) { const part = patchOf(pieces[s.at]!.id)!.repeats!; later(adventure, player, ms + TIMES.again, () => { adventure.news('newBoard', { went: [s.at] } satisfies NewBoardNews as unknown as Note, player); go(adventure, player, at, much * part, spot, pieces); }); }
    for (let n = againOf(adventure, player, at); n > 0; n--) later(adventure, player, ms + TIMES.again * n, () => go(adventure, player, at, power * pushOf(read, slot, at, true), spot, pieces));
  }
}
/** How much of it the shells at this piece of gear repeat. */
const shellsAt = (read: Read, slot: 'weapon' | 'boots' | 'pendant') => read.shells.filter(s => s.of === read.gear[slot]).map(s => ({ at: s.at, part: patchOf(read.pieces[s.at]!.id)!.repeats! }));
function act(adventure: Adventure, player: Player, what: Act, spot: Spot | null = null) {
  if (isDown(adventure, player)) return;
  const read = readOf(adventure, player), slot = what === 'shift' ? 'pendant' : what === 'dash' ? 'boots' : 'weapon', worn = wornBy(adventure, player), at = read.gear[slot], part = partOf(what, worn.weapon ?? null, worn.boots ?? null);
  setOff(adventure, player, slot, part, spot);
  if (slot === 'weapon') return;
  const dashes = (more: number) => { if (!player.boots || player.charge >= player.boots.charges) return; const back = Math.min(more, player.boots.charges - player.charge); player.charge += back; adventure.news('dash', { sooner: Math.round(player.boots.recharge * back) }, player); };
  for (let n = againOf(adventure, player, at); n > 0; n--) { setOff(adventure, player, slot, part, spot, TIMES.again * n, true); if (slot === 'boots') dashes(1); }
  for (const shell of shellsAt(read, slot)) {
    if (what === 'shift') setOff(adventure, player, slot, part * shell.part, spot, TIMES.again);
    else dashes(shell.part);
    adventure.news('newBoard', { went: [shell.at] } satisfies NewBoardNews as unknown as Note, player);
  }
}
/** What Shift does wherever it lands: it sets off once all that the pendant's patches trigger, at that spot, and the pendant's element comes to everyone around it. A pendant with an ability of its own calls this when that lands. Until there are any, Shift does it where you stand. */
export function landedAt(adventure: Adventure, player: Player, spot: Spot) {
  if (!NEW.on) return;
  const read = readOf(adventure, player), at = read.gear.pendant, elements = at === undefined ? [] : read.elements[at]!, element = turnOf(mineOf(adventure, player), 'pendant', elements), reach = TIMES.lands * (1 + (at === undefined ? 0 : read.helped[at]!.wider)), power = at === undefined ? 1 : read.strength[at]!;
  showSweeps(adventure, { by: player.id, x: round(spot.x), z: round(spot.z), dir: player.facing, reach, arc: Math.PI, heals: true, rings: true }, element ? [element] : []);
  put(adventure, player, 'pendant', element, enemiesNear(adventure, spot, reach), POWER.bursts * power, partOf('shift', null, null) * power * TIMES.puts);
  act(adventure, player, 'shift', { x: spot.x, z: spot.z });
}
/** Call it once, before the world starts. It can't be taken back on that page. */
export function startNewBoard(more: More | null = null) {
  useNewBoard(more);
  HITS.of = weapon => { if (!isWeapon(weapon)) return 0; const { moves } = WEAPONS[weapon]; return (moves.reduce((sum, m) => sum + m.damage, 0) / moves.reduce((sum, m) => sum + m.time, 0)) * 1000 * (TIMES.alsoHeals[weapon as 'cloud_staff'] ?? 1); };
  for (const kind of Object.keys(RELEASES) as Energy[]) {
    Object.assign(RELEASES[kind], { name: 'Shift', wait: TIMES.shift, costs: 0 });
    (ABILITIES as Record<string, Ability>)[`${kind}_pendant`] = { get wait() { return RELEASES[kind].wait; }, use: (adventure, player) => { landedAt(adventure, player, player); return true; } };
  }
}

USED.push((adventure, player, slot) => {
  if (!NEW.on || slot === 'pendant') return;
  const mine = mineOf(adventure, player), { special } = WEAPONS[weaponOf(wornBy(adventure, player))] as Weapon;
  if (slot === 'offhand') mine.thrown = special?.afar || special?.throws ? adventure.now + TIMES.back : 0;
  else if (slot === 'weapon' && adventure.now < mine.thrown) { mine.thrown = 0; return; }
  act(adventure, player, slot === 'weapon' ? 'finisher' : slot === 'boots' ? 'dash' : 'right');
});
/** Gear with two elements has one of them at a time. */
const inTurn = new WeakMap<Build, Map<string, Build>>();
FOR_NOW.push((adventure, player, build) => {
  if (!NEW.on) return build;
  const two = (['weapon', 'pendant', 'boots'] as const).filter(slot => (build.slots[slot]?.elements.length ?? 0) > 1); if (!two.length) return build;
  const mine = mineOf(adventure, player), now = two.map(slot => turnOf(mine, slot, build.slots[slot]!.elements, false)!), key = now.join(), all = inTurn.get(build) ?? inTurn.set(build, new Map()).get(build)!;
  let made = all.get(key);
  if (!made) { const slots = { ...build.slots }; two.forEach((slot, i) => { slots[slot] = { ...build.slots[slot]!, elements: [now[i]!], element: now[i]! }; }); all.set(key, made = { ...build, slots }); }
  return made;
});
const nextTurn = (adventure: Adventure, player: Player, slot: string) => { const { turns } = mineOf(adventure, player); turns.set(slot, (turns.get(slot) ?? 0) + 1); };
SWUNG.push((adventure, { player }) => { if (NEW.on) nextTurn(adventure, player, 'weapon'); });
WAVED.push((adventure, { player }) => { if (NEW.on) nextTurn(adventure, player, 'weapon'); });
USED.push((adventure, player, slot) => { if (NEW.on && slot === 'boots') nextTurn(adventure, player, 'boots'); });

/** What the hearts of somebody do, each as strong as it is right now. */
const heartsOf = (read: Read) => read.pieces.flatMap((p, at) => { const info = patchOf(p.id); return info?.health ? [{ at, info, strength: read.strength[at]! }] : []; });
BRIGHTER.push((adventure, player) => {
  if (!NEW.on) return 0;
  const read = readOf(adventure, player); if (!read.health) return 0;
  const { health, most } = healthOf(adventure, player), gone = Math.max(0, 1 - health / most);
  return heartsOf(read).reduce((sum, { info, strength }) => sum + ((info.rages?.[0] ?? 0) + (info.grim ?? 0) * gone) * strength, 0);
});
// Before the plates, so that they stop what would really come.
HURTS.push((adventure, player, damage, foe) => {
  if (!NEW.on || damage <= 0) return damage;
  const read = readOf(adventure, player), hearts = read.health ? heartsOf(read) : [], who = foe === undefined ? undefined : impsIn(adventure).get(foe);
  for (const { at, info, strength } of hearts) if (info.stings && who) { put(adventure, player, `p${at}`, turnOf(mineOf(adventure, player), `p${at}`, read.elements[at]!), [who], POWER.bursts, info.stings * strength); adventure.news('newBoard', { went: [at] } satisfies NewBoardNews as unknown as Note, player); }
  return round(damage * (1 + hearts.reduce((sum, { info }) => sum + (info.rages?.[1] ?? 0), 0)));
});
/** Hearts that heal. They do it every so often and not all the time, so that each is a number that people can read. */
function mend(adventure: Adventure, player: Player) {
  const read = readOf(adventure, player); if (!read.health || isDown(adventure, player)) return;
  for (const { at, info, strength } of heartsOf(read)) if (info.mends) for (const to of info.near ? adventure.players.values() : [player]) {
    if (isDown(adventure, to) || Math.hypot(to.x - player.x, to.z - player.z) > (info.near ?? 0) * (1 + read.helped[at]!.wider)) continue;
    const { health, most } = healthOf(adventure, to); if (health < most) heal(adventure, player, to, info.mends * strength * TIMES.mends / 1000, 'balm', null);
  }
}

/** Whether anything repeats the Finisher and the right click. */
const repeats = (read: Read) => read.gear.weapon !== undefined && (read.twice[read.gear.weapon]! > 0 || shellsAt(read, 'weapon').length > 0);
const helpOf = (read: Read, slot: 'weapon') => (read.gear[slot] === undefined ? null : read.helped[read.gear[slot]!]!);
STRUCK.push((adventure, struck) => {
  if (!NEW.on) return;
  const { player, damage, move } = struck, read = readOf(adventure, player), mine = mineOf(adventure, player);
  mine.drunk += damage * (helpOf(read, 'weapon')?.steals ?? 0); mine.lastHit = damage;
  if (move >= WEAPONS[weaponOf(wornBy(adventure, player))].moves.length - 1 && repeats(read)) mine.hit.push(struck);
});
CRITS.push((adventure, player) => { if (NEW.on) { const mine = mineOf(adventure, player); mine.drunk += mine.lastHit * (helpOf(readOf(adventure, player), 'weapon')?.steals ?? 0); } });
HEALED.push((adventure, { player, friend, much, pulse }) => {
  if (!NEW.on || much <= 0 || pulse < WEAPONS[weaponOf(wornBy(adventure, player))].moves.length - 1) return;
  if (repeats(readOf(adventure, player))) mineOf(adventure, player).healed.push({ friend, much });
});
HURTS.push((adventure, player, damage, foe) => {
  if (!NEW.on || damage <= 0) return damage;
  const mine = mineOf(adventure, player), takes = Math.min(damage, plateOf(adventure, mine)); if (!takes) return damage;
  mine.plate -= takes; tellPlate(adventure, player, mine, true);
  const who = foe === undefined ? undefined : impsIn(adventure).get(foe); if (who && mine.element) put(adventure, player, 'plate', mine.element, [who], takes, 1);
  return damage - takes;
});
/** The Finisher or the right click once more, by a ghost, on whoever felt it. */
function echo(adventure: Adventure, player: Player, mine: Mine) {
  const { hit, healed } = mine, now = readOf(adventure, player), again = againOf(adventure, player, now.gear.weapon), /** A Twin Cherry repeats all of it. */ shells = [...shellsAt(now, 'weapon'), ...Array.from({ length: again }, () => ({ at: now.prices.find(p => p.to === now.gear.weapon && patchOf(now.pieces[p.at]!.id)!.price === 'twice')!.at, part: 1 }))], { weapon } = wornBy(adventure, player); mine.hit = []; mine.healed = [];
  if (!weapon || !shells.length || isDown(adventure, player)) return;
  const read = readOf(adventure, player), elements = read.elements[read.gear.weapon!]!;
  for (const { at, part } of shells) {
    adventure.news('newBoard', { went: [at] } satisfies NewBoardNews as unknown as Note, player);
    for (const { friend, much } of healed) later(adventure, player, TIMES.again, () => { if (adventure.players.has(friend.id) && !isDown(adventure, friend)) heal(adventure, player, friend, much * part, 'balm', null); });
    const [first] = hit; if (!first) continue;
    const element = turnOf(mine, 'echo', elements), from = { x: player.x, z: player.z }, near = (who: Struck['who']) => enemiesNear(adventure, who, 0.5).includes(who);
    strike(adventure, player, { item: weapon, slot: 'weapon', move: first.move, element, dir: first.dir, to: { x: first.who.x, z: first.who.z } }, through => {
      const found = hit.filter(h => near(h.who));
      through(from, found.map(h => h.who), who => { harm(adventure, player, who, round(found.find(h => h.who === who)!.damage * part)); }, () => { if (found[0]) put(adventure, player, 'echo', element, found.map(h => h.who), found[0].damage * part, part); });
    });
  }
}

export const newBoard: Feature = {
  gear: true,
  left(adventure, player) { const world = worldOf(adventure); world.people.delete(player); world.due = world.due.filter(d => d.player !== player); },
  step(adventure) {
    if (!NEW.on) return;
    const world = worldOf(adventure);
    for (const player of adventure.players.values()) { const mine = mineOf(adventure, player); if (adventure.now >= mine.mendsAt) { mine.mendsAt = adventure.now + TIMES.mends; mend(adventure, player); } }
    for (const [player, mine] of world.people) {
      if (mine.hit.length || mine.healed.length) echo(adventure, player, mine);
      if (mine.plate) { plateOf(adventure, mine); tellPlate(adventure, player, mine); }
      if (mine.drunk >= 1 && adventure.now >= mine.paysAt) { const much = mine.drunk; mine.drunk = 0; mine.paysAt = adventure.now + TIMES.pays; if (!isDown(adventure, player)) heal(adventure, player, player, much, 'balm', null); }
    }
    if (!world.due.length) return;
    const due = world.due.filter(d => d.at <= adventure.now); world.due = world.due.filter(d => d.at > adventure.now);
    for (const { run } of due) run();
  },
};
