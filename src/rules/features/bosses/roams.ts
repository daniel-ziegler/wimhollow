// Brightbeard out in the world, for everyone who meets him long before they can fight him. Tobias asked for it: he wanders the Giant Trees. Once he sees somebody he draws a weapon, dashes up to them as a body of light and is about to strike. Then he has a closer look, tells them that they are too weak, walks off a few steps and dashes away.
// It is the same Brightbeard as in his yard behind the barracks (knightshift.ts), before a fight. Out here nothing hurts him, he hurts nobody, and nobody can bump into him.
// To whoever is ready he says so too, and then he dashes off to his yard, where there is room for his weapons.
import type { Adventure } from '../../adventure';
import { far, round } from '../../numbers';
import type { Player } from '../../world';
import { isChatting } from '../chatting';
import { inCombat } from '../in-combat';
import { hasBeaten, lateHome, lateOpen } from '../late';
import { levelOf, MOST_LEVEL } from '../levels';
import { isSolving } from '../solving';
import { hasStorm } from '../tower';
import { goOn, HOMEWARD, steps, turned, viaTo, type Via } from './alike';
import { straight } from '../way';
import { ahead, wayTo, type Spot } from './marks';

/** In seconds and tiles. */
export const ROAMS = {
  walks: 2.1, /** As light, and to stay with somebody who walks on while he looks at them. */ dashes: 34, keeps: 7,
  /** From how near he notices somebody (a little beyond the screen, so that his round doesn't pass anybody by), how close he comes, and how long he tries. */
  sees: 20, stops: 2.3, /** How close he comes to look at them, and how fast he steps up and away again. */ peersFrom: 1.95, leans: 2.4, tries: 6,
  /** How much room he leaves people when he walks past them. */
  room: 1.9,
  /** One after the other: he sees somebody and draws his sword, dashes up, holds it over them, lowers it and looks closer, points or throws his arms wide, walks off, and crouches before he dashes away. */
  spots: 0.55, looms: 0.6, peers: 1.7, points: 3.8, dares: 4.4, strides: 1.7, crouches: 0.3,
  /** Everybody this near heard it, and for so many minutes he lets them be. */
  hears: 9, again: 6, againReady: 12,
  /** He stands and looks about at every third place. */
  looks: 3.5,
  /** Who is further away than this can't see him. */
  seen: 46,
  /** He turns up no nearer to anybody than this. */
  hides: 21,
  /** As light he goes at least this far, if his round has such a place. */
  flies: 60,
  /** After so many seconds without anybody near he goes to another part of the woods, where somebody is. */
  turnsUp: 25,
  /** In his yard he waits while anybody is this near, and for so many minutes after he dared somebody. */
  yard: 60, waits: 4,
} as const;

/** His round through the Giant Trees, mostly off the paths. Everybody comes past the north end of it on the way to the moon door. */
const ROUND: readonly (readonly [number, number])[] = [[62, 322], [70, 338], [66, 352], [72, 366], [84, 374], [92, 388], [100, 402], [104, 418], [110, 434], [124, 440], [140, 450], [150, 464], [136, 476], [124, 490], [112, 504], [98, 492], [90, 478], [96, 462], [104, 448], [110, 434], [104, 418], [100, 402], [92, 388], [84, 374], [72, 366], [66, 352], [70, 338]];

