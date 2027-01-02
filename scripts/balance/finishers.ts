// "npm run balance:finishers": how often each weapon does its Finisher, the last blow of its combo, while somebody holds the left mouse button and never stops.
// It runs the game's own code for what a browser does (client/fight.ts, 60 pictures a second) against its own server, so wind-ups, the breath after a combo and hit stop all count.
// "npm run balance:finishers -- moonsliver,bellringer 60" does only these, for 60 seconds each. balance:combos, balance:elements and balance:touch show the same number beside each weapon (`finisherNote`).
import { dashOf } from '../../src/client/dash';
import { fightOf } from '../../src/client/fight';
import { Game } from '../../src/client/game';
import { keepIn, Rows } from '../../src/client/solo/keep';
import type { Adventure } from '../../src/rules/adventure';
import { DASH, STEP_MS } from '../../src/rules/config';
import { middleOf } from '../../src/rules/daytime';
import { boardWith, type Row } from '../../src/rules/features/build';
import { calmDown } from '../../src/rules/features/between';
import { healthOf, hurtPlayer, impsIn, removeImp, spawnFoe, STRUCK, WEAPONS, type Weapon, type WeaponName } from '../../src/rules/features/combat';
import { HARP, isLast, staffOf } from '../../src/rules/features/healing';
import { lay, liftPockets } from '../../src/rules/features/patchwork';
import { ITEMS, type ItemId } from '../../src/rules/items';
import { LANDS, WORLDS } from '../../src/rules/lands';
import type { ServerMessage } from '../../src/rules/protocol';
import { SPIRIT } from '../../src/rules/spirit';
import type { Player } from '../../src/rules/world';
import { Room } from '../../src/server/room';

/** A hair more than a sixtieth of a second, or a blow of 350 ms, which is exactly 21 pictures, would sometimes take 22 by rounding. */
const PICTURE = 16.67, FULL = 1e6;
export interface Held { /** When each blow began, and which of the combo it was. */ swings: { at: number; move: number }[]; /** What landed on an enemy by the weapon itself. */ hits: { at: number; move: number; damage: number; last: boolean; who: object }[]; /** All the health that enemies lost, with everything that patches do. */ dealt: number; /** How often each patch did something. */ acts: Record<string, number>; /** The health that they lost. */ lost: number; seconds: number }

