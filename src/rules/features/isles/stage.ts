// What a camp is made of (/?test=camps): stakes, gates that fall, enemies that wake together, things that can be hit, and ground that is about to hurt.
// What stands where and what happens is in the camps' own files, which the game has too: camp-grounds/. index.ts runs them here.
import type { Adventure } from '../../adventure';
import { deckMiddle, GROUNDS, isleAt, onIsle, upOf, type At, type IsleId } from '../../isles-land';
import type { ItemId, Items } from '../../items';
import { far } from '../../numbers';
import type { LandmarkLook, Thing } from '../../things';
import type { Player } from '../../world';
import { isIn, type Mark } from '../bosses/marks';
import { standUp } from '../combat';
import { addFoe, canFight, harm, hurtPlayer, impsIn, isDown, removeFoe, removeImp, rouse, spawnFoe, stun, type Foe } from '../combat';
import { luckyFind } from '../drops';
import type { Imp } from '../imps';
import { fullHealth, kindOf, type ImpKind } from '../kinds';
import { DREAD } from '../kinds/dread';
import { lastsAt } from '../kinds/lasting';
import { rankOf, TIER_IDS, type TierId } from '../kinds/ranks';
import { treasureIn } from '../camp-grounds/treasures';
import { BALL, cameFor, FRONT, keepsOut, Squad, type Camp, type Gate, type IsleNews, type Who } from '../camp-grounds/stage';

type Spot = { readonly x: number; readonly z: number };
/** How dangerous the part of the game is that these camps are for, see kinds/lasting.ts. */
const DANGER = 0.4;
/** So many ranks higher everyone in a camp is than its file says, so that a group of four with the gear of that part of the game has to work together. Tuned with `npm run balance:allies`:
    before, no group ever lost anyone in most of them. `scary` counts with the Elites of kinds/dread.ts, who are so strong by themselves that a camp with more of them can't be won. */
const HIGHER: { readonly [K in 'plain' | 'scary']: { readonly [I in IsleId]: number } } = {
  plain: { watch: 2, lamps: 1, quiet: 2, harbour: 2, terraces: 1, den: 2, court: 1, supper: 2, pier: 2, ring: 1, lair: 1, town: 1, shields: 0, well: 0, brothers: 0, beds: 0, puffball: 0, tower: 0, drill: 0 },
  scary: { watch: 0, lamps: 0, quiet: 0, harbour: 0, terraces: 0, den: 0, court: 0, supper: 0, pier: 0, ring: 0, lair: 0, town: 0, shields: 0, well: 0, brothers: 0, beds: 0, puffball: 0, tower: 0, drill: 0 },
};
/** The same on top, for whoever tries them in the lab. */
export const TRIED = { ranks: 0 };
const STRONG = TIER_IDS.indexOf('elite');
/** Bosses of a camp take this part of their health from what the camp itself does, and all others that. */
const TAKES = { strong: 0.12, small: 0.5 } as const;
/** From this near to one that fights, the others of its squad come along. */
const TOGETHER = 10;

export class Stage {
  private readonly things: Thing[] = [];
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
  constructor(readonly adventure: Adventure, readonly id: IsleId, readonly camp: Camp) {
    this.news({ t: 'begin' }); this.comes = GROUNDS[id].begins;
    for (const [a, b, r, u] of GROUNDS[id].boards ?? []) { const long = Math.hypot(r - a, u - b), way = [(r - a) / long, (u - b) / long] as const; for (let n = 0; n <= long + 0.6; n += 0.6) for (const side of [-1.2, -0.6, 0, 0.6, 1.2]) { const { x, z } = this.at(a + way[0] * n - way[1] * side, b + way[1] * n + way[0] * side); adventure.clearGround(x, z); } }
    if (GROUNDS[id].boards) this.things.push(adventure.add('landmark', this.at(...deckMiddle(id)).x, this.at(...deckMiddle(id)).z, { look: 'boards', turn: 0, deck: id }));
    const drops = (adventure.land.map.wild?.drops ?? []).filter(d => d.stairs[0] && isleAt(d.stairs[0].x, d.stairs[0].z) === id);
    drops.forEach((drop, n) => { for (const { x, z, dx, dz } of drop.stairs) this.stand(GROUNDS[id].stairs?.[n] ?? 'stairlogs', { x, z }, Math.atan2(dx, dz) / (Math.PI / 2)); });
    GROUNDS[id].stands.forEach(([r, u, kind, size = 1], n) => { if (kind === 'mushroom') this.put(size < 1 ? 'smallcaps' : n % 2 ? 'bigcap' : 'bigcapred', r, u, FRONT + n * 0.13); });
    camp.build(this);
    this.stands = true;
    this.tell();
  }

