// The Knightshift: an old man, half spirit, who has guarded a city that is gone for far too long and is delighted that somebody finally wants to fight. Tobias asked for him to be a slow old man with ridiculously big weapons of light.
// Each weapon has three things of its own: how he goes after whoever he is angriest at, which is for the tank and the healer to hold out, one sudden move that carries him somewhere else, and one big attack on everybody, which people learn to dodge.
// He is beaten twice before it counts: each time he had so much fun that he is whole again, and goes harder. Nobody fights at his side.
// He waits behind the storm doors at the end of the Night Watch (features/late.ts), and in the combat lab (/?test=knightshift).
import { earlyHarm, LATE_XP, warnEarly } from '../late';
import type { Player } from '../../world';
import { far, round } from '../../numbers';
import { onlyOf } from '../one-attack';
import { BOSS, Boss, steps } from './boss';
import { ahead, isIn, wayTo, type Mark, type Spot } from './marks';

export type KnightWeapon = 'hammer' | 'bow';
/** What he does with each weapon: at his target, to move, and to everybody. */
export const MOVES = { hammer: { hits: 'pounds', moves: 'bounds', big: 'quakes', reach: 3.6 }, bow: { hits: 'shots', moves: 'vaults', big: 'rains', reach: 11 } } as const satisfies Record<KnightWeapon, { hits: string; moves: string; big: string; /** From how near he begins to hit. */ reach: number }>;
const WEAPONS = Object.keys(MOVES) as KnightWeapon[];

/** Everything to tune about his fight, in seconds and tiles. What has three numbers is for his three stages. */
export const WATCH = {
  health: 3500, radius: 0.75, body: 0.5, stagger: 560,
  /** He walks slowly. Only his moves are fast. `far`: from this far away he hurries. */
  walks: { speed: 2.9, far: 8, hurries: 4.6, rests: 0.3 },
  /** From the end of one big attack to the next, and from one sudden move to the next. In between he hits whoever he is after. first: how long after he got up. */
  big: { first: 7, every: [9.5, 8.5, 7.5] }, moves: { first: 3.5, every: [8.5, 7.5, 6.5] },
  /** A new weapon after each big attack this often, and always after the second. lasts: how long he takes to draw it out of the light. */
  draws: { chance: 0.7, lasts: 0.95 },
  /** How much harder each stage hits, and how much harder he hits two, three, and four or more people, who have healing and shields. */
  harder: [1, 1.12, 1.25], group: [1, 1.45, 2.2, 2.5],
  /** With fewer than four people it has only this share of its health, because they lack a tank or somebody who heals. */
  few: [0.6, 0.7, 1, 1],
  /** Beaten, but not for good: he lies there until `lies`, says what fun that was, is whole again at `whole`, and gets up. turns: when he changes, after he began to get up. */
  back: { lies: 1.7, whole: 4.4, turns: 0.7, rises: 1.7 },

  /** The hammer at his target: from the right, from the left, and then straight down, which tears the ground open far behind them. still: for how long before each he no longer turns. */
  pounds: { lands: [0.8, 1.5, 2.6], still: 0.12, steps: [1, 1, 1.4], radius: [4.6, 4.6, 7.5], arc: [1.05, 1.05, 0.36], hurts: [38, 38, 58], ends: 0.7 },
  /** He jumps onto somebody, hammer first. `times` in a row. */
  bounds: { crouch: 0.45, flies: 0.75, every: 1.55, times: [1, 2, 3], radius: 3.4, hurts: 40, ends: 0.7 },
  /** Away from him as fast as you can, and then the ground breaks in lines, first here and then between them: step from one side to the other. */
  quakes: { lands: 2.3, radius: 8.5, hurts: 54, waves: [2, 3, 4], first: 0.95, every: 0.78, lines: 12, long: 15, wide: 0.42, cracks: 27, ends: 0.9 },

  /** The bow at his target: each arrow goes through everybody behind them too. From his second stage on, the last is three at once. fans: how far apart those are. */
  shots: { lands: [0.95, 1.6, 2.25, 3.35], still: 0.1, long: 14, wide: 0.42, fans: 0.3, hurts: [32, 32, 32, 48], ends: 0.55 },
  /** He jumps back, away from everybody, and shoots five at once as he lands. From his second stage on he shoots into the gaps too. */
  vaults: { crouch: 0.2, flies: 0.6, back: 6.5, aims: 0.85, again: 0.65, fans: 0.34, long: 15, wide: 0.45, hurts: 34, ends: 0.6 },
  /** He shoots up into the sky, and it rains arrows on everybody. shows: how long each shows before. more: how many come down beside people each time. */
  rains: { first: 1.9, every: 0.62, shows: 1.05, times: [5, 6, 8], radius: 1.9, more: 3, around: 6, hurts: 27, ends: 0.8 },
} as const;
/** from: the stage that the next fight begins with, and weapon: the only one that he uses, or all of them, for the buttons of the lab. */
export const SHIFT: { from: number; weapon: KnightWeapon | null } = { from: 1, weapon: null };
/** 1 to 3. */
const stageNow = (stage: number) => Math.min(3, Math.max(1, Math.round(stage)));

