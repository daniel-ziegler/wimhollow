// The shared base of the prototype: bags, recipes, things with a state, and the Use button.
// Each feature adds its own part in features/. This file only connects them, and knows nothing about any of them.
import { Attempts, type AttemptKeep } from './attempts';
import { USE_REACH, USE_SLACK } from './config';
import { isDry } from './features/wading';
import { FEATURES, type Feature, type FeatureName } from './features';
import { fitting } from './features/bag';
import { isEachOwn } from './cave';
import { isKeyOnOwn, isOnOwn } from './features/guide-steps';
import { needsPlanter } from './features/farming';
import { inCombat, NOT_BUILDING } from './features/in-combat';
import { BUILDS } from './features/placing';
import { leave } from './features/storage';
import type { GoneId } from './gone-items';
import { isHigherThread, savedThreads, threadNote, threadOf, TOP_THREAD, type ThreadId } from './golden-thread';
import { grownBag, growsIn, holds, isRecipeId, isRecipeOnTrial, listItems, isPast, RECIPES, type ItemId, type Items, type RecipeId } from './items';
import { RESTING, WAYS } from './patch-ways';
import type { Cleared, Land } from './land';
import { isPatch } from './patchwork';
import { nameKey, type ClientMessage, type ServerMessage } from './protocol';
import { spotFor, type Place } from './spots';
import type { Think } from './talks';
import { farToUse, thingInfo, useWord, type Thing, type ThingKind, type ThingState } from './things';
import { INTRO_KEEPS, KNOWN } from './teaches';
import type { Named, Player, World } from './world';

export type Note = string | number | boolean | null | Note[] | { [key: string]: Note };
/** Everything about the adventure that outlasts a restart. */
export interface SavedAdventure {
  things: Thing[]; nextThing: number;
  bags: [player: string, item: ItemId, count: number][];
  /** What people have that is no longer in the game, see gone-items.ts. */
  gone?: [player: string, item: GoneId, count: number][];
  recipes: RecipeId[];
  notes: [key: string, value: Note][];
}
/** Something couldn't be written down, so memory and save differ. Unlike any other error, no feature may be left out and the rest go on. */
export class SaveError extends Error {}
/** What everyone knows from the start, also on the longer first trail. */
const ALWAYS = KNOWN.filter(id => !INTRO_KEEPS.includes(id));
const ownRecipes = (key: string) => `recipes:${key}`;
export const NEW_ADVENTURE: SavedAdventure = { things: [], nextThing: 1, bags: [], recipes: [], notes: [] };

/** What the adventure needs from whoever runs it. */
export interface Host {
  now(): number; // milliseconds since 1970
  random(): number; // 0 to 1
  /** Sends to one player, or to everyone. */
  tell(message: ServerMessage, to?: Player): void;
  /** Saves and shows ground that lost its brush. */
  cleared(chunks: Cleared[]): void;
  /** Saves and shows that a tree or bush is gone, and that some are back. */
  felled?(id: number): void;
  grown?(ids: number[]): void;
  /** Each of these is written down at once. */
  keep: {
    thing(thing: Thing): void;
    thingGone(id: number): void;
    bag(player: string, item: ItemId, count: number): void;
    recipe(recipe: RecipeId): void;
    note(key: string, value: Note): void;
  };
  /** Writes down how people go about the puzzles. Without it nobody does. */
  attempts?: AttemptKeep;
  /** Asks Claude, where that is possible. Use askingFor() in talks.ts, which knows the limits. */
  think?: Think;
  /** The time of day, where a page made for trying shows another one than now. */
  moment?(): number;
  /** A stopwatch in milliseconds, where the rules run in the same page as the picture. Long jobs then stop in time for the next picture, however slow the computer is. Nothing else may depend on it. */
  watch?(): number;
  /** Hears of an error inside one feature, and the others go on. Without it such an error goes up to whoever runs the world, as in tests. */
  failed?(what: string, error: unknown): void;
}

/** After an error in its step, a feature rests this long, and longer after each further one. An error this long after the last rest counts as the first again. */
const RESTS = [1000, 2000, 4000, 8000, 16_000], FORGIVEN = 5 * 60_000;
/** A world that has run for this long starts again when the last rest didn't help, because what went wrong may only be in memory. One that did so just now goes on without the feature. */
const STARTS_AGAIN_AFTER = 10 * 60_000;

/** With a stopwatch, all long jobs together get this many milliseconds of each step. One that had to wait this many steps goes on anyway. */
const JOBS = { ms: 5, waits: 3 };

