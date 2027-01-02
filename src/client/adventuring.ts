// The browser's side of the prototype's features: passes news to each feature's own files, and knows what E would use.
// Features live in view/features/ (drawing) and ui/features/ (screens). This file only connects them.
import { HOME } from './home';
import { Group } from 'three';
import { APART, WORLD } from './address';
import { USE_REACH } from '../rules/config';
import type { Scenery } from '../rules/map';
import type { Move } from '../rules/land';
import { cropOf } from '../rules/crops';
import type { FeatureName } from '../rules/features';
import type { Packed } from '../rules/features/bag';
import { isItemId, itemInfo, type ItemId } from '../rules/items';
import { roomLeft } from './room-left';
import type { ClientMessage, ServerMessage } from '../rules/protocol';
import { farToUse, reachesMore, useWord, type Thing } from '../rules/things';
import { wand } from './building';
import { Errand, gathers } from './errand';
import type { ToBench, WayToBench } from './to-bench';
import { fightOf } from './fight';
import type { Game } from './game';
import type { Target } from './hover/info';
import { lap } from './laps';
import { actor, others, ownerOf, settle } from './others';
import { ghostAt, placing, wayOf } from './placing';
import { pullsOf } from './pulls';
import { FEATURE_SCREENS } from './ui/features';
import { overHeads } from './ui/over-heads';
import type { App, Offer, Screen } from './ui/features/screen';
import type { Still } from './ui/walks';
import { hint, rest } from './ui/hints';
import { label, overButton, useOf } from './ui/use';
import { ahead } from './view/ahead';
import { FEATURE_VIEWS } from './view/features';
import { CREATURES } from './view/features/figures';
import { growLater } from './view/growth';
import type { Near, Scene } from './view/features/scene';
import type { Walker } from './view/land';
import type { Lamp } from './view/sky';
import { touchOf } from './view/touch';
import type { Look, Pin, View } from './view/view';
import { hands } from './hands';

/** In tiles: how far the button floats over the top of a thing, and how close an angry or a peaceful enemy makes a click a blow. */
const OVER = 0.25, FIGHTING = 5, IN_REACH = 1.8;
/** Something right behind you counts as this much farther away for E than the same thing ahead, in tiles. */
const ASIDE = 1.8;
/** In tiles: with an angry enemy this close, a click on something to gather is a blow too, and never walks there. In milliseconds: also for a moment after the last one fell, because people go on clicking. */
const IN_A_FIGHT = 8, CALMS = 700;
/** In milliseconds: how long a harvest shows before the button for the next step comes over it. */
const HARVEST_SHOWS = 800;

/** Characters and places that a test link's empty land can't have, so it doesn't spend time on them. */
const ELSEWHERE: ReadonlySet<string> = new Set<FeatureName>(['folk', 'crow', 'regions', 'hollow']);

/** Something on the ground that no longer fits. E is for whatever else is near first, or piles that fell from a full inventory would keep people from opening the chest behind them. */
const noRoomFor = ({ kind, state: { item } }: Thing) => (kind === 'loot' || kind === 'pickup') && isItemId(item) && !roomLeft.has(item);

interface Links { send(message: ClientMessage): void; pointer(): { x: number; z: number } | null; pointedAt(): number | null; pointing(): { target: Target; meant: boolean } | null; under(finger: boolean): Target | null; restMouse(): void; unsay(text: string): void; say(text: string): void; dropTool(): void }

