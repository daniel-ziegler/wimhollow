// What one ally that the computer plays does: a tank, a healer or somebody who deals damage. They ask the rules for the same things as a browser does, so they can do no more than a person.
// They are meant to play like decent people. They need a moment to notice an attack, miss some, keep swinging until they have to move, and dodge by the shortest way out of everything they saw.
import type { Adventure } from '../../rules/adventure';
import { DASH, STEP_MS, WALK_SPEED } from '../../rules/config';
import { FEATURES } from '../../rules/features';
import { bossesOf } from '../../rules/features/bosses';
import { ahead, inLane, isIn, turnTo, wayTo as wayFrom, type Spot } from '../../rules/features/bosses/marks';
import { buildOf } from '../../rules/features/build';
import { flits } from '../../rules/features/release';
import { freeAt, healthOf, impsIn, isDown, swingOf, WEAPONS, weaponOf, type Weapon } from '../../rules/features/combat';
import { wornBy } from '../../rules/features/gear';
import { BOSS_IDS, grudgesOf, TOAD_ID } from '../../rules/features/grudges';
import { livens } from '../../rules/features/healing';
import { fullHealth, kindOf, threatOf } from '../../rules/features/kinds';
import { halfOf } from '../../rules/features/kinds/prismhorn';
import { SHUT } from '../../rules/features/kinds/thistlurk';
import { isNetted } from '../../rules/features/nets';
import { isAway, isThrown, THROWS, type Thrown } from '../../rules/features/shield';
import { GHOST } from '../../rules/features/nightglass-shield';
import { PACES, paceNow } from '../../rules/features/paces';
import { isThere, sentBy, whereIs } from '../../rules/features/sent';
import { canSpend } from '../../rules/features/spirit';
import { SUPPORTERS } from '../../rules/features/tending';
import { TENDRIL } from '../../rules/features/tendrils';
import { isTucked, LOB, TOAD, toadOf } from '../../rules/features/toad';
import { rightCosts, rightWait } from '../../rules/clicks';
import { feelsOf, songNow } from '../../rules/features/harp';
import { RELEASES } from '../../rules/spirit';
import { far } from '../../rules/numbers';
import type { Player, World } from '../../rules/world';
import type { Role, Skill } from './roles';
import type { Threat, Threats } from './threats';
import { stageOf } from '../../rules/features/isles';
import { beside, isStraight, wayTo } from './way';

/** How somebody plays. Times are in milliseconds. */
export interface Play {
  /** How long they need to notice an attack, from and to. */ notices: readonly [number, number];
  /** The part of all attacks that they don't see coming. */ misses: number;
  /** How long before a blow lands they leave its place at the latest, on top of the time that takes. */ early: number;
  /** The part of the time that they strike when they could. */ busy: number;
  /** How long a healer needs to see who needs them. */ looks: number;
}
export const PLAYS: Readonly<Record<Skill, Play>> = {
  average: { notices: [300, 560], misses: 0.24, early: 170, busy: 0.72, looks: 750 },
  good: { notices: [200, 340], misses: 0.07, early: 260, busy: 0.93, looks: 350 },
};

/** Anything to fight. */
export interface Foe extends Spot { readonly id: number; readonly radius: number; /** How near its middle one can stand. */ readonly body: number; readonly facing: number; readonly target: number | null; readonly boss: boolean; /** The part of its health that is left. */ readonly left: number; readonly might: number; /** More is a better target for damage. */ readonly worth: number; readonly awake: boolean }

/** What a boss does while nothing hurts it and its helpers give it back its health. */
const RECOVERS: ReadonlySet<string> = new Set(['kneels', 'feast', 'hungry']);
/** Everyone who can be fought. Those that rest are left out, unless nobody does anything else. */
export function foesIn(adventure: Adventure, sleepers: boolean): Foe[] {
  const all: Foe[] = [];
  for (const imp of impsIn(adventure).values()) {
    if (imp.state === 'dead' || imp.state === 'sprout' || (imp.rests && !sleepers)) continue;
    const kind = kindOf(imp), full = fullHealth(kind, imp, adventure.gear), left = imp.hp / full;
    const worth = (SUPPORTERS.has(imp.kind) ? 3 : 0) + (imp.kind === 'thistlurk' && imp.form === SHUT ? -3 : 0) + (imp.kind === 'prismhorn' && halfOf(imp.form) ? 3 : 0) + (imp.state === 'swell' || imp.state === 'tired' || imp.state === 'dizzy' ? 1.2 : 0) + (1 - left) * 1.5;
    all.push({ id: imp.id, x: imp.x, z: imp.z, radius: kind.target, body: kind.radius + 0.3, facing: imp.facing, target: imp.target, boss: false, left, might: threatOf(imp, adventure.gear), worth, awake: imp.target !== null || !!imp.rests || left < 1 });
  }
  const toad = toadOf(adventure);
  if (toad && toad.act !== 'beaten' && toad.act !== 'rise' && !isTucked(toad.act)) all.push({ id: TOAD_ID, x: toad.x, z: toad.z, radius: TOAD.radius, body: TOAD.body + 0.3, facing: toad.facing, target: toad.target, boss: true, left: 1, might: 30, worth: toad.act === 'dizzy' || toad.act === 'great' ? 3 : 0.5, awake: true });
  for (const boss of bossesOf(adventure)) {
    if (boss.act === 'beaten' || boss.act === 'rise' || boss.act === 'home') continue;
    all.push({ id: BOSS_IDS[boss.kind], x: boss.x, z: boss.z, radius: boss.radius, body: boss.body + 0.3, facing: boss.facing, target: grudgesOf(adventure).against(BOSS_IDS[boss.kind])?.id ?? null, boss: true, left: boss.health / boss.full, might: 30, worth: boss.stunned ? 3 : RECOVERS.has(boss.act) ? -20 : 0.5, awake: true });
    boss.small.forEach((l, i) => all.push({ id: -100 - i, x: l.x, z: l.z, radius: l.radius, body: l.radius + 0.2, facing: 0, target: null, boss: false, left: 1, might: 1, worth: RECOVERS.has(boss.act) ? 12 : 2, awake: true }));
  }
  return all;
}