export type Group = 'weak' | 'soon' | 'storm' | 'young' | 'ready' | 'again';
/** What he says to them. The first of each comes first, and then any of the others. */
export const LINES: Readonly<Record<Group, readonly string[]>> = {
  weak: ['Gaaahh! You’re too weak to fight!', 'Bah! Look at those arms. Twigs! Come back when you’re strong.', 'You? Fight me? HA! I’d sneeze and you’d fall over.', 'Too small! Too soft! Eat something. Grow. Then we fight!', 'Two hundred years I wait for a fight, and then it’s you. Gaaahh!'],
  soon: ['Hm! Better! …No. Gaaahh! Still too weak!', 'I saw that walk. Almost a fighter’s walk! Almost!', 'Stronger! But I’d be done with you before breakfast. Go on, grow!'],
  storm: ['Strong arms! But the Tollstorm still rings up there. Beat it, and then we fight!', 'No, no, no! First the Tollstorm, then me. I’m the good part!'],
  young: [`You beat the Tollstorm? YOU? Hah! Get to level ${MOST_LEVEL}, and then it’s my turn!`, 'So close! I can hardly stand still! Grow a little more!'],
  ready: ['HA! Finally! Somebody strong! To my yard, in the far west. Don’t keep me waiting!', 'Still strong? Still strong! My yard, far west, past the barracks. Come on, come on!'],
  again: ['You! My favorite! Again, again! You know where!', 'I’ve been practicing! My yard! Bring everything!'],
};

/** Whether he fights somebody by now: at the highest level, with the Tollstorm beaten. Pages for trying him have no levels, so he fights anybody there. */
export const isReadyFor = (adventure: Adventure, p: Player) => !lateHome(adventure.land.map, 'knightshift') || hasBeaten(adventure, p, 'knightshift') || (levelOf(adventure, p) >= MOST_LEVEL && hasStorm(adventure, p));
export function groupOf(adventure: Adventure, p: Player): Group {
  if (hasBeaten(adventure, p, 'knightshift')) return 'again';
  const level = levelOf(adventure, p), storm = hasStorm(adventure, p);
  return level >= MOST_LEVEL ? (storm ? 'ready' : 'storm') : storm ? 'young' : level >= 7 ? 'soon' : 'weak';
}

type Does = 'walks' | 'looks' | 'spots' | 'dashes' | 'looms' | 'peers' | 'points' | 'dares' | 'strides' | 'flies';
/** What he says while he looks closer. */
const HMM = 'Hmmm…?';
/** What the browsers hear. age: for how long he has done it. says: which line, while he says one. */
export interface RoamNews { does: Does; age: number; says?: string; /** He isn't in his yard. */ out: boolean }
/** Whether he is a body of light right now, which goes straight through the woods. */
export const isLight = ({ does, age }: RoamNews) => does === 'dashes' || (does === 'flies' && age >= ROAMS.crouches);

/** He himself, as far as this needs to know him. */
interface Body { x: number; z: number; facing: number }

export class Roaming {
  /** Whether he is out in the world, and not in his yard. */
  out = false;
  private does: Does = 'walks'; private age = 0; private step = 0; private next = 0; private via: Via | null = null;
  private who: Player | null = null; private says = ''; private stuck = 0; private unseen: number = ROAMS.turnsUp; private waits = 0;
  /** Where he dashes off to, and whether that is his yard. */
  private off: Spot | null = null; private offHome = false;
  /** Until when he lets somebody be, and how often he met them, by name. */
  private readonly lets = new Map<string, number>(); private readonly met = new Map<string, number>();
  private readonly round: readonly Spot[];

  constructor(private readonly adventure: Adventure, private readonly body: Body, private readonly home: Spot) {
    const { land } = adventure;
    // Whatever stands there on other land, he goes around it or leaves that place out.
    this.round = !lateHome(land.map, 'knightshift') ? [] : ROUND.flatMap(([x, z]) => { const at = land.nearestFree(x, z); return far(at, { x, z }) < 4 ? [at] : []; });
  }

  get news(): RoamNews | null { return this.out || this.does === 'points' ? { does: this.does, age: round(this.age / steps(1)), out: this.out, ...(this.says && { says: this.says }) } : null; }
  private begin(does: Does) { this.does = does; this.age = 0; this.says = does === 'peers' ? HMM : ''; }
  private people(at: Spot, within: number) { return [...this.adventure.players.values()].filter(p => far(p, at) < within); }
  private isFree(p: Player) { const { adventure } = this; return !p.story && !inCombat(adventure, p) && !isChatting(adventure, p) && !isSolving(adventure, p, 0); }

