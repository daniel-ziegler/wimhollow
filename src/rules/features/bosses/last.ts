// The last boss of all: the Seamantis once more, in black, where people met her first. It is the same fight that they learned, only faster, wider and harder, with one health bar in three stages.
// Stage 1: she keeps cutting people's shadows loose. Stage 2, from two thirds of her health: her scissors burn with shadow, and after some of her strikes her own shadow comes and strikes the same again. Once in it she calls shadows to drink, and people have to stop them. Stage 3, from one third: hardly a pause between two attacks.
import type { Player } from '../../world';
import { addFoe, HURT, isDown, removeFoe, weaponOf, WEAPONS, type Foe, type WeaponName } from '../combat';
import { BOSS_IDS } from '../grudges';
import { wornBy } from '../gear';
import { staffOf } from '../healing';
import { shieldSlot } from '../../items';
import { isOnOwn } from '../guide-steps';
import { earlyHarm, LATE_XP, warnEarly } from '../late';
import { far, round } from '../../numbers';
import { BOSS_SILK } from '../silk';
import { goOn, turned } from './alike';
import { BOSS, HEAVY, LIGHT, steps } from './boss';
import { CLONE, cloneBlow, cloneMark, cloneReach, shoots } from './clones';
import { ahead, inLane, turnTo, wayTo, type Mark, type Rock, type Spot } from './marks';
import { BURST, DART, HEM, LARGE, MANTIS, Seamantis, USUAL, WEAVE, type Big, type Nums, type Shade } from './seamantis';

/** health: alone, for the whole fight. hastes: how much faster than usual she lives in each stage. hurts: how many times as much her blows cost. wider: how much further her sweeps reach.
 * on: only in the combat lab for now. from: the stage that the next fight begins with, for the buttons there. */
export const LAST = { on: false, from: 1, health: 16000, /** How much she takes until she is stunned, for each person. */ stagger: 300, /** What fills a part of her stun bar, however long it is, fills only so much of that: lightning alone kept her stunned a third of the fight, because her stuns last longer than those of the other late bosses. */ sparks: 0.5, hastes: [1.2, 1.3, 1.4], /** What her swing does, before `hurts`. */ swings: 32, hurts: 4.3, /** How much of that in each stage: people who dodge less well get further into the fight, and the end stays dangerous. */ harder: [0.75, 0.8, 1.05], /** With fewer than four nobody has a whole group's healing and shields, so her blows cost only this part of it: alone, for two, for three. */ alone: 0.27, two: 0.28, three: 0.73, /** Two of whom one has a shield: if the other one heals, and if not. */ both: 0.8, held: 0.32, /** The same for her health. */ thin: { alone: 1.1, two: 1.2, three: 1.6 }, wider: 1.15, size: 1.25, /** In stage 3 she runs after people and swings, with nothing on the ground, after every so many attacks and for so many seconds. */ between: 2, runs: 1.6 };
/** Below these parts of her health the second and the third stage begin. A stage never ends by her getting health back. */
export const STAGES = [1, 2 / 3, 1 / 3] as const;
/** What shows that a stage begins: she draws all shadow to her, and at `bursts` it breaks out of her. Nothing hurts her meanwhile, and she hurts nobody. In seconds. */
export const TURNS = { bursts: 1.3, lasts: 2.1 };
/** Once, in stage 2, below `at` of her health: she stands still, and nothing hurts her, while shadows crawl to her from the edge of the glade, for her to drink. Each one that gets there gives her its part of `heals`. Once all of them are gone she is stunned, so stopping every one pays.
 * each, more: how many for each person, and on top of that. health: of each. from: how far away they begin, in tiles. begins, crawls: when they set out, and how long they take to her, in seconds. */
export const FEAST = { at: 0.5, each: 2, more: 2, health: 160, from: 10, begins: 1.4, crawls: 11, heals: 0.3, ends: 0.8 };
/** The tide: first the circle around her is hit and then everything outside of it, or the other way around, and so on. Whoever stays at its edge has one step to go. Her scissors tell what comes first, before anything shows: high up for the circle, down low for the outside.
 * first: when the first one lands, next: from one to the next, shows: how long before, in seconds. close: how far the circle goes. safe: this much of it is safe when the outside is hit. far: how far the outside goes. times: how many in each stage. */
