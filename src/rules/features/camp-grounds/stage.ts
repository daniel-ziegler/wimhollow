// What a camp is made of: stakes, gates that fall, enemies that wake together, things that can be hit, and ground that is about to hurt.
// Each camp has a file of its own beside this one and only says what stands where and what happens. index.ts runs them.
// What stands there is saved with the world. A stage finds it again by its place, so it can be taken down while nobody is near and built once more.
import type { Adventure } from '../../adventure';
import { campAt, capsOf, isAtCamp, localTo, onSite, type CampSite } from '../../camps-land';
import { nextNight } from '../../daytime';
import { deckMiddle, GROUNDS, type At, type GameIsle } from '../../isles-land';
import { type ItemId, type Items } from '../../items';
import { far } from '../../numbers';
import type { LandmarkLook, Thing } from '../../things';
import type { Player } from '../../world';
import { isIn, type Mark } from '../bosses/marks';
import { standUp } from '../combat';
import { addFoe, canFight, harm, hurtPlayer, impsIn, isDown, removeFoe, removeImp, rouse, spawnFoe, stun, type Foe } from '../combat';
import { luckyFind } from '../drops';
import type { Imp } from '../imps';
import { fullHealth, kindOf, type ImpKind } from '../kinds';
import { ease, FULL } from '../kinds/dread';
import { fitTo, fitWithout, peopleIn } from '../kinds/for-few';
import { Helpers } from '../helpers';
import { lastsAt } from '../kinds/lasting';
import { FEW_PEOPLE, type Few } from './few-people';
import { treasureIn } from './treasures';
import { gainXp } from '../levels';
import { rankOf, TIER_IDS, type TierId } from '../kinds/ranks';

type Spot = { readonly x: number; readonly z: number };
/** Who is there and where: its kind, its step on the ladder, and the spot. */
export type Who = readonly [kind: ImpKind, tier: TierId, right: number, up: number, /** So much of the health that its step would give it, for camps of few people. */ lasts?: number, /** Which Champion it is, from 1 on. */ level?: number];
/** For how many people a camp is, and what everyone there gets for it. It is there once a night, so it is worth more than a camp that is soon full again. */
export interface Camp {
  readonly name: string;
  /** What it is about, in a few words: what a group has to do differently here than elsewhere. */
  readonly idea: string;
  /** The same at length, for whoever tries it. */
  readonly line: string;
  readonly people: string;
  /** So many people it is tried with, by the computer (npm run balance:league with AIMED=1). */
  readonly group: 2 | 3 | 4;
  /** The level that it is meant for: 6 is after the Wartlock with wooden weapons, 10 with silver ones, 13 and 15 on the way to the end, and 16 is the highest. */
  readonly level: 6 | 10 | 13 | 15 | 16;
  /** What it is for a good group of that level. struggle: they get through, but have to work for it. hard: they lose now and then. deadly: they mostly lose. */
  readonly kind: 'struggle' | 'hard' | 'deadly';
  /** small: a single group in an enclosure. large: two to four times the usual, with several ways. */
  readonly size: 'small' | 'medium' | 'large';
  /** Its Elites go easy on somebody who has come alone. It settles by itself who two and three people meet. Camps that are meant for one or two do so by themselves (`suit`). */
  readonly eases?: true;
  /** For one or two people, each group that comes later lacks its second enemy, and the others are one rank lower (`cameFor`). */
  readonly fewer?: true;
  /** Its Elites grow stronger with the third, fourth and fifth person, and aren't in full strength for three already (`FEW` in kinds/dread.ts). Camps for one or for two people do that anyway, and so does every camp for a group without a shield or without somebody who heals. */
  readonly steps?: true;
  /** The silk in its last chest. The treasure of its land comes on top (treasures.ts), and nothing else: Tobias wants no odds and ends there. */
  readonly gives: Items;
  /** XP for everyone there at the end, if it is another amount than its level gives (`CLEARED`). */
  readonly xp?: number;
  /** With a find that each person doesn't have yet, if there is one. */
  readonly rare?: true;
  /** What else there is to get, in words. */
  readonly bonus?: string;
  build(stage: OnStage): void;
}
/** What is over in a camp until the next night: its squads by the order they were built in, the chests that gave something, and whether all of it is. */
export interface Beaten { readonly until: number; readonly squads: readonly number[]; readonly chests: readonly number[]; readonly done: boolean }
export const noteOf = (id: GameIsle) => `camp:${id}`;
/** What a camp gave while someone had lost their connection in the middle of it. They get it once they are back. */
export interface Missed { readonly items: Items; readonly xp: number; /** With a find that they don't have yet. */ readonly rare: boolean }
export const missedNote = (key: string) => `camp-missed:${key}`;
/** Whoever drops out of a camp still counts as there for so long, in milliseconds. */
const AWAY = 3 * 60_000;
/** News that holds until the next of its kind. Whoever comes later hears the last one. */
const LASTS: ReadonlySet<IsleNews['t']> = new Set<IsleNews['t']>(['state', 'asleep', 'links', 'lamps', 'way', 'ball']);
/** News reaches whoever is this near, in tiles. */
const HEARD = 60;
/** How dangerous the part of the game is that these camps are for, see kinds/lasting.ts. They were tuned with it, so it is the same for all of them and doesn't grow while people play. */
const DANGER = 0.4;
const STRONG = TIER_IDS.indexOf('elite');
/** Bosses of a camp take this part of their health from what the camp itself does, and all others that. */
const TAKES = { strong: 0.12, small: 0.5 } as const;
/** For each friend who is there at the end, everyone gets this much more of what a camp gives, for up to so many friends. From so many people on there is a rare find too, in every camp. */
const NUMBERS: Readonly<Record<number, string>> = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six' };
const FRIENDS = { more: 0.25, most: 3, rare: 3 } as const;
/** The XP that everyone there gets for a beaten camp, by its level, on top of what its enemies give. The ways there take long, so without it hunting around home was three times as fast. */
export const CLEARED = { 6: 150, 10: 350, 13: 480, 15: 550, 16: 550 } as const;
/** A friend this near counts, in tiles from the middle of a camp, so that nobody waits outside to make it easier. */
const ALONE = 60;
/** From this near to one that fights, the others of its squad come along. */
const TOGETHER = 10;