/** Somebody with this on their Patchwork holds the button in front of enemies that stand still and never fall. */
export function hold(rows: readonly Row[], { seconds = 40, foes = 1, far = 0, /** They dash this often, in milliseconds, and go on holding the button. */ dashes = 0, /** Something hits them this often, in milliseconds. */ hurts = 0 } = {}): Held {
  SPIRIT.on = true;
  let now = 1e12, luck = 7; const random = () => { luck = (luck * 16807) % 2147483647; return luck / 2147483647; };
  const weapon = rows[0]![0] as WeaponName, info: Weapon = WEAPONS[weapon], result: Held = { swings: [], hits: [], dealt: 0, acts: {}, lost: 0, seconds };
  let adventure!: Adventure;
  const { save, wild, adventure: kept } = keepIn(new Rows(), WORLDS.isles), room = new Room(LANDS[WORLDS.isles](), save, () => now, wild, { save: kept, testing: true, gear: true, random, moment: () => middleOf('day'), failed: (what: string, error: unknown) => console.error(`Error in ${what}`, error),
    together: (_world: unknown, a: Adventure) => { adventure = a; return { hear() {}, step() {}, joined() {}, left() {} }; } } as never);
  const off = 1e12 - 5000, local = () => now - off, inbox: string[] = [];
  const game: Game = new Game(WORLDS.isles, m => { guest.message(JSON.stringify(m)); return true; }, true), fight = fightOf(game), dash = dashOf(game);
  const guest = room.connect({ send: (text: string) => { inbox.push(text); }, close: (code: number, said: string) => { throw new Error(`${code} ${said}`); } });
  let begun = false;
  const read = () => { for (const text of inbox.splice(0)) {
    const m = JSON.parse(text) as ServerMessage; game.receive(m, local());
    if (m.t === 'welcome') { fight.welcome(); dash.welcome(); }
    if (m.t !== 'news') continue;
    const n = m.news as Record<string, any>;
    if (m.feature === 'combat') { fight.receive(m.news, local()); if (begun && 'swing' in n) result.swings.push({ at: now, move: n.move }); }
    if (m.feature === 'dash') { if (n.known !== undefined) dash.known = n.known; if (n.boots !== undefined) dash.given = n.boots; if (n.ready && dash.boots) dash.charge = dash.boots.charges; }
    if (begun && m.feature === 'between') { const item = n.chain?.item ?? n.moment?.item; if (item) result.acts[item] = (result.acts[item] ?? 0) + 1; }
  } };
  guest.message(JSON.stringify({ t: 'hello', name: 'Ada' })); read();
  const you = [...adventure.players.values()][0]!, count: Partial<Record<ItemId, number>> = { needle: 1 };
  for (const [item] of rows) if ((item as string) !== 'fists') count[item as ItemId] = (count[item as ItemId] ?? 0) + 1;
  adventure.give(you, count); liftPockets(adventure, you, 40); lay(adventure, you, boardWith(rows.filter(r => (r[0] as string) !== 'fists'))); calmDown(you);
  const ahead = info.moves.at(-1)!.ahead ?? info.ahead, away = far || (info.reach > 5 ? 3.5 : ahead ? ahead + 0.3 : 1.35), all: ReturnType<typeof spawnFoe>[] = [], had: number[] = []; let hurt = 0;
  const stands = () => {
    for (const imp of [...impsIn(adventure).values()]) if (!all.includes(imp)) removeImp(adventure, imp);
    for (let i = 0; i < foes; i++) {
      const a = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.55, x = you.x + Math.sin(a) * away, z = you.z + Math.cos(a) * away;
      const foe = all[i] ??= spawnFoe(adventure, 'imp', x, z, null, 0)!;
      if (begun && had[i]) result.dealt += Math.max(0, had[i]! - foe.hp);
      foe.rests = true; if (foe.state === 'sprout') foe.state = 'idle'; foe.hp = had[i] = FULL; foe.x = foe.home.x = x; foe.z = foe.home.z = z; foe.vx = foe.vz = 0; foe.target = null;
    }
    if (begun && hurts && now >= hurt) { hurt = now + hurts; hurtPlayer(adventure, you, 20, 0, 0); }
    const hero = healthOf(adventure, you) as { health: number; most: number }; if (begun) result.lost += hero.most - hero.health; hero.health = hero.most;
  };
  const heard = (_: Adventure, { player, who, move, damage }: { player: Player; who: object; move: number; damage: number }) => { if (begun && player === you && _ === adventure) result.hits.push({ at: now, move, damage, last: isLast(adventure, you, move), who }); };
  STRUCK.push(heard as never);
  let steps = 0, presses = false, leapt = 0; const from = now;
  const run = (ms: number) => { for (const until = now + ms; now < until;) {
    now += PICTURE;
    while (now - from >= (steps + 1) * STEP_MS) { steps++; stands(); room.step(); }
    read();
    const t = local(), foe = all[0];
    game.face = 0;
    // As ui/features/combat.ts does while the button is down.
    if (presses && foe) {
      if (fight.channels) fight.channel = true;
      const at = { x: foe.x, z: foe.z };
      if (!fight.busy(game.you, t)) fight.want(t, true);
      fight.holds(t, true);
      const bow = fight.follow(t, at); if (bow) guest.message(JSON.stringify({ t: 'ask', feature: 'bow', ask: bow }));
      const ask = fight.punch(t, at); if (ask) { game.hurry(); guest.message(JSON.stringify({ t: 'ask', feature: 'combat', ask })); }
    }
if (begun && dashes && now - leapt > dashes) { leapt = now; dash.want(t); }
    // As ui/features/dash.ts does: to one side and back.
    const move = { dx: Math.floor(now / dashes) % 2 ? 1 : -1, dz: 0 };
    game.advance(t, PICTURE, () => { if (!dashes) return null; if (dash.start(t, move, 0)) fight.dashed(game.you, t, dash.flew); return dash.active ? dash.step() : null; }); dash.frame(PICTURE, t); fight.frame(t, PICTURE); read();
  } };
  run(2500); presses = begun = true; run(seconds * 1000); begun = false;
  STRUCK.splice(STRUCK.indexOf(heard as never), 1); guest.closed();
  return result;
}

