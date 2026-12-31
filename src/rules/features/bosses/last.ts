// The last boss of all: the Seamantis once more, in black, where people met her first. It is the same fight that they learned, only faster, wider and harder, with two false deaths in it.
// Stage 1: she keeps cutting people's shadows loose. Stage 2: her scissors burn with shadow, and after some of her strikes her own shadow comes and strikes the same again. Stage 3 is short, and there is hardly a pause between two attacks.
import type { Player } from '../../world';
import { addFoe, HURT, isDown, removeFoe, weaponOf, type Foe } from '../combat';
import { BOSS_IDS } from '../grudges';
import { wornBy } from '../gear';
import { staffOf } from '../healing';
import { shieldSlot } from '../../items';
import { isOnOwn } from '../guide-steps';
import { earlyHarm, LATE_XP, warnEarly } from '../late';
import { far, round } from '../../numbers';
import { BOSS_SILK } from '../silk';
import { BOSS, HEAVY, LIGHT, steps } from './boss';
import { ahead, wayTo, type Mark, type Rock, type Spot } from './marks';
import { BURST, DART, HEM, LARGE, MANTIS, Seamantis, USUAL, WEAVE, type Big, type Nums, type Shade } from './seamantis';

/** health: alone, for the first stage. back: with how much of it she gets up for the second and the third one, and each shadow that reaches her meanwhile adds `each`. hastes: how much faster than usual she lives in each stage. hurts: how many times as much her blows cost. wider: how much further her sweeps reach.
 * on: only in the combat lab for now. from: the stage that the next fight begins with, for the buttons there. */
export const LAST = { on: false, from: 1, health: 7500, /** How much she takes until she is stunned, for each person. */ stagger: 300, /** What fills a part of her stun bar, however long it is, fills only so much of that: lightning alone kept her stunned a third of the fight, because her stuns last longer than those of the other late bosses. */ sparks: 0.5, back: [1, 0.75, 0.45], each: 0.05, hastes: [1.2, 1.3, 1.4], hurts: 4.65, /** How much of that in each stage: people who dodge less well get further into the fight, and the end stays dangerous. */ harder: [0.75, 0.8, 1.27], /** With fewer than four nobody has a whole group's healing and shields, so her blows cost only this part of it: alone, for two, for three. */ alone: 0.27, two: 0.25, three: 0.73, /** Two of whom one has a shield: if the other one heals, and if not. */ both: 0.7, held: 0.29, /** The same for her health. */ thin: { alone: 1.1, two: 1.4, three: 1.6 }, wider: 1.15, size: 1.25, /** In stage 3 she runs after people and swings, with nothing on the ground, after every so many attacks and for so many seconds. */ between: 2, runs: 1.6 };
/** Down she goes, and lies there until `lies`. Then her shadows sew her together, and at `up` she stands again. In seconds. */
export const RESEWN = { lies: 1.5, up: 3.9, lasts: 4.7 };
/** Shadows of people: one more every so many seconds, up to one for each person and `more`, never over `most`. */
export const SHADOWS = { every: 2.5, more: 3, most: 8, health: 40, fades: 40 };
/** What her own shadow repeats comes so much later than what she did, in seconds, always the same, so that people can learn the beat. every: out of so many strikes that it could repeat (`REPEATS`), it repeats one. */
export const TWIN = { after: 1, every: 2, /** After her slashes it stands across from her, around a spot at least this far away, or they would stand in each other. */ near: 3.4, hurts: LIGHT * 1.4 };
/** The strikes that can come back: her slashes from the other side, her jumps and dashes in the very same place. */
export const REPEATS: ReadonlySet<string> = new Set(['slash', 'pounce', 'dart']);
/** One cut after another across the whole glade, each through somebody and turned by `turns` from the one before. first, every: when they land, in seconds. shows: how long each one shows before. */
export const GREAT = { first: 1.5, every: 0.75, shows: 1.25, times: 3, more: 1, turns: 2.4, long: 28, wide: 1.1, ends: 0.7, hurts: HEAVY * 1.2 };
/** A ring of paper dolls, hand in hand, closes around somebody. Whoever is in it only gets out once one of them is broken, or they are crushed. from, to: how far out they stand, in tiles. */
export const DOLLS = { many: 14, from: 6, to: 1.5, begins: 0.7, lands: 4.4, ends: 0.6, health: 60, radius: 0.5, room: 0.4, crushes: 2.3, hurts: HEAVY * 1.5 };
/** How far out the dolls stand after so many seconds of the attack. */
export const ringAt = (now: number) => DOLLS.from + (DOLLS.to - DOLLS.from) * Math.min(1, Math.max(0, (now - DOLLS.begins) / (DOLLS.lands - DOLLS.begins)));
export const LAST_NUMS: Nums = {
  burst: { ...BURST, rays: 10, lands: 1.15, next: 0.95, times: 4, more: 1, long: 14 },
  hem: { ...HEM, lands: 3, radius: 8, ends: 0.6 },
  weave: { ...WEAVE, radius: 12, apart: 3.3, wide: 0.8, lands: 1.35, next: 1.25, times: 4, more: 1 },
  dart: { ...DART, every: 0.9, warns: 0.65, most: 7, past: 2.9, wide: 1, times: 5, more: 3, hurts: LIGHT * 1.4 },
  pounce: { ...USUAL.pounce, lands: 1.35, next: 1.1, radius: 2.7, wider: 3, most: 11, bounces: 3 },
};
/** Which numbers she fights with, for those who draw her. */
export const numsOf = (more: Record<string, unknown> | undefined): Nums => (more?.last ? LAST_NUMS : USUAL);
/** She is a boss of Shadow, so her hits do what Shadow does for players: each one that hurts puts a stack on whoever it was, and every stack makes them take so much more from her next hits. All of them are gone `lasts` seconds after the last one. */
export const DUSK = { part: 0.05, most: 5, lasts: 8 };
const fights = new WeakMap<object, LastSeamantis>();
HURT.push((adventure, player, foe) => { if (foe === BOSS_IDS.seamantis) fights.get(adventure)?.darkens(player); });