export class Adventuring implements App {
  private readonly screens: [FeatureName, Screen][] = [];
  private readonly scenes: [FeatureName, Scene][] = [];
  /** Over whatever E would use. */
  private readonly button = overButton(() => this.use(), () => {
    if (this.offer?.hold) { this.offer.hold(); return true; }
    // Planting and pulling begin with the press, because they go on while people hold it.
    if (this.offer || !this.target || !(this.target.kind === 'planter' && cropOf(this.target) === null || pullsOf(this.game).takes(this.target))) return false;
    this.use(); return true;
  });
  private target: Thing | null = null;
  /** What E does instead, because it is closer than any thing. */
  private offer: Offer | null = null;
  /** Whether you have taken something off the ground before. Until the server has said so either way, nothing small has a button. */
  private taken = true;
  /** Something out in the world changed since the last picture. */
  private thingsChanged = false;
  /** An item from the bag that the next tap on the ground uses. */
  aimed: ItemId | null = null;
  held: ItemId | null = null;

  /** On your way to something to gather. */
  readonly errand: Errand;
  private fought = -Infinity;

  constructor(readonly game: Game, private readonly view: View, private readonly links: Links) {
    this.errand = new Errand(game, thing => this.useThing(thing), text => this.say(text));
    this.button.classList.add('now');
  }
  /** Begins every feature, one after the other, so that the page can answer in between. Call it once, and wait for all of it. later: samples of the creatures come after Start (`creaturesLater`). */
  * begin(later = false): Generator<void> {
    const { game, view } = this;
    for (const [name, { live }] of Object.entries(FEATURE_VIEWS)) {
      if (APART && ELSEWHERE.has(name) && !(name === 'regions' && WORLD === 'isles')) continue;
      const scene = live?.(game);
      if (!scene) continue;
      this.scenes.push([name as FeatureName, scene]);
      view.things.group.add(scene.group);
      if (scene.early) ahead(() => view.prepare(scene.group));
      if (scene.earth) { view.earth.push(scene.earth); view.paintEarth(); }
      if (scene.leafy) { view.leafy.push(...scene.leafy); view.paintEarth(); }
      if (scene.onLand) view.follow(land => scene.onLand!(land));
      yield;
    }
    for (const [name, start] of Object.entries(FEATURE_SCREENS)) {
      const screen = start?.(this);
      if (screen) { this.screens.push([name as FeatureName, screen]); this.named.set(name, `${name} screen`); }
      yield;
    }
    // Made before anybody plays, because putting it in makes the browser style the whole interface again.
    overHeads();
    ahead(() => view.prepare(view.outline.group));
    for (const part of [view, ...this.scenes.map(([, scene]) => scene)]) if (part.first) ahead(() => {
      const all = new Group();
      all.add(...part.first!()); all.traverse(o => { o.frustumCulled = false; });
      this.figures.push(all); view.prepare(all);
    });
    if (!later) for (const make of CREATURES) ahead(() => { if (!make.part()) return false; const { group } = make(); this.figures.push(group); this.creatures.push(group); view.prepare(group); return true; });
    growLater(group => view.prepare(group));
  }
  /** What `begin` left out with `later`: one of each creature, in small parts. */
  * creaturesLater(): Generator<void> { for (const make of CREATURES) { while (!make.part()) yield; this.view.prepare(make().group); yield; } }
  /** One of each creature, and samples of everything else that comes later, until `warm`. */
  private figures: Group[] = [];
  /** Only the creatures of those. */
  readonly creatures: Group[] = [];
  /** Call once, behind the loading screen, when everything is prepared: the first creature that anyone meets is then no surprise for the graphics chip. */
  async warm(pause: (share: number) => Promise<unknown>, most: number) { await this.view.glimpse(this.figures, pause, most); this.figures = []; }

  sceneOf(name: FeatureName): Scene | undefined { return this.scenes.find(([n]) => n === name)?.[1]; }