  /** In the lab nothing stays beaten once somebody has left. */
  wasBeaten(_squad: Squad) { return false; }
  get now() { return this.adventure.now; }
  at(right: number, up: number) { const { x, z } = onIsle(this.id, [right, up]); return { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 }; }
  news(news: IsleNews) { this.adventure.news('isles', news as never); }
  /** Everyone on this island, also who is knocked out. */
  get here(): Player[] { return [...this.adventure.players.values()].filter(p => isleAt(p.x, p.z) === this.id); }
  /** How far up the screen from the middle something is. */
  upOf(at: Spot) { return upOf(this.id, at); }
  /** Whether only one person is here. Then a small camp may go easier on them. */
  get alone() { return this.adventure.players.size < 2; }
  /** The lab has its own groups, so nothing eases there for one without a tank or a healer. */
  get fightersOnly(): boolean { return false; }
  /** Those who can fight. */
  get able(): Player[] { return this.here.filter(p => !isDown(this.adventure, p)); }
  nearest(to: Spot, within = Infinity): Player | null { return this.able.filter(p => far(p, to) < within).sort((a, b) => far(a, to) - far(b, to))[0] ?? null; }
  each(run: () => void) { this.steps.push(run); }
  later(ms: number, run: () => void) { this.laters.push({ at: this.now + ms, run }); }

  put(look: LandmarkLook, right: number, up: number, turn = 0): Thing { return this.stand(look, this.at(right, up), turn); }
  private stand(look: LandmarkLook, { x, z }: Spot, turn = 0): Thing { this.adventure.clearGround(x, z); const thing = this.adventure.add('landmark', x, z, { look, turn }); this.things.push(thing); return thing; }
  change(thing: Thing, look: LandmarkLook) { if (this.adventure.things.has(thing.id)) this.adventure.change(thing, { look }); }
  private row(look: LandmarkLook, spots: readonly At[], apart: number): Thing[] {
    return spots.slice(1).flatMap(([r, u], i) => { const [a, b] = spots[i]!, parts = Math.max(1, Math.round(Math.hypot(r - a, u - b) / apart)); return Array.from({ length: parts + (i === spots.length - 2 ? 1 : 0) }, (_, n) => this.put(look, a + (r - a) * n / parts, b + (u - b) * n / parts, n % 4)); });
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
    const posts = this.row(shut, [from, to], shut === 'stakes' ? 0.86 : 1.1), own = this;
    let open = false;
    return { posts, get open() { return open; }, fall() { if (open) return; open = true; for (const p of posts) own.change(p, fallen); if (own.stands) own.news({ t: 'sound', what: shut === 'stormdoor' ? 'storm' : 'gate' }); } };
  }

