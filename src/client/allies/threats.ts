// What is about to hurt somebody, and where and when, for players that the computer plays (brain.ts). They see only what a person sees on the ground or in how an enemy moves.
// A new attack that shows a mark needs nothing here if it is a boss's `warn` or a camp's mark. A new wind-up of a small enemy needs a line in `strikeOf`, or they only step back from it.
import type { Adventure } from '../../rules/adventure';
import { STEP_MS } from '../../rules/config';
import { BELLSTILT, cloudsIn, hitsAt, reachAt } from '../../rules/features/bellstilt-cloud';
import type { Bellwether } from '../../rules/features/bosses/bellwether';
import { CHASE as RUN, SWINGS } from '../../rules/features/bosses/alike';
import { bossesOf } from '../../rules/features/bosses';
import { ahead, type Mark, type Spot } from '../../rules/features/bosses/marks';
import { impsIn } from '../../rules/features/combat';
import { CRAGS, cragsIn } from '../../rules/features/crag-stones';
import { BOSS_IDS, TOAD_ID } from '../../rules/features/grudges';
import { HONEY, type HoneyNews } from '../../rules/features/honey';
import { BLAST } from '../../rules/features/horn-blast';
import type { Imp, ImpState } from '../../rules/features/imps';
import type { IsleNews } from '../../rules/features/isles/stage';
import { isWinding, kindOf, paceOf } from '../../rules/features/kinds';
import { hornNow } from '../../rules/features/kinds/blarebell';
import { ARMY, CONKER, NUT, nutOf, rollOf } from '../../rules/features/kinds/conkerer';
import { closerOf, flightOf, wayIn } from '../../rules/features/kinds/closers';
import { crouchOf } from '../../rules/features/kinds/fleecer';
import { BARK, rushOf, slamOf as barkSlam } from '../../rules/features/kinds/barkguard';
import { chargeOf, halfOf, PRISM, sizeOf as prismSize } from '../../rules/features/kinds/prismhorn';
import { digNow } from '../../rules/features/kinds/grumpeak';
import { HUFF, landsAt, leapOf, stingOf } from '../../rules/features/kinds/huffball';
import { QUICK } from '../../rules/features/kinds/kind';
import { cutOf, IMPS } from '../../rules/features/kinds/lighter';
import { CHASE, pawOf, warnOf } from '../../rules/features/kinds/thistle-cub';
import { leapOf as whirlsOf, LURK } from '../../rules/features/kinds/thistlurk';
import { SLAM, slamOf } from '../../rules/features/kinds/totter';
import { huntNow } from '../../rules/features/kinds/woolgather';
import { touchOf } from '../../rules/features/kinds/whirl';
import type { NetNews } from '../../rules/features/nets';
import type { TendrilNews } from '../../rules/features/tendrils';
import type { TendNews } from '../../rules/features/tending';
import { GREAT, HUNT, isTucked, TOAD, toadOf, type ToadNews } from '../../rules/features/toad';
import type { ServerMessage } from '../../rules/protocol';

export interface Threat {
  /** The same for as long as it is the same attack, so that each ally sees it coming or misses it once. */
  key: string;
  mark: Mark;
  /** When it began to show, when it hurts, and until when. */
  shows: number; lands: number; until: number;
  /** Whose blow it is, if a shield can stop it. */
  foe: number | null;
  /** About how much it hurts. */
  harm: number; /** One of a boss's swings as it runs after them: walking away doesn't help, so a tank holds the shield up even if that only halves it. */ swing?: boolean;
}
type Strike = Pick<Threat, 'mark' | 'lands' | 'harm'> & { until?: number };

/** These throw things or put them on the ground, and that shows by itself. */
const THROWS: ReadonlySet<string> = new Set(['netter', 'hive', 'bellstilt', 'mender', 'drizzlepot']);
/** In the middle of a blow, which `isWinding` doesn't say. */
const STRIKES: ReadonlySet<ImpState> = new Set(['pounce', 'slash', 'spring', 'snap', 'slap', 'rush']);

