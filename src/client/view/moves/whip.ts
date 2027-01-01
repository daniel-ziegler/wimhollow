// Swings that go through the body like a throw: the hips begin, the chest follows, then the arm, and the blade comes last and fastest. What it is made of are the cuts in features/combat.ts, and the blade is where they say while it strikes, so that hits land as before.
// Between two strikes nothing stops or turns on the spot: each part leaves as fast as it came, and the blade goes around in a loop to where the next strike begins.
import type { WeaponName } from '../../../rules/features/combat';
import { mix, clamp } from '../../../rules/numbers';
import { loft, type Points } from './loft';
import { near, PARTS, TURNS, type Body, type PartOf } from './body';

/** Everyone in the game swings this way since 28 December 2026. on: off only to compare it with the swings from before. much: how far apart the parts of the body are in time, how far the arm drags the blade, and how high the loops go. 1 is the usual, 0 has none of it. */
export const WHIP = { on: true, much: 1, /** How long the weapon hangs back behind the body and the arm, as a share of the usual. */ lag: 1 };
/** Who has it so far. The others follow one by one. */
export const WHIPPED: ReadonlySet<WeaponName> = new Set(['moonsliver', 'frostfang', 'nightglass_halberd', 'harvest_sickle', 'thorn_sword', 'greatsword', 'cloud_staff', 'acorn_maul', 'bellringer', 'acorn_shield', 'silver_shield', 'nightglass_shield']);

/** When a strike sets off, how long it is on its way, how long it stays where it ended, and when it comes to rest, in milliseconds. */
interface Strike { from: number; for: number; stays?: number; rest: number; tracks?: Tracks; /** It is drawn back slower and slower until its weight hangs still, and comes down from there. With `tracks` it always does. */ hangs?: boolean; /** Where a blade that comes down from above is on its way back, when, and which way and how fast it goes there (for each millisecond). */ via?: { at: number; points: Points; goes: { yaw: number; elev: number } } }
/** Where parts of the body are at which moments, for a strike in which each of them has a time of its own: [ms, where] one after another. Between two of them it goes in one curve. */
export type Tracks = Partial<Record<PartOf, readonly (readonly [ms: number, at: number])[]>>;
/** A blade that ends behind them on one side goes on over the head to the other side, right into the next round. It is one curve as long as there is time, up to where that strike sets off, and nothing on it turns back or stops. from: when it sets off, in milliseconds. next, begins: that strike and when it can come. over: how much higher or further parts of the body go in the middle of the way. */
export interface Carry { from: number; next: Strike; at: (ms: number) => Body; sweeps: boolean; begins: number; over: Partial<Body> }
export interface Whipped {
  cut: Strike; /** The body and the blade of the cut at a moment of it. */ at: (ms: number) => Body;
  /** Where it goes if nothing follows. */ rests: Body;
  /** The strike that usually comes next, and when. */ next: { cut: Strike; at: (ms: number) => Body; sweeps: boolean; begins: number; /** It comes down from above, and the blade gets there in one curve. */ lofts?: boolean; /** It comes back the other way, so the blade has to turn around in between. */ turns: boolean } | null;
  /** Where it goes on to after it ended, over the head, whether something follows or not. */ carries?: Carry;
  /** It goes from one side to the other, and not straight ahead or down from above. */ sweeps: boolean;
  /** The blade keeps to its own way until it lands, for one that comes over the head. */ own: boolean;
  /** One of those that the blade gets to in one curve, from wherever it was (loft.ts). */ lofts?: boolean;
  /** They come out of a `carries`, which is drawing them back already, so this only goes on with it. */ carried?: boolean;
}