/** The browser stops people at it too, see client/ui/features/isles.ts. */
export function keepsOut(adventure: Adventure, ball: { x: number; z: number; radius: number } | null, foes: readonly Imp[]) {
  const { land } = adventure;
  land.setBodies(BALL, ball ? [ball] : []);
  if (!ball) return;
  adventure.keepAllOut(p => far(p, ball) <= ball.radius + 1);
  for (const o of foes) {
    const gap = far(o, ball) || 0.01, need = ball.radius + kindOf(o).radius;
    if (gap >= need) continue;
    const x = ball.x + (o.x - ball.x) / gap * need, z = ball.z + (o.z - ball.z) / gap * need;
    if (land.isFree(x, z)) { o.x = x; o.z = z; }
  }
}
export const BALL = 'camp-ball';

const MILDER: { readonly [T in TierId]?: TierId } = { master: 'elite', elite: 'veteran' };
/** Who of those really comes, for so many people. In a camp with `fewer`, one or two people don't meet the second of each wave, and the others are one rank lower. Without the weakest instead, pairs of computer players won 9% of the fights. This way they win about 80%, as four people do (`SIZE=2 npm run balance:league`). The lab's own stage asks this too (isles/stage.ts). */
export const cameFor = (camp: Camp, people: number, all: readonly Who[]): readonly Who[] =>
  (camp.fewer && people < 3 ? all.filter((_, n) => n !== 1).map(([kind, tier, ...rest]): Who => [kind, MILDER[tier] ?? tier, ...rest]) : all);

export class Squad {
  readonly foes: Imp[] = [];
  /** They notice nobody by themselves. */
  sleeps = false;
  /** So many of it are still on their way (`come`). */
  due = 0;
  constructor(readonly near: number) {}
  get left() { return this.foes.filter(f => f.hp > 0).length + this.due; }
  get fights() { return this.foes.some(f => f.hp > 0 && f.target !== null); }
}
export interface Gate { readonly posts: readonly Thing[]; readonly open: boolean; fall(): void }
/** What browsers hear about a camp. */
export type IsleNews =
  | { t: 'mark'; mark: Mark; ms: number; /** Nobody is hit there, though it lies in the mark. */ safe?: readonly Spot[] }
  | { t: 'burst'; x: number; z: number; radius: number }
  | { t: 'bump'; id: number }
  | { t: 'sound'; what: 'horn' | 'gate' | 'storm' | 'break' | 'shatter' | 'coin' | 'out' | /** Nobody is left there. */ 'cleared' }
  | { t: 'links'; links: readonly (readonly [x: number, z: number, look: StoneLook, to: number, /** Where that one lives, for whoever is too far away to see it. */ home: readonly [x: number, z: number]])[] }
  | { t: 'heals'; id: number }
  /** The stones that still glow: how much is left of each, from 1 to 0, and whether those who fight near it hold it together. */
  | { t: 'lamps'; lamps: readonly (readonly [id: number, x: number, z: number, look: StoneLook, left: number, held: boolean])[] }
  | { t: 'asleep'; ids: readonly number[] }
  /** The gate at the end of a camp: where it is, whether it is open, and where the last few are who keep it shut. */
  | { t: 'way'; gate: Spot; open: boolean; last: readonly Spot[] }
  | { t: 'begin' }
  /** Something large that rolls: where it is, how thick, and how many people push it. Null once it is gone. */
  | { t: 'ball'; ball: { x: number; z: number; radius: number; pushed: number } | null }
  | { t: 'state'; isle: GameIsle; says: string; left: number; done: boolean };
export type LampLook = 'lampred' | 'lampgold' | 'lampteal';
/** The glowing stones of the camp in lamps.ts, which those two messages are about. */
export type StoneLook = 'stonered' | 'stonegold' | 'stoneteal';
/** A heap of food in the camp before the Pandragon. */
export type HoardLook = 'hoardred' | 'hoardgold' | 'hoardgreen';

/** The turn of a thing whose front looks at the camera, in quarter turns. */
export const FRONT = 0.467;
/** From this far out on the water a boat floats, and isn't pulled up onto logs. */
const AFLOAT = -0.6;
/** How far the stairs of a high step reach down from its rim, as they are drawn in client/view/features/isle-shapes.ts. */
const HIGH_STAIRS = 4.5;