export class Adventure {
  private readonly bags = new Map<string, Items>();
  private readonly gone = new Map<string, Partial<Record<GoneId, number>>>();
  private readonly recipes: Set<RecipeId>;
  private readonly notes: Map<string, Note>;
  private readonly features: readonly Feature[];
  /** Whose steps went wrong: how often, and when they are tried again. */
  private readonly resting = new Map<Feature | Attempts, { errors: number; until: number }>();
  private nextThing: number;
  private readonly startedAt: number;
  /** How people go about the puzzles, for tuning them later. Nothing in the game may depend on it. */
  readonly attempts: Attempts;

  /** testing: whether to add the tools that hand out anything. gear: whether this world has gear, roles and levels. intro: whether it begins with the longer first trail. */
  constructor(private readonly world: World, saved: SavedAdventure, private readonly host: Host, readonly testing: boolean, readonly gear = false, readonly intro = false) {
    for (const thing of saved.things) this.land.putThing(thing);
    for (const [player, item, count] of saved.bags) this.bags.set(player, { ...this.bags.get(player), [item]: count });
    for (const [player, item, count] of saved.gone ?? []) this.gone.set(player, { ...this.gone.get(player), [item]: count });
    this.recipes = new Set(saved.recipes);
    this.notes = new Map(saved.notes);
    this.nextThing = saved.nextThing;
    this.startedAt = host.now();
    this.features = Object.values<Feature>(FEATURES).filter(f => (testing || !f.testing) && (gear || !f.gear));
    this.attempts = new Attempts(this, host.attempts, () => this.features.flatMap(f => f.boards?.(this) ?? []));
    for (const feature of this.features) this.guarded(feature, 'open', () => feature.open?.(this));
  }

  // ---- for features ----
  /** The time in milliseconds. It goes on while nobody plays, so plants can grow overnight. */
  get now() { return this.host.now(); }
  /** 0 to 1, like Math.random, which rules may not use. */
  random() { return this.host.random(); }
  /** For the time of day: whether it is dark, and who is up. */
  get moment() { return this.host.moment?.() ?? this.now; }
  /** Only for talks.ts. */
  get think() { return this.host.think; }
  get land(): Land { return this.world.land; }
  get players(): ReadonlyMap<number, Player> { return this.world.players; }
  /** Whether their next steps begin a dash. */
  dashComes(player: Player): boolean { return this.world.dashComes(player); }
  /** Where their dash will take them. */
  dashEnds(player: Player): { x: number; z: number } { return this.world.dashEnds(player); }
  get things(): ReadonlyMap<number, Thing> { return this.land.things; }
  thingsOf(kind: ThingKind): Thing[] { return [...this.land.ofKind(kind)]; }
  /** The keys of everyone who has ever had anything here. */
  get known(): string[] { return [...new Set([...this.bags.keys(), ...[...this.notes.keys()].flatMap(note => (note.startsWith('crafting:bench:') ? note.slice('crafting:bench:'.length) : []))])]; }
  /** The same person next time too, unlike player.id. Use it in the key of a note about one person. */
  key(player: Named) { return nameKey(player.name); }

  bag(player: Player): Readonly<Items> { return this.bags.get(this.key(player)) ?? {}; }
  /** What someone has in the save that is no longer in the game. Only for given-back.ts. */
  goneOf(player: Player): Readonly<Partial<Record<GoneId, number>>> { return this.gone.get(this.key(player)) ?? {}; }
  /** How many times as many gathered things fit in one of someone's stacks. It isn't saved, so knacks.ts says it each time they arrive. */
  grow(player: Player, grows: number) { if (growsIn(this.bag(player)) !== grows) this.bags.set(this.key(player), grownBag(this.bag(player), grows)); }
  /** With take(), the only way that a bag changes. What doesn't fit lands on the ground beside them, so nothing is lost. */
  give(player: Player, items: Items) {
    const fits = fitting(this, player, items), rest: Items = {};
    for (const [item, count] of listItems(items)) if (count > (fits[item] ?? 0)) rest[item] = count - (fits[item] ?? 0);
    this.changeBag(player, fits, 1);
    if (listItems(rest).length) leave(this, player, rest);
  }
  /** Takes all of it and returns true, or takes nothing and returns false. */
  take(player: Player, items: Items): boolean {
    if (!holds(this.bag(player), items)) return false;
    this.changeBag(player, items, -1);
    return true;
  }
  private changeBag(player: Player, items: Items, sign: 1 | -1) {
    const key = this.key(player), bag = { ...this.bag(player) }, changes = listItems(items);
    for (const [item, count] of changes) {
      if (!Number.isSafeInteger(count)) throw new Error(`Can't move ${count} of ${item}`);
      const left = (bag[item] ?? 0) + sign * count;
      if (left > 0) bag[item] = left; else delete bag[item];
      this.host.keep.bag(key, item, left);
    }
    if (!changes.length) return;
    this.bags.set(key, bag);
    this.host.tell({ t: 'bag', bag }, player);
  }