/** What all allies of a group look at in one step. */
export interface Scene { adventure: Adventure; world: World; now: number; leader: Player; foes: readonly Foe[]; threats: readonly Threat[]; heard: Threats; /** Everyone on their side who stands. */ up: readonly Player[]; allies: readonly Ally[]; roleOf(player: Player): Role; random(): number }

const WAYS = 16, REACHES = [0.35, 0.8, 1.4, 2.2, 3.2, 4.6, 6.4], DASHES = DASH.steps.reduce<number>((a, b) => a + b, 0), DASH_MS = DASH.steps.length * STEP_MS, SPEED = WALK_SPEED / 1000;
/** In these a Huffball doesn't come after anybody. */
const RESTS: ReadonlySet<string> = new Set(['tired', 'stunned', 'swell', 'crouch']);
/** Whoever is further from their leader with nothing to fight is brought along, in tiles. */
export const LOST = 17;
const GONE = 45;
/** This far from the leader an enemy that sleeps or walks about is none of theirs. */
const LEADS = 8, NEAR = 13;
/** Their right click is held down until it is full: who hears of it, and for how long, in milliseconds. */
const HELD: { readonly [weapon: string]: readonly ['storm' | 'spear' | 'rightClicks', number] } = { storm_staff: ['storm', 2200], edelweiss_spear: ['spear', 850], bellringer: ['rightClicks', 800] };
/** How far away they stand with these. */
const STANDS: { readonly [weapon: string]: number } = { bloom_staff: 5.2, cloud_staff: 4.8, moonwood_lantern: 5.2, ramhorn_bow: 6, willow_bow: 6, emberwood_crossbow: 6, emberwood_greatbow: 7 };

/** How much it is worth to be nearer to where they want to be. Far away it counts less than getting out of the way, but never nothing, or they would stand still in front of a long straight way. */
const wants = (gap: number) => (Math.min(12, gap) + Math.max(0, gap - 12) * 0.4) * 0.9;
export class Ally {
  private seq = 0;
  private readonly sees = new Map<string, { at: number; edge: number }>();
  /** How fast they walk just now, 1 for as fast as ever: less while they attack, as for people. */
  private pace = 1;
  /** For how many milliseconds more, when an attack is why. Then they can walk as fast as ever. */
  private slowFor = 0;
  private dash = 0; private dashWay = 0; private flitsAt = 0;
  private aims: Foe | null = null; private aimsAt = 0;
  private heals: Player | null = null; private healsAt = 0;
  private rests = false; private restsAt = 0;
  private path: { to: Spot; at: number; for: Spot } | null = null;
  private was = { x: 0, z: 0, at: 0 }; private stuck = 0; private aside = 0; private asideUntil = 0;
  /** Until then they look for a way around, even where it seems straight. */
  private windsUntil = 0;
  /** In a camp of the lab whoever fell walks back from the way in, as people do, and isn't brought along. */
  returns = false;
  /** For a test: how many attacks they saw and how many they missed. */
  readonly saw = { yes: 0, no: 0 };
  /** For the tests: where whoever leads goes when there is nothing to fight. */
  leads: (Spot & { near?: number }) | null = null;
  /** Until when they lie where Wim wakes them, like people, who can't walk before they stand. */
  private lies: number | null = 0;
  constructor(readonly player: Player, readonly role: Role, private readonly nth: number, private play: Play) {}

  /** Changes how well they play. */
  set skill(play: Play) { this.play = play; }