/** What a camp's file may use of its stage. The lab has a stage of its own for the same camps (isles/stage.ts), each on a small island. */
export type OnStage = Omit<Stage, 'site' | 'over' | 'openedOne' | 'left' | 'back'>;
export class Stage {
  private readonly targets = new Map<number, Foe>();
  private readonly squads: Squad[] = [];
  private readonly steps: (() => void)[] = [];
  private readonly laters: { at: number; run(): void }[] = [];
  private told = '';
  private asleep = '';
  /** What it says in the panel right now. */
  says = '';
  /** Where it goes on from here once all are beaten, said after everything that is said then. */
  leads = '';
  done = false;
  /** What else the chest gives, on top of what the camp always gives. */
  extra: Items = {};
  readonly id: GameIsle;
  /** What stood here before, by its place. */
  private readonly stood = new Map<string, Thing>();
  /** While it is being built, all that is put there stays when the stage goes. */
  private building = true;
  private readonly beaten: { until: number; squads: Set<number>; chests: Set<number> };
  /** bare: only what stands there, for a new world. */
  constructor(readonly adventure: Adventure, readonly site: CampSite, readonly camp: Camp, private readonly bare = false) {
    this.people = peopleIn(adventure);
    const id = this.id = site.id, kept = adventure.recall(noteOf(id)) as Beaten | undefined, valid = kept && adventure.moment < kept.until ? kept : null;
    this.beaten = { until: valid?.until ?? nextNight(adventure.moment), squads: new Set(valid?.squads), chests: new Set(valid?.chests) };
    this.done = valid?.done ?? false;
    for (const kind of ['landmark', 'camp_chest'] as const) for (const thing of adventure.thingsOf(kind)) if (thing.state.camp === id) this.stood.set(`${kind},${thing.x},${thing.z}`, thing);
    this.news({ t: 'begin' });
    for (const [a, b, r, u] of GROUNDS[id].boards ?? []) { const long = Math.hypot(r - a, u - b), way = [(r - a) / long, (u - b) / long] as const; for (let n = 0; n <= long + 0.6; n += 0.6) for (const side of [-1.2, -0.6, 0, 0.6, 1.2]) { const { x, z } = this.at(a + way[0] * n - way[1] * side, b + way[1] * n + way[0] * side); adventure.clearGround(x, z); } }
    const drops = (adventure.land.map.wild?.drops ?? []).filter(d => d.stairs[0] && campAt(adventure.land.map, d.stairs[0].x, d.stairs[0].z) === site);
    /** Where a boardwalk comes out at the foot of stairs, so that both are drawn as joined. */
    let meets = '';
    drops.forEach((drop, n) => { for (const { x, z, dx, dz } of drop.stairs) {
      const high = drop.high > 3, foot = localTo(site, x + dx * HIGH_STAIRS, z + dz * HIGH_STAIRS);
      for (const [, , r, u] of high ? GROUNDS[id].boards ?? [] : []) if (Math.hypot(r - foot[0], u - foot[1]) < 4.2) meets = foot.map(k => k.toFixed(2)).join();
      this.stand(drop.high > 3 ? 'stairhigh' : GROUNDS[id].stairs?.[n] ?? 'stairlogs', { x, z }, Math.atan2(dx, dz) / (Math.PI / 2));
    } });
    if (GROUNDS[id].boards) this.stand('boards', this.at(...deckMiddle(id)), 0, { deck: id, ...(meets && { meets }) });
    GROUNDS[id].stands.forEach(([r, u, kind, size = 1], n) => { if (kind === 'mushroom') this.put(size < 1 ? 'smallcaps' : n % 2 ? 'bigcap' : 'bigcapred', r, u, FRONT + n * 0.13); });
    capsOf(site).forEach(([r, u], n) => this.put(n % 3 === 1 ? 'ringcapred' : 'ringcap', Math.round(r * 10) / 10, Math.round(u * 10) / 10, FRONT + n * 0.13));
    this.put('callhorn', ...site.horn, FRONT);
    camp.build(this);
    this.stands = true;
    this.building = false;
    // Whatever a fight left behind when the world stopped in the middle of it.
    for (const old of this.stood.values()) adventure.remove(old);
    this.first = this.squads.length;
    if (this.done) this.says = `This camp is beaten. They are back tomorrow night.${this.leads && ` ${this.leads}`}`;
  }
  /** How many squads it began with. Others only come as something happens. */
  private first = 0;
  private remember() { this.renew(); const { until, squads, chests } = this.beaten; this.adventure.remember(noteOf(this.id), { until, squads: [...squads], chests: [...chests], done: this.done && !this.late }); }
  /** The squads that are written down already, in this visit. */
  private readonly noted = new Set<number>();
  /** People were in the middle of it when a night began. What they finish then still counts for the day before, and the camp is full for the new night. */
  private late = false;
  /** As soon as a night begins, nothing that was beaten or opened before it counts any more. Who is there now stays as it is until everyone has left. */
  private renew() {
    if (!this.over) return;
    const { beaten } = this;
    this.late = this.done || beaten.squads.size > 0 || beaten.chests.size > 0;
    beaten.until = nextNight(this.adventure.moment); beaten.squads.clear(); beaten.chests.clear();
  }
  /** Whether a night has begun since. Then all of it is back, once nobody is near. */
  get over() { return this.adventure.moment >= this.beaten.until; }