/** Where the attack of a small enemy will land, or null while it does nothing. */
export function strikeOf(imp: Imp, now: number): Strike | null {
  const { state, dir, memory, form } = imp, winds = isWinding(state);
  if (!winds && !STRIKES.has(state)) return null;
  const kind = kindOf(imp), size = kind.power?.size ?? 1, reach = kind.power?.reach ?? 1, harm = kind.damage, pace = paceOf(imp), after = (ms: number) => imp.since + ms / pace, at = { x: imp.x, z: imp.z };
  const lane = (long: number, wide: number, lands: number, much = harm): Strike => ({ mark: { shape: 'lane', ...at, way: dir, long, wide }, lands, harm: much });
  const wedge = (radius: number, arc: number, lands: number, much = harm): Strike => ({ mark: { shape: 'wedge', ...at, way: dir, radius, arc }, lands, harm: much });
  const spot = (where: Spot, radius: number, lands: number, much = harm): Strike => ({ mark: { shape: 'spot', x: where.x, z: where.z, radius }, lands, harm: much });
  const closer = memory.closing ? closerOf(imp.kind) : null;
  if (closer) {
    const long = wayIn(form), flies = flightOf(closer, form), lands = state === 'crouch' ? after(closer.wind) + flies : imp.since + flies;
    return imp.kind === 'imp' || imp.kind === 'totter' ? spot(ahead(at, dir, state === 'crouch' ? long : long * Math.max(0, imp.since + flies - now) / flies), closer.wide * size * reach, lands) : lane(long + 0.5, closer.wide * size, state === 'crouch' ? after(closer.wind) : now);
  }
  switch (imp.kind) {
    case 'imp': {
      const { far, arc } = cutOf(size * reach);
      if (state === 'slash') return wedge(far, arc, imp.since + IMPS.lands);
      const long = state === 'wind' ? IMPS.wind * (imp.mad ? QUICK : 1) : IMPS.again, lands = after(long) + IMPS.lands;
      // It runs at people until shortly before.
      return wedge(far + Math.min(1.2, Math.max(0, lands - now - IMPS.lock) / 1000 * IMPS.runs), arc, lands);
    }
    case 'cub': { const { far, arc } = pawOf(size * reach, form); return state === 'peek' ? wedge(far, arc, after(warnOf(form)) + CHASE.lands) : state === 'slash' ? wedge(far, arc, imp.since + CHASE.lands) : null; }
    // Whoever hits it as it comes throws it back, so only its own way is dangerous.
    case 'whirl': return lane((state === 'rush' ? 2 : 3.2) * touchOf(form) / touchOf(0), 0.85 * size * touchOf(form) / touchOf(0), state === 'wind' ? after(kind.wind) + 250 : now + 150);
    case 'thistlurk': return lane(whirlsOf(imp, reach) + 0.4, LURK.wide * size, state === 'peek' ? after(LURK.wind) : now, LURK.damage);
    case 'totter': {
      const s = slamOf(form, true, size * reach, { slams: memory.slams ?? 0, rank: imp.rank }), falls = s.fall + SLAM.mercy, lands = state === 'wind' ? Math.max(now + falls, after(s.wind) + falls) : state === 'bounce' ? Math.max(now + falls, after(s.bounce) + falls) : imp.since + falls;
      return s.sweeps ? spot(at, s.long, lands, s.damage) : lane(s.long, s.wide, lands, s.damage);
    }
    case 'fleecer': {
      const { leap, bite } = huntNow();
      if (state === 'snarl' || state === 'snap') { const nth = Math.min(bite.warns.length - 1, memory.bites ?? 0), last = nth === bite.warns.length - 1; return wedge(bite.reach * reach * (last ? 1.35 : 1) + 0.3, 0.85, state === 'snarl' ? after(bite.warns[nth]!) : imp.since + 60, last ? bite.hard : bite.damage); }
      const long = memory.goes || leap.most;
      return lane(long + 0.4, 0.8 * size, state === 'wind' || state === 'crouch' ? after(crouchOf(state, huntNow())) : now, leap.damage);
    }
    case 'oompaw': {
      const H = hornNow();
      return state === 'brace' ? spot(at, H.toot.reach * reach, after(H.toot.breath), H.gust ?? 5) : state === 'wind' ? lane(BLAST.reach * (H.further ?? 1), BLAST.hits, after(H.blast.warns), H.hits?.damage ?? BLAST.damage) : null;
    }
    case 'moletain': {
      const D = digNow(), charge = D.charge;
      if (charge && state === 'crouch') return lane(charge.long * reach, charge.wide * reach, after(charge.warns), charge.damage);
      if (charge && state === 'spring') return lane(3.5, charge.wide * reach, now, charge.damage);
      // Its hands, and then the row of stones behind them.
      return { ...lane(D.slam.reach * reach + 0.2, D.lane ?? D.slam.reach * 0.7, state === 'emerge' ? after(D.emerges) + D.raises : state === 'wind' ? after(D.raises) + D.slam.after : imp.since + D.slam.after, D.slam.damage), ...(winds && { mark: { shape: 'lane', ...at, way: imp.facing, long: D.slam.reach * reach + 0.2, wide: D.lane ?? D.slam.reach * 0.7 } }) };
    }
    case 'conkerer': {
      const roll = rollOf(size, reach), nut = nutOf(size, reach);
      if (form === ARMY) return state === 'wind' || state === 'pounce' ? lane(state === 'wind' ? nut.long : 2.5, nut.wide, state === 'wind' ? after(NUT.wind) : now, NUT.damage) : null;
      return state === 'crouch' || state === 'spring' ? lane(state === 'crouch' ? roll.long : 3, roll.wide, state === 'crouch' ? after(CONKER.roll.wind) : now, CONKER.roll.damage) : null;
    }
    case 'huffball': {
      const { sting, leap } = HUFF, land = landsAt(size, reach);
      if (state === 'crouch' || state === 'spring') return spot(ahead(at, dir, leapOf(form) * (state === 'spring' ? Math.max(0, 1 - (now - imp.since) / leap.flight) : 1)), land, state === 'crouch' ? after(leap.wind) + leap.flight : imp.since + leap.flight, leap.damage);
      if (state !== 'wind' && state !== 'peek' && state !== 'slash') return null;
      const { long, wide } = stingOf(size, reach);
      return lane(long, wide, state === 'slash' ? now : after(state === 'wind' ? sting.wind : sting.next), sting.damage);
    }
    case 'prismhorn': {
      if (halfOf(form) || (state !== 'wind' && state !== 'pounce')) return null;
      const c = chargeOf(size, reach, form), harm = PRISM.damage * PRISM.strength[prismSize(form)]!;
      return state === 'wind' ? lane(c.long, c.wide, after(imp.mad ? PRISM.again : PRISM.wind), harm) : lane(3, c.wide, now, harm);
    }
    case 'barkguard': {
      const fan = barkSlam(reach), run = rushOf(size, reach);
      return state === 'wind' || state === 'slash' ? wedge(fan.far, fan.arc, state === 'wind' ? after(BARK.slam.wind) + BARK.slam.down / 2 : now, BARK.slam.damage) : lane(state === 'spring' ? 3 : run.long, run.wide, state === 'crouch' ? after(BARK.rush.wind) : now, BARK.rush.damage);
    }
    // Something new: away from in front of it.
    default: return THROWS.has(imp.kind) ? null : wedge(2 * size * reach, 1, winds ? after(kind.wind) : now);
  }
}

