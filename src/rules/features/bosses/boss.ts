// What the bosses after the Wartlock have in common: health that grows with the players near, a stagger bar, walking, and pauses between attacks.
// The numbers here are the Wartlock's, as they ended up after many rounds of playing: see TOAD in ../toad.ts.
import { takesOf, tempoOf } from '../sung';
import { RARE_ODDS, TROPHIES } from '../drops';
import { BOSS_SILK } from '../silk';
import type { Adventure, Note } from '../../adventure';
import type { Player } from '../../world';
import { addFoe, hurtPlayer, isDown, removeFoe, resent, standUp, type Foe } from '../combat';
import { BOSS_IDS, grudgesOf, type Mind } from '../grudges';
import { isChatting, isHidden } from '../chatting';
import { bossPage } from '../cooking';
import { lateGifts, wonLate, type LateKind } from '../late';
import { gainXp } from '../levels';
import { ONLY_NEAR, onlyOf } from '../one-attack';
import { ITEMS, type Items, type ItemId, type RecipeId } from '../../items';
import { aboutPart, crowdAt, crowdNow, goOn, GUARD, healthFor, HOMEWARD, lacking, pauseAfter, pickOne, seconds, steps, turned, viaTo, type Via, CHASE, chaseAfter, chaseSpeed, SWINGS } from './alike';
import { bossGround } from './grounds';
import { ahead, isIn, turnTo, wayTo, type Mark, type Rock, type Spot } from './marks';
import { far, round } from '../../numbers';
import { sourceOr, type Source } from '../sources';
import { Helpers } from '../helpers';
import { bringsFor, letPick, PICK_SAYS } from '../pendant-swap';
import type { Swapped } from '../../powers';

export type BossKind = 'seamantis' | 'bellwether' | 'knightshift' | 'snufferer';
/** Whose ground it is on, for `setBodies`. */
export const bodiesOf = (kind: BossKind) => `boss:${kind}`;
/** The note that says when a beaten boss is back, which outlasts a restart. */
export const backAt = (kind: BossKind) => `${kind}:back`;
export { seconds, steps };
/** Set for whoever fought and lost the connection before their friends won, until they are back and have got their part. */
/** What it holds for whoever was there and has their XP already, until the farewell hands out the rest. */
const ITEMS_ONLY = 'items';
export const missedNote = (kind: BossKind | LateKind, key: string) => `boss:missed:${kind}:${key}`;
/** In seconds, tiles and health. */
export const BOSS = {
  /** Each further person near adds 80% of its health. That is less than one more person does, so friends always make it faster, as Tobias wants. It shrinks again once they have been away for `gone`. Its attacks stay the same for any number. */
  group: { more: 0.8, gone: 30 },
  armor: 1, stunnedArmor: -1,
  /** Its stagger bar for each person. After `waits` without a blow it goes down, a full one in `lasts`. When it is full, the boss is stunned. */
  stagger: 90, calms: { waits: 5, lasts: 8 }, stunned: 3,
  speed: 2, runs: 3.8, sees: 12,
  /** It fights up to `reach` from where it began and lets go of whoever is `loses` away. After `looks` with nobody it gets its strength back in `heals` and goes home, where it waits for the next try. */
  chase: { reach: 16, loses: 16, looks: 2, heals: 8 },
  /** The pause after an attack: `from` to `to`, below half its health `hurries` times as long. At a `pace` of 0.5 it attacks half as often. A long attack counts as `most` seconds for that. */
  rest: { from: 0.4, to: 0.85, hurries: 0.6, most: 2 }, pace: 0.5,
  /** It makes its entrance, and nothing hurts it until then. */
  rise: 2.2,
  falls: 1.1, beaten: 5, toss: 0.55,
  /** At home nothing hurts it until someone who carries its item comes this near. Beaten, it is back after so many minutes. */
  home: { wakes: 6, returns: 5 },
  /** Everyone who hit it or is this near when it is beaten gets what it drops. So does whoever only healed the others. */
  shares: 18, xp: 100, gems: 3,
} as const;
/** From how near, in tiles, someone it isn't there for could walk into it. */
const THIN = 6;
/** Who is this near hears all that a boss does out in the world. */
const NEWS = 46;
/** What a hit costs. The same as the Wartlock's, because a stronger boss doesn't hit harder. */
export const HEAVY = 22, LIGHT = 11;

/** Two of them can be about at once, so all news says whose it is. */
export type BossNews = { kind: BossKind } & Told;
type Told =
  /** Ten times a second. `more` is what only this kind has. */
  | { t: 'boss'; x: number; z: number; facing: number; act: string; age: number; health: number; full: number; /** From 0 to 1. While it is stunned, how much of that is left. */ stagger: number; stunned: boolean; more: Record<string, unknown> }
  /** Something will hit here in `lands` seconds. With `turns` it goes round with the boss: `way` is measured from where that looks, and `z` is how far ahead of it the mark begins. */
  | { t: 'mark'; id: number; mark: Mark; lands: number; turns: boolean; look: string }
  /** Marks that nothing comes of any more. */
  | { t: 'off'; ids: number[] }
  | { t: 'hit'; x: number; z: number; by: number; big: boolean; blocked: boolean; far: boolean; /** How much damage it did, also more than was left, and whether that came on top of a blow, such as a burn. */ did?: number; from?: Source; extra?: boolean }
  /** Something of its own happened. */
  | { t: 'did'; what: string; x: number; z: number; way?: number; long?: number; /** Which player did it. */ by?: number }
  | { t: 'beaten'; x: number; z: number }
  /** It throws everyone what they get, which is theirs `BOSS.toss` seconds later. */
  | { t: 'gives'; to: { who: number; items: ItemId[] }[] }
  | { t: 'gone' };