/** How much earlier than the blade each part sets off, in milliseconds for a quick sword. Slow weapons take more. */
const LEADS: Partial<Record<PartOf, number>> = { lz: 40, rz: 40, lturn: 40, rturn: 40, x: 38, z: 38, drop: 36, side: 34, lean: 30, bend: 26, twist: 30, give: 20, headYaw: 10, headLean: 6, headSide: 6, freeYaw: 8, freeElev: 4, freeFar: 4 };
const BLADE: ReadonlySet<PartOf> = new Set(['yaw', 'elev', 'roll', 'far', 'armYaw', 'armElev', 'glow', 'hop']);
/** lift: how much higher the blade is where a cut begins than in its middle, in radians, and leaves: the same where it ends. So it goes out low and comes back from above, in a loop. wide: how much further to the side that loop goes on while it already comes down. drag: how long the blade is behind the hand, in milliseconds, and most: how far at the most, in radians. out: how much further the arm reaches in the middle of a cut. */
const LOOP = { lift: 0.55, leaves: 0.12, wide: 0.4, drag: 24, most: 1.15, out: 0.14 };

const curve = (a: number, b: number, sets: number, ends: number, t: number) => { const u = t * t, w = u * t; return (2 * w - 3 * u + 1) * a + (w - 2 * u + t) * sets + (3 * u - 2 * w) * b + (w - u) * ends; };
/** Comes to rest at `to`, from `a` and as fast as it was. */
const settles = (a: number, speed: number, to: number, soon: number, ms: number) => to + (a - to + (speed + (a - to) * soon) * ms) * Math.exp(-soon * ms);

/** What a cut leaves out: weight that goes from foot to foot, a free arm that keeps the balance, and a body that gives a little. */
function lively(b: Body, much: number): Body {
  return { ...b, side: b.side - b.twist * 0.08 * much, x: b.x + Math.sin(b.twist) * 1.6 * much, z: b.z + b.lean * 5 * much, give: Math.max(-0.08, Math.min(0.08, (b.drop * 0.012 - b.lean * 0.12) * much)),
    headYaw: 0, headLean: 0, headSide: b.twist * 0.05 * much, freeYaw: 1.05 + b.twist * 0.95, freeElev: -0.62 + Math.abs(b.twist) * 0.28, freeFar: 1.03, free: 1, lturn: b.twist * 0.3, rturn: b.twist * 0.3 };
}

/** The strike itself for one part: when it sets off and ends, where, and how fast. */
interface Leg { begins: number; ends: number; at: (ms: number) => number; a: number; b: number; sets: number; leaves: number }
function legOf(p: PartOf, cut: Strike, at: (ms: number) => Body, sweeps: boolean): Leg {
  const track = cut.tracks?.[p];
  if (track) {
    // With more lag everything but the weapon goes earlier.
    const keys = track.map(([ms, v], i) => [Math.max(20 + i, ms - (WHIP.lag - 1) * LAGS), v] as const), way = through(keys), begins = keys[0]![0], ends = keys.at(-1)![0];
    return { begins, ends, at: way, a: keys[0]![1], b: keys.at(-1)![1], sets: 0, leaves: 0 };
  }
  const { much } = WHIP, end = cut.from + cut.for, long = Math.min(2.2, Math.max(0.8, cut.for / 74)), lift = sweeps ? much : 0;
  const q = (ms: number) => clamp((ms - cut.from) / cut.for), bowl = (ms: number) => { const side = 2 * q(ms) - 1; return lift * (side < 0 ? LOOP.lift : LOOP.leaves) * side ** 2; };
  let begins = cut.from, ends = end, way: (ms: number) => number;
  if (BLADE.has(p)) {
    const later = (ms: number, of: 'armYaw' | 'armElev') => { const now = at(ms)[of]; if (!sweeps) return now; const early = at(Math.min(end - 0.01, ms + LOOP.drag * long * much * WHIP.lag))[of]; return now + ahead(early - now); };
    way = p === 'elev' ? ms => at(ms).elev + bowl(ms) : p === 'armYaw' ? ms => later(ms, 'armYaw') : p === 'armElev' ? ms => later(ms, 'armElev') + bowl(ms) * 0.6
      : p === 'far' && sweeps ? ms => at(ms).far + LOOP.out * much * (Math.sin(Math.PI * q(ms)) ** 2) : ms => at(ms)[p];
  } else {
    const lead = (LEADS[p] ?? 0) * long * much; begins = Math.max(Math.min(4, cut.from), cut.from - lead); ends = Math.max(begins + cut.for * 0.6, end - lead * 0.8);
    const a = lively(at(cut.from), much)[p], b = lively(at(end - 0.01), much)[p], all = b - a;
    way = ms => curve(a, b, all * 0.4, all * 0.35, clamp((ms - begins) / (ends - begins)));
  }
  const last = ends - 0.01, dt = Math.min(2, (ends - begins) / 8);
  return { begins, ends, at: way, a: way(begins), b: way(last), sets: (way(begins + dt) - way(begins)) / dt, leaves: (way(last) - way(last - dt)) / dt };
}