type Options = { turns?: boolean; loose?: boolean; others?: boolean; look?: string; shows?: boolean; haste?: number };
interface Ring { at: Spot; health: number[]; foes: Foe[]; held: Set<Player> }
const CALM: ReadonlySet<string> = new Set(['home', 'rise', 'beaten', 'sewn']);

export class LastSeamantis extends Seamantis {
  override readonly name: string = 'The Midnight Seamantis';
  override readonly alone: number = LAST.health; override readonly radius: number = MANTIS.radius * LAST.size; override readonly body: number = MANTIS.body * LAST.size;
  protected override readonly bar: number = LAST.stagger;
  protected override readonly silk = BOSS_SILK;
  protected override get nums() { return LAST_NUMS; }
  protected override readonly large: readonly Big[] = ['great', 'burst', 'dolls', 'hem', 'weave'];
  protected override readonly shadeOf = SHADOWS;
  protected override get keeps() { return null; }
  protected override get longer() { return LAST.wider; }
  protected override readonly key = null;
  protected override readonly late = 'midnight';
  protected override readonly xp = LATE_XP.midnight;
  /** Whoever hasn't had their own fight with the Seamantis yet isn't part of this one. */
  protected override counts(p: Player) { return !isOnOwn(this.adventure, p); }
  protected override canWake(p: Player) { return this.counts(p); }
  protected override gifts(p: Player) { return this.giftsOf(p); }
  stage = 1;
  /** Whether her shadow repeats what she does now, and the spot around which it stands across from her then, if it does. */
  private repeats = false; private around: Spot | null = null; private strikes = 0;
  private ring: Ring | null = null;
  private attacks = 0; private extra = 0; private sinceShade = 0; private crossed = 0;