  step(scene: Scene): void {
    const { adventure, world, now, leader, foes } = scene, me = this.player;
    if (isDown(adventure, me)) { this.dash = 0; this.returns = !!stageOf(adventure); this.lies = null; return; }
    this.lies ??= freeAt(adventure, me);
    if (now < this.lies) return;
    if (this.returns && far(me, leader) < 6) this.returns = false;
    const fighting = foes.filter(f => f.awake && far(f, me) < NEAR && (far(f, leader) < NEAR + 5 || f.target === me.id));
    if (!this.returns && far(me, leader) > (fighting.length ? GONE : LOST)) { const at = beside(adventure.land, leader, this.nth); adventure.moveTo(me, at.x, at.z); return; }
    if (this.dash) {
      world.receive(me, ++this.seq, [{ dx: Math.sin(this.dashWay), dz: Math.cos(this.dashWay), dash: this.dash }], me.face ?? me.facing);
      this.dash = this.dash < DASH.steps.length ? this.dash + 1 : 0;
      return;
    }
    this.pace = this.held ? PACES.charging : paceNow(adventure, me);
    this.slowFor = !this.held && swingOf(adventure, me) ? freeAt(adventure, me) - now : 0;
    const weapon = weaponOf(wornBy(adventure, me)), coming = this.noticed(scene), target = this.pickTarget(scene, fighting), leash = this.leashed(scene), goal = leash ?? this.goalFor(scene, target, weapon);
    // Out of a tentacle with a dash, once that carries them far enough or the Huffball can't follow.
    if (leash && me.charge >= 1 && !isNetted(adventure, me) && this.mayTear(scene)) { this.dash = 1; this.dashWay = wayFrom(me, leash); return this.step(scene); }
    const plain = this.choose(scene, goal, coming, fighting, false);
    let { way } = plain;
    // The only way out is a dash, and it isn't too early for it.
    if (plain.hurts > 0 && me.charge >= 1 && !isNetted(adventure, me)) {
      const leap = this.choose(scene, goal, coming, fighting, true);
      if (leap.way !== null && leap.hurts < plain.hurts * 0.6) { this.dash = 1; this.dashWay = leap.way; return this.step(scene); }
    }
    const look = this.facing(target, weapon);
    if (way !== null) way += now < this.asideUntil ? this.aside : 0;
    this.minds(scene, way !== null && !isNetted(adventure, me));
    if (way !== null) world.receive(me, ++this.seq, [{ dx: Math.sin(way) * this.pace, dz: Math.cos(way) * this.pace }], look ?? way); else if (look !== null) world.look(me, look);
    // Whoever walks out of the way of something lets go of the button, because an attack would slow them down.
    if (way !== null && plain.stays > 0 && !isNetted(adventure, me)) { if (this.role === 'healer' && weapon === 'bloom_staff' && this.on) { this.on = 0; FEATURES.healing.ask!(adventure, me, { stop: true }); } return; }
    this.act(scene, target, weapon, plain.hurts > 0);
  }

  /** Whoever a tentacle holds goes straight away from its Huffball, a tank only when that is about to rest. Where to, or null. */
  private leashed({ adventure, heard }: Scene): Spot | null {
    const me = this.player, tie = heard.tied.get(me.id), by = tie !== undefined ? impsIn(adventure).get(tie) : undefined;
    if (!by || by.state === 'dead' || (this.role === 'tank' && !RESTS.has(by.state))) return null;
    const away = wayFrom(by, me);
    for (const turn of [0, 0.6, -0.6, 1.2, -1.2]) { const to = ahead(me, away + turn, 4); if (adventure.land.isFree(to.x, to.z)) return to; }
    return null;
  }
  private mayTear({ adventure, heard }: Scene) { const by = impsIn(adventure).get(heard.tied.get(this.player.id)!); return !!by && far(by, this.player) > (by.state === 'stunned' ? 2.5 : TENDRIL.taut - 0.3); }

  /** Caught on a corner: aside for a moment, and brought along if that doesn't help. */
  private minds({ now, random, adventure, leader, foes }: Scene, walks: boolean) {
    const me = this.player;
    if (now < this.was.at + 500) return;
    if (walks && now - this.was.at < 700 && far(me, this.was) < 0.12) { this.aside = random() < 0.5 ? 1.2 : -1.2; this.asideUntil = now + 350; this.windsUntil = now + 2500; this.path = null; if (++this.stuck > 8 && !foes.some(f => f.awake && far(f, me) < 6)) { this.stuck = 0; adventure.moveTo(me, leader.x, leader.z); } } else this.stuck = 0;
    this.was = { x: me.x, z: me.z, at: now };
  }