export class Knightshift extends Boss {
  readonly kind = 'knightshift';
  readonly name = 'The Knightshift';
  readonly alone = WATCH.health; readonly radius = WATCH.radius; readonly body = WATCH.body;
  protected override readonly pace = 1; protected override readonly bar = WATCH.stagger;
  /** Nothing wakes him yet but the lab. */
  protected readonly key = null;
  protected lockedFor() { return 'He doesn’t look up.'; }
  protected readonly gift = null;
  protected override readonly late = 'knightshift';
  protected override readonly xp = LATE_XP.knightshift;
  /** 1, 2 or 3. */
  stage = 1;
  weapon: KnightWeapon = 'hammer';
  /** How many blows, jumps or waves of this attack have begun. */
  private begun = 0;
  /** How many big attacks he did with this weapon, and when the next one and the next move come. */
  private bigs = 0; private bigAt = 0; private moveAt = 0; /** He takes another weapon next. */ private swaps = false;

  protected override firmFor(here: readonly Player[]) { return WATCH.few[Math.min(4, Math.max(1, here.length)) - 1]!; }
  /** He goes after people in his own way, see `stalks`. */
  protected override get chases() { return false; }
  protected override get light() { return this.flight !== null; }
  private of(all: readonly number[]) { return all[this.stage - 1]!; }

  protected override wakes() {
    warnEarly(this.adventure, this.here.filter(p => far(p, this) < BOSS.sees), this.name);
    this.stage = stageNow(SHIFT.from); this.weapon = this.other(null); this.begins('rises');
  }
  /** It is the last time that he falls. */
  override dazes() { this.stage = 3; return super.dazes(); }
  protected override hurt(p: Player, damage: number, from: Spot, push: number) { return super.hurt(p, Math.round(damage * earlyHarm(this.adventure, p) * this.of(WATCH.harder) * WATCH.group[Math.min(4, Math.max(1, this.crowd)) - 1]!), from, push); }

  /** Any weapon but this one. */
  private other(than: KnightWeapon | null): KnightWeapon {
    if (SHIFT.weapon) return SHIFT.weapon;
    const all = WEAPONS.filter(w => w !== than);
    return all[Math.floor(this.adventure.random() * all.length)]!;
  }
  protected choices(): Record<string, number> { return { stalks: 1 }; }
  /** After everything that he does he goes after somebody again. */
  protected override done() {
    const { big, moves } = WATCH;
    if (this.act === MOVES[this.weapon].big) { this.bigAt = this.step + steps(this.of(big.every)); this.moveAt = this.step + steps(moves.first); }
    if (onlyOf(this.adventure, this.kind)) super.done(2); else this.begin('stalks');
  }

  protected override begins(act: string) {
    const { big, moves } = WATCH;
    this.begun = 0;
    // Everybody else has to begin with his first stage.
    if (act === 'home') this.stage = 1;
    if (act === 'rises') { this.bigs = 0; this.swaps = false; this.bigAt = this.step + steps(big.first); this.moveAt = this.step + steps(moves.first); }
    for (const w of WEAPONS) if (act === MOVES[w].hits || act === MOVES[w].moves || act === MOVES[w].big) this.weapon = w;
    if (act === MOVES[this.weapon].big) { this.bigs++; this.swaps = !SHIFT.weapon && (this.bigs > 1 || this.adventure.random() < WATCH.draws.chance); this.bigAt = Infinity; }
    if (act === MOVES[this.weapon].moves) this.moveAt = this.step + steps(this.of(moves.every));
    if (act === 'draws') { this.weapon = this.other(this.weapon); this.bigs = 0; this.swaps = false; this.did(`draws ${this.weapon}`); }
    if (act === 'pounds') this.pound(0);
    if (act === 'shots') this.shoot(0);
  }