  get now() { return this.adventure.now; }
  at(right: number, up: number) { const { x, z } = onSite(this.site, [right, up]); return { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 }; }
  news(news: IsleNews) { if (LASTS.has(news.t)) this.last.set(news.t, news); if (!this.bare) for (const p of this.adventure.players.values()) if (this.hears(p)) this.adventure.news('isles', news as never, p); }
  private hears(p: Player) { return far(p, this.site) < HEARD + (this.camp.size === 'large' ? 26 : 0); }
  /** How everything stands, for whoever comes later, and who has heard it. */
  private readonly last = new Map<IsleNews['t'], IsleNews>();
  private readonly greeted = new Set<Player>();
  private greet() {
    for (const p of this.greeted) if (!this.hears(p) || this.adventure.players.get(p.id) !== p) this.greeted.delete(p);
    for (const p of this.adventure.players.values()) if (!this.greeted.has(p) && this.hears(p)) { this.greeted.add(p); for (const news of this.last.values()) this.adventure.news('isles', news as never, p); }
  }
  private holds(at: Spot) { return isAtCamp(this.adventure.land.map, this.site, at.x, at.z); }
  /** How far up the screen from the middle something is. */
  upOf(at: Spot) { return localTo(this.site, at.x, at.z)[1]; }
  /** Everyone in this camp, also who is knocked out. */
  get here(): Player[] { return [...this.adventure.players.values()].filter(p => this.holds(p)); }
  /** Whether only one person is around, also a little outside of the camp. Then a small camp may go easier on them. */
  get alone() { return this.around < 2; }
  /** Three or more, and nobody around has a shield or heals. */
  get fightersOnly(): boolean { return this.around > 2 && !this.helpers; }
  private get around(): number { return [...this.adventure.players.values()].filter(p => far(p, this.site) < ALONE).length; }
  /** How many of the two are around: somebody with a shield, and somebody with a weapon that heals friends. Settled between fights, see Helpers. What it changes meets only enemies that nobody has hurt yet. */
  private helpers = 2; private readonly help = new Helpers();
  private countHelpers(fights: boolean) {
    const around = [...this.adventure.players.values()].filter(p => far(p, this.site) < ALONE);
    this.helpers = fights ? this.help.during(this.adventure, around) : this.help.settle(this.adventure, around);
  }
  /** Who dropped out of the game while they were in this camp, by their key, and when. */
  private readonly away = new Map<string, number>();
  left(player: Player) { if (!this.done && this.holds(player)) this.away.set(this.adventure.key(player), this.now); }
  back(player: Player) { this.away.delete(this.adventure.key(player)); }
  private get missing(): string[] { return [...this.away].filter(([, at]) => this.now - at < AWAY).map(([key]) => key); }
  private owe(items: Items, xp: number, rare: boolean) {
    for (const key of this.missing) {
      const old = this.adventure.recall(missedNote(key)) as Missed | undefined, all: Items = { ...old?.items };
      for (const [item, many] of Object.entries(items) as [ItemId, number][]) all[item] = (all[item] ?? 0) + many;
      this.adventure.remember(missedNote(key), { items: all, xp: (old?.xp ?? 0) + xp, rare: rare || !!old?.rare });
    }
  }
  /** Those who can fight. */
  get able(): Player[] { return this.here.filter(p => !isDown(this.adventure, p)); }
  nearest(to: Spot, within = Infinity): Player | null { return this.able.filter(p => far(p, to) < within).sort((a, b) => far(a, to) - far(b, to))[0] ?? null; }
  each(run: () => void) { this.steps.push(run); }
  later(ms: number, run: () => void) { this.laters.push({ at: this.now + ms, run }); }

