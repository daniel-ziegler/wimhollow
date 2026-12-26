// The Seamantis, the third boss: an orchid mantis who sews, with one pair of scissors for two arms.
// She ties people together with red thread. If she cuts that thread herself, her scissors jam.
import type { Adventure } from '../../adventure';
import type { Player } from '../../world';
import { addFoe, freeAt, hurtPlayer, isDown, removeFoe, type Foe } from '../combat';
import { Boss, HEAVY, LIGHT, round, steps } from './boss';
import { ahead, cross, far, inLane, isIn, turnTo, wayTo, type Spot } from './marks';

/** Everything to tune about her fight, in seconds and tiles. */
export const MANTIS = {
  health: 345, radius: 2, body: 1.15,
  /** One quick sweep with the closed scissors, for whoever is close. */
  swat: { lands: 0.75, lasts: 1.3, radius: 3.4, arc: 1.15 },
  /** Two lines of stitches where the blades come down, `apart` from each other. One is always meant for you, and between them it is safe. She stops turning at `aims`. Below half her health she cuts again right away, `second` later, to the other side. */
  snip: { aims: 0.45, lands: 1, second: 1.05, lasts: 1.7, from: 0.9, long: 7.5, wide: 0.6, apart: 0.95 },
  /** Needles come up out of the ground in a straight seam, one after another. Below half her health she sews three. */
  sew: { aims: 0.5, lands: 1, lasts: 1.9, from: 1.4, long: 11, wide: 0.6, every: 0.8, speed: 15, spread: 0.6 },
  /** She ties two people together, or one to a button. Whoever is hurt shares `shares` of it with the other. It tears when they are `tears` apart. */
  tie: { throws: 0.7, lasts: 1.2, holds: 11, shares: 0.5, tears: 12, button: 4.2, again: 8 },
  /** Below half her health: she cuts someone's shadow loose. It strikes when they do, wherever it stands. */
  shade: { cuts: 0.9, lasts: 1.4, radius: 0.45, health: 15, speed: 2.4, near: 1.5, waits: 1.5, lands: 0.65, reach: 2, arc: 1, fades: 14, again: 13 },
} as const;
interface Thread { a: Player; b: Player | null; button: Spot | null; until: number }
interface Shade extends Spot { of: Player; facing: number; health: number; age: number; swing: number; free: number; foe: Foe }

export class Seamantis extends Boss {
  readonly kind = 'seamantis'; readonly name = 'The Seamantis'; readonly alone = MANTIS.health; readonly radius = MANTIS.radius; readonly body = MANTIS.body;
  /** `jammed`: with thread in her scissors. */
  protected override readonly stuns = new Set(['stunned', 'jammed']);
  private thread: Thread | null = null;
  private shade: Shade | null = null;
  private side = 1;
  /** When the cut that is coming began, in seconds since the attack did. */
  private cutFrom = 0; private twice = false;
  private seams: { way: number; from: Spot; at: number; met: Set<number> }[] = [];

  constructor(adventure: Adventure, home: Spot, facing: number) { super(adventure, home, facing); }
  protected override more() {
    const { thread, shade } = this;
    return { side: this.side, cut: this.cutFrom, thread: thread && { a: thread.a.id, b: thread.b?.id ?? 0, button: thread.button && [round(thread.button.x), round(thread.button.z)], left: round((thread.until - this.step) / steps(1)) },
      shade: shade && { x: round(shade.x), z: round(shade.z), facing: round(shade.facing), of: shade.of.id, age: round(shade.age / steps(1)), swing: round(shade.swing / steps(1)), health: shade.health } };
  }
  /** Where the thread runs. */
  private get line(): [Spot, Spot] | null { const { thread: t } = this; return t && [t.a, t.b ?? t.button!]; }