  /** What they saw coming of all that is there. Each attack is seen after a moment or not at all. */
  private noticed({ threats, now, random }: Scene): (Threat & { edge: number })[] {
    const { notices: [from, to], misses } = this.play, seen: (Threat & { edge: number })[] = [], keys = new Set<string>();
    for (const t of threats) {
      keys.add(t.key);
      let mine = this.sees.get(t.key);
      if (!mine) {
        // What stays on the ground nobody misses for long, and what comes slowly is easier to see.
        const slow = t.until - t.lands > 1500 || t.lands - t.shows > 2500, miss = random() < (slow ? misses / 4 : misses);
        if (isIn(t.mark, this.player, 0.3)) this.saw[miss ? 'no' : 'yes']++;
        this.sees.set(t.key, mine = { at: miss ? (slow ? now + 1200 : Infinity) : Math.max(t.shows, now - 200) + from + random() * (to - from), edge: 0.38 + random() * 0.25 });
      }
      if (now >= mine.at) seen.push({ ...t, edge: mine.edge });
    }
    for (const key of this.sees.keys()) if (!keys.has(key)) this.sees.delete(key);
    return seen;
  }

  /** The best way to go, or null to stand still. hurts: how much of what they saw would hit them all the same. dashes: with a dash in front. */
  private choose(scene: Scene, goal: Spot, coming: readonly (Threat & { edge: number })[], fighting: readonly Foe[], dashes: boolean): { way: number | null; hurts: number; stays: number } {
    const { adventure: { land }, now, up, heard } = scene, me = this.player, ranged = this.role !== 'tank' && WEAPONS[weaponOf(wornBy(scene.adventure, me))].reach > 4, fast = SPEED * me.stride * 0.95, slow = fast * this.pace, { slowFor } = this;
    /** How far they get on foot in so many milliseconds, and how long they need for so many tiles: slowly until their attack is over, and then as fast as ever. */
    const walks = (ms: number) => slow * Math.min(ms, slowFor) + fast * Math.max(0, ms - slowFor), walking = (long: number) => (long <= slow * slowFor ? long / slow : slowFor + (long - slow * slowFor) / fast);
    // Only what is near in place and time counts, so that they go on until they have to move.
    const { early } = this.play, near = coming.filter(t => { const out = outside(t, me); return out < 7.5 && (t.lands - now < 260 + early + walking(Math.max(0, t.edge - out)) || t.mark.shape === 'ring'); });
    const rings = heard.rings, lob = toadOf(scene.adventure)?.lob ?? null;
    /** Whoever leads the way to a chest goes there, also when the others stand around it. */
    const leads = !!this.leads && !fighting.length;
    /** Where they are after so long this way, if they stop after `long`. */
    const along = (long: number, ms: number) => Math.min(long, dashes ? (ms < DASH_MS ? DASHES * Math.sqrt(ms / DASH_MS) : DASHES + (ms - DASH_MS) * fast) : walks(ms));
    const rate = (way: number, long: number): { cost: number; hurts: number } => {
      const end = ahead(me, way, long), takes = dashes ? DASH_MS + Math.max(0, long - DASHES) / fast : walking(long);
      let hurts = 0;
      for (const t of near) {
        const ends = { ...t.mark };
        // Where they are when it lands, and for what stays there also on the way and at the end.
        const from = Math.max(0, t.lands - now), at = ahead(me, way, along(long, from));
        if (isIn(ends, at, t.edge)) hurts += t.harm;
        if (t.until - t.lands > 250) { if (isIn(ends, end, t.edge)) hurts += t.harm * 0.8; else if (long > 1 && isIn(ends, ahead(me, way, long / 2), 0.1) && t.lands - now < takes / 2) hurts += t.harm * 0.3; }
      }
      // The rings of the bell: a dash goes through them.
      for (const r of rings) { const gap = far(r, me) - r.radius; if (gap > 0 && gap < 1.1) hurts += dashes ? 0 : 12; }
      let cost = hurts * 2 + wants(far(end, goal)) + (long && 0.06);
      for (const p of up) if (p !== me) { const gap = far(p, end), wants = lob ? LOB.radius * 2 + 0.5 : 1.1; if (gap < wants) cost += (wants - gap) * (lob ? 2.5 : leads ? 0.2 : 1.3); }
      if (ranged) for (const f of fighting) { const gap = far(f, end) - f.radius; if (gap < 3) cost += (3 - gap) * (this.role === 'healer' ? 1.6 : 1); }
      if (land.isSticky(end)) cost += 1.2;
      return { cost, hurts };
    };
    let best = dashes ? { way: null as number | null, hurts: Infinity, cost: Infinity } : { way: null as number | null, ...rate(0, 0) };
    // Not for a hand's breadth, or they would never stand still.
    if (!dashes) best.cost -= goal === me ? 0.3 : 0.05;
    const stays = best.hurts, toGoal = wayFrom(me, goal);
    for (let i = 0; i < WAYS; i++) {
      const way = toGoal + i / WAYS * Math.PI * 2;
      let walked = 0;
      for (const long of REACHES) {
        if (dashes && long < 2) continue;
        let free = true;
        while (free && walked < long - 1e-6) { walked = Math.min(long, walked + 0.4); const p = ahead(me, way, walked); free = land.canWalk(p.x, p.z); }
        if (!free) break;
        const next = rate(way, long);
        if (next.cost < best.cost) best = { way, ...next };
        // Without anything coming, a small step the right way is enough.
        if (!near.length && !dashes && long > 1) break;
      }
    }
    return { ...best, stays };
  }