interface Warned { id: number; mark: Mark; turns: boolean; left: number; since: number; then: (mark: Mark) => void; /** It goes on when the boss does something else, but not once it is stunned. */ loose: boolean; /** It belongs to something with a life of its own, such as a lamb, and goes on even then. */ others: boolean; swing: boolean }

export abstract class Boss {
  abstract readonly kind: BossKind;
  abstract readonly name: string;
  /** Alone. */
  abstract readonly alone: number;
  /** How wide it is for blows, and what nobody can walk into. */
  abstract readonly radius: number;
  abstract readonly body: number;
  /** What it does besides being stunned: the ones where it can't move and its armor is off. */
  protected readonly stuns: ReadonlySet<string> = new Set(['stunned']);

  x: number; z: number; facing: number;
  /** 'home' is before a fight: she hangs in her silk, and it sleeps. */
  act = 'home';
  protected age = 0; protected rest = 0; protected last = ''; protected step = 0;
  private began = 0;
  health = 0;
  private stagger = 0; private quiet = 0; crowd = 1; fewer = 0; private bored = 0;
  private via: Via | null = null;
  protected target: Player | null = null;
  private readonly ready = new Map<string, number>();
  private warned: Warned[] = [];
  private nextMark = 1;
  readonly hitBy = new Set<number>();
  /** Who hit it and then left, by their key. */
  private readonly leavers = new Set<string>();
  /** Who still gets their part, once it is beaten. */
  private owed = new Set<Player>();
  /** What it is for each of them. Part of it is luck, so it is settled once: what flies to them is what they get. */
  private parts = new Map<Player, { items: Items; says: string }>();
  /** What they are told about it, once nothing is left to watch. */
  private words = new Map<Player, string>();
  /** How often it attacks, and how long its stagger bar is for each person. */
  protected readonly pace: number = BOSS.pace; protected readonly bar: number = BOSS.stagger;
  private foe: Foe | null = null; /** Nobody can hit it, because it is somewhere else. */ private hidden = false;
  gone = false;

  constructor(protected readonly adventure: Adventure, readonly home: Spot) { this.x = home.x; this.z = home.z; this.facing = HOMEWARD; }

  /** Its number among everything that holds grudges. */
  private get id() { return BOSS_IDS[this.kind]; }
  /** Whom it goes for, if they are among these: whoever taunted it, or else whoever it holds the biggest grudge against. */
  protected minds(near: readonly Player[]) { const who = grudgesOf(this.adventure).against(this.id); return near.find(p => p === who); }

  // ---- What each kind has of its own ----
  /** What wakes it for whoever carries it, if anything does, and what someone hears who tries without. */
  protected abstract readonly key: ItemId | null;
  protected abstract lockedFor(p: Player): string;
  /** What it drops for everyone who took part, and what that is made into. Without one it gives only gem fruit. */
  protected abstract readonly gift: { readonly item: ItemId; readonly makes: ItemId & RecipeId; readonly whose: 'Its' | 'Her'; /** Also this, for everyone who has none yet. */ readonly pendant?: Swapped } | null;
  /** Picks what to do next with someone this far away: each as likely as its number. */
  protected abstract choices(away: number): Record<string, number>;
  /** One step of an attack. */
  protected abstract run(now: number): void;
  protected begins(_act: string) {}
  protected always() {}
  protected more(): Record<string, unknown> { return {}; }
  /** What else nobody can walk into. */
  protected solids(): readonly Rock[] { return []; }
  protected ends() {}
  /** How long it is still there once it is beaten, when everyone gets their part, and until when nobody can walk through it. Without `gives` they get it at once. */
  protected readonly farewell: { readonly gives: number; readonly stands: number; readonly lasts: number } = { gives: 0, stands: 0, lasts: BOSS.beaten };
  /** It has lost all its health. Whether that isn't the end yet: then it begins something of its own, and nobody has beaten it. */
  protected revives(): boolean { return false; }
  /** Whether nothing can hurt it right now, though it is awake. */
  protected get untouched(): boolean { return false; }
  /** Whether its own body is out of the way, as in the middle of a charge. */
  protected get light() { return false; }
  /** A jump through the air: where from and where to, and between which two seconds of the attack. No blow reaches it up there. */
  protected flight: { from: Spot; to: Spot; up: number; lands: number } | null = null;
  protected get away() { const { flight } = this; return flight !== null && this.now > flight.up + 0.08 && this.now < flight.lands; }
  /** It takes off now and comes down in `long` seconds at `goal`, or as close to it as there is room. Says where. */
  protected fly(goal: Spot, long: number, most: number): Spot {
    const { land } = this.adventure, way = wayTo(this, goal);
    let gap = Math.min(most, far(this, goal));
    while (gap > 0) { const at = ahead(this, way, gap); if (land.isFree(at.x, at.z, 1.1) && far(at, this.home) < BOSS.chase.reach) break; gap -= 0.25; }
    this.flight = { from: { x: this.x, z: this.z }, to: ahead(this, way, Math.max(0, gap)), up: this.now, lands: this.now + long };
    return this.flight.to;
  }
  /** How much of the way of a jump is done, by how much of its time is. */
  protected glide(t: number) { return t; }
  private soar() {
    if (!this.flight) return;
    const { from, to, up, lands } = this.flight, t = Math.min(1, (this.now - up) / (lands - up)), gone = this.glide(t);
    this.x = from.x + (to.x - from.x) * gone; this.z = from.z + (to.z - from.z) * gone;
    if (t >= 1) this.flight = null;
  }
  /** Somebody else, if there is anybody, for the next of several blows. A taunt holds it. */
  protected pick() { const near = this.people.filter(p => far(p, this) < 13), taunt = grudgesOf(this.adventure).tauntOn(this.id); this.target = near.find(p => p.id === taunt?.who) ?? near[Math.floor(this.adventure.random() * near.length)] ?? this.target; }
  /** Small enemies that fight for it, for helpers. */
  get small(): readonly Rock[] { return []; }