  /** One step before a fight. Whether he is busy with this, so that nothing wakes him. people: whoever isn't down. */
  tick(people: readonly Player[]): boolean {
    this.step++; this.age++;
    return this.out ? (this.wander(people), true) : this.stand(people);
  }

  // ---- In his yard ----
  private stand(people: readonly Player[]): boolean {
    const { adventure, body, home } = this;
    if (this.does === 'points') {
      this.look(this.who);
      if (this.age >= steps(ROAMS.points)) { this.begin('walks'); body.facing = HOMEWARD; } else if (people.some(p => isReadyFor(adventure, p) && far(p, body) < 6)) this.begin('walks'); else return true;
    }
    if (this.waits > 0) this.waits--;
    if (this.round.length && this.waits === 0 && this.step % 20 === 0 && !this.people(home, ROAMS.yard).length) return this.leave();
    // Whoever is too weak hears it here too. One who isn't is enough for a fight.
    const near = people.filter(p => far(p, body) < 9);
    if (!this.round.length || near.some(p => isReadyFor(adventure, p))) return false;
    const who = near.find(p => this.isFree(p) && this.isDue(p));
    if (who) this.tells(who);
    return !!who;
  }
  /** To his round through the woods. near: only if that brings him close to somebody whom he may talk to. */
  private leave(near = false): boolean {
    const { round } = this, all = [...this.adventure.players.values()], due = all.filter(p => this.isDue(p)), gapTo = (who: readonly Player[], at: Spot) => Math.min(...who.map(p => far(p, at))), after = (i: number) => round[(i + 1) % round.length]!;
    // Somewhere out of sight, and on the way to whoever is in these woods already.
    const hidden = round.flatMap((at, i) => (gapTo(all, at) > ROAMS.hides ? [i] : [])), close = hidden.filter(i => gapTo(due, after(i)) < ROAMS.hides * 1.6).sort((i, j) => gapTo(due, after(i)) - gapTo(due, after(j)));
    if (!hidden.length || (near && !close.length)) return false;
    this.out = true; this.via = null; this.next = close[0] ?? hidden[Math.floor(this.adventure.random() * hidden.length)]!;
    const at = round[this.next]!; this.body.x = at.x; this.body.z = at.z; this.begin('walks');
    return true;
  }
  /** Back in his yard at once. */
  return(waits: number) { this.out = false; this.who = null; this.waits = steps(waits); this.begin('walks'); Object.assign(this.body, this.home, { facing: HOMEWARD }); }