  put(look: LandmarkLook, right: number, up: number, turn = 0): Thing { return this.stand(look, this.at(right, up), turn); }
  private stand(look: LandmarkLook, { x, z }: Spot, turn = 0, more: { deck?: GameIsle; meets?: string } = {}): Thing {
    if (look === 'boat' && (this.adventure.land.map.wild?.shore(x, z) ?? 0) < AFLOAT) look = 'boatafloat';
    const thing = this.found('landmark', x, z, { look, turn, camp: this.id, ...more });
    if (!this.building) this.passing.push(thing);
    return thing;
  }
  /** Things that are only there for a fight. */
  private readonly passing: Thing[] = [];
  /** What stood at this place before, as it was at first, or else a new one. */
  private found(kind: 'landmark' | 'camp_chest', x: number, z: number, state: Thing['state']): Thing {
    const key = `${kind},${x},${z}`, old = this.stood.get(key);
    if (!old) { this.adventure.clearGround(x, z); return this.adventure.add(kind, x, z, state); }
    this.stood.delete(key);
    if (Object.entries(state).some(([name, value]) => old.state[name] !== value)) this.adventure.change(old, state);
    return old;
  }
  change(thing: Thing, look: LandmarkLook) { if (!this.bare && this.adventure.things.has(thing.id)) this.adventure.change(thing, { look }); }
  private row(look: LandmarkLook, spots: readonly At[], apart: number, turn?: number): Thing[] {
    return spots.slice(1).flatMap(([r, u], i) => { const [a, b] = spots[i]!, parts = Math.max(1, Math.round(Math.hypot(r - a, u - b) / apart)); return Array.from({ length: parts + (i === spots.length - 2 ? 1 : 0) }, (_, n) => this.put(look, a + (r - a) * n / parts, b + (u - b) * n / parts, turn ?? n % 4)); });
  }
  /** Stakes from spot to spot, close enough together that nobody gets through. */
  fence(...spots: At[]) { this.row('stakes', spots, 0.86); }
  /** A palisade from spot to spot, whose posts stand in line. Every fourth piece has a painted shield. */
  palisade(...spots: At[]) {
    spots.slice(1).forEach(([r, u], i) => {
      const [a, b] = spots[i]!, parts = Math.max(1, Math.round(Math.hypot(r - a, u - b))), turn = FRONT + Math.atan2(u - b, r - a) / (Math.PI / 2);
      for (let n = 0; n < parts; n++) this.put(n % 4 === 2 ? 'wallface' : 'wall', a + (r - a) * (n + 0.5) / parts, b + (u - b) * (n + 0.5) / parts, turn);
    });
  }
  /** Set once all of it is there: what is open already as somebody comes makes no sound. */
  private stands = false;
  /** The same until something makes it fall. */
  gate(from: At, to: At, shut: LandmarkLook = 'stakes', fallen: LandmarkLook = 'stakesdown'): Gate {
    const posts = this.row(shut, [from, to], shut === 'stakes' ? 0.86 : 1.1, shut === 'stormdoor' ? FRONT + Math.atan2(to[1] - from[1], to[0] - from[0]) / (Math.PI / 2) : undefined), own = this;
    let open = false;
    return { posts, get open() { return open; }, fall() { if (open) return; open = true; for (const p of posts) own.change(p, fallen); if (own.stands) own.news({ t: 'sound', what: shut === 'stormdoor' ? 'storm' : 'gate' }); } };
  }