  // ---- For them ----
  protected get now() { return seconds(this.age); }
  protected at(time: number) { return this.age === steps(time); }
  /** From 1 down to 0. */
  protected get left() { return this.health / this.full; }
  protected get weak() { return this.health * 2 <= this.full; }
  get full() { return Math.round(healthFor(this.alone, this.crowd, BOSS.group.more) * this.firm); }
  /** How much more health it has for how strong the people here are. 1 is as usual. */
  private firm = 1;
  protected firmFor(_here: readonly Player[]): number { return 1; }
  get stunned() { return this.stuns.has(this.act); }
  /** Whether this is its harder fight, and whether it has the armor of that right now. See GUARD. */
  protected get harder(): boolean { return false; }
  protected get guarded(): boolean { return this.harder; }
  protected get lies() { return this.harder ? GUARD.stunned : BOSS.stunned; }
  protected get people() { return [...this.adventure.players.values()].filter(p => !isDown(this.adventure, p) && !this.passes(p)); }
  /** Whether someone only walks past. It leaves them alone, and doesn't grow stronger for them. */
  protected passes(_p: Player): boolean { return false; }
  /** The places that are about to hurt, for helpers, for how many seconds they have been there, and in how many they hurt. */
  get dangers(): { mark: Mark; since: number; left: number; /** One of its swings as it runs after them. */ swing?: boolean }[] {
    const all = this.warned.map(w => ({ mark: this.placed(w), since: seconds(w.since), left: seconds(w.left), ...(w.swing && { swing: true }) })), { slower } = SWINGS[this.kind], reach = SWINGS[this.kind].reach * this.longer, left = CHASE.lands * slower - this.now;
    return this.act === 'swing' && left >= 0 ? [...all, { mark: { shape: 'wedge', x: this.x, z: this.z, way: this.facing, radius: reach, arc: CHASE.arc }, since: this.now, left, swing: true }] : all;
  }