  /** The Shadow on people: how many stacks, and for how many more steps. */
  private readonly dusk = new Map<Player, { many: number; left: number }>();
  darkens(p: Player) { if (isDown(this.adventure, p)) this.dusk.delete(p); else this.dusk.set(p, { many: Math.min(DUSK.most, (this.dusk.get(p)?.many ?? 0) + 1), left: steps(DUSK.lasts) }); }

  protected override wakes() { super.wakes(); fights.set(this.adventure, this); this.dusk.clear(); warnEarly(this.adventure, this.here.filter(p => far(p, this) < BOSS.sees), this.name); this.gentle = false; this.stage = Math.min(3, Math.max(1, LAST.from)); this.around = null; this.repeats = false; this.strikes = 0; this.sinceShade = 0; this.attacks = 0; }
  private get haste() { return this.stunned || CALM.has(this.act) ? 1 : LAST.hastes[this.stage - 1]!; }
  /** She lives through more steps than everybody else. */
  override tick() {
    super.tick();
    // In everybody's time and not in hers, which goes by faster.
    for (const [p, d] of this.dusk) if (!--d.left || isDown(this.adventure, p) || !this.adventure.players.has(p.id)) this.dusk.delete(p);
    this.extra += this.haste - 1;
    if (this.extra >= 1 && !this.gone) { this.extra--; if (this.haste > 1) super.tick(); }
  }
  protected override shake(part: number) { super.shake(part * LAST.sparks); }
  protected override hurt(p: Player, damage: number, from: Spot, push: number) { return super.hurt(p, Math.round(damage * (1 + DUSK.part * (this.dusk.get(p)?.many ?? 0)) * earlyHarm(this.adventure, p) * LAST.hurts * LAST.harder[this.stage - 1]! * this.forFew), from, push); }
  private get forFew() { return this.crowd === 2 ? this.forTwo : this.few(LAST); }
  private get forTwo() {
    const worn = this.here.map(p => wornBy(this.adventure, p)), tank = worn.findIndex(w => shieldSlot(w));
    return tank < 0 ? LAST.two : worn.some((w, i) => i !== tank && staffOf(weaponOf(w))) ? LAST.both : LAST.held;
  }
  private few({ alone, two, three }: { alone: number; two: number; three: number }) { return this.crowd >= 4 ? 1 : this.crowd === 3 ? three : this.crowd === 2 ? two : alone; }
  override get full() { return Math.round(super.full * this.few(LAST.thin)); }
  protected override get chases() { return super.chases && this.stage < 3; }
  protected override done(spent?: number) { if (spent !== 0 && this.runs()) return; super.done(spent); if (this.stage === 3) this.rest *= 0.25; }
  protected override rested() { if (this.runs()) return; super.rested(); if (this.stage === 3) this.rest = steps(0.1); }
  /** In stage 3 there is no long chase, only a few swings between some of her attacks. */
  private runs() {
    if (this.stage < 3 || !super.chases || ++this.attacks % LAST.between) return false;
    this.rest = 0; this.chasing = steps(LAST.runs); this.begin('chase');
    return true;
  }
  protected override get untouched() { return this.act === 'sewn'; }
  /** In the time of everybody else. */
  override get dangers() { const { haste } = this; return super.dangers.map(d => ({ ...d, since: d.since / haste, left: d.left / haste })); }
  override get small(): readonly Rock[] { const { ring } = this; return [...(ring ? this.places(ring).map(p => ({ ...p, radius: DOLLS.radius })) : []), ...this.shades.map(({ x, z }) => ({ x, z, radius: MANTIS.shade.radius }))]; }