  /** Whether the group knows it. */
  knows(recipe: RecipeId) { return this.recipes.has(recipe) && !isPast(recipe); }
  /** Also of a recipe that the newer kind of gear left out. Only for older-gear.ts. */
  knew(recipe: RecipeId) { return this.recipes.has(recipe); }
  /** The same for what this person knows by themselves. Only for pendant-swap.ts. */
  knewOwn(player: Player, recipe: RecipeId) { return this.ownRecipes(this.key(player)).includes(recipe); }
  /** Teaches the group, which is everyone but those who still go along the longer first trail by themselves. by: whose find it was, if it wasn't everyone's, so that only they get the big card. Returns false if they knew it already. */
  learn(recipe: RecipeId, by: readonly Player[] = []): boolean {
    if (!this.has(recipe)) return false;
    if (this.isOwn(recipe)) {
      const keys = new Set([...this.known, ...[...this.players.values()].map(p => this.key(p))]);
      return [...keys].filter(key => !isKeyOnOwn(this, key) && this.learnOwn(key, recipe, by)).length > 0;
    }
    if (!this.hasNew(recipe)) return false;
    if (!this.intro && !by.length) this.host.tell({ t: 'learned', recipe });
    // Whoever knows it from a puzzle of their own isn't told again.
    else for (const player of this.players.values()) if (!isOnOwn(this, player) && !(isEachOwn(this) && this.ownRecipes(this.key(player)).includes(recipe))) this.host.tell({ t: 'learned', recipe, ...this.finderFor(player, by) }, player);
    return true;
  }
  /** For a message to this person about something that these found: whose find it was, or nothing if it is their own or nobody's. */
  finderFor(player: Player, by: readonly Player[]): { by?: number } { return by.length && !by.includes(player) ? { by: by[0]!.id } : {}; }
  /** Some recipes are only there where gathering is on trial. */
  private has(recipe: RecipeId): boolean { return !isRecipeOnTrial(recipe) && !(WAYS.has(this) && RESTING.has(recipe)); }
  private hasNew(recipe: RecipeId): boolean {
    if (this.recipes.has(recipe)) return false;
    this.recipes.add(recipe);
    this.host.keep.recipe(recipe);
    return true;
  }
  /** Whether everyone learns this one by themselves, in worlds with gear: patches come at each person's own pace (patch-order.ts), so whoever joins late doesn't get all of them at once. The group's recipes have it too, once anyone knows it. */
  private isOwn(recipe: RecipeId) { return this.gear && isPatch(RECIPES[recipe].makes); }
  private learnOwn(key: string, recipe: RecipeId, by: readonly Player[] = []): boolean {
    this.hasNew(recipe);
    if (this.ownRecipes(key).includes(recipe)) return false;
    this.keepOwn(key, [recipe]);
    for (const player of this.players.values()) if (this.key(player) === key) this.host.tell({ t: 'learned', recipe, ...this.finderFor(player, by) }, player);
    return true;
  }
  /** What this person knows: the group's recipes, their own patches and what their own puzzles taught them (`isEachOwn`), or only their own while they go along the longer first trail by themselves. */
  recipesOf(player: Player): RecipeId[] {
    // Of the Golden Threads everyone sees only the one of their next level.
    const next = this.nextThread(player); return this.taughtTo(player).flatMap(id => (id !== 'golden_thread' ? [id] : next ? [next] : []));
  }
  /** The thread that someone can use next, or null for whoever has the very last. */
  private nextThread(player: Player): ThreadId | null { const level = savedThreads(this.recall(threadNote(this.key(player)))) + 1; return level > TOP_THREAD ? null : threadOf(level); }
  private taughtTo(player: Player): RecipeId[] {
    const own = this.ownRecipes(this.key(player));
    return (isOnOwn(this, player) ? own : [...new Set([...[...this.recipes].filter(id => !this.isOwn(id)), ...own.filter(id => isEachOwn(this) || this.isOwn(id))])]).filter(id => !isPast(id));
  }
  private ownRecipes(key: string): RecipeId[] { const own = this.recall(ownRecipes(key)); return [...ALWAYS, ...(Array.isArray(own) ? own.filter(isRecipeId) : [])]; }
  hasLearned(player: Player, recipe: RecipeId): boolean {
    if (isHigherThread(recipe)) return this.hasLearned(player, 'golden_thread') && this.nextThread(player) === recipe;
    return isOnOwn(this, player) || this.isOwn(recipe) ? this.ownRecipes(this.key(player)).includes(recipe) && !isPast(recipe) : this.knows(recipe) || (isEachOwn(this) && this.ownRecipes(this.key(player)).includes(recipe) && !isPast(recipe));
  }
  /** Teaches this person alone while they go by themselves, where everyone's puzzles are their own (`isEachOwn`), and always with patches. Otherwise the group. */
  learnFor(player: Player, recipe: RecipeId): boolean {
    if (!this.has(recipe)) return false;
    if (!isOnOwn(this, player) && (!isEachOwn(this) || this.isOwn(recipe))) return this.isOwn(recipe) ? this.learnOwn(this.key(player), recipe) : this.learn(recipe, [player]);
    if (this.hasLearned(player, recipe)) return false;
    this.keepOwn(this.key(player), [recipe]);
    this.host.tell({ t: 'learned', recipe }, player);
    return true;
  }
  /** Teaches the group and everyone who is here, wherever they are on the trail. For the test tools. */
  learnAll(recipe: RecipeId) { this.learn(recipe); for (const player of this.players.values()) this.learnFor(player, recipe); }
  /** Someone knows these by themselves from now on. Nobody is told. */
  keepOwn(key: string, recipes: readonly RecipeId[]) { this.remember(ownRecipes(key), [...new Set([...this.ownRecipes(key), ...recipes])].filter(id => !ALWAYS.includes(id))); }
  /** Tells someone that they know these now, who has just become part of the group. */
  tellLearned(player: Player, recipes: readonly RecipeId[]) { for (const recipe of recipes) this.host.tell({ t: 'learned', recipe }, player); }