  /** Here it is always as for a group. */
  readonly slower = 1;
  comers(all: readonly Who[]): readonly Who[] { return all; }
  squad(who: readonly Who[], { near = 7, sleeps = false }: { near?: number; sleeps?: boolean; whole?: boolean; chosen?: boolean } = {}): Squad {
    const squad = new Squad(near);
    squad.sleeps = sleeps;
    for (const one of who) this.foe(squad, one);
    this.squads.push(squad);
    return squad;
  }
  /** One more for a squad. goal: where it walks as long as nobody hits it. */
  foe(squad: Squad, [kind, tier, right, up, part = 1]: Who, { goal, lasts = part }: { goal?: { x: number; z: number }; lasts?: number } = {}): Imp | null {
    const { adventure } = this, want = this.at(right, up), rank = Math.max(0, rankOf(tier) + HIGHER[DREAD.on ? 'scary' : 'plain'][this.id] + TRIED.ranks);
    for (let i = 0; i < 40; i++) {
      const out = Math.sqrt(i) * 0.4, x = want.x + Math.sin(i * 2.4) * out, z = want.z + Math.cos(i * 2.4) * out, imp = spawnFoe(adventure, kind, x, z, goal ? { goal, reach: 0 } : null, rank, lastsAt(kind, DANGER, rank) * lasts);
      if (!imp) continue;
      imp.facing = Math.atan2(onIsle(this.id, [right, up - 1]).x - want.x, onIsle(this.id, [right, up - 1]).z - want.z);
      if (squad.sleeps) { imp.rests = true; imp.stroll = { x, z, until: Infinity }; }
      imp.climbs = true; squad.foes.push(imp);
      return imp;
    }
    return null;
  }
  /** One that fell gets up again there and goes for the closest person. lasts: with that part of its health. */
  again(squad: Squad, kind: ImpKind, tier: TierId, at: Spot, lasts: number): Imp | null {
    const rank = Math.max(0, rankOf(tier) + HIGHER[DREAD.on ? 'scary' : 'plain'][this.id] + TRIED.ranks), free = this.adventure.land.nearestFree(at.x, at.z), imp = spawnFoe(this.adventure, kind, free.x, free.z, null, rank, lastsAt(kind, DANGER, rank) * lasts);
    if (imp) { imp.climbs = true; squad.foes.push(imp); const who = this.nearest(imp); if (who) rouse(this.adventure, [imp], who); }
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
    const who = cameFor(this.camp, this.here.length, all);
    this.says = says; this.news({ t: 'sound', what: 'horn' });
    for (const [, , r, u] of who) this.news({ t: 'mark', mark: { shape: 'spot', ...this.at(r, u), radius: 0.9 }, ms: 1100 });
    this.later(1100, () => { const squad = this.squad(who, { near: 40 }); for (const imp of squad.foes) this.news({ t: 'burst', x: imp.x, z: imp.z, radius: 1.2 }); this.send(squad); ready?.(squad); });
  }
  /** Whoever fights one group at a time never sees these. Once two of the groups fight at the same time, the noise brings more, once. A last one that is left over doesn't count. */
  noise(squads: readonly Squad[], who: readonly Who[], says: string) {
    let was = false;
    this.each(() => { if (!was && squads.filter(q => q.fights && q.left > 1).length > 1) { was = true; this.come(who, says); } });
  }
  /** All of them go for the closest person, wherever that is. */
  send(squad: Squad) { squad.sleeps = false; this.wake(squad); for (const imp of squad.foes) { const who = this.nearest(imp); if (who && imp.hp > 0 && imp.target === null) { imp.returning = false; rouse(this.adventure, [imp], who); } } }

  /** Everyone who is there goes for people at once, for measuring what running through a camp costs. */
  sendAll() { for (const squad of this.squads) this.send(squad); }

  /** Something that weapons reach. hit is called for each blow. Returns how to take that away again. */
  target(thing: Thing, radius: number, hit: (player: Player, dir: number) => void): () => void {
    let last = -Infinity;
    const foe: Foe = { aside: true, x: thing.x, z: thing.z, radius, hit: (player, _damage, dir) => { if (this.now - last < 120) return; last = this.now; this.news({ t: 'bump', id: thing.id }); hit(player, dir); }, harm() {} };
    addFoe(this.adventure, foe); this.targets.set(thing.id, foe);
    return () => { removeFoe(this.adventure, foe); this.targets.delete(thing.id); };
  }

  /** Something large that moves and that nobody walks through, or null once it is gone. People and enemies are pushed out of its way. */
  rolls(ball: { x: number; z: number; radius: number; pushed: number } | null) { this.ball = ball; this.news({ t: 'ball', ball }); keepsOut(this.adventure, ball, this.foesHere); }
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
  get foesHere() { return [...impsIn(this.adventure).values()].filter(i => i.state !== 'dead' && isleAt(i.x, i.z) === this.id); }

