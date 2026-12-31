// Endless waves on the combat page (/?test=feel): random enemies from every side, each wave a little harder than the last, with real health, until you fall. Only for a world that runs in one page.
// A wave is bought with a budget from whatever enemies and steps of the ladder there are, so a new kind joins by itself.
import type { Adventure } from '../adventure';
import { far } from '../numbers';
import { seeded } from '../map';
import type { Player } from '../world';
import { canFight, impsIn, isDown, removeImp, spawnFoe, standUp } from './combat';
import { grudgesOf } from './grudges';
import type { Imp } from './imps';
import { isRare } from './rares';
import { IMP_KIND_IDS, kindOf, threatOf, type ImpKind } from './kinds';
import { lastsHere } from './kinds/lasting';
import { rankOf, type TierId } from './kinds/ranks';
import { mistAt } from './mist';
import { provoke } from './offhands-try';

/** Times in milliseconds, distances in tiles. alive: how many are there at once, the rest of a wave comes as those fall. */
export const ENDLESS = {
  first: 1500, breath: 3500, falls: 1100, gap: 350, near: 9.5, wide: 1.5, alive: { from: 6, more: 1, most: 16 },
  /** What a wave may cost, in imps. */
  budget: (wave: number) => 2.2 + 1.3 * (wave - 1) + 0.1 * (wave - 1) ** 2,
  /** One enemy is at most this part of its wave, so the big ones come later. */
  share: 0.55,
  /** The one that leads it takes at most this part, and a stronger one among the others this part of what is left, so that enough others come along. */
  leads: 0.55, better: 0.4,
  /** So many of one kind at most, and fewer of a big one, so that no wave is all the same. */
  same: (wave: number, cost: number) => (cost < 2 ? 4 + wave : 1 + Math.floor(wave / 4)),
} as const;
/** From which wave on a tier leads, and how likely everyone else is to be of it: so much more with each wave after that, up to most. */
const LEADS: readonly { tier: TierId; from: number; more: number; most: number }[] = [
  { tier: 'scrapper', from: 2, more: 0.08, most: 0.4 }, { tier: 'veteran', from: 3, more: 0.07, most: 0.4 }, { tier: 'elite', from: 5, more: 0.05, most: 0.35 }, { tier: 'master', from: 7, more: 0.04, most: 0.3 }, { tier: 'champion', from: 9, more: 0.03, most: 0.25 },
];
/** Someone in a wave: a kind on its step of the ladder, and what that costs. */
export interface Comer { readonly kind: ImpKind; readonly rank: number; readonly cost: number; /** From which side, in radians. */ readonly way: number }
const costOf = (kind: ImpKind, rank = 0) => threatOf({ kind, rank }, true);
/** Who comes in a wave. The same number always gives the same waves. From wave 2 on, one of them leads: a Scrapper, then a Veteran, and later Champions that get higher and higher. */
export function waveOf(number: number, wave: number): Comer[] {
  const random = seeded(number * 1009 + wave * 7919), any = <T>(all: readonly T[]) => all[Math.floor(random() * all.length)]!, all: Comer[] = [];
  let left = ENDLESS.budget(wave);
  const plain = IMP_KIND_IDS.filter(kind => !isRare(kind)).map(kind => ({ kind, cost: costOf(kind) })), cheapest = Math.min(...plain.map(p => p.cost)), open = plain.filter(p => p.cost <= Math.max(cheapest, left * ENDLESS.share));
  // A few kinds each time, so that waves differ from each other.
  const mix = [...open], picked = Array.from({ length: Math.min(open.length, 1 + Math.floor(wave / 4) + Math.floor(random() * 3)) }, () => mix.splice(Math.floor(random() * mix.length), 1)[0]!);
  const sides = Array.from({ length: 1 + Math.floor(random() * Math.min(4, wave)) }, () => random() * Math.PI * 2);
  const add = (kind: ImpKind, rank: number) => { const cost = costOf(kind, rank); all.push({ kind, rank, cost, way: any(sides) + (random() - 0.5) * 0.9 }); left -= cost; };
  /** The highest Champion that comes in this wave: one level more every second wave. */
  const top = 1 + Math.floor(Math.max(0, wave - 9) / 2);
  /** This step for one of these kinds, if it isn't too much. A Champion is as high as there is room for. */
  const ranked = (tier: TierId, kinds: readonly ImpKind[], most: number): { kind: ImpKind; rank: number } | null => {
    const may = kinds.flatMap(kind => { for (let level = tier === 'champion' ? top : 1; level > 0; level--) { const rank = rankOf(tier, level); if (costOf(kind, rank) <= most) return [{ kind, rank }]; } return []; });
    return may.length ? any(may) : null;
  };
  const kinds = picked.map(p => p.kind), most = left * ENDLESS.leads;
  for (const { tier } of LEADS.filter(l => wave >= l.from).reverse()) {
    const leader = ranked(tier, kinds, most) ?? ranked(tier, open.map(p => p.kind), most);
    if (leader) { add(leader.kind, leader.rank); break; }
  }
  for (;;) {
    const may = (b: { kind: ImpKind; cost: number }) => b.cost <= left + 0.3 && all.filter(o => o.kind === b.kind).length < ENDLESS.same(wave, b.cost), fits = picked.filter(may), buy = any(fits.length ? fits : open.filter(may));
    if (!buy) break;
    // The strongest tier whose chance comes up, if there is enough left for it.
    const up = [...LEADS].reverse().find(l => random() < Math.min(l.most, (wave - l.from) * l.more)), better = up && ranked(up.tier, [buy.kind], left * ENDLESS.better);
    add(buy.kind, better ? better.rank : 0);
  }
  return all;
}