export const TIDES = { first: 2.2, next: 1.35, shows: 1.5, close: 6, safe: 4.8, far: 15, times: [2, 3, 4], ends: 0.6, hurts: HEAVY * 1.4 } as const;
/** The clock: long hands sweep around her, step by step. They are faster than people can run, so everybody has to step into the place that was hit just now, before the next hand comes. She leans the way that they go, before anything shows.
 * first: when the first step lands, every: from one to the next, shows: how long before, in seconds. turn: how far each step goes, arc: half as wide as a hand, in radians. steps, hands: how many in each stage. From stage 2 on they turn around halfway, after a break of `breaks` steps. */
export const CLOCK = { first: 1.75, every: 0.52, shows: 1.05, turn: 0.68, arc: 0.4, radius: 10, steps: [8, 11, 13], hands: [2, 2, 3], breaks: 1, ends: 0.6, hurts: HEAVY * 1.1 } as const;
/** Shadows of people, who fight like clones of them (clones.ts): one more every so many seconds, up to one for each person and `more`, never over `most`. */
export const SHADOWS = { every: 3, more: 1, most: 6, health: 70, fades: 40 };
/** How they were before they fought like clones, which the lab can switch back to: many weak ones, that strike only when their person does. */
const PLAIN_SHADOWS = { every: 2.5, more: 3, most: 8, health: 40, fades: 40 };
export const CLONES = { on: true };
const shadesNow = () => (CLONES.on ? SHADOWS : PLAIN_SHADOWS);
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
  hem: { ...HEM, radius: TIDES.close },
  weave: WEAVE,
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
/** A little of the way there in each step. */
const turnedTo = (from: number, to: number) => from + turnTo(from, to) * 0.4;
const CALM: ReadonlySet<string> = new Set(['home', 'rise', 'beaten', 'turns', 'feast']);

export class LastSeamantis extends Seamantis {
  override readonly name: string = 'The Midnight Seamantis';
  override readonly alone: number = LAST.health; override readonly radius: number = MANTIS.radius * LAST.size; override readonly body: number = MANTIS.body * LAST.size;
  protected override readonly bar: number = LAST.stagger;
  protected override readonly silk = BOSS_SILK;
  protected override get nums() { return LAST_NUMS; }
  protected override readonly large: readonly Big[] = ['great', 'tides', 'burst', 'clock', 'dolls'];
  protected override get shadeOf() { return shadesNow(); }
  protected override get keeps() { return null; }
  protected override get longer() { return LAST.wider; }
  protected override readonly key = null;
  protected override readonly late = 'midnight';
  protected override readonly xp = LATE_XP.midnight;
  /** Whoever hasn't had their own fight with the Seamantis yet isn't part of this one. */
  protected override counts(p: Player) { return !isOnOwn(this.adventure, p); }
  protected override canWake(p: Player) { return this.counts(p); }
  /** Tonight she is there for everyone. */
  protected override thereFor() { return true; }
  protected override gifts(p: Player) { return this.giftsOf(p); }
  stage = 1;
  /** Whether her shadow repeats what she does now, and the spot around which it stands across from her then, if it does. */
  private repeats = false; private around: Spot | null = null; private strikes = 0;
  private ring: Ring | null = null;
  /** Whether she has called her shadows to drink, and how many came. */
  private fed = false; private many = 0; private before = 0;
  /** The tide: whether the circle around her comes first. The clock: which way it goes, and where its first hand points. */
  private high = true; private turning: 1 | -1 = 1; private hand = 0;
  private attacks = 0; private extra = 0; private sinceShade = 0; private crossed = 0;

  /** The Shadow on people: how many stacks, and for how many more steps. */
  private readonly dusk = new Map<Player, { many: number; left: number }>();
  darkens(p: Player) { if (isDown(this.adventure, p)) this.dusk.delete(p); else this.dusk.set(p, { many: Math.min(DUSK.most, (this.dusk.get(p)?.many ?? 0) + 1), left: steps(DUSK.lasts) }); }