  /** The chest at the end, for everyone who is on the island. It opens once nobody guards it, as in every camp. */
  chest(right: number, up: number, more: { gives?: Items; /** Only enemies this near keep it shut. */ near?: number; /** Animals gather things between stones and have no chest. */ wild?: boolean; /** Another word than the camp's own, if it can't be opened yet. */ shut?: () => string | null; opened?: () => void } = {}) {
    const { x, z } = this.at(right, up), thing = this.adventure.add('camp_chest', x, z, { region: 'isle', ...(more.wild && { wild: true }), ...(more.near && { near: more.near }) });
    this.things.push(thing);
    this.chests.set(thing.id, { gives: more.gives, shut: more.shut, opened: more.opened });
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
  /** Where whoever fell comes back to. */
  private comes: At = [0, 0];
  /** A quiet fire: once nobody of these is left, whoever sits down there gets all of their health back, once, and people come back there from then on. */
  rest(right: number, up: number, after: readonly Squad[], says: string) {
    this.put('restfire', right, up, FRONT);
    const rested = new Set<number>(), at = this.at(right, up);
    let safe = false;
    this.each(() => {
      if (!safe) { if (after.some(q => q.left)) return; safe = true; this.says = says; }
      for (const p of this.able) if (!rested.has(p.id) && far(p, at) < 2.6) { rested.add(p.id); standUp(this.adventure, p); this.comes = [right, up - 2]; this.news({ t: 'burst', ...at, radius: 2.2 }); this.news({ t: 'sound', what: 'coin' }); }
    });
  }
  readonly chests = new Map<number, { gives: Items | undefined; shut: (() => string | null) | undefined; opened: (() => void) | undefined }>();
  give(items: Items, rare = false) {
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
    this.done = true; this.says = says + (this.leads && ` ${this.leads}`);
    const all: Partial<Record<ItemId, number>> = { ...treasureIn(this.id), ...this.camp.gives };
    for (const [item, many] of Object.entries(this.extra) as [ItemId, number][]) all[item] = (all[item] ?? 0) + many;
    this.give(all, this.camp.rare);
  }

  /** For somebody who comes in later: what everyone else has heard already goes out once more. */
  tellAgain() { this.told = this.asleep = ''; }

  /** Whether the chest that ends the camp can be opened, whether it couldn't at some time, and when that was. */
  private canEnd: (() => boolean) | null = null;
  private fought = false; private since = 0;
  private tell() {
    // Once, and only after a moment: some camps send more of them as the first ones fall.
    if (this.done || (this.canEnd?.() ?? true)) { if (this.fought && !this.done && this.adventure.now - this.since > 800) { this.fought = false; this.canEnd = null; this.news({ t: 'sound', what: 'cleared' }); } } else { this.fought = true; this.since = this.adventure.now; }
    if (this.ends && !this.done && !this.foesHere.length) this.says = `All beaten. Open the chest.${this.leads && ` ${this.leads}`}`;
    const left = this.foesHere.length, what = `${this.says}|${left}|${this.done}`;
    if (what === this.told) return;
    this.told = what;
    this.news({ t: 'state', isle: this.id, says: this.says, left, done: this.done });
  }

  step() {
    const { adventure } = this;
    // Whoever woke up again after falling is brought back to the way in.
    for (const p of adventure.players.values()) if (!isDown(adventure, p) && isleAt(p.x, p.z) !== this.id) { const { x, z } = onIsle(this.id, this.comes); adventure.moveTo(p, x, z); }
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

  /** Takes all of it away. */
  clear() {
    for (const imp of [...impsIn(this.adventure).values()]) removeImp(this.adventure, imp);
    for (const foe of this.targets.values()) removeFoe(this.adventure, foe);
    for (const thing of this.things) if (this.adventure.things.has(thing.id)) this.adventure.remove(thing);
    this.adventure.land.setBodies(BALL, []);
  }
}