  /** Down, but not beaten. */
  protected override revives() {
    if (this.stage >= 3) return false;
    this.call(true); this.untie('untied'); this.stage++; this.around = null; this.repeats = false; this.strikes = 0;
    this.begin('sewn'); this.did('falls');
    return true;
  }
  protected override more() {
    const { ring, around, stage } = this;
    return { ...super.more(), last: true, stage, dusk: [...this.dusk].map(([p, { many }]) => [p.id, many]), haste: this.haste, repeats: this.repeats, twin: around && [round(around.x), round(around.z)], ring: ring && { x: round(ring.at.x), z: round(ring.at.z), r: round(ringAt(this.now)), who: [...ring.held].map(p => p.id) } };
  }

  // ---- Her own shadow ----
  private across<T extends Mark>(m: T): T { const a = this.around; return !a ? m : { ...m, x: round(2 * a.x - m.x), z: round(2 * a.z - m.z), ...('way' in m && { way: round(m.way + Math.PI) }) }; }
  protected override warn(mark: Mark, lands: number, then: (mark: Mark) => void, options: Options = {}) {
    const { others, look } = options, wide = mark.shape === 'wedge' && !others ? { ...mark, radius: mark.radius * LAST.wider } : mark, { haste } = this;
    const doubled = this.repeats && !others && (mark.shape === 'wedge' || (mark.shape === 'spot' && look === 'rip') || (mark.shape === 'lane' && look === 'stitch'));
    super.warn(wide, lands, !doubled ? then : at => {
      then(at);
      if (!this.repeats || this.stunned) return;
      const there = this.across(at);
      // A stun takes this back as well, so it isn't one of the `others`.
      super.warn(there, TWIN.after, m => { this.hurtIn(m, TWIN.hurts, 0.6, m); this.did('twin', m, 'way' in m ? m.way : undefined); }, { loose: true, look: 'shade', haste });
    }, { ...options, haste });
  }
  protected override begins(act: string) {
    if (act !== 'dolls') this.open();
    this.repeats = this.stage === 2 && REPEATS.has(act) && this.strikes++ % TWIN.every === 0;
    this.around = this.repeats && act === 'slash' && this.target ? ahead(this, wayTo(this, this.target), Math.max(TWIN.near, far(this, this.target))) : null;
    if (this.repeats) this.did('flares', this);
    super.begins(act);
    if (act === 'great') this.crossed = this.target ? wayTo(this, this.target) + 0.8 : 0;
    if (act === 'dolls') this.joins();
  }

  // ---- People's shadows ----
  protected override cuts() { for (const p of this.people) if (this.shades.length < SHADOWS.most) this.cut(p); }
  protected override always() {
    super.always();
    if (this.act === 'sewn') return;
    const { people } = this;
    if (++this.sinceShade >= steps(SHADOWS.every) && !CALM.has(this.act) && !this.stunned) {
      this.sinceShade = 0;
      if (people.length && this.shades.length < Math.min(SHADOWS.most, people.length + (this.stage < 3 ? SHADOWS.more : 0))) {
        const many = (p: Player) => this.shades.filter(s => s.of === p).length, least = Math.min(...people.map(many)), few = people.filter(p => many(p) === least && far(p, this) < 14);
        this.cut(few[Math.floor(this.adventure.random() * few.length)] ?? null);
      }
    }
    if (this.ring) this.closes(this.ring);
  }
  /** While she lies there they run to her, and each one that gets there makes her stronger. */
  protected override shadows(shade: Shade) {
    if (this.act !== 'sewn') { super.shadows(shade); return; }
    shade.age++; shade.swing = -1;
    if (this.now < RESEWN.lies) return;
    const way = wayTo(shade, this), on = ahead(shade, way, 5 / steps(1));
    shade.facing = way; shade.x = on.x; shade.z = on.z;
    if (far(shade, this) < 1) { this.fade(shade); this.health = Math.min(this.full, round(this.health + this.full * LAST.each)); this.did('mends', this); }
  }