  protected begin(act: string) {
    // Whatever it was in the middle of when it was stunned doesn't end the stun.
    if (this.stunned && this.now < this.lies && !this.stuns.has(act) && act !== 'beaten' && this.health > 0) return;
    this.act = act; this.age = 0; this.flight = null; this.begins(act);
  }
  protected tell(news: Told, to?: Player) { this.adventure.news('bosses', { ...news, kind: this.kind } as unknown as Note, to); }
  protected did(what: string, { x, z }: Spot = this, way?: number, /** Who did it, if it was one of the players. */ by?: Player) { this.tell({ t: 'did', what, x: round(x), z: round(z), ...(way !== undefined && { way: round(way) }), ...(by && { by: by.id }) }); }
  protected isReady(act: string) { return (this.ready.get(act) ?? 0) <= this.step; }
  /** Not again for so long, or longer with a slower pace. */
  protected wait(act: string, again: number) { this.ready.set(act, this.step + steps(again / this.pace)); }
  protected look(most = 0.2) { if (this.target) this.face(wayTo(this, this.target), most); }
  protected face(way: number, most: number) { this.facing = turned(this.facing, way, most); }
  protected hurt(p: Player, damage: number, from: Spot, push: number): boolean { return hurtPlayer(this.adventure, p, damage * (this.eases ? lacking(this.crowd, this.helpers) : 1), wayTo(from, p), push, this.id); }
  protected hurtIn(mark: Mark, damage: number, push: number, from: Spot = this) { for (const p of this.people) if (isIn(mark, p)) this.hurt(p, damage, from, push); }
  private placed({ mark, turns }: Warned): Mark { return turns && 'way' in mark ? { ...mark, ...ahead(this, this.facing, mark.z), way: this.facing + mark.way } : mark; }
  /** Shows where something will hit, and does it when the time is up. shows: false for a part of something that shows already. */
  protected warn(mark: Mark, lands: number, then: (mark: Mark) => void, { turns = false, loose = false, others = false, look = '', shows = true, /** How much faster than others it lives. */ haste = 1, /** It is for whoever it goes after, and turns along with them, so walking away doesn't help. */ swing = false } = {}) {
    // A shield can stun it in the middle of a chain, and then the rest of that chain never comes.
    if (this.stunned && !others) return;
    const id = this.nextMark++;
    this.warned.push({ id, mark, turns, left: steps(lands), since: 0, then, loose, others, swing });
    if (shows) this.tell({ t: 'mark', id, mark, lands: lands / haste, turns, look });
  }
  /** What one of its swings does. */
  get swingHurts(): number { return SWINGS[this.kind].hurts; }
  /** How many times as far as usual its swings reach. */
  protected get longer(): number { return 1; }
  /** Whether it runs after people between its attacks, see CHASE. */
  protected get chases(): boolean { return this.harder && CHASE.on; }
  /** For how many more steps it runs after someone now. */
  protected chasing = 0;
  /** Whether a button of the lab waits for its next attack. */
  protected get hurried(): boolean { return false; }
  /** The attack is over, and it goes after someone or pauses. */
  protected done(spent = seconds(this.step - this.began)) {
    if (this.chases && spent > 0) { this.rest = 0; this.chasing = chaseAfter(spent, SWINGS[this.kind]); this.begin('chase'); return; }
    this.rest = pauseAfter(spent, BOSS.rest, this.weak, this.pace, () => this.adventure.random());
    this.begin('wait');
  }
  /** Nothing stuns it now. Its bar still fills, and the next blow after that does it. */
  protected get steady(): boolean { return false; }
  /** A stun ends the attack and all that was still to come of it. Only what has left it already flies on, and lambs or a shadow do what they want. */
  protected stun(act = 'stunned') { this.drop(w => !w.others); this.stagger = 0; this.begin(act); }
  /** Takes back what it was about to do. */
  protected call(all: boolean) { this.drop(w => all || !w.loose); }
  private drop(which: (w: Warned) => boolean) {
    const off = this.warned.filter(which);
    if (off.length) this.tell({ t: 'off', ids: off.map(w => w.id) });
    this.warned = this.warned.filter(w => !off.includes(w));
  }