  // ---- After somebody ----
  private stalks(now: number) {
    const { walks } = WATCH, { hits, moves, big, reach } = MOVES[this.weapon], who = this.goal();
    if (!who) { this.last = ''; this.begin('wait'); return; }
    this.target = who;
    const away = far(this, who);
    this.look(0.14);
    if (now < walks.rests) return;
    if (this.swaps) { this.begin('draws'); return; }
    if (this.step >= this.bigAt) { this.begin(big); return; }
    if (this.step >= this.moveAt) { this.begin(moves); return; }
    if (away < reach) { this.begin(hits); return; }
    this.go(this.toward(who), away > walks.far ? walks.hurries : walks.speed);
  }
  /** Steps along with a blow, and never through anybody. */
  private stepIn(left: number, long: number) { if (left > 0.04 && left < 0.24 && this.target && far(this, this.target) > 1.7) this.go(this.facing, long / 0.2); }

  // ---- The hammer ----
  private pound(n: number) {
    const { lands, radius, arc, hurts } = WATCH.pounds;
    this.warn({ shape: 'wedge', x: 0, z: 0, way: 0, radius: radius[n]!, arc: arc[n]! }, lands[n]! - (lands[n - 1] ?? 0), m => {
      this.hurtIn(m, hurts[n]!, n === 2 ? 1.8 : 0.4); this.did(`pound${n}`, this, this.facing);
      if (n < 2) this.pound(n + 1);
    }, { turns: true, swing: true });
  }
  private wave(n: number, shows: number) {
    const { lines, long, wide, cracks } = WATCH.quakes; const start = this.facing + (n % 2) * Math.PI / lines;
    this.lines(Array.from({ length: lines }, (_, i) => start + i * Math.PI * 2 / lines), { long, wide, hurts: cracks }, shows, () => this.did('cracks', this, start));
  }
  /** Several lines from where he stands, each of which hurts somebody only once, also where they meet. */
  private lines(ways: readonly number[], { long, wide, hurts }: { long: number; wide: number; hurts: number }, shows: number, then: () => void) {
    const hit = new Set<Player>();
    ways.forEach((way, i) => this.warn({ shape: 'lane', x: round(this.x), z: round(this.z), way: round(way), long, wide }, shows, m => {
      for (const p of this.people) if (!hit.has(p) && isIn(m, p)) { hit.add(p); this.hurt(p, hurts, this, 0.6); }
      if (!i) then();
    }, { look: 'slash' }));
  }

  // ---- The bow ----
  private shoot(n: number) {
    const { lands, long, wide, fans, hurts } = WATCH.shots, last = n === lands.length - 1, ways = last && this.stage > 1 ? [-fans, 0, fans] : [0], hit = new Set<Player>();
    for (const way of ways) this.warn({ shape: 'lane', x: 0, z: 0, way, long, wide }, lands[n]! - (lands[n - 1] ?? 0), m => {
      for (const p of this.people) if (!hit.has(p) && isIn(m, p)) { hit.add(p); this.hurt(p, hurts[n]!, this, last ? 1 : 0.3); }
      if ('way' in m) this.did('arrow', this, m.way);
      if (!way && !last) this.shoot(n + 1);
    }, { turns: true, swing: true, look: 'slash' });
  }
  /** Where he jumps back to: away from his target, or to the side where there is no room. */
  private behind(): Spot {
    const { back } = WATCH.vaults, { land } = this.adventure, away = this.target ? wayTo(this.target, this) : this.facing + Math.PI;
    const room = (way: number) => { let long = 0; while (long < back) { const p = ahead(this, way, long + 0.5); if (!land.isFree(p.x, p.z, 1.1) || far(p, this.home) > BOSS.chase.reach - 2) break; long += 0.5; } return long; };
    const best = [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1].map(off => ({ way: away + off, long: room(away + off) - Math.abs(off) })).reduce((a, b) => (b.long > a.long ? b : a));
    return ahead(this, best.way, back);
  }
  private volley(shows: number, gaps: boolean) {
    const { fans, long, wide, hurts } = WATCH.vaults, ways = (gaps ? [-1.5, -0.5, 0.5, 1.5] : [-2, -1, 0, 1, 2]).map(n => this.facing + n * fans);
    this.lines(ways, { long, wide, hurts }, shows, () => ways.forEach(way => this.did('arrow', this, way)));
  }
  private drops() {
    const { shows, radius, more, around, hurts } = WATCH.rains, { people } = this, spots: Spot[] = people.map(p => ({ x: p.x, z: p.z }));
    for (let i = 0; i < more && people.length; i++) spots.push(ahead(people[Math.floor(this.adventure.random() * people.length)]!, this.adventure.random() * Math.PI * 2, 2.5 + this.adventure.random() * (around - 2.5)));
    // Two that lie in each other would only hurt twice.
    const kept = spots.filter((s, i) => !spots.slice(0, i).some(o => far(o, s) < radius));
    for (const s of kept) this.warn({ shape: 'spot', x: round(s.x), z: round(s.z), radius }, shows, m => { this.hurtIn(m, hurts, 0.3, m); this.did('drops', m); });
  }