  protected override wakes() { super.wakes(); fights.set(this.adventure, this); this.dusk.clear(); warnEarly(this.adventure, this.here.filter(p => far(p, this) < BOSS.sees), this.name); this.gentle = false; this.stage = Math.min(3, Math.max(1, LAST.from)); this.around = null; this.repeats = false; this.strikes = 0; this.sinceShade = 0; this.attacks = 0; this.fed = this.stage > 2; }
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
  /** The usual Seamantis swings more softly, because she is the first boss. */
  override get swingHurts() { return LAST.swings; }
  protected override done(spent?: number) { if (spent !== 0 && this.runs()) return; super.done(spent); if (this.stage === 3) this.rest *= 0.25; }
  protected override rested() { if (this.runs()) return; super.rested(); if (this.stage === 3) this.rest = steps(0.1); }
  /** In stage 3 there is no long chase, only a few swings between some of her attacks. */
  private runs() {
    if (this.stage < 3 || !super.chases || ++this.attacks % LAST.between) return false;
    this.rest = 0; this.chasing = steps(LAST.runs); this.begin('chase');
    return true;
  }
  protected override get untouched() { return this.act === 'turns' || this.act === 'feast'; }
  /** In the time of everybody else. */
  override get dangers() { const { haste } = this; return [...super.dangers, ...this.shades.flatMap(s => this.threat(s))].map(d => ({ ...d, since: d.since / haste, left: d.left / haste })); }
  override get small(): readonly Rock[] { const { ring } = this; return [...(ring ? this.places(ring).map(p => ({ ...p, radius: DOLLS.radius })) : []), ...this.shades.map(({ x, z }) => ({ x, z, radius: MANTIS.shade.radius }))]; }

  /** One blow never takes her through a whole stage. */
  protected override revives() { if (this.stage >= 3) return false; this.health = 1; return true; }
  /** Whether a new stage begins now. A stun lasts as long as always, and a jump ends on the ground. */
  private grows() {
    if (this.stage >= 3 || this.stunned || this.away || CALM.has(this.act) || this.left > STAGES[this.stage]!) return false;
    this.call(true); this.untie('untied'); this.open(); this.around = null; this.repeats = false; this.strikes = 0; this.chasing = 0;
    // Nobody hits so hard that she never gets to drink.
    if (this.stage === 2 && !this.fed) { this.begin('feast'); return true; }
    this.health = Math.max(this.health, round(this.full * (STAGES[this.stage + 1] ?? 0))); this.stage++;
    this.begin('turns'); this.did('gathers');
    return true;
  }
  protected override choices(away: number): Record<string, number> {
    return this.stage === 2 && !this.fed && this.left <= FEAST.at && !LARGE.next ? { feast: 1 } : super.choices(away);
  }
  protected override more() {
    const { ring, around, stage } = this;
    return { ...super.more(), last: true, stage, high: this.high, turning: this.turning, drinks: this.act === 'feast' ? this.many : 0, dusk: [...this.dusk].map(([p, { many }]) => [p.id, many]), haste: this.haste, repeats: this.repeats, twin: around && [round(around.x), round(around.z)], ring: ring && { x: round(ring.at.x), z: round(ring.at.z), r: round(ringAt(this.now)), who: [...ring.held].map(p => p.id) } };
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
    if (act === 'rise') this.health = round(this.full * STAGES[this.stage - 1]!);
    if (act === 'tides') { this.high = this.adventure.random() < 0.5; this.did(this.high ? 'high' : 'low'); }
    if (act === 'clock') { this.turning = this.adventure.random() < 0.5 ? 1 : -1; this.hand = (this.target ? wayTo(this, this.target) : this.facing) - this.turning * 2 * CLOCK.turn; }
    if (act === 'feast') { this.fed = true; for (const shade of [...this.shades]) this.fade(shade); this.many = this.crowd * FEAST.each + FEAST.more; this.before = this.health; this.did('calls'); }
  }

  // ---- People's shadows ----
  protected override cuts() { for (const p of this.people) if (this.shades.length < shadesNow().most) this.cut(p); }
  protected override always() {
    super.always();
    this.flyBolts();
    if (this.grows() || this.act === 'feast') return;
    const { people } = this;
    if (++this.sinceShade >= steps(shadesNow().every) && !CALM.has(this.act) && !this.stunned) {
      this.sinceShade = 0;
      if (people.length && this.shades.length < Math.min(shadesNow().most, people.length + (this.stage < 3 ? shadesNow().more : 0))) {
        const many = (p: Player) => this.shades.filter(s => s.of === p).length, least = Math.min(...people.map(many)), few = people.filter(p => many(p) === least && far(p, this) < 14);
        this.cut(few[Math.floor(this.adventure.random() * few.length)] ?? null);
      }
    }
    if (this.ring) this.closes(this.ring);
  }
  // ---- What she drinks ----
  /** They come out of the ground all around the glade, or closer where there is a wall. */
  private calls() {
    const { land } = this.adventure, { people } = this, turn = this.adventure.random() * 6;
    for (let i = 0; i < this.many; i++) {
      let at: Spot = this;
      for (let long: number = FEAST.from; long > 4; long--) { at = ahead(this, turn + i / this.many * Math.PI * 2, long); if (land.isFree(at.x, at.z)) break; }
      this.cut(people[i % people.length] ?? null, { at, health: FEAST.health });
    }
  }
  /** Those that she drinks do nothing but crawl to her, all of them so fast that they would get there together. */
  protected override shadows(shade: Shade) {
    if (this.act !== 'feast') { if (CLONES.on) this.clones(shade); else super.shadows(shade); return; }
    shade.age++; shade.swing = -1; delete shade.weapon;
    const way = wayTo(shade, this), left = Math.max(1, steps(FEAST.begins + FEAST.crawls) - this.age), on = ahead(shade, way, Math.min(0.12, Math.max(0, far(shade, this) - 1) / left));
    shade.facing = way; shade.x = on.x; shade.z = on.z;
    if (far(shade, this) < 1.15) { this.fade(shade); this.health = Math.min(round(this.full * STAGES[1]), round(this.health + this.full * FEAST.heals / this.many)); this.did('drinks', this); }
  }