  // ---- The fight ----
  arrive() {
    const { adventure } = this;
    for (const { x, z } of bossGround(this)) adventure.clearGround(x, z);
    this.health = this.full;
    const boss = this;
    const mind: Mind = { id: this.id, get fights() { return boss.fights; }, get target() { return boss.target?.id ?? null; }, hitBy: this.hitBy, shake: part => this.shake(part) };
    const foe: Foe = this.foe = { mind, get left() { return boss.health / boss.full; }, get x() { return boss.x; }, get z() { return boss.z; }, get facing() { return boss.facing; }, radius: this.radius, hit: (player, damage, _dir, stagger, thrown) => this.hit(player, damage * takesOf(mind), stagger, thrown ?? false) };
    addFoe(adventure, foe);
    this.share();
  }
  leave() {
    if (this.gone) return;
    this.gone = true;
    for (const p of this.owed) this.reward(p);
    for (const [p, words] of this.words) this.adventure.say(p, words);
    this.call(true); this.ends();
    if (this.foe) removeFoe(this.adventure, this.foe);
    this.foe = null;
    this.adventure.land.setBodies(bodiesOf(this.kind), []);
    this.tell({ t: 'gone' });
  }
  /** How near someone has to come to wake it, in tiles. */
  protected readonly wakesWithin: number = BOSS.home.wakes;
  /** Whether it can be woken at all by now. */
  protected canWake(_p: Player): boolean { return true; }
  /** Whether someone can be part of the fight. Nobody else can hurt it, and they get nothing from it. */
  protected counts(_p: Player): boolean { return true; }
  /** Whether it is there for someone while it waits at home. Whoever it isn't there for hears nothing of it until a friend wakes it, and can't wake it. */
  protected thereFor(_p: Player): boolean { return true; }
  /** Who has heard that it is there. */
  private readonly saw = new Set<Player>();
  /** Somebody it isn't there for is so close that they would walk into nothing. Then nobody is stopped by it, because the land is the same for all. */
  private thin = false;
  /** What it does before a fight besides waiting, each step. Whether that keeps it from waking. */
  protected strolls(): boolean { return false; }
  /** Whether it is somewhere else than where it fights. There nothing hurts it, and nothing of anybody's goes for it. */
  protected get abroad() { return false; }
  /** Whether it does something before a fight that people watch. */
  protected get busy() { return false; }
  /** It is about to wake. */
  protected wakes() {}
  private opens(p: Player) { return this.thereFor(p) && this.canWake(p) && (this.key === null || (this.adventure.bag(p)[this.key] ?? 0) > 0); }
  /** For everyone who took part. */
  protected readonly xp: number = BOSS.xp;
  /** Which of those after the Tollstorm it is, which give something of their own (../late.ts). */
  protected readonly late: LateKind | null = null;
  /** Whether a message says what you got as it falls. Without one, the cards alone say it, and nothing covers the fall. */
  protected readonly speaks: boolean = true;
  /** The silk that everyone gets each time. */
  protected readonly silk: Items = BOSS_SILK;
  /** What someone gets, and what they are told: a part of their own, or gem fruit once they have one or made it into something. Add to `items` for more. */
  protected gifts(p: Player) { return this.giftsOf(p); }
  protected giftsOf(p: Player): { items: Items; says: string } {
    if (this.late) { const { items, first } = lateGifts(this.adventure, p, this.late), names = (Object.entries(items) as [ItemId, number][]).map(([item, many]) => (many > 1 ? `${many} × ${ITEMS[item].name}` : ITEMS[item].name)); return { items: { ...items, glow_gem: BOSS.gems }, says: `${first ? 'For the first time you get' : 'You got'} ${names.slice(0, -1).join(', ')} and ${names.at(-1)}.` }; }
    if (!this.gift) return { items: { glow_gem: BOSS.gems }, says: `You got ${BOSS.gems} × ${ITEMS.glow_gem.name}.` };
    const { item, makes, whose, pendant } = this.gift, bag = this.adventure.bag(p), { pendant: lacks, pick } = pendant ? bringsFor(this.adventure, p, pendant) : { pendant: null, pick: false }, more = { ...(lacks && { [lacks]: 1 }), ...this.silk }, rare = TROPHIES[this.kind as keyof typeof TROPHIES], trophy = this.adventure.random() < RARE_ODDS.boss, hangs = lacks ? `It wore a ${ITEMS[lacks].name}, which is yours now. ` : pick ? `${PICK_SAYS} ` : '';
    return (bag[item] ?? 0) > 0 || (bag[makes] ?? 0) > 0 ? { items: { ...more, glow_gem: BOSS.gems, ...(trophy && { [rare]: 1 }) }, says: `${hangs}You got ${BOSS.gems} × ${ITEMS.glow_gem.name}${trophy ? ` and a ${ITEMS[rare].name}` : ''}.` } : { items: { ...more, [item]: 1 }, says: hangs + aboutPart(this.adventure, p, whose, item, makes) };
  }
  private partOf(p: Player) { let part = this.parts.get(p); if (!part) this.parts.set(p, part = this.gifts(p)); return part; }
  /** They have just got their part. */
  protected rewarded(_p: Player) {}
  /** `missed`: they weren't there when it fell. */
  private reward(p: Player, missed = false) {
    if (!this.owed.delete(p)) return;
    const { adventure } = this, note = missedNote(this.late ?? this.kind, adventure.key(p)), { items, says } = this.partOf(p);
    this.parts.delete(p);
    if (adventure.recall(note)) adventure.remember(note, null);
    if (this.late) wonLate(adventure, p, this.late);
    adventure.give(p, items); this.rewarded(p);
    if (this.gift?.pendant && bringsFor(adventure, p, this.gift.pendant).pick) letPick(adventure, p, this.gift.pendant);
    for (const item of Object.keys(items) as ItemId[]) if (item !== 'glow_gem') adventure.news('bag', { got: item }, p);
    const words = `You beat ${this.name.replace('The', 'the')}! ${says}`;
    if (this.farewell.gives || (!this.speaks && missed)) this.words.set(p, words); else if (this.speaks) adventure.say(p, words);
  }
  /** Someone goes before it was handed out. */
  settle(p: Player) { this.reward(p); this.words.delete(p); if (this.fights && this.hitBy.has(p.id)) this.leavers.add(this.adventure.key(p)); }
  /** Someone is back: in the fight that they left, or, if their friends have won it since, with their part of it. */
  welcome(p: Player) {
    const key = this.adventure.key(p);
    if (this.leavers.delete(key) && this.fights) this.hitBy.add(p.id);
    const missed = this.adventure.recall(missedNote(this.late ?? this.kind, key));
    if (!missed) return;
    this.owed.add(p); if (missed !== ITEMS_ONLY) gainXp(this.adventure, p, this.xp, 'fight');
    this.reward(p, true);
    // Nobody saw it fall, so there is nothing to wait for.
    const words = this.words.get(p);
    if (words) { this.words.delete(p); this.adventure.say(p, words); }
  }
  protected get here() { return [...this.adventure.players.values()].filter(p => !this.passes(p)); }
  private near(within: number) { return crowdAt(this.here, this, within); }
  /** Someone joined the fight or left it: it keeps the share of health and of its bar that it had. */
  private fit() {
    const was = this.crowd;
    this.fitCrowd();
    if (!this.eases) return;
    const around = this.here.filter(p => far(p, this) < BOSS.chase.loses);
    this.helpers = this.helpers < 0 || !this.fights || this.crowd !== was ? this.help.settle(this.adventure, around) : this.help.during(this.adventure, around);
  }
  /** Whether it goes easier on a group without a tank or a healer, see LACKS, and how many of the two there are. That is settled before the fight and again when somebody comes or goes, see Helpers. */
  protected get eases(): boolean { return false; }
  private helpers = -1; private readonly help = new Helpers();
  private fitCrowd() {
    const { crowd, fewer } = crowdNow(this, this.near(BOSS.sees), Math.max(1, this.near(BOSS.chase.loses)), BOSS.group.gone);
    this.fewer = fewer;
    // Taking patches off in the middle of a fight doesn't make it weaker, but someone who comes or goes counts anew.
    const now = this.firmFor(this.here.filter(p => far(p, this) < BOSS.chase.loses)), firm = crowd === this.crowd ? Math.max(now, this.firm) : now;
    if (crowd === this.crowd && firm === this.firm) return;
    const share = this.health / this.full;
    this.firm = firm;
    this.stagger = this.stagger * crowd / this.crowd; this.crowd = crowd; this.health = round(share * this.full);
  }