  // ---- what screens may do ----
  foretell(feature: FeatureName, news: unknown) {
    others.you = this.game.you;
    for (const [name, part] of [...this.scenes, ...this.screens]) if (name === feature) { actor(ownerOf(feature, news)); part.news?.(news); }
    actor(null);
  }
  ask(feature: FeatureName, ask: Record<string, unknown>) { this.links.send({ t: 'ask', feature, ask }); }
  say(text: string) { this.links.say(text); }
  unsay(text: string) { this.links.unsay(text); }
  useItem(item: ItemId, { x, z }: { x: number; z: number }) { this.untell(); this.links.send({ t: 'useItem', item, x, z, ...(wayOf(item) && { way: wayOf(item) }) }); }
  /** What was said about where to put the thing in hand, and takes that away once it is put there or put back. */
  private told = '';
  private untell() { if (this.told) this.unsay(this.told); this.told = ''; }
  get pointer() { return this.links.pointer(); }
  get foe() { const on = this.links.pointing()?.target; return on?.side === 'foe' ? on : null; }
  get pointedAt() { return this.links.pointedAt(); }
  /** What the finger that taps right now is on. */
  get tapped() { return hands.touch ? this.links.under(true) : null; }
  restMouse() { this.links.restMouse(); }
  ground(clientX: number, clientY: number, high?: number) { return this.view.ground(clientX, clientY, high); }
  look(at: Look | null) { this.view.look = at; }
  room(at: { tall: number; up: number } | null) { this.view.room = at; }
  get looking() { return this.view.look; }
  get using() { return this.offer ?? this.target; }
  pin(element: HTMLElement, at: Pin | null) { if (at) this.view.pins.set(element, at); else { this.view.pins.delete(element); element.hidden = true; } }
  onScreen(at: { x: number; y: number; z: number }) { return this.view.onScreen(at); }
  shelter(trees: readonly Scenery[]) { this.view.forest?.shelter(trees); }
  hold(item: ItemId | null) { this.held = item; }
  walkTo(...spots: { x: number; z: number }[]) { if (!this.still) this.errand.go(...spots); }
  walkToBench(way: WayToBench, finds: ToBench, arrives: () => void) { this.errand.walk(way, finds, bench => { arrives(); this.links.send({ t: 'use', id: bench.id }); }); }
  dropTool() { this.links.dropTool(); }
  aim(item: ItemId | null) {
    if (item && !itemInfo(item).use) return;
    this.aimed = item; this.untell();
    if (item) { this.links.dropTool(); this.told = `${hands.touch ? 'Tap' : 'Click'} where to ${itemInfo(item).use!.toLowerCase()} it`; this.say(this.told); }
    this.changed();
  }

  // ---- called by main.ts ----
  receive(message: ServerMessage) {
    switch (message.t) {
      case 'welcome':
        this.view.things.stale = true; this.taken = true; this.errand.stop(); touchOf(this.game).clear();
        for (const [, part] of [...this.scenes, ...this.screens]) part.welcome?.();
        this.changed();
        break;
      // With friends around, many of these come between two pictures. An open window is drawn again once for all of them.
      case 'thing': case 'thingGone': this.view.things.stale = this.thingsChanged = true; break;
      case 'bag': case 'learned': this.changed(); break;
      case 'news':
        if (touchOf(this.game).takes(message.feature, message.news, performance.now())) break;
        this.foretell(message.feature, message.news);
        if (message.feature === 'gear' || message.feature === 'outfits' || (message.feature === 'knacks' && /trial|learned|picked/.test(Object.keys(message.news ?? {}).join()))) this.changed();
        if (message.feature === 'bag' && typeof (message.news as Partial<Packed>).taken === 'boolean') this.taken = (message.news as unknown as Packed).taken;
        break;
    }
  }
  private changed() {
    this.thingsChanged = false;
    if (this.aimed && !this.game.bag[this.aimed]) this.aimed = null;
    for (const [, screen] of this.screens) screen.changed?.();
  }