  // ---- Out in the world ----
  private wander(people: readonly Player[]) {
    const { body, adventure } = this, now = this.age / steps(1);
    switch (this.does) {
      case 'spots': this.look(this.who); if (now >= ROAMS.spots) this.begin('dashes'); return;
      case 'dashes': this.dash(people, now); return;
      case 'looms': this.keep(); if (now >= ROAMS.looms) this.begin('peers'); return;
      case 'peers': this.keep(ROAMS.peersFrom); if (now >= ROAMS.peers) { if (this.who && people.includes(this.who) && far(this.who, body) < ROAMS.sees) this.tells(this.who); else this.begin('walks'); } return;
      case 'points': this.look(this.who); this.backs(); if (now >= ROAMS.points) this.turnsAway(false); return;
      case 'dares': if (now < 2.4) this.look(this.who); else body.facing = turned(body.facing, wayTo(body, this.home), 0.2); if (now >= ROAMS.dares) { this.turnsAway(true); this.begin('flies'); } return;
      case 'strides': { const at = { x: body.x, z: body.z }; this.go(this.off!, ROAMS.walks); if (now >= ROAMS.strides || (now > 0.5 && far(at, body) < 0.01)) this.begin('flies'); return; }
      case 'flies': this.fly(now); return;
    }
    // Somebody came all the way to his yard.
    if (this.step % 20 === 0 && lateOpen(adventure) && this.people(this.home, ROAMS.yard).length && !this.people(body, ROAMS.seen).length) { this.return(0); return; }
    if (this.step % 5 === 0) {
      const due = people.filter(p => far(p, body) < ROAMS.sees && this.isFree(p) && this.isDue(p)).sort((p, q) => Number(isReadyFor(adventure, q)) - Number(isReadyFor(adventure, p)) || far(p, body) - far(q, body));
      if (due[0]) { this.who = due[0]; this.via = null; this.begin('spots'); return; }
    }
    // Nobody has seen him for a while, and somebody is in these woods: he turns up on their way instead of far off behind the trees.
    if (this.step % 20 === 0) { this.unseen = this.people(body, ROAMS.hides).length ? 0 : this.unseen + 1; if (this.unseen > ROAMS.turnsUp && this.leave(true)) this.unseen = 0; }
    if (this.does === 'looks') { if (now >= ROAMS.looks) this.begin('walks'); return; }
    this.walk();
  }
  private walk() {
    const { body, adventure: { land } } = this, to = this.round[this.next]!;
    if (far(body, to) < 1) { this.next = (this.next + 1) % this.round.length; this.stuck = 0; this.via = null; if (this.next % 3 === 0) this.begin('looks'); return; }
    // While nobody can see him he goes straight on, which costs nothing.
    if (!this.people(body, ROAMS.seen).length) { const way = wayTo(body, to), long = Math.min(far(body, to), ROAMS.walks / steps(1)); body.facing = way; body.x += Math.sin(way) * long; body.z += Math.cos(way) * long; this.via = null; return; }
    if (!this.via && !land.isFree(body.x, body.z)) Object.assign(body, land.nearestFree(body.x, body.z));
    this.go(to, ROAMS.walks);
    if (++this.stuck > steps(40)) { this.stuck = 0; this.next = (this.next + 1) % this.round.length; }
  }
  /** As light to whoever he saw, around what stands in the way. */
  private dash(people: readonly Player[], now: number) {
    const { who, body } = this;
    if (!who || !people.includes(who) || !this.isFree(who) || now > ROAMS.tries || far(who, body) > ROAMS.sees * 2) { if (who) this.lets.set(this.adventure.key(who), this.adventure.now + 45_000); this.who = null; this.begin('walks'); return; }
    const to = this.before(who);
    if (far(to, body) > 0.5) { this.go(to, Math.min(ROAMS.dashes, far(to, body) * steps(1))); return; }
    body.facing = wayTo(body, who); this.begin('looms');
  }
  /** Stays in front of somebody who walks on. */
  private keep(near: number = ROAMS.stops) {
    const { who, body } = this, gap = who ? far(who, body) : 0;
    if (who && gap > near && gap <= ROAMS.stops + 0.7) this.shift(who, Math.min(gap - near, ROAMS.leans / steps(1)));
    if (who && far(who, body) > ROAMS.stops + 0.7 && far(who, body) < ROAMS.sees) this.go(this.before(who), ROAMS.keeps);
    this.look(who);
  }
  /** Away again from whoever he looked at so closely, so that there is room for his finger. */
  private backs() {
    const { who, body } = this, gap = who ? far(who, body) : ROAMS.stops;
    if (who && gap < ROAMS.stops - 0.05) this.shift(who, Math.max(gap - ROAMS.stops, -ROAMS.leans * 1.6 / steps(1)));
  }
  /** Toward somebody, or away from them, and never into anything. */
  private shift(who: Player, long: number) {
    const { body } = this, to = ahead(body, wayTo(body, who), long);
    if (this.adventure.land.isFree(to.x, to.z, 0.4)) { body.x = to.x; body.z = to.z; }
  }
  /** Where he dashes off to: his yard, or some part of his round that nobody can see, and rather not past whoever he spoke to. */
  private turnsAway(home: boolean) {
    const { body, round, who } = this, all = [...this.adventure.players.values()], from = who ? wayTo(who, body) : body.facing;
    const costs = (at: Spot) => far(at, body) + (far(at, body) < ROAMS.flies ? 200 : 0) + 40 * (1 - Math.cos(wayTo(body, at) - from)), hidden = round.map((at, i) => ({ at, i })).filter(({ at }) => far(at, body) > ROAMS.hides && all.every(p => far(p, at) > ROAMS.hides)).sort((a, b) => costs(a.at) - costs(b.at))[0];
    this.offHome = home; this.via = null;
    if (home) this.off = ahead(body, wayTo(body, this.home), ROAMS.seen);
    else if (hidden) { this.off = hidden.at; this.next = (hidden.i + 1) % round.length; } else { this.begin('walks'); return; }
    this.begin('strides');
  }
  /** He is light, so nothing stands in his way. */
  private fly(now: number) {
    const { body } = this, to = this.off!, way = wayTo(body, to), gap = far(body, to);
    if (now < ROAMS.crouches) { body.facing = turned(body.facing, way, 0.4); return; }
    const long = Math.min(gap, ROAMS.dashes / steps(1)); body.facing = way; body.x += Math.sin(way) * long; body.z += Math.cos(way) * long;
    if (gap - long > 0.1) return;
    this.who = null; if (this.offHome) this.return(ROAMS.waits * 60); else this.begin('walks');
  }
  /** Where he stands to talk to somebody: beside them on the screen and a little above, if there is room, so that his face and his finger show. */
  private before(who: Player): Spot {
    const { land } = this.adventure, all = [1.3, 0.9, 1.7, 0.5, 2.2].map(aside => [aside, -aside].map(side => ahead(who, HOMEWARD + Math.PI + side, ROAMS.stops)).sort((a, b) => far(a, this.body) - far(b, this.body)));
    return all.flat().find(at => land.isFree(at.x, at.z, 0.5) && straight(land, at, who)) ?? who;
  }
  private go(to: Spot, speed: number) {
    const { body, adventure: { land } } = this;
    this.via = viaTo(land, body, to, this.via, this.step);
    const light = this.does === 'dashes', way = light ? wayTo(body, this.via) : this.past(wayTo(body, this.via));
    body.facing = light ? way : turned(body.facing, way, 0.3);
    goOn(land, body, way, speed, 0.4, null, 0, true);
  }