/** How long that is, in milliseconds. */
const LIES = 130;
/** So far an arm is ahead of its blade, which it never leaves behind for more than a wrist can bend. */
export const ahead = (far: number) => LOOP.most * Math.tanh(far / LOOP.most);
/** So much earlier, in milliseconds. */
const LAGS = 45;
/** One curve through all of them, which never goes past one where it turns back. sets: how fast it sets off, for each millisecond. */
export function through(keys: readonly (readonly [number, number])[], sets = 0): (ms: number) => number {
  const speed = keys.map(([ms, v], k) => { const had = keys[k - 1], next = keys[k + 1]; if (!had) return sets; if (!next) return 0; const a = (v - had[1]) / (ms - had[0]), b = (next[1] - v) / (next[0] - ms); return a * b <= 0 ? 0 : 2 * a * b / (a + b); });
  return ms => { let k = 0; while (k < keys.length - 2 && ms > keys[k + 1]![0]) k++; const [from, a] = keys[k]!, [to, b] = keys[k + 1]!, long = to - from; return curve(a, b, speed[k]! * long, speed[k + 1]! * long, clamp((ms - from) / long)); };
}

const held = (v: number, ms: number, cap: number) => Math.max(-cap, Math.min(cap, v * ms));
/** In so many milliseconds the body can draw back as far as the whole strike goes. */
const SETTLED = 170;
/** How far a part may be carried by its speed on its way, so that it doesn't look like another swing. */
const mostOf = (p: PartOf, way: number) => Math.max(Math.abs(way) * 1.5, p === 'yaw' ? 3 : p === 'elev' ? 1.8 : p === 'armYaw' ? 1.2 : p === 'drop' || p === 'lz' || p === 'rz' ? 3 : 0.8);
/** How fast it is as a strike sets off, for the whole way there. The longer that takes, the more it gathers first. */
const arrives = (leg: Leg, ms: number, cap: number) => held(leg.sets, ms, cap) * Math.min(1, 160 / ms);