/** Collects all that is about to hurt in one world. */
export class Threats {
  /** What showed once and was then gone from the rules: what flies, burns or was announced. */
  private heard: Threat[] = [];
  private serial = 0;
  /** Whom a tendril holds, and which enemy it is. */
  readonly tied = new Map<number, number>();
  constructor(private readonly adventure: Adventure) {}

  private add(mark: Mark, lands: number, until: number, harm: number, foe: number | null = null) { const { now } = this.adventure; this.heard.push({ key: `h${++this.serial}`, mark, shows: now, lands: now + lands, until: now + until, foe, harm }); }
  /** Everything the world tells people. */
  hear(message: ServerMessage) {
    if (message.t !== 'news') return;
    const spot = (x: number, z: number, radius: number): Mark => ({ shape: 'spot', x, z, radius });
    switch (message.feature) {
      case 'isles': { const m = message.news as unknown as IsleNews; if (m.t === 'mark') this.add(m.mark, m.ms, m.ms + 150, 20); else if (m.t === 'begin') this.heard = []; break; }
      case 'toad': {
        const m = message.news as unknown as ToadNews;
        if (m.t === 'ball') this.add(spot(m.to[0], m.to[1], TOAD.fire.blast), Math.hypot(m.to[0] - m.x, m.to[1] - m.z) / TOAD.fire.speed * 1000, 900, TOAD.fire.damage);
        else if (m.t === 'burst') this.add(spot(m.x, m.z, TOAD.burn.radius), 0, TOAD.burn.lasts * 1000, TOAD.burn.damage);
        else if (m.t === 'calm') this.heard = this.heard.filter(h => h.lands <= this.adventure.now);
        else if (m.t === 'drop') this.add(spot(m.x, m.z, m.r ?? TOAD.rain.radius), TOAD.rain.falls * 1000, (TOAD.rain.falls + (m.burns ?? TOAD.rain.burns)) * 1000, TOAD.rain.damage * (m.r ? 2 : 1));
        break;
      }
      case 'honey': { const m = message.news as unknown as HoneyNews; if (m.t === 'fling') this.add(spot(m.to[0], m.to[1], HONEY.splash * m.size), HONEY.flies, HONEY.flies + 100, HONEY.damage); break; }
      case 'nets': { const m = message.news as unknown as NetNews; if (m.t === 'cast') this.add(spot(m.to[0], m.to[1], m.wide), m.flies, m.flies + 100, m.rock ? 6 : 15); break; }
      case 'tendrils': {
        const m = message.news as unknown as TendrilNews;
        if (m.t === 'cling') this.tied.set(m.who, m.by); else if (m.t === 'loose' && this.tied.get(m.who) === m.by) this.tied.delete(m.who);
        break;
      }
      case 'tending': {
        const m = message.news as unknown as TendNews;
        // Water for its friends hurts nobody.
        if (m.t === 'aim' && m.harms) this.add(spot(m.x, m.z, m.wide), m.ms, m.ms + 100, 8);
        if (m.t === 'rage') this.add(m.shape === 'lane' ? { shape: 'lane', x: m.x, z: m.z, way: m.way, long: m.long, wide: m.wide } : spot(m.x, m.z, m.wide), m.ms, m.ms + (m.shape === 'lane' ? m.flows : 100), m.harm);
        break;
      }
    }
  }