  /** Only for pages made for trying. It isn't told to anyone, and a save would keep the recipe. */
  forget(recipe: RecipeId) { this.recipes.delete(recipe); }

  /**
   * Where a new thing would stand if someone asks for it at a point, or null if there is no room.
   * Floors go to the middle of the tile, and walls and doors to its nearest edge, with the `turn` for their state.
   */
  spotFor(kind: ThingKind, x: number, z: number): Place | null { return spotFor(this.land, this.players.values(), kind, x, z); }
  /** Puts a new thing in the world, saved and shown to everyone. Get the spot from spotFor() first. */
  add(kind: ThingKind, x: number, z: number, state: ThingState = {}): Thing {
    const thing: Thing = { id: this.nextThing++, kind, x, z, state: { ...thingInfo(kind).state, ...state } };
    this.land.putThing(thing);
    this.shareThing(thing);
    return thing;
  }
  /** Changes some of a thing's state. Each call is saved and sent, so call it when something happens and not on every step. */
  change(thing: Thing, state: ThingState) {
    if (!this.things.has(thing.id)) return;
    Object.assign(thing.state, state);
    this.shareThing(thing);
  }
  remove(thing: Thing) {
    if (!this.things.has(thing.id)) return;
    this.land.deleteThing(thing.id);
    this.host.keep.thingGone(thing.id);
    this.host.tell({ t: 'thingGone', id: thing.id });
  }
  /** Clears the tall grass on a tile and the 8 around it, which would hide anything low. */
  clearGround(x: number, z: number) {
    const chunks = this.land.map.wild ? this.land.clear(Math.floor(x), Math.floor(z)) : [];
    if (chunks.length) this.host.cleared(chunks);
  }
  /** Takes away a tree or bush of the land, for walking too. A tree leaves its stump. */
  fell(id: number) { if (this.land.felled.has(id)) return; this.land.felled.add(id); this.host.felled?.(id); }
  /** Puts those back that were felled. */
  regrow(ids: readonly number[]) { const back = ids.filter(id => this.land.felled.delete(id)); if (back.length) this.host.grown?.(back); }
  private shareThing(thing: Thing) {
    this.host.keep.thing(thing);
    if (this.isSeen(thing) && this.features.some(f => f.seen?.[thing.kind])) for (const player of this.players.values()) this.show(player, thing);
    else this.host.tell({ t: 'thing', thing });
  }
  /** Whether `seen` counts here. What is each person's own begins with the longer first trail, but the lid of a chest goes up in every world. */
  private isSeen(thing: Thing) { return this.intro || thing.kind === 'storage_chest'; }
  /** Shows someone a thing as it is for them. */
  show(player: Player, thing: Thing) { this.host.tell({ t: 'thing', thing: this.seenBy(player, thing) }, player); }
  private seenBy(player: Player, thing: Thing): Thing {
    for (const feature of this.features) { const state = feature.seen?.[thing.kind]?.(this, player, thing); if (state) return state === thing.state ? thing : { ...thing, state }; }
    return thing;
  }