  // ---- Beaten, and what fun that was ----
  protected override revives() {
    if (this.stage >= 3) return false;
    this.call(true); this.begin('kneels'); this.did('falls');
    return true;
  }
  /** What everybody has to dodge always comes, however fast people fill his bar. */
  protected override get steady() { return this.act === MOVES[this.weapon].big || this.act === 'draws'; }
  /** What fills a part of his bar, however long it is, does half of it, as with the last Seamantis. */
  protected override shake(part: number) { super.shake(part * 0.5); }
  protected override get untouched() { return this.act === 'kneels' || this.act === 'rises'; }

  protected run(now: number) {
    const { back, draws, pounds, bounds, quakes, shots, vaults, rains } = WATCH;
    switch (this.act) {
      case 'stalks': this.stalks(now); break;
      case 'draws': this.look(0.1); if (now >= draws.lasts) this.done(); break;
      case 'kneels':
        if (now > back.lies) this.health = Math.min(this.full, round(Math.max(this.health, this.full * (now - back.lies) / (back.whole - back.lies))));
        if (now >= back.whole) { this.health = this.full; this.stage++; this.weapon = this.other(this.weapon); this.begin('rises'); this.did('rises'); }
        break;
      case 'rises': this.look(0.1); if (now >= back.rises) this.done(); break;
      case 'pounds': {
        const next = pounds.lands.findIndex(t => now < t), left = next < 0 ? 0 : pounds.lands[next]! - now;
        if (next >= 0) { if (left > pounds.still) this.look(next === 2 ? 0.14 : 0.24); this.stepIn(left, pounds.steps[next]!); }
        if (now >= pounds.lands[2] + pounds.ends) this.done();
        break;
      }
      case 'bounds': {
        const { crouch, flies, every, radius, hurts } = bounds, times = this.of(bounds.times), began = (this.begun - 1) * every;
        if (this.begun < times && this.at(this.begun * every + 0.05)) {
          this.pick(); const at = this.target ?? this, spot: Mark = { shape: 'spot', x: round(at.x), z: round(at.z), radius }; this.begun++; this.lands = spot;
          this.warn(spot, crouch + flies - 0.05, m => { this.hurtIn(m, hurts, 1.6, m); this.did('bump', m); });
        }
        if (this.begun && now < began + crouch) this.face(wayTo(this, this.lands), 0.3);
        if (this.begun && this.at(began + crouch)) { this.did('springs'); this.fly(this.lands, flies, 13); }
        if (now >= (times - 1) * every + crouch + flies + bounds.ends) this.done();
        break;
      }
      case 'quakes': {
        const { lands, radius, hurts, first, every } = quakes, waves = this.of(quakes.waves);
        if (this.at(0.05)) this.warn({ shape: 'spot', x: round(this.x), z: round(this.z), radius }, lands - 0.05, m => { this.hurtIn(m, hurts, 2); this.did('quake', this); });
        // The lines show as soon as the ground has stopped shaking, so that people see where to stand.
        if (this.begun < waves && this.at(this.begun ? lands + first + (this.begun - 1) * every + 0.05 : lands + 0.05)) { const n = this.begun++; this.wave(n, n ? every - 0.05 : first - 0.05); }
        if (now >= lands + first + (waves - 1) * every + quakes.ends) this.done();
        break;
      }
      case 'shots': {
        const next = shots.lands.findIndex(t => now < t);
        if (next >= 0 && shots.lands[next]! - now > shots.still) this.look(0.3);
        if (now >= shots.lands.at(-1)! + shots.ends) this.done();
        break;
      }
      case 'vaults': {
        const { crouch, flies, aims, again } = vaults, down = crouch + flies, more = this.stage > 1;
        if (this.at(crouch)) { this.did('springs'); this.fly(this.behind(), flies, vaults.back); }
        this.look(0.35 * (now < down ? 1 : 0));
        if (this.at(down + 0.1)) this.volley(aims, false);
        if (more && this.at(down + 0.1 + aims + 0.05)) this.volley(again, true);
        if (now >= down + 0.1 + aims + (more ? again : 0) + vaults.ends) this.done();
        break;
      }
      case 'rains': {
        const { first, every, shows } = rains, times = this.of(rains.times);
        this.look(0.05);
        if (this.at(first - shows)) this.did('skyward');
        if (this.begun < times && this.at(first + this.begun * every - shows)) { this.begun++; this.drops(); }
        if (now >= first + (times - 1) * every + rains.ends) this.done();
        break;
      }
    }
  }
  /** Where he comes down. */
  private lands: Spot = { x: 0, z: 0 };
  protected override more() { return { stage: this.stage, weapon: this.weapon, begun: this.begun }; }
}
