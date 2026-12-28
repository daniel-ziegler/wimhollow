// A blade on its way from where one strike ended to where the next one begins, in one curve through the air: it leaves the way it was going and arrives the way the strike goes, and it never stops or turns on the spot. It only gets slower in the middle, where it gathers.

type Spot = readonly [number, number, number];
/** Which way a blade points, and how it is turned around itself. As in Blade. */
export interface Points { yaw: number; elev: number; roll: number }

const add = (a: Spot, b: Spot, much = 1): Spot => [a[0] + b[0] * much, a[1] + b[1] * much, a[2] + b[2] * much];
const dot = (a: Spot, b: Spot) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Spot, b: Spot): Spot => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Spot, or: Spot = [0, 1, 0]): Spot => { const long = Math.hypot(...a); return long < 1e-6 ? or : [a[0] / long, a[1] / long, a[2] / long]; };
const pointing = ({ yaw, elev }: Points): Spot => [Math.cos(elev) * Math.sin(yaw), Math.sin(elev), Math.cos(elev) * Math.cos(yaw)];
/** The way its edge looks, without any roll and with a quarter turn of it. */
const sides = ({ yaw, elev }: Points): [Spot, Spot] => { const side: Spot = [Math.cos(yaw), 0, -Math.sin(yaw)]; return [side, cross(pointing({ yaw, elev, roll: 0 }), side)]; };
const edgeOf = (p: Points): Spot => { const [side, above] = sides(p); return add([side[0] * Math.cos(p.roll), side[1] * Math.cos(p.roll), side[2] * Math.cos(p.roll)], above, Math.sin(p.roll)); };
const STEPS = 60;
/** How far on it swings before it comes back, and how high it goes over, in radians. */
const LOOP = { wide: 0.9, high: 0.5 };

/** from and to: where it begins and arrives. before: where it was one millisecond before that, and after: where it is one millisecond after it arrived. long: how long it takes, in milliseconds. hangs: it is drawn back there and slows down all the way, until its weight hangs still. */
export function loft(from: Points, before: Points, to: Points, after: Points, long: number, hangs = false): (ms: number) => Points {
  const a = pointing(from), b = pointing(to), goes = add(a, pointing(before), -1), lands = add(pointing(after), b, -1), v0 = Math.hypot(...goes), v1 = Math.hypot(...lands);
  const chord = Math.max(0.5, Math.hypot(...add(b, a, -1))), out = v0 > 1e-5 ? unit(goes) : unit(add(b, a, -1)), in_ = unit(lands);
  // To come back the way it came, it goes around in a loop, up and over, and never back on its own way.
  const back = Math.max(0, -dot(out, in_)), wide = LOOP.wide * back, high = LOOP.high * back;
  // The curve itself, as points on a ball around the shoulder.
  const spots: Spot[] = [], way: number[] = [0], edges: Spot[] = [];
  for (let k = 0; k <= STEPS; k++) {
    const t = k / STEPS, u = t * t, w = u * t, at = (i: 0 | 1 | 2) => (2 * w - 3 * u + 1) * a[i] + (w - 2 * u + t) * (chord * 1.3 + wide) * out[i] + (3 * u - 2 * w) * b[i] + (w - u) * (chord * 1.3 + wide) * in_[i] + (i === 1 ? high * 16 * u * (1 - t) ** 2 : 0);
    spots.push(unit([at(0), at(1), at(2)], spots.at(-1)));
    if (k) way.push(way[k - 1]! + Math.hypot(...add(spots[k]!, spots[k - 1]!, -1)));
    // The edge is carried along, and turns the rest of its way little by little.
    const last = k ? edges[k - 1]! : edgeOf(from), p = spots[k]!; edges.push(unit(add(last, p, -dot(last, p)), last));
  }
  const end = edges[STEPS]!, wants = edgeOf(to), turns = Math.atan2(dot(cross(end, wants), b), dot(end, wants)), all = way[STEPS]!;
  // How fast it goes: as it came, slower and slower, and at the end up to the speed of the strike. Most of what is left of the way it is carried in the first half, so that it hangs in the air for a moment before it comes down.
  let slows = Math.min(150, long / 3), quick = Math.min(70, long / 4);
  const taken = () => v0 * slows * (1 - Math.exp(-long / slows)) + v1 * quick * (1 - Math.exp(-long / quick));
  for (let i = 0; i < 30 && taken() > all * 0.75; i++) { slows *= 0.85; quick *= 0.85; }
  const rest = all - taken(), carried = (t: number) => t * t * (6 - 8 * t + 3 * t * t), gone = (ms: number) => v0 * slows * (1 - Math.exp(-ms / slows)) + v1 * quick * (Math.exp((ms - long) / quick) - Math.exp(-long / quick)) + rest * carried(ms / long);
  // Slower and slower to nothing, so that it makes no difference where on the way it is taken up again. Only what is much too fast for that is lost right away.
  const soon = 50, bends = Math.min(2.2, v0 * long / all), left = bends < 2.2 ? all : Math.max(all * 0.5, (all - v0 * soon) / (1 - 2.2 * soon / long));
  const sinks = (ms: number) => left * (1 - (1 - ms / long) ** bends) + (all - left) * (1 - Math.exp(-ms / soon)) / (1 - Math.exp(-long / soon)), went = hangs && bends >= 1 ? sinks : gone;
  return moment => {
    const far = went(Math.max(0, Math.min(long, moment))); let k = 1; while (k < STEPS && way[k]! < far) k++;
    const t = Math.max(0, Math.min(1, (far - way[k - 1]!) / (way[k]! - way[k - 1]! || 1))), mid = (list: Spot[]): Spot => unit(add(list[k - 1]!, add(list[k]!, list[k - 1]!, -1), t));
    const p = mid(spots), edge = mid(edges), q = (k - 1 + t) / STEPS, more = turns * q * q * (3 - 2 * q), held = add([edge[0] * Math.cos(more), edge[1] * Math.cos(more), edge[2] * Math.cos(more)], cross(p, edge), Math.sin(more));
    const yaw = Math.atan2(p[0], p[2]), elev = Math.asin(Math.max(-1, Math.min(1, p[1]))), [side, above] = sides({ yaw, elev, roll: 0 });
    return { yaw, elev, roll: Math.atan2(dot(held, above), dot(held, side)) };
  };
}