  /** Anything else a feature has to remember. Start the key with the feature's name, like `combat:kills:${key(player)}`. */
  remember(key: string, value: Note) { this.notes.set(key, value); this.host.keep.note(key, value); }
  recall(key: string): Note | undefined { return this.notes.get(key); }
  /** What comes after this in the key of every note that begins with it, such as everyone who has XP. */
  noted(start: string): string[] { return [...this.notes.keys()].flatMap(key => (key.startsWith(start) ? key.slice(start.length) : [])); }

  /** Shows one person a short message. */
  say(player: Player, text: string) { this.host.tell({ t: 'say', text }, player); }
  /** Sends your feature's own message to its files in the browser: to one player, or to everyone. Not saved. */
  news(feature: FeatureName, news: Note, to?: Player) { this.host.tell({ t: 'news', feature, news }, to); }
  /** Puts someone somewhere else at once, or as near as there is room. */
  moveTo(player: Player, x: number, z: number) { this.world.moveTo(player, x, z); }
  /** Keeps everyone out of the big creatures and rocks of `land.bodies`, which may just have moved onto them. Whoever moves one calls it, after `setBodies`. */
  keepAllOut(who: (player: Player) => boolean = () => true) { for (const p of this.players.values()) { if (!who(p)) continue; const at = { x: p.x, z: p.z }; if (this.land.keepOut(at, p)) this.world.shove(p, at.x, at.z); } }
  /** Lets someone be there at once, without waiting for an answer: their browser moves them first and says so (`jump` in client/game.ts). done: hears where they were. */
  mayJump(player: Player, to: { x: number; z: number; story: number }, done: (from: { x: number; z: number; story: number }) => void) { this.world.mayJump(player, to, done); }
  /** Pushes someone this many tiles within the next moment, so that they are seen moving there. */
  push(player: Player, dir: number, tiles: number) { this.world.push(player, dir, tiles); }
  /** Lets an attack carry someone this far, in tiles, for so many steps. Their browser sends the steps, and walls and water still stop them. later: how much of it is for after the first blow. */
  lunge(player: Player, tiles: number, steps: number, later = 0, /** Trees and other small scenery don't stop it. */ through = false) { player.lunge = { left: tiles, steps, later, through }; }
  /** Takes someone along with something that moves, such as a canoe. Call it on every step. Until it ends their own steps do nothing. */
  carry(player: Player, x: number, z: number, facing: number) { this.world.carry(player, x, z, facing); }

  // ---- for whoever runs the world ----
  /** What someone needs to know when they arrive. */
  welcome(player: Player) { return { things: [...this.things.values()].map(t => (this.isSeen(t) ? this.seenBy(player, t) : t)), bag: this.bag(player), recipes: this.recipesOf(player) }; }
  /** Call after the welcome is sent. */
  joined(player: Player) { for (const feature of this.features) this.guarded(feature, 'joined', () => feature.joined?.(this, player)); }
  left(player: Player) {
    for (const feature of this.features) this.guarded(feature, 'left', () => feature.left?.(this, player));
    this.guarded(this.attempts, 'left', () => this.attempts.left(player));
  }
  private jobsTook = 0;
  private readonly jobsWait = new WeakMap<object, number>();
  /** Goes on with a job that takes long and rests often, and gives back what it is done with. Call it once in each step. atOnce: how many rests it goes through where there is no stopwatch, as on the server. */
  goOn<T>(job: Generator<void, T>, atOnce = 1): IteratorResult<void, T> {
    const { watch } = this.host, waited = this.jobsWait.get(job) ?? 0;
    if (!watch) { for (let i = 1; i < atOnce; i++) { const now = job.next(); if (now.done) return now; } return job.next(); }
    if (this.jobsTook >= JOBS.ms && waited < JOBS.waits) { this.jobsWait.set(job, waited + 1); return { done: false, value: undefined }; }
    this.jobsWait.delete(job);
    for (;;) {
      const from = watch(), now = job.next();
      this.jobsTook += watch() - from;
      if (now.done || this.jobsTook >= JOBS.ms) return now;
    }
  }