  private hit(player: Player, damage: number, stagger: number, thrown: boolean) {
    if (this.act === 'home') {
      if (!this.thereFor(player)) return;
      this.tell({ t: 'hit', x: round(this.x), z: round(this.z), by: player.id, big: false, blocked: true, far: thrown });
      if (this.opens(player)) this.wake();
      else if (this.quiet > steps(4)) { this.quiet = 0; this.adventure.say(player, this.lockedFor(player)); }
      return;
    }
    if (this.act === 'beaten' || this.act === 'rise' || this.away || this.untouched) return;
    if (!this.counts(player)) { this.tell({ t: 'hit', x: round(this.x), z: round(this.z), by: player.id, big: false, blocked: true, far: thrown }); return; }
    this.hitBy.add(player.id); this.quiet = 0;
    const had = this.health;
    this.suffer(player.id, damage, stagger, thrown);
    resent(this.adventure, player, this.id, had - this.health, thrown);
  }
  private get fights() { return this.act !== 'home' && this.act !== 'rise' && this.act !== 'beaten'; }
  /** Fills this part of its stagger bar, for a shield that stopped a whole blow. */
  protected shake(part: number) {
    if (!this.fights || this.stunned || this.untouched) return;
    const full = this.bar * this.crowd;
    this.stagger = Math.min(full, this.stagger + full * part); this.quiet = 0;
    if (this.stagger >= full && !this.steady) this.stun();
    this.share();
  }
  /** A blow of `by`. */
  protected suffer(by: number, damage: number, stagger: number, thrown: boolean) {
    // Its armor takes nothing off what comes without a stagger, such as a burn.
    const { stunned } = this, stopped = Math.min(damage, stunned ? BOSS.stunnedArmor : stagger ? BOSS.armor + (this.guarded ? damage * GUARD.stops : 0) : 0), full = this.bar * this.crowd;
    this.health = Math.max(0, round(this.health - damage + stopped));
    if (!stunned) this.stagger = Math.min(full, this.stagger + stagger);
    this.tell({ t: 'hit', x: round(this.x), z: round(this.z), by, big: stunned, blocked: stopped * 2 >= damage, far: thrown, did: round(damage - stopped), from: sourceOr(thrown && !stagger ? 'patch' : 'ability'), ...(thrown && !stagger && { extra: true }) });
    if (this.health === 0 && this.revives()) this.stagger = 0;
    else if (this.health === 0) {
      this.call(true); this.ends(); this.begin('beaten');
      this.adventure.remember(backAt(this.kind), this.adventure.now + BOSS.home.returns * 60_000);
      this.tell({ t: 'beaten', x: round(this.x), z: round(this.z) });
      // Whoever fell in the last moments is up again, so that the win and what it brings aren't in the dark for them.
      for (const p of this.adventure.players.values()) if (isDown(this.adventure, p) && far(p, this) < BOSS.shares) standUp(this.adventure, p);
      for (const p of this.adventure.players.values()) if (this.counts(p) && (this.hitBy.has(p.id) || far(p, this) < BOSS.shares)) { this.owed.add(p); gainXp(this.adventure, p, this.xp, 'fight'); }
      if (this.kind !== 'knightshift' && this.kind !== 'snufferer') bossPage(this.adventure, this.kind, [...this.owed]);
      for (const key of this.leavers) this.adventure.remember(missedNote(this.late ?? this.kind, key), true);
      if (!this.farewell.gives) for (const p of this.owed) this.reward(p);
      // Saved, because the world may restart before the farewell is over.
      else for (const p of this.owed) this.adventure.remember(missedNote(this.late ?? this.kind, this.adventure.key(p)), ITEMS_ONLY);
    } else if (!stunned && this.stagger >= full && !this.steady) this.stun();
    this.share();
  }

