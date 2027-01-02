// When a hit of something that travels shows: in the picture in which its drawn edge touches the drawn body, however far away that is. No times are set here. See rules/features/meeting.ts for the other half.
import type { FeatureName } from '../../rules/features';
import type { Met } from '../../rules/features/meeting';
import { kindOf } from '../../rules/features/kinds';
import { fightOf } from '../fight';
import type { Game } from '../game';
import { FIGURES } from './features/figures';

type Spot = { readonly x: number; readonly z: number };
/** Something on its way. edge: its foremost drawn line in this picture, from one side to the other, or null while it hasn't left. It lasts until `ends`, by the page's clock. */
export interface Flying { edge(now: number): readonly Spot[] | null; dir: number; ends: number }
interface Kept { flying: Flying; who: Met; since: number; news: { feature: FeatureName; news: unknown }[] }

/** A hit never waits longer than this, whatever happens to its picture. In milliseconds. */
const MOST = 900;
/** How wide a person is drawn, to each side. */
const PERSON = 0.3;
/** Enemies who are drawn wider than they are for `FIGURES`: the legs of a Bellstilt stand far apart. */
const DRAWN: Partial<Record<keyof typeof FIGURES, number>> = { bellstilt: 0.6 };

/** Whether an edge that flies this way has come to a round body. Beside its ends, the nearer end counts. */
export function hasCome(edge: readonly Spot[], dir: number, { x, z }: Spot, radius: number): boolean {
  if (!edge.length) return false;
  const sin = Math.sin(dir), cos = Math.cos(dir), at = edge.map(p => ({ on: (p.x - x) * sin + (p.z - z) * cos, off: (p.x - x) * cos - (p.z - z) * sin }));
  for (let i = 0; i < at.length; i++) {
    const p = at[i]!, q = at[Math.min(at.length - 1, i + 1)]!, on = q.on - p.on, off = q.off - p.off, long = on * on + off * off, t = long ? Math.max(0, Math.min(1, -(p.on * on + p.off * off) / long)) : 0;
    if (Math.hypot(p.on + on * t, p.off + off * t) <= radius) return true;
    if (p.off * q.off < 0 && p.on + on * (p.off / (p.off - q.off)) > 0) return true;
  }
  const end = at.reduce((a, b) => (Math.abs(b.off) < Math.abs(a.off) ? b : a));
  return at.every(p => p.off > 0 === end.off > 0) && end.on >= -radius && Math.abs(end.off) > radius;
}

/** News that says how everything is now, so a newer one must never be shown before an older one. */
const isState = (feature: FeatureName, news: unknown) => feature === 'stacks' && (news as { t?: string }).t === 'on';

/** How a boss stands and what it does right now. Its later ones don't wait for a hit, or it would stand still until then. So one that waited is left out once a newer one has shown, or the boss would jump back to it for a moment. */
const ofBoss = (news: unknown) => { const t = (news as { t?: string } | null)?.t; return t === 'boss' || t === 'toad'; };

class Touch {
  private readonly flying = new Map<string, Flying>();
  private kept: Kept[] = [];
  private open: Kept | null = null;
  /** When news of how a boss stands last came without waiting, by feature. */
  private readonly newest = new Map<FeatureName, number>();
  constructor(private readonly game: Game) {}

  /** Somebody's shot is on its way, or about to leave. The newest of the same name counts. */
  flies(by: number, shot: string, flying: Flying) { this.flying.set(`${by} ${shot}`, flying); }
  clear() { this.flying.clear(); this.newest.clear(); this.kept = []; this.open = null; fightOf(this.game).awaited_.clear(); }

  /** Takes in news. Returns whether it is kept for later. */
  takes(feature: FeatureName, news: unknown, now: number): boolean {
    const m = (feature === 'combat' && typeof news === 'object' && news !== null ? news : {}) as Partial<{ meets: string; by: number; who: Met; met: string }>;
    if (m.meets !== undefined) {
      const flying = this.flying.get(`${m.by} ${m.meets}`);
      // Nothing of it is drawn, such as somebody's far away: then it shows at once.
      if (flying && now < flying.ends) { this.open = { flying, who: m.who!, since: now, news: [] }; this.kept.push(this.open); this.waits(); }
      return true;
    }
    if (m.met !== undefined) { this.open = null; return true; }
    if (!this.open && ofBoss(news)) { this.newest.set(feature, now); return false; }
    if (!this.open) { const older = isState(feature, news) ? this.kept.findLast(k => k.news.some(n => isState(n.feature, n.news))) : undefined; older?.news.push({ feature, news }); return older !== undefined; }
    this.open.news.push({ feature, news }); return true;
  }
  /** Lets go of every hit whose edge has come there by now. Before anything of this picture is drawn. */
  frame(now: number, shows: (feature: FeatureName, news: unknown) => void) {
    if (!this.kept.length) return;
    const due = this.kept.filter(k => k !== this.open && this.touches(k, now)); if (!due.length) return;
    this.kept = this.kept.filter(k => !due.includes(k)); this.waits();
    const fight = fightOf(this.game); fight.lands = true;
    try { for (const { news, since } of due) for (const n of news) if (!ofBoss(n.news) || since >= (this.newest.get(n.feature) ?? -1)) shows(n.feature, n.news); } finally { fight.lands = false; }
  }
  private waits() { const { awaited_ } = fightOf(this.game); awaited_.clear(); for (const { who } of this.kept) for (const one of 'all' in who ? who.all : [who]) if ('imp' in one) awaited_.add(one.imp); }
  private touches({ flying, who, since }: Kept, now: number): boolean {
    if (now >= flying.ends || now - since > MOST) return true;
    const edge = flying.edge(now);
    return ('all' in who ? who.all : [who]).every(one => { const body = this.bodyOf(one); return !body || edge !== null && hasCome(edge, flying.dir, body, body.radius); });
  }
  /** As it is drawn, and not as wide as it is for weapons. */
  private bodyOf(who: Met): Spot & { radius: number } | null {
    const fight = fightOf(this.game);
    if ('imp' in who) { const imp = fight.imps.get(who.imp); return imp ? { x: imp.x, z: imp.z, radius: (DRAWN[imp.kind] ?? FIGURES[imp.kind].wide) * (kindOf(imp).power?.size ?? 1) } : null; }
    if ('boss' in who) return fight.boss;
    if ('all' in who) return null;
    if ('x' in who) return who;
    const at = who.person === this.game.you ? this.game.position : this.game.people.get(who.person)?.shown; return at ? { x: at.x, z: at.z, radius: PERSON } : null;
  }
}
const all = new WeakMap<Game, Touch>();
export function touchOf(game: Game): Touch { let own = all.get(game); if (!own) all.set(game, own = new Touch(game)); return own; }