  /** What the time of each screen is called, see laps.ts. */
  private readonly named = new Map<string, string>();
  frame(now: number, elapsed: number, online: boolean) {
    if (this.thingsChanged) this.changed();
    touchOf(this.game).frame(now, (feature, news) => { this.foretell(feature, news); });
    // Nothing is offered to whoever dissolves on the way to a waystone, or is going home.
    const pose = this.game.people.get(this.game.you)?.pose, free = online && !pose?.gone && !HOME.going;
    this.target = free && !pose?.afloat ? this.nearest(this.game.position, USE_REACH, noRoomFor, this.aside) ?? this.nearest(this.game.position, USE_REACH, undefined, this.aside) : null;
    this.offer?.sign?.classList.remove('now');
    this.offer = null;
    const { x, z } = this.game.position;
    let far = this.target ? farToUse(this.target, { x, z }) + this.aside(this.target) : Infinity;
    if (free) for (const [, screen] of this.screens) { const offer = screen.offer?.(), counts = offer?.far ? offer.far + this.aside(offer.at) : 0; if (offer && counts < far && (!offer.far || offer.through || this.game.land.reaches(this.game.position, offer.at))) { this.offer = offer; far = counts; } }
    if (this.offer) this.target = null;
    if (this.inFight(now)) this.fought = now;
    if (!online || this.still) this.errand.stop();
    // What the mouse was put on comes before whatever is near. In a fight the mouse is for aiming, so only what is in reach counts.
    const pointed = online ? this.pointed(true) : null;
    if (pointed && useWord(pointed) && (!this.fighting(now) || this.reaches(pointed))) { this.target = pointed; this.offer = null; }
    this.offer?.sign?.classList.add('now');
    this.view.takes = this.target;
    this.mark(elapsed);
    const shown = this.game.me?.shown, near: Near = (x, z, radius) => this.view.near(x, z, radius, shown);
    lap('steps');
    others.you = this.game.you; const fight = fightOf(this.game); settle(fight.inCombat || fight.isDown, elapsed);
    for (const [name, scene] of this.scenes) { actor(null); scene.frame?.(now, elapsed, near); lap(name); }
    actor(null);
    for (const [name, screen] of this.screens) { screen.frame?.(now, elapsed); lap(this.named.get(name) ?? name); }
    const walkers: Walker[] = [], lamps: Lamp[] = [];
    this.view.nudge.x = this.view.nudge.z = 0;
    for (const [, scene] of this.scenes) {
      if (scene.walkers) walkers.push(...scene.walkers);
      if (scene.lamps) lamps.push(...scene.lamps);
      scene.group.position.y = scene.grounded ? 0 : this.view.lift;
      const { nudge } = scene;
      if (nudge) { this.view.nudge.x += nudge.x; this.view.nudge.z += nudge.z; }
    }
    this.view.walkers = walkers; this.view.lamps = lamps;
  }
  /** What was ripe and under E in the last picture, and when you harvested last. */
  private ripe: number | null = null;
  private harvested = -Infinity;
  /** Puts the button over what E would use, and the faint white line around it. */
  private mark(elapsed: number) {
    const { offer, target, button, view: { outline } } = this, { x, z } = this.game.position;
    outline.point(this.view.portrait ? null : offer?.figure ? { figure: offer.figure } : offer?.thing !== undefined ? { thing: offer.thing } : target && { thing: target.id });
    const use = offer ?? (target && { ...useOf(target), ...(pullsOf(this.game).takes(target) && { word: 'Pull' }) }), at = offer ? offer.at : target && outline.top !== null ? { x: target.x, y: outline.top + OVER, z: target.z } : null;
    if (use) label(button, use);
    // What comes out of the ground would be hidden behind what you can do next.
    const now = performance.now(), ripe = !offer && target !== null && use?.word === 'Pick' ? target.id : null;
    if (this.ripe !== null && ripe !== this.ripe && target?.id === this.ripe) this.harvested = now;
    this.ripe = ripe;
    const fight = fightOf(this.game);
    button.classList.toggle('fight', (fight.nearest(x, z, FIGHTING, true) ?? fight.nearest(x, z, IN_REACH)) !== null);
    // Something optional has its button only now and then.
    const shows = use?.loose && this.taken ? null : use?.optional && at ? hint(use.name, elapsed) : 'show';
    button.classList.toggle('fade', shows === 'fade');
    const hidden = !offer && target && this.scenes.some(([, { hides }]) => hides === target.id);
    this.pin(button, offer?.sign || hidden || this.still || !shows || (!offer && now - this.harvested < HARVEST_SHOWS) ? null : at);
  }
  /** The closest thing that can be used right now, with no wall between you and it. more: how much farther away something counts. That a workbench can be used from farther away doesn't make it closer than what is right before you, such as a ripe planter beside it. */
  private nearest(from: { x: number; z: number }, reach: number, leave?: (thing: Thing) => boolean, more?: (thing: Thing) => number): Thing | null {
    return this.game.land.nearestThing(from, reach, thing => useWord(thing) !== null && !leave?.(thing) && this.game.land.reaches(this.game.position, thing), thing => (more?.(thing) ?? 0) + reachesMore(thing.kind));
  }
  /** How much farther away something counts for E because you don't look at it, in tiles. With a fire, a workbench and a planter side by side, people got the neighbor of what they faced. */
  private readonly aside = (at: { x: number; z: number }): number => {
    const { x, z, facing } = this.game.position, dx = at.x - x, dz = at.z - z, far = Math.hypot(dx, dz);
    return far < 0.3 ? 0 : ASIDE * (1 - (dx * Math.sin(facing) + dz * Math.cos(facing)) / far) / 2;
  };
  /** Something to gather that the mouse is on. meant: only if the mouse was moved there. */
  private pointed(meant: boolean): Thing | null {
    const on = this.links.pointing();
    return on && (on.meant || !meant) ? this.toGather(on.target) : null;
  }
  private toGather(target: Target | null): Thing | null {
    const thing = target?.side === 'item' ? this.game.land.things.get(target.id) : undefined;
    return thing && gathers(thing) ? thing : null;
  }
  private reaches(thing: Thing) { return farToUse(thing, this.game.position) <= USE_REACH && this.game.land.reaches(this.game.position, thing); }
  private inFight(now: number): boolean {
    const { x, z } = this.game.position, fight = fightOf(this.game), near = fight.nearest(x, z, IN_A_FIGHT, true);
    return near !== null && !(near === fight.boss && fight.boss.resting) || fight.busy(this.game.you, now) && fight.nearest(x, z, IN_REACH) !== null;
  }
  /** Whether nothing has fought you for a while. */
  get peaceful() { return !this.fighting(performance.now()); }
  private fighting(now: number) { return now - this.fought < CALMS; }