  tick() {
    const { adventure } = this;
    this.age++; this.step++; this.quiet++;
    const before = this.act, wasThin = this.thin, full = this.bar * this.crowd;
    if (!this.stunned && this.quiet > steps(BOSS.calms.waits)) this.stagger = Math.max(0, this.stagger - full / steps(BOSS.calms.lasts));
    if (this.act !== 'beaten' && this.act !== 'home') { this.fit(); this.always(); }
    this.soar();
    const due: Warned[] = [];
    this.warned = this.warned.filter(w => { w.since++; if (--w.left > 0) return true; due.push(w); return false; });
    for (const w of due) if (!this.gone && this.act !== 'beaten' && (this.act === before || (w.loose && (w.others || !this.stunned)))) w.then(this.placed(w));
    const away = this.hidden;
    if (this.act === before) this.play();
    if (this.gone) return;
    if (this.foe && this.abroad !== away) { this.hidden = !away; if (away) addFoe(adventure, this.foe); else removeFoe(adventure, this.foe); }
    // Where the browsers hear that it is, or else everyone beside it would be moved by a hair again and again.
    this.thin = this.act === 'home' && [...adventure.players.values()].some(p => !this.thereFor(p) && far(p, this) < THIN);
    adventure.land.setBodies(bodiesOf(this.kind), [...this.solids(), ...(this.thin || (this.act === 'beaten' && this.now >= this.farewell.stands) || this.light ? [] : [{ x: round(this.x), z: round(this.z), radius: this.body }])]);
    adventure.keepAllOut();
    // Out in the world it concerns whoever can see it, and everybody else only hears now and then where it is.
    if (this.abroad && away) { const all = this.step % 40 === 0; if (all) this.share(); else if (this.step % 2 === 0) for (const p of adventure.players.values()) if (far(p, this) < NEWS) this.share(p); return; }
    if (this.act !== before || this.thin !== wasThin || this.abroad !== away || this.step % (this.act === 'home' && !this.busy ? 20 : 2) === 0) this.share();
  }

  /** The fight begins, with as many players as are near. */
  private wake() {
    this.wakes();
    this.crowd = Math.max(1, this.near(BOSS.sees)); this.firm = this.firmFor(this.here.filter(p => far(p, this) < BOSS.chase.loses)); this.health = this.full; this.stagger = 0; this.fewer = 0; this.bored = 0; this.last = ''; this.hitBy.clear(); this.leavers.clear();
    this.begin('rise');
  }
  /** For trying it: awake without what usually wakes it. */
  rouse() { if (this.act === 'home') this.wake(); }
  /** For seeing it fall: it is dazed with its last bit of health until somebody hits it. Call it again and again. Whether it still stands. */
  dazes(): boolean {
    if (this.act === 'beaten' || this.gone) return false;
    // While it gets up again, or changes, it has to end that first.
    if (this.untouched) return true;
    if (this.act !== 'stunned') { this.crowd = 1; this.stagger = 0; this.hitBy.clear(); this.begin('stunned'); }
    this.health = 1; this.age = Math.min(this.age, steps(1));
    return true;
  }
  private play() {
    const { now, act } = this;
    if (act === 'home') { if (this.strolls()) return; if (this.people.some(p => far(p, this) < this.wakesWithin && this.opens(p) && !isChatting(this.adventure, p))) this.wake(); return; }
    if (act === 'beaten') { this.goodbye(now); return; }
    if (act === 'rise') { const [p] = this.people; if (p) this.face(wayTo(this, p), 0.1); if (now >= BOSS.rise) { this.begin('wait'); this.rest = steps(0.7); } return; }
    if (this.stunned) { if (now >= this.lies) { this.stagger = 0; this.done(this.chases ? 2 : 0); } return; }
    if (act === 'chase' || act === 'swing') { this.chase(now); return; }
    if (act !== 'wait' && act !== 'walk') { this.run(now); return; }

    const all = this.people.filter(p => far(p, this) < BOSS.chase.loses && far(p, this.home) < BOSS.chase.reach + 3).sort((p, q) => far(p, this) - far(q, this)), near = all.filter(p => !isHidden(this.adventure, p)), who = this.minds(near) ?? near[0];
    // Whoever it fought is gone from its sight: it stands and looks around, and doesn't go home.
    if (!who && all.length) { this.bored = 0; if (act !== 'wait') this.begin('wait'); this.face(this.facing + Math.sin(this.step / 9) * 0.6, 0.1); return; }
    if (!who) { this.idle(); return; }
    this.bored = 0;
    const away = far(this, who);
    if (this.rest > 0) this.rest -= tempoOf(this.foe?.mind);
    else if (this.choose(who, away)) return;
    if (away > this.body + 0.75) {
      if (act !== 'walk') this.begin('walk');
      this.go(this.toward(who), Math.min(BOSS.runs, Math.max(BOSS.speed, BOSS.speed + away - 8)) * (this.foe?.mind?.sung?.walks ?? 1));
    } else if (act !== 'wait') this.begin('wait');
    this.face(wayTo(this, who), 0.13);
  }
  /** One step of running after whoever it is angriest at, and of its swings at them. */
  private chase(now: number) {
    const who = this.goal();
    if (!who) { this.chasing = 0; this.begin('wait'); return; }
    this.target = who;
    if (this.chasing <= 0 && this.act === 'chase' && this.age === 1) this.chasing = steps(CHASE.most);
    this.chasing -= tempoOf(this.foe?.mind);
    const { slower, locks }: { slower: number; locks?: number } = SWINGS[this.kind], reach = SWINGS[this.kind].reach * this.longer, away = far(this, who), way = wayTo(this, who), lands = CHASE.lands * slower, over = this.chasing <= 0 || this.hurried;
    const ends = () => { this.chasing = 0; this.rest = steps(0.25); this.last = ''; this.begin('wait'); };
    if (this.act === 'swing') {
      if (now < lands - (locks ?? CHASE.locks)) { this.face(way, 0.35); if (away > this.body + 0.75) this.go(way, chaseSpeed(away, slower)); }
      if (this.at(lands)) { this.hurtIn({ shape: 'wedge', x: this.x, z: this.z, way: this.facing, radius: reach, arc: CHASE.arc }, this.swingHurts, 0.8); this.did('swing', this, this.facing); }
      if (now < CHASE.lasts * slower) return;
      if (over) ends(); else this.begin(away < reach ? 'swing' : 'chase');
      return;
    }
    if (over) { ends(); return; }
    if (away < reach - 0.3 && now > 0.1) { this.begin('swing'); return; }
    this.go(this.toward(who), chaseSpeed(away, slower) * (this.foe?.mind?.sung?.walks ?? 1)); this.face(way, 0.25);
  }
  /** Beaten: it hands out what everyone gets, and goes. */
  private goodbye(now: number) {
    const { gives, lasts } = this.farewell;
    if (gives && this.at(gives - BOSS.toss)) this.tell({ t: 'gives', to: [...this.owed].map(p => ({ who: p.id, items: Object.keys(this.partOf(p).items) as ItemId[] })) });
    if (now >= gives) for (const p of this.owed) this.reward(p);
    if (now >= lasts) this.leave();
  }
  /** Whom it goes after right now: whoever it is angriest at, or else whoever it was after, or whoever is nearest. */
  protected goal(): Player | null {
    const near = this.people.filter(p => far(p, this) < BOSS.chase.loses && far(p, this.home) < BOSS.chase.reach + 3 && !isHidden(this.adventure, p)).sort((p, q) => far(p, this) - far(q, this)), who = this.minds(near) ?? near.find(p => p === this.target) ?? near[0] ?? null;
    if (who) this.bored = 0;
    return who;
  }
  private choose(target: Player, away: number): boolean {
    this.target = target;
    const only = onlyOf(this.adventure, this.kind);
    if (only) { if (away < ONLY_NEAR) { this.began = this.step; this.begin(only); } return away < ONLY_NEAR; }
    const can = Object.entries(this.choices(away)).filter(([act, n]) => n > 0 && act !== this.last);
    // Nothing new to do from here, so it comes closer first.
    if (!can.length) { this.last = ''; this.rest = steps(0.8); return false; }
    const act = pickOne(can, () => this.adventure.random());
    this.last = act; this.began = this.step;
    this.begin(act);
    return true;
  }
  /** Nobody is there to fight. */
  private idle() {
    this.bored++;
    if (this.bored < steps(BOSS.chase.looks)) { if (this.act !== 'wait') this.begin('wait'); return; }
    this.stagger = 0;
    this.health = Math.min(this.full, round(this.health + this.full / steps(BOSS.chase.heals)));
    if (far(this, this.home) > 0.3) { if (this.act !== 'walk') this.begin('walk'); const way = this.toward(this.home); this.go(way, BOSS.speed); this.face(way, 0.13); return; }
    if (this.health < this.full) { if (this.act !== 'wait') this.begin('wait'); return; }
    this.x = this.home.x; this.z = this.home.z; this.facing = HOMEWARD; this.ends(); this.begin('home');
  }