  private pickTarget(scene: Scene, fighting: readonly Foe[]): Foe | null {
    const { now, leader, foes, allies, adventure } = scene, me = this.player, still = this.aims && foes.find(f => f.id === this.aims!.id);
    if (still && now < this.aimsAt) return this.aims = still;
    this.aimsAt = now + 450;
    // Who leads the way begins the fight, and otherwise the tank with whatever is close to them. The others wait for the first blow.
    const ready = this.role === 'tank' ? foes.filter(f => fighting.includes(f) || (far(f, leader) < LEADS && far(f, me) < NEAR && adventure.land.canShoot(me, f, 0.1))) : fighting;
    if (!ready.length) return this.aims = null;
    const tank = allies.find(a => a.role === 'tank')?.aims ?? null, friends = new Set(scene.up.filter(p => scene.roleOf(p) !== 'tank').map(p => p.id)), ranged = this.role !== 'tank' && WEAPONS[weaponOf(wornBy(adventure, me))].reach > 4;
    const score = (f: Foe) => {
      const near = -far(f, me) * (ranged ? 0.15 : 0.4) + (still?.id === f.id ? 1 : 0);
      // The tank goes to whatever is after somebody else, and to the strongest of the rest.
      if (this.role === 'tank') return near + (f.target !== null && friends.has(f.target) ? 3 : 0) + Math.min(3, f.might * 0.5);
      return near + f.worth + (tank?.id === f.id ? 1.6 : 0) + (f.id < -50 && far(f, me) > 3.5 ? -6 : 0) + (ranged && !adventure.land.canShoot(me, f, 0.2) ? -2 : 0);
    };
    return this.aims = ready.reduce((a, b) => (score(b) > score(a) ? b : a));
  }

  /** Where they want to stand. */
  private goalFor(scene: Scene, target: Foe | null, weapon: string): Spot {
    const { adventure, leader, up, foes, allies } = scene, me = this.player;
    let want: Spot, near = 0.5;
    if (!target && this.leads) { want = this.leads; near = this.leads.near ?? 0.4; }
    else if (!target) { const way = leader.facing + Math.PI + (this.role === 'tank' ? 2.4 : this.nth % 2 ? 0.7 : -0.7); want = ahead(leader, way, this.role === 'tank' ? 1.5 : 1.9); near = 1.2; }
    else if (this.role === 'tank') {
      // Between it and the others.
      const others = up.filter(p => p !== me && far(p, target) < 12), at = others.length ? { x: others.reduce((a, p) => a + p.x, 0) / others.length, z: others.reduce((a, p) => a + p.z, 0) / others.length } : me;
      want = ahead(target, far(at, target) < 0.8 ? wayFrom(target, me) : turned(wayFrom(target, me), wayFrom(target, at), 0.5), target.body + 0.55);
    } else {
      const stands = STANDS[weapon];
      if (stands !== undefined) {
        const friend = this.role === 'healer' ? this.needy(scene) ?? leader : null, tank = allies.find(a => a.role === 'tank')?.player ?? (scene.roleOf(leader) === 'tank' ? leader : null);
        // Away from the middle of all that fights, on the side of the tank, and near enough to whoever needs them.
        const close = foes.filter(f => f.awake && far(f, target) < 6), mid = { x: close.reduce((a, f) => a + f.x, target.x) / (close.length + 1), z: close.reduce((a, f) => a + f.z, target.z) / (close.length + 1) };
        const away = tank && tank !== me && !isDown(adventure, tank) && far(tank, mid) > 0.8 ? turned(wayFrom(mid, me), wayFrom(mid, tank), 0.5) : wayFrom(mid, me);
        want = ahead(mid, away + (this.role === 'healer' ? 0.35 : -0.6), stands + (target.boss ? 1 : 0));
        if (friend && far(friend, want) > 6) want = ahead(friend, wayFrom(friend, want), 5.6);
        near = 1;
      } else {
        // Behind it, each on their own side, but not through it. Beside the Pandragon, because its tail is behind it.
        const reach = target.radius * 0.7 + WEAPONS[weapon as keyof typeof WEAPONS].reach * 0.62, behind = target.facing + (target.id === BOSS_IDS.snufferer ? (this.nth % 2 ? 1.57 : -1.57) : Math.PI + (this.nth % 2 ? 0.7 : -0.7)), from = wayFrom(target, me);
        want = ahead(target, target.target === me.id ? from : turned(from, behind, 0.9), Math.max(target.body + 0.1, reach));
      }
    }
    const solid = !target && this.leads?.near;
    if (!solid && !adventure.land.canWalk(want.x, want.z)) want = adventure.land.nearestFree(want.x, want.z);
    if (far(want, me) < near) return me;
    if (scene.now > this.windsUntil && isStraight(adventure.land, me, want)) { this.path = null; return want; }
    if (!this.path || scene.now > this.path.at || far(this.path.to, me) < 0.4 || far(this.path.for, want) > 2) { const to = wayTo(adventure.land, me, want, solid || 0.45, this.leads || this.returns ? 60_000 : 6000); this.path = { to: to ?? want, at: scene.now + (to && !this.returns ? 600 : 1500), for: want }; }
    return this.path.to;
  }