  /** All of it at this moment. */
  now(): Threat[] {
    const { adventure } = this, { now } = adventure;
    this.heard = this.heard.filter(h => h.until > now);
    const all = [...this.heard];
    for (const imp of impsIn(adventure).values()) {
      if (imp.state === 'dead' || imp.rests) continue;
      const strike = strikeOf(imp, now);
      if (strike) all.push({ key: `i${imp.id}:${isWinding(imp.state) ? imp.since : `${imp.state}${imp.since}`}`, shows: imp.since, until: Math.max(now, strike.lands) + 120, foe: imp.id, ...strike });
    }
    for (const s of cragsIn(adventure).stones) if (!s.up) all.push({ key: `s${s.id}`, mark: { shape: 'spot', x: s.x, z: s.z, radius: CRAGS.stone.radius + 0.25 }, shows: s.rises - 400, lands: s.rises, until: s.rises + 100, foe: null, harm: 20 });
    const { all: clouds, petals } = cloudsIn(adventure);
    for (const c of clouds) all.push({ key: `c${c.id}`, mark: { shape: 'spot', x: c.x, z: c.z, radius: reachAt(Math.max(400, now + 500 - c.opens)) * c.size }, shows: c.opens - BELLSTILT.cloud.warns, lands: c.opens, until: c.ends, foe: null, harm: BELLSTILT.cloud.damage * 1.5 });
    for (const p of petals) all.push({ key: `p${p.id}`, mark: { shape: 'lane', x: p.x, z: p.z, way: p.dir, long: Math.min(3.4 * (p.strong?.speed ?? BELLSTILT.petal.speed) / BELLSTILT.petal.speed, p.left), wide: hitsAt(p) }, shows: now - 1000, lands: now + 200, until: now + 700, foe: null, harm: 15 });
    for (const boss of bossesOf(adventure)) {
      const id = BOSS_IDS[boss.kind];
      boss.dangers.forEach(({ mark, since, left, swing }, i) => all.push({ key: since === 99 ? `w${id}:${i}` : `b${id}:${mark.shape}:${Math.round((now - since * 1000) / 100)}`, mark, shows: now - since * 1000, lands: now + left * 1000, until: now + left * 1000 + 100, foe: id, harm: swing ? SWINGS[boss.kind].hurts : 25, ...(swing && { swing }) }));
    }
    this.toad(all, now);
    return all;
  }