/** The same poses, with the last two kept: every part of a body asks for the same moment, one after the other. Nobody may change what it gives. */
function asked(at: (ms: number) => Body): (ms: number) => Body {
  let ms1 = NaN, ms2 = NaN, one: Body | null = null, two: Body | null = null;
  return ms => {
    if (ms === ms1) return one!;
    if (ms === ms2) return two!;
    ms2 = ms1; two = one; ms1 = ms; return one = at(ms);
  };
}
/** The whole swing, from where someone was and as fast as each part went (for each millisecond). */
export function whipped({ cut, at: poseAt, rests, next: after1, sweeps, own, lofts, carries, carried }: Whipped, was: Body, sped: Body | null): (ms: number) => Body {
  const at = asked(poseAt), next = after1 && { ...after1, at: asked(after1.at) };
  // Where the blade turns around to come back it is still going up, so that it goes through a loop and doesn't come back the way it went.
  const { much } = WHIP, began = near(was.free ? was : { ...was, freeFar: 1.03, free: 0 }, lively(at(cut.from), much)), calm = lively(rests, much);
  const parts = {} as Record<PartOf, (ms: number) => number>;
  const stands = !carried && !own ? 1 - clamp(Math.abs(sped?.yaw ?? 0) / 0.002) : 0, around = stands * clamp((Math.abs(at(cut.from).yaw - began.yaw) - 2.2) * 2);
  for (const p of PARTS) {
    const leg = legOf(p, cut, at, sweeps), turn = Math.PI * 2, from = cut.tracks && p === 'armYaw' ? began[p] - Math.round((began[p] - leg.a) / turn) * turn : began[p], most = mostOf(p, leg.a - from), fast = sped?.[p] ?? 0;
    // What comes down from above is stopped by the ground.
    if (lofts && own && (p === 'yaw' || p === 'elev')) leg.leaves *= 0.12;
    // From standing the blade first goes up and then back, or it would come out the way it went in.
    const rises = sweeps && !carried && p === 'elev' ? 1.3 * much * (1 - clamp(Math.abs(sped?.yaw ?? 0) / 0.002)) : 0;
    // If it goes back to the other side, its way leads past their back. It goes high over the shoulder there, or it would go through the chest.
    const over = (p === 'elev' ? 1.05 : p === 'armElev' ? 0.5 : 0) * around, goes = (ms: number) => { const t = clamp(ms / leg.begins); return over * 16 * t * t * (1 - t) ** 2; };
    // With hardly any time to draw back, the body only goes part of the way, and the strike takes up the rest. All of it in one or two pictures looked like a jolt.
    const wants = leg.a - from, most1 = Math.abs(leg.b - leg.a) * leg.begins / SETTLED, short = BLADE.has(p) || leg.begins > 90 ? 0 : Math.sign(wants) * Math.max(0, Math.abs(wants) - most1);
    if (short) { const { at: whole, begins, ends } = leg, less = (ms: number) => { const t = clamp((ms - begins) / (ends - begins)); return short * (1 - t * t * (3 - 2 * t)); }; leg.at = ms => whole(ms) - less(ms); leg.a -= short; }
    const came = held(fast, leg.begins, most) + rises, sets = arrives(leg, leg.begins, most);
    // A long way back goes quickly at first, and slows down as it gathers.
    const slows = carried ? 1 : 1 + 0.7 * clamp((leg.begins - 90) / 150), stays = (cut.stays ?? 0) * (next?.turns ? 0.1 : 0.6), rise = stays / 4.5;
    // It drifts on a little where it landed, and goes on from there.
    const drift = (ms: number) => leg.b + leg.leaves * Math.min(rise, 14) * (1 - Math.exp(-ms / Math.max(1, Math.min(rise, 14)))), goesOn = leg.ends + stays, lands = stays ? drift(stays) : leg.b, leaves = stays ? leg.leaves * Math.exp(-stays / Math.max(1, Math.min(rise, 14))) : leg.leaves;
    let after: (ms: number) => number;
    if (next) {
      // One curve all the way to where the next strike sets off, however much of it belongs to the next swing: that takes it up in the middle, as fast as it is there.
      const then = legOf(p, next.cut, next.at, next.sweeps), ends = next.begins - goesOn, long = Math.max(40, ends + then.begins), way = then.a - lands;
      // A heavy blade that has slowed down still swings on, or it would turn on the spot.
      const gone = held(leaves, long, mostOf(p, way)), out = p === 'yaw' && next.turns ? Math.sign(leg.leaves) * Math.max(Math.abs(gone), 1.5 * much) : gone, in_ = arrives(then, long, mostOf(p, way)), loop = p === 'yaw' && next.turns ? Math.sign(leg.leaves) * LOOP.wide * much / 0.03456 : 0, on = (ms: number) => { const t = Math.min(1, ms / long); return curve(lands, then.a, out, in_, t) + loop * t ** 3 * (1 - t) ** 2; }, stop = Math.max(20, ends), going = (on(stop) - on(stop - 1));
      after = ms => { const t = ms - goesOn; return t < stop ? on(t) : settles(on(stop), going, on(stop), 0.02, t - stop); };
    } else {
      const soon = Math.min(0.03, 5 / Math.max(60, cut.rest - goesOn)), to = calm[p];
      const calms = (ms: number) => settles(lands, leaves, to, soon, ms - goesOn);
      if (carries) {
        const { from: sets, begins, over } = carries, then = legOf(p, carries.next, carries.at, carries.sweeps), long = begins + then.begins - sets, x = calms(sets), speed = x - calms(sets - 1), high = over[p] ?? 0;
        // Around the back it goes on the way it came.
        const to = p === 'yaw' ? then.a + Math.ceil((x - then.a) / turn) * turn : then.a, sped = held(speed, long, mostOf(p, to - x)), goes = arrives(then, long, mostOf(p, to - x));
        after = ms => { if (ms < sets) return calms(ms); const t = clamp((ms - sets) / long); return curve(x, to, sped, goes, t) + high * 16 * t * t * (1 - t) ** 2; };
      } else after = calms;
    }
    parts[p] = own && !lofts && BLADE.has(p) ? ms => at(ms)[p] + (sped?.[p] ?? 0) * ms * Math.exp(-ms / 45) * (1 - clamp(ms / cut.from)) : ms => (ms < leg.begins ? curve(from, leg.a, came / slows, sets, 1 - (1 - ms / leg.begins) ** slows) + goes(ms) : ms < leg.ends ? leg.at(ms) : ms < goesOn ? drift(ms - leg.ends) : after(ms));
  }
  // How fast the blade goes is taken over a few milliseconds.
  const spot = (at: (ms: number) => Points, ms: number, to: number): Points => { const a = at(ms), b = at(ms + to); return { yaw: a.yaw + (b.yaw - a.yaw) / Math.abs(to), elev: a.elev + (b.elev - a.elev) / Math.abs(to), roll: a.roll }; };
  const pointsOf = (c: Strike, of: (ms: number) => Body, across: boolean) => { const [yaw, elev, roll] = (['yaw', 'elev', 'roll'] as const).map(p => legOf(p, c, of, across)); return (ms: number): Points => ({ yaw: yaw!.at(ms), elev: elev!.at(ms), roll: roll!.at(ms) }); }, mineAt = pointsOf(cut, at, sweeps);
  // To where it hangs it goes further and further back, and comes forward only from there.
  const deep = (c: Strike, of: (ms: number) => Points): [Points, Points] => { const at = of(c.from), on = spot(of, c.from, 6); return [at, c.tracks || c.hangs ? { yaw: 2 * at.yaw - on.yaw, elev: 2 * at.elev - on.elev, roll: at.roll } : on]; };
  const comes = lofts ? loft(began, { yaw: began.yaw - (sped?.yaw ?? 0), elev: began.elev - (sped?.elev ?? 0), roll: began.roll }, ...deep(cut, mineAt), cut.from, !!(cut.tracks || cut.hangs)) : null;
  // On the way back over a place of its own it is two curves that go over into each other.
  const past = ({ points, goes }: NonNullable<Strike['via']>, ms: number): Points => ({ yaw: points.yaw + goes.yaw * ms, elev: points.elev + goes.elev * ms, roll: points.roll });
  const viaTo = (v: NonNullable<Strike['via']>, c: Strike, of: (ms: number) => Points) => loft(v.points, past(v, -1), ...deep(c, of), c.from - v.at, true);
  const up = lofts && cut.via && cut.via.at > 0 ? { to: loft(began, { yaw: began.yaw - (sped?.yaw ?? 0), elev: began.elev - (sped?.elev ?? 0), roll: began.roll }, cut.via.points, past(cut.via, 1), cut.via.at), on: viaTo(cut.via, cut, mineAt), at: cut.via.at } : null;
  // What came down on the ground lies there with all its weight before it goes up again.
  const struck = cut.from + cut.for - 0.01, end = struck + (own && lofts ? LIES : 0), then = next?.lofts ? next : null, long = then ? then.begins - end : 0, thenAt = then && pointsOf(then.cut, then.at, then.sweeps), { via } = then?.cut ?? {}, lies = mineAt(struck), left = end > struck ? lies : spot(mineAt, struck, -4), goes = then && thenAt && (via ? loft(lies, left, via.points, past(via, 1), long + via.at) : loft(lies, left, ...deep(then.cut, thenAt), long + then.cut.from, !!(then.cut.tracks || then.cut.hangs))), on = then && thenAt && via && viaTo(via, then.cut, thenAt), turns = via ? long + via.at : Infinity;
  const blade = (ms: number): Points | null => (up && ms < cut.from ? (ms < up.at ? up.to(ms) : up.on(ms - up.at)) : comes && ms < cut.from ? comes(ms) : on && ms - end > turns ? on(Math.min(ms - end - turns, -via!.at)) : goes && ms > end ? goes(ms - end < long ? ms - end : long + 60 * (1 - Math.exp((end + long - ms) / 60))) : goes && ms > struck ? lies : null);
  return ms => { const out = {} as Body; for (const p of PARTS) out[p] = parts[p](ms); const mine = blade(ms); if (mine) { out.yaw = mine.yaw; out.elev = mine.elev; out.roll = mine.roll; } out.glow = at(ms).glow; out.free = mix(began.free, 1, clamp(ms / 70)); return out; };
}