  private get fighters(): Few | undefined { return this.people > 2 && !this.helpers ? FEW_PEOPLE[this.id]?.none : undefined; }
  /** What one or two people get less of here, for the camps in few-people.ts. */
  private get less(): Few | undefined { return this.fighters ?? FEW_PEOPLE[this.id]?.[(this.people < 3 ? this.people : Math.min(5, Math.max(3, this.around))) as 1]; }
  /** So many times as long takes whatever this camp does by the clock. */
  get slower(): number { return this.less?.slower ?? 1; }
  /** Who of a group really comes, for the people who are in the world. whole: all of them, and only their ranks change. */
  comers(all: readonly Who[], whole = false): readonly Who[] {
    const { less } = this;
    if (!less) return all;
    const who = whole ? all : all.slice(0, Math.ceil(all.length * less.part));
    return less.milder ? who.map(([kind, tier, ...rest]): Who => [kind, MILDER[tier] ?? tier, ...rest]) : who;
  }
  /** whole: none of them may be missing. chosen: `comers` was asked already. */
  squad(all: readonly Who[], { near = 7, sleeps = false, whole = false, chosen = false }: { near?: number; sleeps?: boolean; whole?: boolean; chosen?: boolean } = {}): Squad {
    const who = chosen ? all : this.comers(all, whole);
    const squad = new Squad(near);
    squad.sleeps = sleeps;
    this.squads.push(squad);
    for (const one of who) this.foe(squad, one);
    return squad;
  }
  /** Whether this squad fell already since the last night began, for whatever else belongs to it. */
  wasBeaten(squad: Squad) { return this.beaten.squads.has(this.squads.indexOf(squad)); }
  /** One more for a squad, or nobody if they are beaten for today. goal: where it walks as long as nobody hits it. */
  foe(squad: Squad, [kind, tier, right, up, part = 1, level = 1]: Who, { goal, lasts = part }: { goal?: { x: number; z: number }; lasts?: number } = {}): Imp | null {
    if (this.bare || this.done || (this.building && this.beaten.squads.has(this.squads.indexOf(squad)))) return null;
    const { adventure } = this, want = this.at(right, up), rank = rankOf(tier, level);
    for (let i = 0; i < 40; i++) {
      const out = Math.sqrt(i) * 0.4, x = want.x + Math.sin(i * 2.4) * out, z = want.z + Math.cos(i * 2.4) * out, imp = spawnFoe(adventure, kind, x, z, goal ? { goal, reach: 0 } : null, rank, lastsAt(kind, DANGER, rank) * lasts);
      if (!imp) continue;
      const front = this.at(right, up - 1); imp.facing = Math.atan2(front.x - want.x, front.z - want.z);
      if (squad.sleeps) { imp.rests = true; imp.stroll = { x, z, until: Infinity }; }
      if (level > 1) imp.dropsAs = rankOf(tier);
      imp.climbs = true; squad.foes.push(imp); this.suit(imp);
      return imp;
    }
    return null;
  }
  /** For how many people its Elites are made easier now, FULL for not at all (`ease`). In a camp that is meant for one or two people, also if more can come, that goes for up to four, so that a friend never makes it harder. With fewer people in the world than it is meant for, its Elites are as for those who are there. */
  private get few(): number {
    const { eases, people } = this.camp, says = people.toLowerCase(), fewest = says.startsWith('one') ? 1 : says.startsWith('two') ? 2 : this.camp.steps || this.helpers < 2 ? 3 : FULL;
    if (eases) return this.alone ? 1 : FULL;
    if (this.people < Math.min(3, fewest)) return this.people;
    if (this.fighters) return 2;
    return Math.max(fewest, Math.min(4, this.around));
  }
  /** That is settled before the first blow and stays so, also when a friend comes later. */
  private suit(imp: Imp) {
    if (ease(imp, this.few)) imp.hp = fullHealth(kindOf(imp), imp, true);
    const says = this.camp.people.toLowerCase();
    const small = this.camp.eases || says.startsWith('one'), two = says.startsWith('two');
    fitTo(imp, small ? 'small' : two ? 'camp' : this.camp.fewer ? 'fewer' : 'large', this.people, true, small || two ? undefined : fitWithout(this.around, this.helpers));
  }
  /** How many people it is made for now (kinds/for-few.ts). It stays so for as long as anybody fights here, also for those who come later. */
  private people: number;
  /** One that fell gets up again there and goes for the closest person. lasts: with that part of its health. It gives nothing more. */
  again(squad: Squad, kind: ImpKind, tier: TierId, at: Spot, lasts: number): Imp | null {
    if (this.bare || this.done) return null;
    const rank = rankOf(tier), free = this.adventure.land.nearestFree(at.x, at.z), imp = spawnFoe(this.adventure, kind, free.x, free.z, null, rank, lastsAt(kind, DANGER, rank) * lasts);
    if (imp) { imp.climbs = imp.regrown = true; squad.foes.push(imp); this.suit(imp); const who = this.nearest(imp); if (who) rouse(this.adventure, [imp], who); }
    return imp;
  }
  wake(squad: Squad, foes: readonly Imp[] = squad.foes) {
    if (foes.length === squad.foes.length) squad.sleeps = false;
    for (const imp of foes) if (imp.rests) { imp.rests = false; imp.stroll = { x: imp.x, z: imp.z, until: 0 }; const who = this.nearest(imp); if (who && imp.hp > 0) rouse(this.adventure, [imp], who); }
  }
  /** Once the first of a squad has less than this part of its health left, and only while it fights. With 0, once it has fallen. */
  below(squad: Squad, part: number, run: () => void) {
    const [boss] = squad.foes;
    if (!boss) return;
    const full = fullHealth(kindOf(boss), boss, true);
    let was = false;
    this.each(() => { if (!was && (boss.hp <= 0 || (boss.target !== null && boss.hp < full * part))) { was = true; run(); } });
  }
  /** More of them come: the ground bursts where each stands up a moment later, and then all go for people. */
  come(all: readonly Who[], says: string, ready?: (squad: Squad) => void) {
    const who = this.comers(cameFor(this.camp, this.around, all)), apart = this.less?.apart ?? 0;
    this.says = says; this.news({ t: 'sound', what: 'horn' });
    const marks = (some: readonly Who[]) => { for (const [, , r, u] of some) this.news({ t: 'mark', mark: { shape: 'spot', ...this.at(r, u), radius: 0.9 }, ms: 1100 }); }, first = apart ? who.slice(0, 1) : who;
    const bursts = (imps: readonly Imp[]) => { for (const imp of imps) this.news({ t: 'burst', x: imp.x, z: imp.z, radius: 1.2 }); };
    marks(first);
    this.later(1100, () => {
      const squad = this.squad(first, { near: 40, chosen: true });
      bursts(squad.foes); this.send(squad);
      who.slice(first.length).forEach((one, n) => { squad.due++; this.later((n + 1) * apart - 1100, () => marks([one])); this.later((n + 1) * apart, () => { squad.due--; const imp = this.foe(squad, one); if (imp) bursts([imp]); this.send(squad); }); });
      ready?.(squad);
    });
  }
  /** Whoever fights one group at a time never sees these. Once two of the groups fight at the same time, the noise brings more, once. A last one that is left over doesn't count. */
  noise(squads: readonly Squad[], who: readonly Who[], says: string) {
    let was = false;
    this.each(() => { if (!was && squads.filter(q => q.fights && q.left > 1).length > 1) { was = true; this.come(who, says); } });
  }
  /** All of them go for the closest person, wherever that is. */
  send(squad: Squad) { squad.sleeps = false; this.wake(squad); for (const imp of squad.foes) { const who = this.nearest(imp); if (who && imp.hp > 0 && imp.target === null) { imp.returning = false; rouse(this.adventure, [imp], who); } } }

  /** Something that weapons reach. hit is called for each blow. Returns how to take that away again. */
  target(thing: Thing, radius: number, hit: (player: Player, dir: number) => void): () => void {
    if (this.bare || this.done) return () => {};
    let last = -Infinity;
    const foe: Foe = { aside: true, x: thing.x, z: thing.z, radius, hit: (player, _damage, dir) => { if (this.now - last < 120) return; last = this.now; this.news({ t: 'bump', id: thing.id }); hit(player, dir); }, harm() {} };
    addFoe(this.adventure, foe); this.targets.set(thing.id, foe);
    return () => { removeFoe(this.adventure, foe); this.targets.delete(thing.id); };
  }