  protected toward(to: Spot) {
    this.via = viaTo(this.adventure.land, this, to, this.via, this.step);
    return wayTo(this, this.via);
  }
  /** Moves it for one step, around trees and its own rocks. It keeps looking the same way. */
  protected go(way: number, speed: number) {
    // A rock in the way: it goes along its edge.
    for (const rock of this.solids()) {
      const gap = far(this, rock) - rock.radius - this.body, off = turnTo(way, wayTo(this, rock));
      if (gap < 0.5 && Math.abs(off) < 1.5) way = wayTo(this, rock) - Math.sign(off || 1) * 1.6;
    }
    goOn(this.adventure.land, this, way, speed, this.body * 0.8, this.home, BOSS.chase.reach, true);
  }

  share(to?: Player) {
    const all = to ? [to] : [...this.adventure.players.values()], sees = this.act === 'home' ? all.filter(p => this.thereFor(p)) : all;
    for (const p of this.saw) if (!this.adventure.players.has(p.id)) this.saw.delete(p);
    for (const p of all) if (sees.includes(p)) this.saw.add(p); else if (this.saw.delete(p)) this.tell({ t: 'gone' }, p);
    if (sees.length === this.adventure.players.size) this.state(); else for (const p of sees) this.state(p);
  }
  private state(to?: Player) {
    this.tell({ t: 'boss', x: round(this.x), z: round(this.z), facing: round(this.facing), act: this.act, age: round(this.now), health: this.health, full: this.full,
      stagger: round(this.stunned ? Math.max(0, 1 - this.now / this.lies) : this.stagger / (this.bar * this.crowd)), stunned: this.stunned, more: { ...this.more(), ...(this.thin && { thin: true }), air: this.flight && [round(this.flight.up), round(this.flight.lands)] } }, to);
  }
}