  private needy({ adventure, up, now }: Scene): Player | null {
    const me = this.player, share = (p: Player) => { const { health, most } = healthOf(adventure, p); return health / most; };
    if (this.heals && (isDown(adventure, this.heals) || !adventure.players.has(this.heals.id) || share(this.heals) > 0.97)) this.heals = null;
    if (now < this.healsAt) return this.heals;
    this.healsAt = now + this.play.looks * (0.7 + (this.nth % 3) * 0.2);
    const worst = up.filter(p => p !== me && share(p) < 0.88 && far(p, me) < 12).sort((a, b) => share(a) - share(b))[0] ?? null;
    if (!this.heals || (worst && share(worst) < share(this.heals) - 0.12)) this.heals = worst;
    return this.heals;
  }

  private facing(target: Foe | null, weapon: string): number | null {
    const me = this.player, friend = this.role === 'healer' && this.heals;
    if (friend) return wayFrom(me, friend);
    return target && far(target, me) < Math.max(5, (STANDS[weapon] ?? 0) + 4) ? wayFrom(me, target) : null;
  }

  /** The tank throws their shield, or the ghost of the one of nightglass: at enemies that go for the others, or else at a group or a strong one as soon as there is energy for it. It brings them back and makes them much angrier at the tank. */
  private gathers({ adventure, now, foes, random, up }: Scene, target: Foe | null) {
    const me = this.player, item = wornBy(adventure, me).weapon;
    const ghost = item === 'nightglass_shield', out = ghost && sentBy(adventure, me);
    // Once it is there, they dash to it through whoever it marked on the way.
    if (out) { if (isThere(out, now) && !isAway(adventure, me)) { const { x, z } = whereIs(out, now); FEATURES.abilities.ask!(adventure, me, { press: 'offhand', dir: wayFrom(me, { x, z }), x, z, again: true }); } return; }
    if (!(ghost || isThrown(item)) || now < this.throws || isAway(adventure, me) || !canSpend(adventure, me, rightCosts(item))) return;
    const reach = ghost ? GHOST.far : THROWS[item as Thrown].far, near = foes.filter(f => f.awake && far(f, me) < reach - 0.3 && adventure.land.canShoot(me, f, 0.05)), loose = near.filter(f => f.target !== null && f.target !== me.id && up.some(p => p.id === f.target)).sort((a, b) => b.might - a.might);
    const might = (all: readonly Foe[]) => all.reduce((sum, f) => sum + f.might, 0), at = might(loose) >= 1 ? loose[0]! : target && might(near) >= 2 && canSpend(adventure, me, rightCosts(item) * 1.6) ? target : null;
    if (!at || far(at, me) > reach) return;
    this.throws = now + 700 + random() * 900;
    // The ghost goes a little past them, so that the dash to it does too.
    const dir = wayFrom(me, at), past = ghost ? 1.5 : 0;
    FEATURES.abilities.ask!(adventure, me, { press: 'offhand', dir, x: at.x + Math.sin(dir) * past, z: at.z + Math.cos(dir) * past });
  }
  /** Until then they don't think of throwing it again. */
  private throws = 0;