  /** Something large that moves and that nobody walks through, or null once it is gone. People and enemies are pushed out of its way. */
  rolls(ball: { x: number; z: number; radius: number; pushed: number } | null) { if (this.bare) return; this.ball = ball; this.news({ t: 'ball', ball }); keepsOut(this.adventure, ball, this.foesHere); }
  ball: { x: number; z: number; radius: number; pushed: number } | null = null;
  /** The ground shows that something comes down there, and then it does. */
  warn(mark: Mark, ms: number, then: () => void, safe?: readonly Spot[]) { this.news({ t: 'mark', mark, ms, ...(safe && { safe }) }); this.later(ms, then); }
  /** Hurts whoever stands there, enemies too. way: where it throws them, or away from its middle. */
  strike(mark: Mark, { damage = 16, push = 1, way, foes = 1, stuns = 0, spares }: { damage?: number; push?: number; way?: number; foes?: number; stuns?: number; spares?: (p: Spot) => boolean } = {}) {
    for (const p of this.able) if (isIn(mark, p) && !spares?.(p)) hurtPlayer(this.adventure, p, damage, way ?? Math.atan2(p.x - mark.x, p.z - mark.z), push);
    if (foes) for (const imp of this.foesHere) if (isIn(mark, imp) && !spares?.(imp)) this.hurt(imp, foes, stuns);
  }
  /** Counts as if the closest person had done it, so that they get what it drops. */
  hurt(imp: Imp, part = 1, stuns = 0) {
    const who = this.nearest(imp) ?? this.here[0];
    if (!who || imp.hp <= 0) return;
    harm(this.adventure, who, imp, Math.ceil(fullHealth(kindOf(imp), imp, true) * part * (imp.rank >= STRONG ? TAKES.strong : TAKES.small)));
    if (stuns && imp.hp > 0) stun(this.adventure, imp, stuns);
  }
  get foesHere() { return [...impsIn(this.adventure).values()].filter(i => i.state !== 'dead' && this.holds(i)); }

  /** The chest at the end, for everyone who is on the island. It opens once nobody guards it, as in every camp. */
  chest(right: number, up: number, more: { gives?: Items; /** Only enemies this near keep it shut. */ near?: number; /** Animals gather things between stones and have no chest. */ wild?: boolean; /** Another word than the camp's own, if it can't be opened yet. */ shut?: () => string | null; opened?: () => void } = {}) {
    // One at the side, with gifts of its own, is open only once somebody opened it.
    const nth = this.chests.size, { x, z } = this.at(right, up), thing = this.found('camp_chest', x, z, { region: 'isle', camp: this.id, open: this.beaten.chests.has(nth) || (this.done && !more.gives), until: Number.MAX_SAFE_INTEGER, ...(more.wild && { wild: true }), ...(more.near && { near: more.near }) });
    this.chests.set(thing.id, { gives: this.beaten.chests.has(nth) ? undefined : more.gives, shut: more.shut, opened: more.opened });
    if (more.opened) this.canEnd = more.shut ? () => more.shut!() === null : () => !this.foesHere.length;
    return thing;
  }
  private ends = false;
  /** The one that ends the camp, for once everyone in it is beaten. guards: only these count, for a camp so large that people can pass some by. */
  lastChest(right: number, up: number, wild = false, guards?: () => { left: number; near: number; says: string }) {
    this.ends = !guards;
    // Whoever is far away from it doesn't keep it shut. Those that count do, wherever they ran.
    this.chest(right, up, { wild, opened: () => this.finish(), ...(guards && { near: guards().near, shut: () => (guards().left ? guards().says : null) }) });
  }
  /** A quiet fire: once nobody of these is left, whoever sits down there gets all of their health back, once, once a visit. */
  rest(right: number, up: number, after: readonly Squad[], says: string) {
    this.put('restfire', right, up, FRONT);
    const rested = new Set<number>(), at = this.at(right, up);
    let safe = false;
    this.each(() => {
      if (!safe) { if (after.some(q => q.left)) return; safe = true; this.says = says; }
      for (const p of this.able) if (!rested.has(p.id) && far(p, at) < 2.6) { rested.add(p.id); standUp(this.adventure, p); this.news({ t: 'burst', ...at, radius: 2.2 }); this.news({ t: 'sound', what: 'coin' }); }
    });
  }
  readonly chests = new Map<number, { gives: Items | undefined; shut: (() => string | null) | undefined; opened: (() => void) | undefined }>();
  /** A chest is open now. What it gave, it gives once a night. */
  openedOne(id: number) { const nth = [...this.chests.keys()].indexOf(id), chest = this.chests.get(id)!; if (chest.gives) { this.give(chest.gives); chest.gives = undefined; this.beaten.chests.add(nth); this.remember(); } chest.opened?.(); }
  give(items: Items, rare = false, xp = 0) {
    this.owe(items, xp, rare);
    for (const p of this.here) {
      const find = rare ? luckyFind(this.adventure, p) : null, all = { ...items, ...(find && { [find]: 1 }) };
      this.adventure.give(p, all);
      const best = find ?? (Object.keys(items) as ItemId[])[0];
      if (best) this.adventure.news('bag', { got: best }, p);
    }
    this.news({ t: 'sound', what: 'coin' });
  }
  /** The camp is beaten for tonight, and everyone there gets what it gives. */
  finish(says = 'Camp cleared. It is full again tomorrow night.') {
    if (this.done) return;
    this.done = true; this.says = says; this.remember();
    const people = this.here.length + this.missing.length, share = 1 + FRIENDS.more * Math.min(FRIENDS.most, Math.max(0, people - 1));
    // The treasure first, because the first is what people are shown. It doesn't grow with friends.
    const all: Partial<Record<ItemId, number>> = { ...treasureIn(this.site.id), ...Object.fromEntries(Object.entries(this.camp.gives).map(([item, many]) => [item, Math.ceil(many * share)])) };
    if (people > 1) this.says = `Cleared by ${NUMBERS[people] ?? 'many'} of you, so everyone gets more silk. It is full again tomorrow night.`;
    if (this.leads) this.says += ` ${this.leads}`;
    for (const [item, many] of Object.entries(this.extra) as [ItemId, number][]) all[item] = (all[item] ?? 0) + many;
    const xp = this.camp.xp ?? CLEARED[this.camp.level];
    this.give(all, this.camp.rare ?? people >= FRIENDS.rare, xp);
    for (const p of this.here) gainXp(this.adventure, p, xp, 'fight');
  }