  step() {
    this.jobsTook = 0;
    for (const feature of this.features) if (feature.step) this.stepOf(feature, () => feature.step!(this));
    this.stepOf(this.attempts, () => this.attempts.step());
  }

  /** Does something of one feature. An error there is written down and stops nothing else. */
  private guarded(whose: Feature | Attempts, what: string, work: () => void) {
    try { work(); } catch (error) {
      if (!this.host.failed || error instanceof SaveError) throw error;
      const name = Object.entries<Feature>(FEATURES).find(([, feature]) => feature === whose)?.[0] ?? 'attempts';
      this.host.failed(`${name}: ${what}`, error);
      if (what === 'step') this.rest(whose, error);
    }
  }
  private stepOf(whose: Feature | Attempts, work: () => void) {
    const rest = this.resting.get(whose);
    if (rest && this.now < rest.until) return;
    this.guarded(whose, 'step', work);
  }
  /** A step that failed would most likely fail 20 times a second, and may do half of its work each time. */
  private rest(whose: Feature | Attempts, error: unknown) {
    const { now } = this, last = this.resting.get(whose), errors = last && now - last.until < FORGIVEN ? last.errors + 1 : 1, rest = RESTS[errors - 1];
    this.resting.set(whose, { errors, until: now + (rest ?? Infinity) });
    if (rest === undefined && now - this.startedAt > STARTS_AGAIN_AFTER) throw error;
  }

  /** What Use does, once nothing holds it up any more (`before` in feature.ts). */
  useNow(player: Player, thing: Thing) {
    const users = this.features.filter(f => f.use?.[thing.kind]);
    for (const feature of users) this.guarded(feature, `use ${thing.kind}`, () => feature.use![thing.kind]!(this, player, thing));
    if (!users.length) this.say(player, 'This does nothing yet.');
    for (const feature of this.features) this.guarded(feature, 'used', () => feature.used?.(this, player, thing));
  }

  receive(player: Player, message: Extract<ClientMessage, { t: 'use' | 'useItem' | 'ask' }>) {
    switch (message.t) {
      case 'use': {
        const thing = this.things.get(message.id);
        // Someone else may have been quicker, or it is just out of reach here. Neither needs a message.
        if (!thing || useWord(thing) === null || farToUse(thing, player) > USE_REACH + USE_SLACK || !this.land.reaches(player, thing)) return;
        let waits = false;
        for (const feature of this.features) if (feature.before) this.guarded(feature, 'before', () => { waits = feature.before!(this, player, thing) || waits; });
        if (!waits) this.useNow(player, thing);
        break;
      }
      case 'useItem': {
        const { x, z, item, way = 0 } = message;
        if (!holds(this.bag(player), { [item]: 1 })) return;
        if (Math.hypot(x - player.x, z - player.z) > USE_REACH + USE_SLACK) { this.say(player, 'That’s too far away. Walk closer.'); return; }
        if (this.land.bathes(player)) { this.say(player, 'Not while you are in the water.'); return; }
        if (player.story) { this.say(player, 'That only goes on the ground floor. Furniture can stand up here.'); return; }
        if (BUILDS.has(item) && inCombat(this, player)) { this.say(player, `${NOT_BUILDING}.`); return; }
        if (needsPlanter(item, this.gear) && !this.land.reaches(player, { x, z })) { this.say(player, 'You can’t reach it through a wall.'); return; }
        const users = this.features.filter(f => f.useItem?.[item]);
        for (const feature of users) this.guarded(feature, `useItem ${item}`, () => feature.useItem![item]!(this, player, { x, z }, way));
        if (!users.length) this.say(player, 'This does nothing yet.');
        break;
      }
      case 'ask': {
        const feature: Feature = FEATURES[message.feature];
        if (!this.features.includes(feature) || (isDry(message.feature) && this.land.bathes(player))) break;
        this.guarded(feature, 'ask', () => feature.ask?.(this, player, message.ask));
        for (const other of this.features) if (other.asked) this.guarded(other, 'asked', () => other.asked!(this, player, message.feature, message.ask));
        break;
      }
    }
  }
}