  /** What they do with their hands. */
  private act(scene: Scene, target: Foe | null, name: ReturnType<typeof weaponOf>, busy: boolean) {
    const { adventure, now, random, up } = scene, me = this.player, weapon: Weapon = WEAPONS[name], punch = (dir: number, more = {}) => FEATURES.combat.ask!(adventure, me, { punch: dir, seen: now - 100, ...more });
    // Held by something: out of that first. Whoever fights with a blade also cuts friends out of a net.
    if (isNetted(adventure, me)) { punch(target ? wayFrom(me, target) : me.facing); return; }
    const caught = weapon.reach < 4 ? up.find(p => p !== me && isNetted(adventure, p) && far(p, me) < weapon.reach + 0.4) : undefined;
    if (caught) { punch(wayFrom(me, caught)); return; }
    if (now >= this.restsAt) { this.restsAt = now + 900; this.rests = random() > this.play.busy; }
    if (this.role === 'healer') { this.heal(scene, target, name); return; }
    if (this.held && (!target || busy)) this.letGo(scene, target, now - this.held > 500);
    if (!target || (this.rests && !this.held)) return;
    const dir = wayFrom(me, target), gap = far(target, me) - target.radius;
    const charge = this.holds(scene, target, gap, weapon, busy);
    if (charge) return;
    if (gap < weapon.reach + (weapon.reach > 4 ? -0.4 : 0.15)) punch(dir);
    if (this.role === 'tank') { if (!busy) this.gathers(scene, target); return; }
    if (busy) return;
    // Rush or Surge first, and then their right click whenever there is energy for it.
    const { pendant } = buildOf(adventure, me).slots, item = wornBy(adventure, me).weapon;
    // In a Flit whose dashes have an element, they go right through whom they fight, between their swings.
    if (pendant?.elements.length && me.charge >= 1 && flits(adventure, me) && gap < 1.6 && now >= this.flitsAt && !isNetted(adventure, me)) { this.flitsAt = now + 700; this.dash = 1; this.dashWay = dir; return; }
    if (pendant && gap < weapon.reach + 1 && canSpend(adventure, me, 24)) FEATURES.abilities.ask!(adventure, me, { press: 'pendant', dir });
    if (item && !HELD[item] && gap < (weapon.reach > 4 ? 7 : 4.5) && random() < 0.08 && canSpend(adventure, me, rightCosts(item) + 3)) FEATURES.abilities.ask!(adventure, me, { press: 'offhand', dir, x: target.x, z: target.z });
  }

  /** Since when they hold their right click down, or 0. */
  private held = 0; private holdsAt = 0;
  /** Charges a right click that is held down, and lets it go once it is full. Returns whether their hands are busy with it. */
  private holds(scene: Scene, target: Foe, gap: number, weapon: Weapon, busy: boolean): boolean {
    const { adventure, now } = scene, me = this.player, item = wornBy(adventure, me).weapon, charge = item && HELD[item];
    if (!item || !charge) return false;
    if (this.held) { if (now - this.held >= charge[1]) this.letGo(scene, target, true); return true; }
    if (busy || now < this.holdsAt || gap > (weapon.reach > 4 ? 7 : 3) || !canSpend(adventure, me, rightCosts(item) + 3)) return false;
    FEATURES[charge[0]].ask!(adventure, me, { hold: true }); this.held = now;
    return true;
  }
  private letGo({ adventure, now }: Scene, target: Foe | null, fires: boolean) {
    const me = this.player, item = wornBy(adventure, me).weapon, charge = item && HELD[item];
    this.held = 0;
    if (!item || !charge) return;
    if (fires && target) { FEATURES.abilities.ask!(adventure, me, { press: 'offhand', dir: wayFrom(me, target), x: target.x, z: target.z }); this.holdsAt = now + rightWait(item); } else { FEATURES[charge[0]].ask!(adventure, me, { hold: false }); this.holdsAt = now + 400; }
  }