  /** Everything that E, a click or a tap uses goes through here. */
  useThing(thing: Thing) { if (this.screens.every(([, screen]) => screen.uses?.(thing) ?? true)) this.links.send({ t: 'use', id: thing.id }); }

  private use() {
    const goal = this.target && gathers(this.target) ? this.target : this.offer || this.target ? null : this.pointed(false);
    if (goal && !this.still) { this.errand.begin(goal); return; }
    const use = this.offer ?? (this.target && useOf(this.target));
    if (use?.optional) rest(use.name);
    if (this.offer) this.offer.use(); else if (this.target) this.useThing(this.target); else for (const [, screen] of this.screens) screen.spare?.();
  }

  /** The step you asked for, slower while a screen slows you down. */
  pace(move: Move | null): Move | null {
    const pace = Math.min(1, ...this.screens.map(([, screen]) => screen.pace?.() ?? 1));
    const paced = move && pace < 1 ? { dx: Math.round(move.dx * pace * 1000) / 1000, dz: Math.round(move.dz * pace * 1000) / 1000 } : move;
    return this.footing === true ? paced : this.screens.reduce((step, [, screen]) => (screen.steer ? screen.steer(step) : step), paced);
  }
  /** Whether something has you right now: you are down, or a window is open. */
  get still(): boolean { return this.screens.some(([, screen]) => screen.still?.() ?? false); }
  /** What that means for walking: true keeps you where you are, whatever else is open. */
  get footing(): Still { let least: Still = false; for (const [, screen] of this.screens) { const is = screen.still?.() ?? false; if (is === true) return true; if (is && least !== 'near') least = is; } return least; }