  protected override choices(away: number) {
    const { swat, snip, sew } = MANTIS, tied = this.thread !== null;
    return {
      swat: away < swat.radius - 0.3 ? 3 : 0, snip: away < snip.long - 1 ? (tied ? 9 : 4) : 0, sew: away > 2.6 && away < sew.long - 1 ? 4 : 0,
      tie: !tied && away < 9 && this.isReady('tie') ? 6 : 0, shade: this.weak && !this.shade && away < 9 && this.isReady('shade') ? 5 : 0,
    };
  }
  protected override begins(act: string) {
    const { swat, snip, sew, tie, shade } = MANTIS;
    if (act === 'swat') this.warn({ shape: 'wedge', x: 0, z: 0, way: 0, radius: swat.radius, arc: swat.arc }, swat.lands, m => { this.hurtIn(m, LIGHT, 1.4); this.did('swat'); }, { turns: true });
    if (act === 'snip') { this.cutFrom = 0; this.twice = this.weak; this.side = this.adventure.random() < 0.5 ? -1 : 1; this.stitches(snip.lands); }
    if (act === 'sew') for (const side of this.weak ? [-1, 0, 1] : [0])
      this.warn({ shape: 'lane', x: 0, z: 0, way: side * sew.spread, long: sew.long, wide: sew.wide }, sew.lands, () => { const way = this.facing + side * sew.spread; this.seams.push({ way, from: { x: this.x, z: this.z }, at: sew.from, met: new Set() }); this.did('seam', this, way); }, { turns: true, look: 'seam' });
    if (act === 'tie') this.wait(act, tie.again);
    if (act === 'shade') this.wait(act, shade.again);
  }
  private stitches(lands: number) {
    const { snip } = MANTIS;
    this.warn({ shape: 'lane', x: 0, z: 0, way: 0, long: snip.long, wide: snip.wide }, lands, () => this.snip(), { turns: true, look: 'stitch' });
    this.warn({ shape: 'lane', x: 0, z: 0, way: this.side * snip.apart, long: snip.long, wide: snip.wide }, lands, () => {}, { turns: true, look: 'stitch' });
  }
  private snip() {
    const { snip } = MANTIS, ways = [this.facing, this.facing + this.side * snip.apart], { line } = this, cuts = line && ways.some(way => cross(...line, this, ahead(this, way, snip.long)));
    this.did('snip');
    for (const p of this.people) if (ways.some(way => isIn({ shape: 'lane', x: this.x, z: this.z, way, long: snip.long, wide: snip.wide }, p))) this.hurt(p, HEAVY, this, 1.4);
    if (!cuts) return;
    this.untie('jam');
    this.stun('jammed');
  }

  protected run(now: number) {
    const { swat, snip, sew, tie, shade } = MANTIS;
    switch (this.act) {
      case 'swat': if (now < swat.lands - 0.35) this.look(0.12); if (now >= swat.lasts) this.done(); break;
      case 'snip': {
        const again = snip.lands + 0.1;
        if (this.twice && !this.cutFrom && this.at(again)) { this.cutFrom = again; this.side = -this.side; this.stitches(snip.second - 0.1); }
        if (now - this.cutFrom <= snip.aims && (now < snip.lands || this.cutFrom)) this.look();
        if (now >= (this.twice ? snip.second : 0) + snip.lasts) this.done();
        break;
      }
      case 'sew': if (now <= sew.aims) this.look(); if (now >= sew.lasts) this.done(); break;
      case 'tie': this.look(); if (this.at(tie.throws)) this.tie(); if (now >= tie.lasts) this.done(); break;
      case 'shade': this.look(); if (this.at(shade.cuts)) this.cut(); if (now >= shade.lasts) this.done(); break;
    }
  }

  private tie() {
    const { tie } = MANTIS, a = this.target, { land } = this.adventure;
    if (!a || !this.people.includes(a)) return;
    const b = this.people.filter(p => p !== a && far(p, a) < 8).sort((p, q) => far(p, a) - far(q, a))[0] ?? null;
    let button: Spot | null = null;
    if (!b) {
      // To one side of them, so that the thread is easy to lay across her cut.
      const across = wayTo(this, a), first = this.adventure.random() < 0.5 ? 1 : -1;
      for (const turn of [1.57, 1.1, 2, 0.7]) for (const side of [first, -first]) { const at = ahead(a, across + side * turn, tie.button); if (!button && land.isFree(at.x, at.z, 0.7) && far(at, this) > 2.4) button = at; }
      button ??= ahead(a, across, 3);
    }
    this.thread = { a, b, button, until: this.step + steps(tie.holds) };
    this.did('tie', a);
  }
  private untie(why: string) { if (!this.thread) return; const at = { x: this.thread.a.x, z: this.thread.a.z }; this.thread = null; this.did(why, at); }
  /** Tied people feel each other's hits. */
  protected override hurt(p: Player, damage: number, from: Spot, push: number) {
    const hit = super.hurt(p, damage, from, push), { thread } = this;
    if (hit && thread?.b && (p === thread.a || p === thread.b)) { const other = p === thread.a ? thread.b : thread.a; if (!isDown(this.adventure, other)) hurtPlayer(this.adventure, other, Math.round(damage * MANTIS.tie.shares), wayTo(p, other), 0); }
    return hit;
  }