const GRID = 4;
/** The same swing without corners: each moment is taken together with those shortly before and after it. wide: how far that reaches, in milliseconds. While it strikes that is little, so that the blow keeps its snap, and as it begins there is none, so that it goes on from the last swing. */
export function evened(at: (ms: number) => Body, { from, for: long }: { from: number; for: number }, wide: number): (ms: number) => Body {
  const known: Body[] = [], end = from + long, quick = Math.min(wide, 8);
  const spot = (k: number) => { while (known.length <= k) { const last = known.at(-1), now = at(known.length * GRID); known.push(last ? turnedLike(now, last) : now); } return known[k]!; };
  return moment => {
    // The picture of a swing's first moment can come a little before it.
    const ms = Math.max(0, moment), away = ms < from ? from - ms : ms > end ? ms - end : 0, reach = Math.min(quick + away * 0.4, wide, Math.max(4, ms / 3)), raw = at(ms), mine = turnedLike(raw, spot(Math.round(ms / GRID))), much = clamp(ms / 20);
    if (much <= 0) return raw;
    const out = {} as Body, first = Math.max(0, Math.ceil((ms - reach * 3) / GRID)), last = Math.floor((ms + reach * 3) / GRID), weights: number[] = []; let all = 0;
    for (let k = first; k <= last; k++) { const w = Math.exp(-0.5 * ((k * GRID - ms) / reach) ** 2); weights.push(w); all += w; }
    spot(last);
    for (const p of PARTS) { let sum = 0; for (let k = first; k <= last; k++) sum += known[k]![p] * weights[k - first]!; out[p] = mix(mine[p], sum / all, much); }
    out.glow = mine.glow; out.free = mine.free;
    return turnedLike(out, raw);
  };
}
const TURN = 2 * Math.PI, turnTo = (v: number, to: number) => v + Math.round((to - v) / TURN) * TURN;
/** The same body and blade, said so that its numbers are next to another one's: without whole turns, and a blade that points behind over the head is one that points behind. */
function turnedLike(b: Body, to: Body): Body {
  const out = { ...b }; for (const p of TURNS) out[p] = turnTo(out[p], to[p]);
  const over = (yaw: 'yaw' | 'armYaw', elev: 'elev' | 'armElev') => {
    const y = turnTo(b[yaw] + Math.PI, to[yaw]), e = turnTo(Math.PI - b[elev], to[elev]);
    if (Math.abs(y - to[yaw]) + Math.abs(e - to[elev]) >= Math.abs(out[yaw] - to[yaw]) + Math.abs(out[elev] - to[elev]) - 0.01) return false;
    out[yaw] = y; out[elev] = e; return true;
  };
  if (over('yaw', 'elev')) out.roll = turnTo(b.roll + Math.PI, to.roll);
  over('armYaw', 'armElev');
  return out;
}