  /** The same way, but around whoever stands in it. Nobody can bump into him, so he would walk right through them. */
  private past(way: number): number {
    const { body, adventure: { land } } = this, who = this.people(body, ROAMS.room).sort((p, q) => far(p, body) - far(q, body))[0];
    if (!who) return way;
    const to = wayTo(body, who), off = Math.atan2(Math.sin(way - to), Math.cos(way - to)), side = off < 0 ? -1 : 1;
    if (Math.abs(off) >= Math.PI / 2) return way;
    return [side, -side].map(s => to + s * Math.PI * 0.55).find(w => { const at = ahead(body, w, 0.8); return land.isFree(at.x, at.z, 0.4); }) ?? way;
  }

  // ---- What he says ----
  private look(who: Player | null) { if (who) this.body.facing = turned(this.body.facing, wayTo(this.body, who), 0.35); }
  private isDue(p: Player) { return (this.lets.get(this.adventure.key(p)) ?? 0) <= this.adventure.now; }
  private tells(who: Player) {
    const { adventure } = this, key = adventure.key(who), group = groupOf(adventure, who), lines = LINES[group], ready = isReadyFor(adventure, who), noted = `${group}:${key}`, times = this.met.get(noted) ?? 0;
    this.who = who; this.begin(ready && this.out ? 'dares' : 'points');
    this.says = lines[times === 0 ? 0 : 1 + Math.floor(adventure.random() * (lines.length - 1))]!;
    this.met.set(noted, times + 1);
    for (const p of this.people(this.body, ROAMS.hears)) this.lets.set(adventure.key(p), adventure.now + (isReadyFor(adventure, p) ? ROAMS.againReady : ROAMS.again) * 60_000);
    this.lets.set(key, adventure.now + (ready ? ROAMS.againReady : ROAMS.again) * 60_000);
  }
  /** Somebody hits him in his yard who isn't ready. */
  sentTo(p: Player) { return LINES[groupOf(this.adventure, p)][0]!; }
}