  /** Whether the chest that ends the camp can be opened, whether it couldn't at some time, and when that was. */
  private canEnd: (() => boolean) | null = null;
  private fought = false; private since = 0;
  private tell() {
    // Once, and only after a moment: some camps send more of them as the first ones fall.
    if (this.done || (this.canEnd?.() ?? true)) { if (this.fought && !this.done && this.adventure.now - this.since > 800) { this.fought = false; this.canEnd = null; this.news({ t: 'sound', what: 'cleared' }); } } else { this.fought = true; this.since = this.adventure.now; }
    if (this.ends && !this.done && !this.foesHere.length) this.says = `All beaten. Open the chest.${this.leads && ` ${this.leads}`}`;
    const left = this.foesHere.length, what = `${this.says}|${left}|${this.done}`;
    if (what === this.told) return;
    if (this.says !== this.told.split('|')[0]) for (const p of this.here) this.hear(p);
    this.told = what;
    this.news({ t: 'state', isle: this.id, says: this.says, left, done: this.done });
  }

  /** What each person here has read of it already. */
  private readonly read = new Map<number, string>();
  private hear(player: Player) {
    if (this.read.get(player.id) === this.says || !this.says) return;
    const says = this.read.has(player.id) || this.done ? this.says : this.says + this.warning;
    this.read.set(player.id, this.says); this.adventure.say(player, says);
  }
  /** Whoever comes alone to a camp for several people reads so first, since a single Elite there can knock them out in seconds. */
  private get warning(): string { const people = this.camp.people.split(',')[0]!.toLowerCase(); if (this.here.length > 1 || this.camp.people.toLowerCase().includes('one')) return ''; return this.people === 1 ? ' Alone this is a hard fight, so come well prepared.' : ` This camp is meant for ${people} people.`; }

  step() {
    const { adventure } = this;
    this.renew(); this.greet();
    for (const p of this.here) if (!this.read.has(p.id)) this.hear(p);
    const people = peopleIn(adventure);
    const fights = this.foesHere.some(imp => imp.target !== null);
    if (!fights) this.people = people;
    this.countHelpers(fights);
    for (const imp of this.foesHere) if (imp.target === null && imp.hp === fullHealth(kindOf(imp), imp, true)) this.suit(imp);
    if (this.done) { this.tell(); return; }
    this.squads.slice(0, this.first).forEach((squad, n) => { if (squad.foes.length && !squad.left && !this.noted.has(n)) { this.noted.add(n); this.beaten.squads.add(n); this.remember(); } });
    for (const s of [...this.laters]) if (this.now >= s.at) { this.laters.splice(this.laters.indexOf(s), 1); s.run(); }
    for (const squad of this.squads) {
      const up = squad.foes.filter(f => f.hp > 0);
      if (squad.sleeps) continue;
      const fighting = up.filter(f => f.target !== null);
      for (const imp of up) {
        if (imp.target !== null || imp.returning || imp.rests || imp.orders) continue;
        const other = fighting.find(f => far(f, imp) < TOGETHER), who = (other && adventure.players.get(other.target!)) ?? this.nearest(imp, squad.near);
        if (who && canFight(adventure, who)) rouse(adventure, [imp], who);
      }
    }
    for (const run of this.steps) run();
    const ids = this.squads.flatMap(s => s.foes).filter(f => f.rests && f.hp > 0).map(f => f.id), asleep = ids.join();
    if (asleep !== this.asleep) { this.asleep = asleep; this.news({ t: 'asleep', ids }); }
    this.tell();
  }

  /** Takes away who lives here and what was only there for the fight. The rest stays. */
  clear() {
    for (const squad of this.squads) for (const imp of squad.foes) removeImp(this.adventure, imp);
    for (const foe of this.targets.values()) removeFoe(this.adventure, foe);
    for (const thing of this.passing) if (this.adventure.things.has(thing.id)) this.adventure.remove(thing);
    if (this.ball) this.adventure.land.setBodies(BALL, []);
  }
}