  /** How many tiles you are from the place whose window is open, or null without one. */
  get strays(): number | null { for (const [, screen] of this.screens) { const far = screen.strays?.() ?? null; if (far !== null) return far; } return null; }

  /** Returns true if a key did something here. */
  key(code: string): boolean {
    if (code === 'KeyE') { this.use(); return true; }
    if ((code === 'Escape' || code === 'KeyQ') && this.aimed) { this.aim(null); return true; }
    return this.screens.some(([, screen]) => screen.key?.(code) ?? false);
  }
  /** The scroll wheel turned over the world. */
  turn(way: 1 | -1) { if (!this.still) this.screens.some(([, screen]) => screen.turn?.(way) ?? false); }
  /** The mouse went down with no tool in hand. Here a click never walks, so that it can always mean a punch. */
  press(x: number, z: number): 'done' | 'tap' {
    if (this.aimed) return 'tap';
    const under = wand.out ? null : this.links.under(false), goal = this.toGather(under), fighting = this.fighting(performance.now()), near = this.usable(x, z);
    if (goal && !fighting && !this.still) { this.errand.begin(goal); return 'done'; }
    // A click on an enemy, or in a fight, is a blow. In a fight it also takes what lies there in reach, so neither is lost. What has to be pulled out waits, because the blow would end that at once.
    const take = goal ?? (under?.side === 'foe' ? null : near);
    if (take && fighting && !this.still && !wand.out && gathers(take) && useWord(take) && !pullsOf(this.game).takes(take) && this.reaches(take)) this.useThing(take);
    if (near && under?.side !== 'foe' && !(fighting && gathers(near))) return 'tap';
    return this.screens.some(([, screen]) => screen.press?.(x, z) ?? false) ? 'done' : 'tap';
  }
  second(x: number, z: number) { this.screens.some(([, screen]) => screen.second?.(x, z) ?? false); }
  /** What a tap here would use. Never a lantern, which has E and its button: a blow beside one would take it along. */
  private usable(x: number, z: number): Thing | null {
    // The top of something points at the ground behind it, so look a little nearer to the camera too.
    const { down } = this.view.axes, lantern = (t: Thing) => t.kind === 'lantern' || t.kind === 'spirit_lamp', thing = this.nearest({ x, z }, 0.7, lantern) ?? this.nearest({ x: x + down.x * 0.8, z: z + down.z * 0.8 }, 0.7, lantern), from = this.game.position;
    return thing && farToUse(thing, from) <= USE_REACH ? thing : null;
  }
  /** A tap on the ground with no tool in hand. Returns true if it did something here, and false to walk there. */
  tap(x: number, z: number): boolean {
    if (this.aimed) {
      // A finger out of reach walks there. A mouse puts it where the see-through one stands.
      const { position } = this.game, at = this.pointer && placing.ghost?.item === this.aimed ? placing.ghost : ghostAt(this.game, this.aimed, { x, z });
      if (!this.pointer && Math.hypot(x - position.x, z - position.z) > USE_REACH) return false;
      // The sign over it already says why it can't go there.
      if (!(at === placing.ghost && placing.ghost.why && !placing.ghost.allowed)) this.useItem(this.aimed, at);
      return true;
    }
    const goal = this.pointer || wand.out || this.still || this.fighting(performance.now()) ? null : this.toGather(this.links.under(true));
    if (goal) { this.errand.begin(goal); return true; }
    if (this.screens.some(([, screen]) => screen.tap?.(x, z) ?? false)) return true;
    const thing = this.usable(x, z);
    if (!thing) return false;
    this.useThing(thing);
    return true;
  }
}
