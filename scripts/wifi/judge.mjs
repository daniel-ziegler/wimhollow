// Compares what each screen of "npm run wifi" showed with where everybody really was.

/** A picture that came later than this says nothing about the connection: the computer was busy. */
const SLOW = 90;
const median = all => { const s = [...all].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : NaN; };

/** The way of each one on the server, by kind and id. */
function ways(truth) {
  const all = new Map(), add = (key, at, x, z) => { let way = all.get(key); if (!way) all.set(key, way = []); way.push([at, x, z]); };
  for (const t of truth) { for (const [id, x, z] of t.people) add(`friend ${id}`, t.at, x, z); for (const [id, x, z] of t.foes) add(`enemy ${id}`, t.at, x, z); for (const [kind, x, z] of t.bosses) add(`boss ${kind}`, t.at, x, z); }
  return all;
}
function placeAt(way, at) {
  let low = 0, high = way.length - 1;
  if (at <= way[0][0] || at >= way[high][0]) return null;
  while (high - low > 1) { const mid = (low + high) >> 1; if (way[mid][0] <= at) low = mid; else high = mid; }
  const [a, ax, az] = way[low], [b, bx, bz] = way[high], t = (at - a) / (b - a);
  return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, speed: Math.hypot(bx - ax, bz - az) / (b - a) * 1000 };
}
/** The fastest it really went in this time, in tiles a second. */
const fastest = (way, from, to) => { let most = 0; for (let i = 1; i < way.length; i++) if (way[i][0] >= from && way[i - 1][0] <= to) most = Math.max(most, Math.hypot(way[i][1] - way[i - 1][1], way[i][2] - way[i - 1][2]) / Math.max(25, way[i][0] - way[i - 1][0]) * 1000); return most; };

/** For each screen and kind: late is how far behind it is shown, jumps are pictures in which it went more than half a tile and much faster than it ever really was around then, stands is the share of its walk in which it stood on the screen. */
export function judge({ lines, ids, seen, truth }) {
  const real = ways(truth), found = [];
  seen.forEach((rows, nth) => {
    const kinds = new Map(), put = (kind, key, row, x, z) => { let of = kinds.get(kind); if (!of) kinds.set(kind, of = new Map()); let s = of.get(key); if (!s) of.set(key, s = []); s.push([row.at, x, z]); };
    for (const row of rows) { put('you', `friend ${ids[nth]}`, row, ...row.me); for (const [id, x, z] of row.friends) put('friend', `friend ${id}`, row, x, z); for (const [id, x, z] of row.foes) put('enemy', `enemy ${id}`, row, x, z); if (row.boss) put('boss', `boss ${row.boss[0]}`, row, row.boss[1], row.boss[2]); }
    const gaps = rows.slice(1).map((r, i) => r.at - rows[i].at);
    for (const [kind, of] of kinds) {
      let late = 0, least = Infinity;
      if (kind !== 'you') for (let by = 0; by <= 900; by += 20) { const off = []; for (const [key, s] of of) for (let i = 0; i < s.length; i += 3) { const p = real.has(key) && placeAt(real.get(key), s[i][0] - by); if (p) off.push(Math.min(3, Math.hypot(p.x - s[i][1], p.z - s[i][2]))); } const m = off.reduce((a, b) => a + b, 0) / off.length; if (m < least) { least = m; late = by; } }
      let pictures = 0, walks = 0, stands = 0; const jumps = [], offs = [];
      for (const [key, s] of of) {
        const way = real.get(key); if (!way) continue;
        for (let i = 1; i < s.length; i++) {
          const [at, x, z] = s[i], [was, wx, wz] = s[i - 1], ms = at - was; if (ms > SLOW || ms <= 0) continue;
          pictures++; const went = Math.hypot(x - wx, z - wz), is = placeAt(way, at - late);
          if (is && is.speed > 1) { walks++; if (went / ms * 1000 < 0.15) stands++; }
          if (is) offs.push(Math.hypot(is.x - x, is.z - z));
          if (went > 0.4 && went / ms * 1000 > 1.6 * fastest(way, at - late - 1500, at) + 2) jumps.push({ key, at, went });
        }
      }
      const minutes = pictures ? of.size && (rows.at(-1).at - rows[0].at) / 60_000 : 1;
      offs.sort((a, b) => a - b);
      found.push({ line: lines[nth], nth, kind, rate: Math.round(1000 / median(gaps)), late, jumps: jumps.length, aMinute: jumps.length / minutes, far: Math.max(0, ...jumps.map(j => j.went)), stands: walks ? stands / walks : 0, off: offs[Math.floor(offs.length * 0.95)] ?? 0, all: jumps });
    }
  });
  return found;
}
export const table = found => ['connection  who      pictures/s  shown behind  jumps (a minute)  farthest  stood while walking  off (95%)', ...found.map(f => `${f.line.padEnd(11)} ${f.kind.padEnd(8)} ${String(f.rate).padStart(10)}  ${`${f.late} ms`.padStart(12)}  ${`${f.jumps} (${f.aMinute.toFixed(1)})`.padStart(16)}  ${f.far.toFixed(2).padStart(8)}  ${`${(f.stands * 100).toFixed(1)}%`.padStart(19)}  ${f.off.toFixed(2).padStart(9)}`)].join('\n');

/** How often the server put people elsewhere than their own steps had, and how far, for "--sim". Being knocked back is most of it, which no browser can know ahead. */
export const puts = ({ lines, moved }) => moved.map((all, nth) => { const far = all.map(m => Math.hypot(m.x, m.z)).filter(f => f > 0.02).sort((a, b) => a - b); return `${lines[nth].padEnd(11)} put elsewhere ${String(far.length).padStart(4)} times, half of them over ${(median(far) || 0).toFixed(2)}, ${far.filter(f => f > 1).length} over 1 tile`; }).join('\n');