  private heal(scene: Scene, target: Foe | null, name: ReturnType<typeof weaponOf>) {
    const { adventure, now, foes } = scene, me = this.player, piece = buildOf(adventure, me).slots.weapon, reach = WEAPONS[name].reach * (piece?.bigger ?? 1), share = (p: Player) => { const { health, most } = healthOf(adventure, p); return health / most; };
    const friend = this.needy(scene), close = foes.find(f => f.awake && !f.boss && far(f, me) - f.radius < 1.9), own = share(me), turnsTo = (to: Spot, foe?: number) => FEATURES.healing.ask!(adventure, me, { turn: [to.x, to.z], ...(foe !== undefined && { foe }) }), punch = (to: Spot) => FEATURES.combat.ask!(adventure, me, { punch: to === me ? me.facing : wayFrom(me, to), seen: now - 100, at: [to.x, to.z] });
    if (piece?.item === 'harvest_sickle') { this.reap(scene, target, reach); return; }
    const harp = piece?.item === 'moonwood_lantern';
    if (harp) {
      // When somebody is low, they need less harm as long as they don't hear that song yet, and stronger healing once they do. Otherwise the fight goes faster with quicker attacks. On the way they all run.
      const { song, ready } = songNow(adventure, me), low = Math.min(own, friend ? share(friend) : 1), hurt = friend && share(friend) < own ? friend : me, wants = low < 0.6 ? (feelsOf(adventure, hurt, 2) ? 3 : 2) : target ? 1 : 0, pendant = buildOf(adventure, me).slots.pendant?.item, press = (slot: 'offhand' | 'pendant') => { this.holdsAt = now + 1000; FEATURES.abilities.ask!(adventure, me, { press: slot, dir: me.facing }); };
      if (song !== wants && now >= this.holdsAt && !(ready && low < 0.35)) { this.holdsAt = now + 600; FEATURES.harp.ask!(adventure, me, { song: wants }); }
      else if (ready && low < 0.75 && now >= this.holdsAt) press('offhand');
      else if (!ready && target && low < 0.7 && now >= this.holdsAt && ((pendant === 'yellow_pendant' && canSpend(adventure, me, RELEASES.yellow.costs)) || (pendant === 'blue_pendant' && canSpend(adventure, me, RELEASES.blue.costs)))) press('pendant');
    }
    // Whatever got through to them is pushed away.
    if (close && piece && !harp && canSpend(adventure, me, rightCosts(piece.item))) FEATURES.abilities.ask!(adventure, me, { press: 'offhand', dir: wayFrom(me, close), x: close.x, z: close.z });
    // Energy goes into whoever is badly off: the wand's right click heals, and Shift makes it stronger or a staff faster.
    if (friend && share(friend) < 0.6 && piece && !harp && far(friend, me) < reach) {
      const pendant = buildOf(adventure, me).slots.pendant?.item, wand = piece.item === 'cloud_staff', dir = wayFrom(me, friend);
      if ((pendant === 'yellow_pendant' && canSpend(adventure, me, RELEASES.yellow.costs)) || (pendant === 'blue_pendant' && wand && canSpend(adventure, me, RELEASES.blue.costs + rightCosts(piece.item)))) FEATURES.abilities.ask!(adventure, me, { press: 'pendant', dir });
      if (wand && now >= this.holdsAt && canSpend(adventure, me, rightCosts(piece.item))) { this.holdsAt = now + rightWait(piece.item); FEATURES.abilities.ask!(adventure, me, { press: 'offhand', dir, x: friend.x, z: friend.z }); }
    }
    if (own < 0.45 && livens(piece) && (!friend || share(friend) > own - 0.1)) { if (this.on !== me.id) { this.on = me.id; FEATURES.healing.ask!(adventure, me, { stop: true }); } punch(me); return; }
    // The note finds whoever is hurt by itself, and does most when it begins at an enemy.
    if (harp && target && far(target, me) - target.radius < reach) { punch(target); return; }
    const to: Spot & { id: number } | null = friend && far(friend, me) < reach + 0.2 ? friend : !friend && target && !this.rests && far(target, me) - target.radius < reach ? target : null;
    if (!to) return;
    const key = to === friend ? friend.id : 1e6 + to.id;
    if (this.on !== key) { this.on = key; if (to === friend) turnsTo(to); else if (to.id > 0) turnsTo(to, to.id); else FEATURES.healing.ask!(adventure, me, { stop: true }); }
    punch(to);
  }
  /** A sickle heals whoever needs it most nearby each time its last sweep or its throw hits an enemy, so they fight on, and never swing at a friend. */
  private reap({ adventure, now }: Scene, target: Foe | null, reach: number) {
    if (!target || (this.rests && !this.heals)) return;
    const me = this.player, dir = wayFrom(me, target), gap = far(target, me) - target.radius, pendant = buildOf(adventure, me).slots.pendant, costs = rightCosts('harvest_sickle');
    if (pendant && gap < reach + 1 && canSpend(adventure, me, 24 + costs)) FEATURES.abilities.ask!(adventure, me, { press: 'pendant', dir });
    // Out of reach, or while somebody needs it: the throw counts as a last sweep.
    if (now >= this.holdsAt && gap < 5 && (gap > reach || this.heals) && canSpend(adventure, me, costs)) { this.holdsAt = now + rightWait('harvest_sickle'); FEATURES.abilities.ask!(adventure, me, { press: 'offhand', dir, x: target.x, z: target.z }); return; }
    if (gap < reach + 0.15) FEATURES.combat.ask!(adventure, me, { punch: dir, seen: now - 100 });
  }
  /** Whom their beam is on. */
  private on = 0;

  /** For the tests: whom they fight. */
  get fights(): number | null { return this.aims?.id ?? null; }
}

/** A direction so much of the way from one to the other. */
const turned = (from: number, to: number, part: number) => from + turnTo(from, to) * part;
/** About how far outside of a mark somebody is, below 0 inside. */
function outside({ mark: m }: Threat, p: Spot): number {
  switch (m.shape) {
    case 'lane': { const { along, aside } = inLane(m, m.way, p), side = Math.abs(aside) - m.wide, long = Math.max(-along, along - m.long); return side < 0 && long < 0 ? side : Math.max(side, long); }
    case 'wedge': { const off = Math.abs(turnTo(m.way, wayFrom(m, p))) - m.arc, gap = far(m, p); return off < 0 && gap < m.radius ? Math.max(gap - m.radius, off * gap) : Math.max(gap - m.radius, Math.min(off * gap, gap)); }
    default: { const out = far(m, p) - m.radius, safe = m.shape === 'ring' ? m.safe?.[0] : undefined; return safe ? Math.max(out, safe.radius - far(safe, p)) : out; }
  }
}