  // ---- Clones ----
  /** What their bows and staffs have shot, on its way. */
  private bolts: { from: Spot; way: number; at: number; hurts: number }[] = [];
  protected override flinches(shade: Shade, damage: number) { if (shade.swing >= 0 && damage >= shade.full * CLONE.flinch) { shade.swing = -1; shade.rests = steps(CLONE.rests); } }
  /** The blow that one is about to land, for the computer's players, who can't see how it draws back. */
  private threat(s: Shade) {
    if (s.swing < 0 || !s.weapon) return [];
    const { lands } = cloneBlow(s.weapon, s.move!), now = s.swing / steps(1), mark: Mark = shoots(s.weapon) ? { shape: 'lane', x: s.x, z: s.z, way: s.facing, long: CLONE.shot.range, wide: CLONE.shot.wide } : cloneMark(s.weapon, s.move!, s, s.facing);
    return now < lands ? [{ mark, since: now, left: lands - now }] : [];
  }
  private runsOn(shade: Shade, way: number, speed: number) { goOn(this.adventure.land, shade, way, speed, 0.3, null, 0, true); }
  /** One step of a clone. */
  private clones(shade: Shade) {
    const { adventure } = this, { of } = shade, { runs, dash, shot } = CLONE;
    shade.age++;
    if (shade.age > steps(SHADOWS.fades) || !adventure.players.has(of.id) || isDown(adventure, of)) { this.fade(shade); return; }
    if (shade.age < steps(0.7)) return;
    if (shade.rests) shade.rests--;
    if (shade.dashed) shade.dashed--;
    if (shade.dash) { shade.dash--; this.runsOn(shade, shade.facing, dash.long / dash.lasts); return; }
    const holds = weaponOf(wornBy(adventure, of)), way = wayTo(shade, of), away = far(shade, of);
    if (shade.swing >= 0) { this.lunges(shade, shade.weapon!, way, away); return; }
    shade.weapon = holds; shade.move = 0;
    const afar = shoots(holds), near = afar ? shot.keeps + 1 : cloneReach(holds, 0) * 0.75;
    shade.facing = turned(shade.facing, way, 0.35);
    if (away < near && !shade.rests) { shade.swing = 0; return; }
    if (away > near + dash.from - 1 && away > dash.from && !shade.dashed) { shade.dash = steps(dash.lasts); shade.dashed = steps(dash.every); shade.facing = way; this.did('clonedash', shade, way); return; }
    this.spreads(shade);
    if (away > near * 0.9) this.runsOn(shade, way, Math.min(runs, (away - near * 0.8) * 8));
    else if (afar && away < shot.keeps - 1.5) this.runsOn(shade, way + Math.PI, runs * 0.5);
  }
  /** Two of them never stand in each other: each goes away from whoever is too close, faster the closer. */
  private spreads(shade: Shade) {
    const close = this.shades.find(s => s !== shade && far(s, shade) < CLONE.apart), away = close ? far(close, shade) : 0;
    if (close) this.runsOn(shade, away > 0.01 ? wayTo(close, shade) : shade.id, 1.5 + (CLONE.apart - away) * 4);
  }
  /** One step of its combo. */
  private lunges(shade: Shade, weapon: WeaponName, way: number, away: number) {
    const move = shade.move!, { lands, lasts, hurts } = cloneBlow(weapon, move), now = ++shade.swing, afar = shoots(weapon);
    this.spreads(shade);
    if (now < steps(lands - CLONE.locks)) {
      shade.facing = turned(shade.facing, way, 0.3);
      if (!afar && away > 0.9) this.runsOn(shade, way, Math.min(CLONE.runs * CLONE.closes, (away - 0.9) * 8));
    }
    if (now === steps(lands)) {
      if (afar) this.bolts.push({ from: { x: shade.x, z: shade.z }, way: shade.facing, at: 0.4, hurts });
      else this.hurtIn(cloneMark(weapon, move, shade, shade.facing), hurts, 0.4, shade);
      this.did(afar ? 'cloneshot' : 'cloneblow', shade, shade.facing);
    }
    if (now < steps(lasts)) return;
    // It goes on for as long as its person is anywhere near, and else runs after them.
    const next = move + 1;
    if (next < WEAPONS[weapon].moves.length && away < (afar ? CLONE.shot.range : cloneReach(weapon, next) + 1.6)) { shade.move = next; shade.swing = 0; } else { shade.swing = -1; shade.move = 0; shade.rests = steps(CLONE.rests); }
  }
  private flyBolts() {
    const { range, speed, wide } = CLONE.shot;
    this.bolts = this.bolts.filter(b => {
      const was = b.at; b.at += speed / steps(1);
      const met = this.people.find(p => { const { along, aside } = inLane(b.from, b.way, p); return along > was - 0.2 && along < b.at + 0.2 && Math.abs(aside) < wide + 0.25; });
      if (met) { this.hurt(met, b.hurts, b.from, 0.3); this.did('clonelands', met); }
      return !met && b.at < range;
    });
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
  protected override ends() { this.dusk.clear(); this.bolts = []; this.open(); super.ends(); }

  protected override run(now: number) {
    switch (this.act) {
      case 'turns':
        if (this.at(TURNS.bursts)) this.did('bursts');
        if (now >= TURNS.lasts) { this.others = LARGE.every; this.done(0); }
        return;
      case 'feast': {
        const { begins, crawls, ends } = FEAST;
        if (this.at(begins)) this.calls();
        if (now <= begins) return;
        // The last one is gone. If none got to her, she has used herself up for nothing.
        if (!this.shades.length) { if (this.health <= this.before) { this.did('starves'); this.stun(); } else this.done(0); } else if (now > begins + crawls + ends) { for (const shade of [...this.shades]) this.fade(shade); this.done(0); }
        return;
      }
      case 'tides': {
        const { first, next, shows, close, safe, far: out, times, ends, hurts } = TIDES, all = times[this.stage - 1]!, { landed } = this, x = round(this.x), z = round(this.z);
        if (landed < all && this.at(first + landed * next - Math.min(shows, landed ? next : shows))) {
          this.landed++;
          const near = this.high === (landed % 2 === 0);
          this.warn(near ? { shape: 'spot', x, z, radius: close } : { shape: 'ring', x, z, radius: out, rocks: [], safe: [{ x, z, radius: safe }] }, landed ? next : shows, m => { this.hurtIn(m, hurts, near ? 0.8 : 0); this.did(near ? 'ebb' : 'flood'); }, { look: 'tide' });
        }
        if (now >= first + (all - 1) * next + ends) this.rested();
        return;
      }
      case 'clock': {
        const { first, every, shows, turn, arc, radius, steps: ticks, hands, breaks, ends, hurts } = CLOCK, all = ticks[this.stage - 1]!, many = hands[this.stage - 1]!, half = this.stage > 1 ? Math.ceil(all / 2) : all, { landed } = this;
        const when = (n: number) => first + (n + (n >= half ? breaks : 0)) * every;
        if (landed < all && this.at(when(landed) - shows)) {
          this.landed++;
          // Back again it begins with the place that was hit last.
          const gone = landed < half ? landed : 2 * half - 1 - landed, way = this.hand + this.turning * gone * turn, { x, z } = this;
          for (let i = 0; i < many; i++) this.warn({ shape: 'wedge', x: round(x), z: round(z), way: round(way + i / many * Math.PI * 2), radius, arc }, shows, m => { this.hurtIn(m, hurts, 0.3); if (!i) this.did('tick', this, way); }, {});
        }
        const at = Math.max(0, now - first + every) / every, gone = at < half ? at : Math.max(0, 2 * half - 1 - Math.max(half - 1, at - breaks));
        this.facing = turnedTo(this.facing, this.hand + this.turning * gone * turn);
        if (now >= when(all - 1) + ends) this.rested();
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