export interface Finishers { /** How many blows the combo has, the Finisher too. */ blows: number; /** From one Finisher to the next, in seconds. */ every: number; perMinute: number; /** What one Finisher does to one enemy, against a usual blow of this weapon. */ times: number; /** What part of all its damage that is. */ share: number; second: number }
/** Which of its blows is the Finisher, counted from 0. */
export const finisherAt = (weapon: WeaponName): number => WEAPONS[weapon].moves.length - 1;
const mean = (all: readonly number[]) => all.reduce((a, b) => a + b, 0) / all.length;
/** All of it for one weapon without any patch. */
export function finishersOf(weapon: WeaponName, seconds = 40): Finishers {
  const { swings, hits } = hold([[weapon, 2, 2, 0], ['leather_boots', 6, 6, 0]] as Row[], { seconds }), blows = staffOf(weapon)?.pulses.length ?? WEAPONS[weapon].moves.length, beam = weapon === 'bloom_staff';
  const begins = (beam ? hits : swings).filter(s => s.move === blows - 1).map(s => s.at), every = (begins.at(-1)! - begins[0]!) / (begins.length - 1) / 1000;
  const done = new Map<number, number[]>(), put = (move: number, damage: number) => { done.set(move, [...done.get(move) ?? [], damage]); }, contact = (move: number) => WEAPONS[weapon].moves[move]!.contact - 2 * PICTURE;
  if (beam) for (const { move, damage } of hits) put(move, damage);
  // Each blow up close says itself which one it was. Some arrows of a Finisher count as usual hits for patches, so those go to the shot before them.
  else swings.slice(0, -1).forEach(({ at, move }, i) => { const next = swings[i + 1]!, far = weapon.endsWith('bow'); put(move, hits.filter(h => (far ? h.at >= at + contact(move) && h.at < next.at + contact(next.move) : h.move === move && h.at >= at && h.at < next.at + 200)).reduce((sum, h) => sum + h.damage, 0)); });
  // The harp's notes are still on their way as the next ones leave, so those go by how often they bounce.
  if (weapon === 'moonwood_lantern') HARP.throws.forEach(({ damage, hops }, i) => done.set(i, [damage * hops / 2]));
  const all = Array.from({ length: blows }, (_, i) => mean(done.get(i)!)), each = all.at(-1)!, others = all.slice(0, -1);
  return { blows, every, perMinute: 60 / every, times: each / mean(others), share: each / (each + others.reduce((a, b) => a + b, 0)), second: hits.reduce((sum, h) => sum + h.damage, 0) / seconds };
}
/** For the heading of other scripts. */
const noted = new Map<string, string>();
/** For the headings of other scripts. What gives a fixed amount for each Finisher is worth more on a weapon that does them often. */
export const finisherNote = (weapon: string): string => { const was = noted.get(weapon) ?? `${finishersOf(weapon as WeaponName, 20).perMinute.toFixed(0)} Finishers a minute`; noted.set(weapon, was); return was; };
export const nameOf = (weapon: string): string => (weapon === 'fists' ? 'Fists' : ITEMS[weapon as ItemId].name);