  // ---- Paper dolls ----
  private places({ at }: Ring): Spot[] { const r = ringAt(this.now); return Array.from({ length: DOLLS.many }, (_, i) => ahead(at, i / DOLLS.many * Math.PI * 2, r)); }
  private joins() {
    const { adventure, target } = this, at = { x: target?.x ?? this.x, z: target?.z ?? this.z }, health = Array.from({ length: DOLLS.many }, () => DOLLS.health);
    const ring: Ring = { at, health, foes: [], held: new Set(this.people.filter(p => far(p, at) < DOLLS.from - DOLLS.room)) };
    this.ring = ring;
    const place = (i: number) => ahead(at, i / DOLLS.many * Math.PI * 2, ringAt(this.now));
    ring.foes = health.map((_, i) => ({ get x() { return place(i).x; }, get z() { return place(i).z; }, radius: DOLLS.radius, hit: (player, damage) => {
      if (this.ring !== ring) return;
      health[i] = Math.max(0, health[i]! - damage); this.did('dollhit', place(i), undefined, player);
      if (health[i]) return;
      // One gone, and all let go of each other.
      this.did('torn', place(i)); this.open(); this.call(true); this.done();
    } }));
    for (const foe of ring.foes) addFoe(adventure, foe);
    const now = () => this.now;
    for (const p of ring.held) adventure.land.tethers.set(p, { x: at.x, z: at.z, get long() { return ringAt(now()) - DOLLS.room; } });
    this.warn({ shape: 'spot', x: round(at.x), z: round(at.z), radius: DOLLS.crushes }, DOLLS.lands, m => { this.hurtIn(m, DOLLS.hurts, 0, m); this.did('crush', m); this.open(); });
    this.did('dolls', at);
  }
  /** Whoever is inside goes along with it. */
  private closes({ at, held }: Ring) {
    const { adventure } = this, room = ringAt(this.now) - DOLLS.room;
    for (const p of held) {
      if (!adventure.players.has(p.id) || isDown(adventure, p)) { held.delete(p); adventure.land.tethers.delete(p); continue; }
      if (far(p, at) > room + 0.02) { const to = ahead(at, wayTo(at, p), room); if (adventure.land.isFree(to.x, to.z)) adventure.moveTo(p, to.x, to.z); }
    }
  }
  private open() {
    const { ring, adventure } = this;
    if (!ring) return;
    this.ring = null;
    for (const foe of ring.foes) removeFoe(adventure, foe);
    for (const p of ring.held) adventure.land.tethers.delete(p);
  }
  protected override ends() { this.dusk.clear(); this.open(); super.ends(); }

  protected override run(now: number) {
    switch (this.act) {
      case 'sewn': {
        const { lies, up, lasts } = RESEWN;
        if (this.at(lies)) this.did('sews');
        if (now > lies && now <= up) this.health = Math.min(this.full, round(this.health + this.full * LAST.back[this.stage - 1]! / steps(up - lies)));
        if (this.at(up)) this.did('rises');
        if (now >= lasts) { this.others = LARGE.every; this.done(0); }
        return;
      }
      case 'great': {
        const { first, every, shows, times, more, turns, long, wide, ends, hurts } = GREAT, all = times + (this.stage > 1 ? more : 0) + (this.weak ? more : 0), { landed } = this;
        if (landed < all && this.at(first + landed * every - shows)) {
          const near = this.people.filter(p => far(p, this) < 14), who = near[Math.floor(this.adventure.random() * near.length)] ?? this, way = this.crossed + landed * turns, from = ahead(who, way, -long / 2);
          this.landed++;
          this.warn({ shape: 'lane', x: round(from.x), z: round(from.z), way: round(way), long, wide }, shows, m => { this.hurtIn(m, hurts, 0.4); this.tell({ t: 'did', what: 'great', x: round(from.x), z: round(from.z), way: round(way), long }); }, { look: 'seam' });
        }
        if (now >= first + (all - 1) * every + ends) this.rested();
        return;
      }
      case 'dolls': if (now >= DOLLS.lands + DOLLS.ends) this.rested(); return;
      default: super.run(now);
    }
  }
}