/** What the page shows. ms: how long the fight has lasted. */
export type EndlessNews = { number: number; wave: number; /** How many of this wave still stand or come. */ left: number; beaten: number; ms: number; damage: number; /** ends: they fell, or stopped by themselves. */ ends?: 'fell' | 'stopped' };

export class Endless {
  private wave = 0; private beaten = 0; private damage = 0;
  private coming: Comer[] = [];
  /** Every enemy by what holds its parts together, with their health when last looked at. */
  private readonly foes = new Map<Imp['troupe'], number>();
  private nextWave: number; private nextFoe = 0; private readonly began: number;
  private fell: number | null = null;
  private told = '';
  /** Their health on the way back to you, because one that walks home gets well again. */
  private readonly kept = new Map<Imp, number>();
  over = false;

  constructor(private readonly adventure: Adventure, private readonly player: Player, private readonly number: number) {
    this.clear();
    standUp(adventure, player);
    this.began = adventure.now; this.nextWave = adventure.now + ENDLESS.first;
    this.tell();
  }

  private clear() { for (const imp of [...impsIn(this.adventure).values()]) removeImp(this.adventure, imp); this.foes.clear(); this.kept.clear(); this.coming = []; }
  private tell(ends?: 'fell' | 'stopped') {
    const { number, wave, beaten } = this, left = this.coming.length + this.foes.size, what = `${wave},${left},${beaten},${ends}`;
    if (what === this.told) return;
    this.told = what;
    this.adventure.news('testing', { endless: { number, wave, left, beaten, ms: (this.fell ?? this.adventure.now) - this.began, damage: Math.round(this.damage), ...(ends && { ends }) } satisfies EndlessNews }, this.player);
  }
  /** The field is empty and you are well again. */
  stop(why: 'fell' | 'stopped' = 'stopped') {
    if (this.over) return;
    this.over = true;
    this.count();
    this.tell(why); this.clear();
    standUp(this.adventure, this.player);
  }

  /** What they lost since the last step, and who is gone. */
  private count() {
    const now = new Map<Imp['troupe'], number>();
    for (const imp of impsIn(this.adventure).values()) if (this.foes.has(imp.troupe) && imp.state !== 'dead') now.set(imp.troupe, (now.get(imp.troupe) ?? 0) + imp.hp);
    for (const [foe, had] of this.foes) {
      const has = now.get(foe);
      this.damage += Math.max(0, had - (has ?? 0));
      if (has === undefined) { this.foes.delete(foe); this.beaten++; } else this.foes.set(foe, has);
    }
  }
  private come({ kind, rank, way }: Comer): boolean {
    const { adventure, player } = this;
    // Straight from its side, or as close to that as there is room.
    for (let i = 0; i < 40; i++) {
      const angle = way + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.17, off = ENDLESS.near + adventure.random() * ENDLESS.wide;
      const x = player.x + Math.sin(angle) * off, z = player.z + Math.cos(angle) * off;
      // Never out of the mist, where whoever goes after them falls asleep.
      if (mistAt(adventure.land.map, x, z) > 0) continue;
      const foe = spawnFoe(adventure, kind, x, z, null, rank, lastsHere(kind, rank));
      if (!foe) continue;
      foe.hitBy.add(adventure.key(player)); foe.target = player.id; grudgesOf(adventure).add(player, foe.id, 1);
      this.foes.set(foe.troupe, foe.hp);
      return true;
    }
    return false;
  }
  /** Nobody ever gives up: their home goes where you go, and whoever fell behind walks there. */
  private hunt() {
    const { adventure, player } = this;
    for (const imp of impsIn(adventure).values()) {
      if (imp.state === 'dead') continue;
      imp.home = { x: player.x, z: player.z };
      if (imp.returning) {
        const hp = Math.min(imp.hp, this.kept.get(imp) ?? imp.hp);
        imp.hp = hp; this.kept.set(imp, hp);
        if (far(imp, player) < kindOf(imp).lose * 0.9 && canFight(adventure, player)) { imp.returning = false; imp.via = null; imp.target = null; this.kept.delete(imp); }
      }
      if (!imp.returning) { if (far(imp, player) > kindOf(imp).lose && imp.state === 'idle') imp.returning = true; else provoke(adventure, player, imp); }
    }
  }

  /** Call it once for each step. */
  step() {
    if (this.over) return;
    const { adventure, player } = this, { now } = adventure;
    if (this.fell !== null) { if (now - this.fell >= ENDLESS.falls) this.stop('fell'); return; }
    this.count();
    if (isDown(adventure, player)) { this.fell = now; return; }
    this.hunt();
    if (!this.foes.size && !this.coming.length && this.nextWave === Infinity) this.nextWave = now + ENDLESS.breath;
    if (now >= this.nextWave) { this.nextWave = Infinity; this.coming = waveOf(this.number, ++this.wave); this.nextFoe = now; }
    const { from, more, most } = ENDLESS.alive;
    // The first of a wave come together, and the others one after another.
    while (this.coming.length && this.foes.size < Math.min(most, from + more * this.wave) && now >= this.nextFoe) { this.come(this.coming.shift()!); if (this.foes.size > from) this.nextFoe = now + ENDLESS.gap; }
    this.tell();
  }

}