  /** Rings that run outward and can only be dashed through, as the Tollstorm's. */
  get rings(): readonly { x: number; z: number; radius: number }[] { return bossesOf(this.adventure).flatMap(b => (b.kind === 'bellwether' ? (b as Bellwether).waves : [])); }

  private toad(all: Threat[], now: number) {
    const b = toadOf(this.adventure);
    if (!b || b.act === 'beaten' || b.act === 'rise' || isTucked(b.act)) return;
    const age = b.age * STEP_MS, began = now - age, add = (mark: Mark, name: string, lands: number, harm: number, foe: number | null = TOAD_ID, swing = false) => { if (began + lands * 1000 > now - 60) all.push({ key: `t${name}:${began}`, mark, shows: began, lands: began + lands * 1000, until: began + lands * 1000 + 120, foe, harm, ...(swing && { swing }) }); };
    const spot = ({ x, z }: Spot, radius: number): Mark => ({ shape: 'spot', x, z, radius }), front: Mark = { shape: 'wedge', x: b.x, z: b.z, way: b.facing, radius: TOAD.slash.radius, arc: TOAD.slash.arc };
    if (b.act === 'smash') { add(spot(b.aim, TOAD.smash.radius), 'smash', TOAD.smash.lands, TOAD.smash.damage); add(spot(b.aim, TOAD.shock.reach), 'shock', TOAD.smash.lands + 0.35, TOAD.shock.damage, null); }
    if (b.act === 'swing') add({ ...front, radius: SWINGS.wartlock.reach, arc: RUN.arc }, 'swing', RUN.lands * SWINGS.wartlock.slower, SWINGS.wartlock.hurts, TOAD_ID, true);
    if (b.act === 'slash') add(front, 'slash', TOAD.slash.lands, TOAD.slash.damage);
    if (b.act === 'double') TOAD.double.lands.forEach((lands, i) => add(front, `double${i}`, lands, TOAD.double.damage));
    if (b.act === 'fire') for (const { to } of b.balls.filter(f => f.stopped)) add(spot(to, TOAD.fire.blast), `ball${Math.round(to.x * 9)}`, TOAD.fire.lands + 0.3, TOAD.fire.damage, null);
    if (b.act === 'fire' && b.stopped) add(spot(b.aim, TOAD.fire.blast), 'fire', TOAD.fire.lands + 0.3, TOAD.fire.damage, null);
    if (b.act === 'great' && b.fire > 40) add(spot(b, GREAT.radius), 'great', GREAT.lands, GREAT.damage, null);
    if (b.act === 'hunt') add({ shape: 'lane', x: b.x, z: b.z, way: b.facing, long: HUNT.long, wide: HUNT.wide }, 'hunt', HUNT.aims + 0.1, HUNT.damage);
  }
}