  private cut() {
    const { adventure, target } = this;
    if (!target || !this.people.includes(target)) return;
    const at = ahead(target, wayTo(this, target) + 0.9, 1.1), spot = adventure.land.isFree(at.x, at.z) ? at : { x: target.x, z: target.z }, { radius, health } = MANTIS.shade;
    const shade: Shade = { ...spot, of: target, facing: wayTo(spot, target), health, age: 0, swing: -1, free: freeAt(adventure, target), foe: { get x() { return shade.x; }, get z() { return shade.z; }, radius, hit: (player, damage) => {
      shade.health = Math.max(0, shade.health - damage);
      const back = { ...ahead(shade, wayTo(player, shade), 0.35) };
      if (adventure.land.isFree(back.x, back.z)) { shade.x = back.x; shade.z = back.z; }
      this.did('shadehit', shade);
      if (!shade.health) this.fade();
    } } };
    this.shade = shade;
    addFoe(adventure, shade.foe);
    this.did('shade', spot);
  }
  private fade() { const { shade } = this; if (!shade) return; removeFoe(this.adventure, shade.foe); this.shade = null; this.did('faded', shade); }

  protected override always() {
    const { sew, tie, shade: own } = MANTIS, { adventure, thread, shade } = this;
    if (thread) {
      const [a, b] = this.line!, gone = (p: Player) => !adventure.players.has(p.id) || isDown(adventure, p);
      if (this.step >= thread.until || gone(thread.a) || (thread.b && gone(thread.b)) || far(a, b) > tie.tears) this.untie('untied');
    }
    this.seams = this.seams.filter(s => {
      const was = s.at;
      s.at += sew.speed / steps(1);
      for (const p of this.people) { const { along, aside } = inLane(s.from, s.way, p); if (!s.met.has(p.id) && along > was - 0.3 && along < s.at + 0.3 && Math.abs(aside) < sew.wide + 0.25) { s.met.add(p.id); this.hurt(p, HEAVY, ahead(p, s.way + (aside < 0 ? 1 : -1) * 1.57, 1), 0.8); } }
      return s.at < sew.long;
    });
    if (!shade) return;
    shade.age++;
    if (shade.age > steps(own.fades) || !adventure.players.has(shade.of.id) || isDown(adventure, shade.of)) { this.fade(); return; }
    if (shade.age < steps(0.7)) return;
    const free = freeAt(adventure, shade.of), swung = free > shade.free, way = wayTo(shade, shade.of);
    shade.free = free;
    if (shade.swing >= 0) { if (++shade.swing > steps(own.waits)) shade.swing = -1; return; }
    shade.facing += Math.min(0.25, Math.max(-0.25, turnTo(shade.facing, way)));
    if (swung && far(shade, shade.of) < own.reach + 1.2) {
      shade.swing = 0;
      this.warn({ shape: 'wedge', x: round(shade.x), z: round(shade.z), way: round(shade.facing), radius: own.reach, arc: own.arc }, own.lands, m => { if (this.shade === shade) { this.hurtIn(m, LIGHT, 0.8, m); this.did('slash', m, shade.facing); } }, { loose: true, look: 'shade' });
    } else if (far(shade, shade.of) > own.near) adventure.land.walk(shade, { dx: Math.sin(way) * own.speed / 4.4, dz: Math.cos(way) * own.speed / 4.4 });
  }
  protected override ends() { this.seams = []; this.untie('untied'); this.fade(); }
}
