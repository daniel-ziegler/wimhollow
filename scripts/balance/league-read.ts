// "npm run balance:read -- fights.jsonl …": what the fights of the league (league.ts) say about builds and camps. OUT=result.json writes all of it for a page. TARGETS are in AIMS.
// Each stage of the game is one model: the chance to win depends on the camp, on how strong it is, on how well they play, on who goes, and on each build in the group. All of that is found at once,
// so a build isn't good because it was drawn with a good partner or against an easy camp. Effects are pulled toward zero as much as the fights ask for, so a build with few fights never stands out by luck.
// A build's effect is told as strength: +20% means that a group with it does as well against a camp 20% stronger as with the average standard build of that role.
import { readFileSync, writeFileSync } from 'node:fs';
import { IDEAS, STAGE_IDS, STAGES, type Build, type StageId } from './roster';
import type { Line } from './league';
import { WORN } from './trial';
import { CAMPS } from '../../src/rules/features/isles';
import type { Role } from '../../src/client/allies/roles';

const { POOL = 'scripts/balance/roster-boards.json', OUT } = process.env, pool = new Map((JSON.parse(readFileSync(POOL, 'utf8')) as Build[]).map(b => [b.key, b]));
const lines = process.argv.slice(2).flatMap(file => readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap(l => { try { return [JSON.parse(l) as Line]; } catch { return []; } }));
// SHUFFLE=1 gives each player's build in each fight at random another one of the same role: a test of all this, because then no build may stand out.
if (process.env.SHUFFLE) { let n = Number(process.env.SHUFFLE) * 7919; const luck = () => (n = (n * 48271) % 2147483647) / 2147483647, same = new Map<string, string[]>(); for (const w of new Set(lines.flatMap(l => l.who))) { const b = pool.get(w); if (b) same.set(`${b.stage} ${b.role}`, [...(same.get(`${b.stage} ${b.role}`) ?? []), w]); } for (const l of lines) l.who = l.who.map(w => { const b = pool.get(w), all = b && same.get(`${b.stage} ${b.role}`); return all ? all[Math.floor(luck() * all.length)]! : w; }); }
/** What each camp is meant to be: the part of the fights that a good group of the computer wins. These are starting points from whoever builds the camps, not decided. */
export const AIMS: Record<string, number> = { supper: 0.9, pier: 0.9, ring: 0.9, watch: 0.9, quiet: 0.9, lair: 0.6, den: 0.6, harbour: 0.6, terraces: 0.6, lamps: 0.6, court: 0.15, town: 0.15 };
const STRONG: Record<string, string> = { 'strong-down': 'Stronghold, Thistle Down', 'strong-down2': 'Stronghold, South Down', 'strong-caps': 'Stronghold, Cap Stacks', 'strong-spin': 'Stronghold, Spinning Floor', 'strong-camp2': 'Stronghold, Far Camp', 'strong-honey': 'Stronghold, Honeywood', 'strong-bells': 'Stronghold, Bell Marsh', 'strong-larch': 'Stronghold, larches', 'strong-crystal': 'Stronghold, crystals', 'strong-firs': 'Stronghold, firs' };
const nameOf = (id: string) => { const [camp, ranks] = id.split(' ') as [string, string?], name = (CAMPS as Record<string, { name: string }>)[camp]?.name ?? STRONG[camp] ?? camp; return ranks ? `${name}, ranks ${ranks}` : name; };
export const KINDS = [['too easy', 0.97], ['struggle', 0.8], ['hard', 0.3], ['nearly unbeatable', 0.03], ['impossible', -1]] as const;
const kindOf = (p: number) => KINDS.find(([, from]) => p >= from)![0];

type Matrix = Float64Array[];
/** Cholesky: solves A x = b and gives the inverse. */
function invert(a: Matrix): { inverse: Matrix; logDet: number } {
  const n = a.length, l = a.map(() => new Float64Array(n)); let logDet = 0;
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = a[i]![j]!; for (let k = 0; k < j; k++) s -= l[i]![k]! * l[j]![k]!; if (i === j) { l[i]![i] = Math.sqrt(Math.max(s, 1e-10)); logDet += 2 * Math.log(l[i]![i]!); } else l[i]![j] = s / l[j]![j]!; }
  const inverse = a.map(() => new Float64Array(n));
  for (let c = 0; c < n; c++) {
    const y = new Float64Array(n);
    for (let i = c; i < n; i++) { let s = i === c ? 1 : 0; for (let k = c; k < i; k++) s -= l[i]![k]! * y[k]!; y[i] = s / l[i]![i]!; }
    for (let i = n - 1; i >= 0; i--) { let s = y[i]!; for (let k = i + 1; k < n; k++) s -= l[k]![i]! * inverse[k]![c]!; inverse[i]![c] = s / l[i]![i]!; }
  }
  return { inverse, logDet };
}
interface Row { x: [at: number, much: number][]; won: number; /** How close it was, see closeOf. */ close: number }
interface Fit { b: Float64Array; cov: Matrix; evidence: number }
/** Logistic regression in which each number is expected near `near` give or take 1 / sqrt(pull). */
function fit(rows: readonly Row[], near: Float64Array, pull: Float64Array): Fit {
  const n = near.length, b = Float64Array.from(near); let made = { inverse: [] as Matrix, logDet: 0 }, like = 0;
  for (let round = 0; round < 30; round++) {
    const h = Array.from({ length: n }, (_, i) => { const r = new Float64Array(n); r[i] = pull[i]!; return r; }), g = new Float64Array(n);
    like = 0;
    for (let i = 0; i < n; i++) { g[i] = -pull[i]! * (b[i]! - near[i]!); like -= pull[i]! * (b[i]! - near[i]!) ** 2 / 2; }
    for (const { x, won } of rows) {
      let eta = 0; for (const [i, v] of x) eta += b[i]! * v;
      const p = 1 / (1 + Math.exp(-eta)), w = Math.max(1e-6, p * (1 - p)); like += won ? -Math.log1p(Math.exp(-eta)) : -Math.log1p(Math.exp(eta));
      for (const [i, v] of x) { g[i]! += v * (won - p); for (const [j, u] of x) h[i]![j]! += w * v * u; }
    }
    made = invert(h); let most = 0;
    for (let i = 0; i < n; i++) { let step = 0; for (let j = 0; j < n; j++) step += made.inverse[i]![j]! * g[j]!; step = Math.max(-1.5, Math.min(1.5, step)); b[i]! += step; most = Math.max(most, Math.abs(step)); }
    if (most < 1e-5) break;
  }
  let evidence = like - made.logDet / 2; for (const p of pull) evidence += Math.log(p) / 2;
  return { b, cov: made.inverse, evidence };
}

/** How a fight went as one number, which says much more than won or lost: 1 is won without a fall, 0 a hair's breadth, -1 lost without doing anything to them. */
const closeOf = (l: Line) => (l.end === 'won' ? 1 - l.falls.reduce((a, b) => a + b, 0) / 2 / WORN * 4 / l.falls.length : -l.left);
/** The same as fit, for how close it was. The scatter from fight to fight is found along the way. */
function fitClose(rows: readonly Row[], near: Float64Array, pull: Float64Array): Fit {
  const n = near.length, xx = Array.from({ length: n }, () => new Float64Array(n)), xy = new Float64Array(n); let vary = 0.25, b = near, made = { inverse: [] as Matrix, logDet: 0 }, rest = 0;
  for (const { x, close } of rows) for (const [i, v] of x) { xy[i]! += v * close; for (const [j, u] of x) xx[i]![j]! += v * u; }
  for (let round = 0; round < 6; round++) {
    made = invert(xx.map((row, i) => { const r = row.map(v => v / vary); r[i]! += pull[i]!; return r; }));
    const g = xy.map((v, i) => v / vary + pull[i]! * near[i]!); b = Float64Array.from(near, (_, i) => made.inverse[i]!.reduce((a, v, j) => a + v * g[j]!, 0));
    rest = 0; for (const { x, close } of rows) { let eta = 0; for (const [i, v] of x) eta += b[i]! * v; rest += (close - eta) ** 2; }
    let used = 0; for (let i = 0; i < n; i++) used += 1 - pull[i]! * made.inverse[i]![i]!;
    vary = rest / Math.max(1, rows.length - used);
  }
  let evidence = -rows.length / 2 * Math.log(vary) - rest / vary / 2 - made.logDet / 2; for (let i = 0; i < n; i++) evidence += Math.log(pull[i]!) / 2 - pull[i]! * (b[i]! - near[i]!) ** 2 / 2;
  return { b, cov: made.inverse, evidence };
}

/** Checks are meant to be far off, so they aren't pulled toward the others, and the others don't seem further apart because of them. */
const CHECK = { won: 2, close: 0.6 } as const;

/** All numbers of one stage. by: from who won, which gives the chances, or from how close it was, which tells builds apart with far fewer fights. */
function modelOf(stage: StageId, all: readonly Line[], by: 'won' | 'close', spread?: number) {
  const close = by === 'close';
  const camps = [...new Set(all.map(l => l.camp))].sort(), builds = [...new Set(all.flatMap(l => l.who))].sort(), roles = ['twoHealers', 'noTank', 'noHealer'];
  const at = new Map<string, number>(); for (const id of ['all', 'strength', 'good', ...roles, ...camps.map(c => `camp ${c}`), ...builds.map(b => `build ${b}`)]) at.set(id, at.size);
  const rows = all.map((l): Row => {
    const count = (role: Role) => l.who.filter(w => pool.get(w)!.role === role).length, x: Row['x'] = [[at.get('all')!, 1], [at.get('strength')!, Math.log(l.strength)], [at.get(`camp ${l.camp}`)!, 1], ...l.who.map((w): [number, number] => [at.get(`build ${w}`)!, 1])];
    if (l.skill === 'good') x.push([at.get('good')!, 1]); if (count('healer') > 1) x.push([at.get('twoHealers')!, 1]); if (!count('tank')) x.push([at.get('noTank')!, 1]); if (!count('healer')) x.push([at.get('noHealer')!, 1]);
    // The same one twice counts twice.
    const sums = new Map<number, number>(); for (const [i, v] of x) sums.set(i, (sums.get(i) ?? 0) + v);
    return { x: [...sums], won: l.end === 'won' ? 1 : 0, close: closeOf(l) };
  });
  const near = new Float64Array(at.size); near[at.get('strength')!] = close ? -0.7 : -3;
  const run = (tau: number) => { const pull = new Float64Array(at.size).fill(0.05); for (const c of camps) pull[at.get(`camp ${c}`)!] = 1 / 2.25; pull[at.get('strength')!] = close ? 4 : 0.25; for (const r of [...roles, 'good']) pull[at.get(r)!] = 0.5; for (const b of builds) pull[at.get(`build ${b}`)!] = 1 / (pool.get(b)!.kind === 'check' ? CHECK[by] : tau) ** 2; return { ...(close ? fitClose : fit)(rows, near, pull), tau }; };
  const best = spread ? run(spread) : (close ? [0.02, 0.04, 0.07, 0.1, 0.15, 0.2, 0.3, 0.4] : [0.1, 0.2, 0.35, 0.5, 0.7, 1, 1.4]).map(run).reduce((a, b) => (b.evidence > a.evidence ? b : a));
  const mix = (parts: readonly (readonly [string, number])[]) => { const list = parts.flatMap(([id, v]) => { const i = at.get(id); return i === undefined ? [] : [[i, v] as const]; }); let mean = 0, varies = 0; for (const [i, v] of list) { mean += best.b[i]! * v; for (const [j, u] of list) varies += v * u * best.cov[i]![j]!; } return { mean, sd: Math.sqrt(Math.max(0, varies)) }; };
  const protos = (role: Role) => builds.filter(b => pool.get(b)!.role === role && pool.get(b)!.kind !== 'vary' && pool.get(b)!.kind !== 'check');
  const usual = (role: Role, times: number) => { const p = protos(role); return p.map(b => [`build ${b}`, times / p.length] as const); };
  const typical = mix([...usual('tank', 1), ...usual('healer', 1), ...usual('damage', 2)]).mean;
  return { best, mix, camps, builds, protos, usual, typical, slope: -best.b[at.get('strength')!]!, tau: best.tau, stage };
}
const r2 = (n: number) => Math.round(n * 100) / 100, chance = (eta: number) => 1 / (1 + Math.exp(-eta)), share = (all: readonly Line[], is: (l: Line) => boolean) => (all.length ? all.filter(is).length / all.length : null), mean = (ns: number[]) => (ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : 0);

const told = STAGE_IDS.flatMap(stage => {
  const here = lines.map(l => (l.ranks ? { ...l, camp: `${l.camp} ${l.ranks > 0 ? '+' : ''}${l.ranks}` } : l)).filter(l => l.stage === stage && l.who.every(w => pool.has(w))), all = here.filter(l => l.end !== 'stuck');
  if (all.length < 60) return [];
  const chances = modelOf(stage, all, 'won');
  // A fight that everybody wins without a scratch, or that nobody could win, says nothing about builds, so those are told apart only by the others.
  const open = all.filter(l => { const p = chance(chances.mix([['all', 1], ['strength', Math.log(l.strength)], [`camp ${l.camp}`, 1], ...(l.skill === 'good' ? [['good', 1] as const] : [])]).mean + chances.typical); return p > 0.08 && p < 0.92; });
  const model = modelOf(stage, open, 'close'), { mix, usual, slope } = model, some = (keep: (l: Line) => boolean) => { const part = open.filter(keep); return part.length > 80 ? modelOf(stage, part, 'close', model.tau) : null; };
  const camps = chances.camps.map(camp => {
    const mine = all.filter(l => l.camp === camp), asIs = mine.filter(l => l.strength === 1 && !l.edge), usually = asIs.filter(l => l.skill === 'good'), { mean: eta, sd } = chances.mix([['all', 1], ['good', 1], [`camp ${camp}`, 1], ...chances.usual('tank', 1), ...chances.usual('healer', 1), ...chances.usual('damage', 2)]), p = chance(eta), aim = AIMS[camp.split(' ')[0]!];
    return { camp, name: nameOf(camp), wins: r2(p), from: r2(chance(eta - 1.64 * sd)), to: r2(chance(eta + 1.64 * sd)), kind: kindOf(p), fights: asIs.length, won: asIs.filter(l => l.end === 'won').length, good: usually.length, goodWon: usually.filter(l => l.end === 'won').length, late: r2(share(asIs, l => l.end === 'late') ?? 0), stuck: r2(share(here.filter(l => l.camp === camp), l => l.end === 'stuck') ?? 0), falls: r2(mean(usually.map(l => mean(l.falls) * 4))), seconds: Math.round(mean(usually.filter(l => l.end === 'won').map(l => l.seconds))), /** So many times as strong it would be won half the time. */ even: r2(Math.exp(eta / chances.slope)), ...(aim && { aim, times: r2(Math.exp((eta - Math.log(aim / (1 - aim))) / chances.slope)) }) };
  }).sort((a, b) => b.even - a.even);
  // Whether the same comes out with other players, other camps and other partners.
  const halves = { good: some(l => l.skill === 'good'), average: some(l => l.skill === 'average'), camps: some(l => !l.camp.startsWith('strong')), strongholds: some(l => l.camp.startsWith('strong')), edge: some(l => l.edge), won: chances };
  // Where nearly every fight is won, builds can't be told apart.
  const builds = (open.length < 60 ? [] : model.builds).map(key => {
    const build = pool.get(key)!, against = (m: typeof model) => m.mix([[`build ${key}`, 1], ...m.usual(build.role, -1)]), { mean: d, sd } = against(model), much = (n: number) => r2(Math.exp(n / slope) - 1), mine = open.filter(l => l.who.includes(key));
    const parts = Object.fromEntries(Object.entries(halves).flatMap(([id, m]) => (m && m.builds.includes(key) ? [[id, (() => { const a = against(m); return { much: r2(Math.exp(a.mean / m.slope) - 1), sure: r2(a.mean / Math.max(0.01, a.sd)) }; })()]] : [])));
    return { key, of: build.of, role: build.role, kind: build.kind, name: build.name, rows: build.rows, alone: r2(build.alone), much: much(d), from: much(d - 1.64 * sd), to: much(d + 1.64 * sd), sure: r2(d / Math.max(0.01, sd)), fights: mine.length, falls: r2(mean(mine.map(l => l.falls[l.who.indexOf(key)]!))), healed: Math.round(mean(mine.map(l => l.healed[l.who.indexOf(key)]! / Math.max(1, l.seconds) * 10)) * 10) / 10, parts };
  });
  // A build stands out only if the difference is large enough to notice and sure, and if other players, other places, and who won in the end say the same.
  const standsOut = (b: (typeof builds)[number]) => { const side = Math.sign(b.much), { edge: _, ...others } = b.parts; return Math.abs(b.sure) >= 2.5 && Math.abs(b.much) >= 0.07 && Object.values(others).every(p => Math.sign(p.much) === side && Math.abs(p.much) > Math.abs(b.much) / 5) ? (side > 0 ? 'strong' : 'weak') : null; };
  // The three builds of a role with each of the others beside them.
  const ideas = IDEAS[stage].map(i => i.id), pairs = builds.filter(b => b.kind === 'proto').map(b => ({ key: b.key, with: Object.fromEntries((['tank', 'healer', 'damage'] as const).flatMap(role => ideas.flatMap(of => { const mates = new Set(model.builds.filter(k => pool.get(k)!.role === role && pool.get(k)!.of === of && pool.get(k)!.kind !== 'check')), m = role === b.role ? null : mates.size ? some(l => l.who.some(w => mates.has(w))) : null; if (!m || !m.builds.includes(b.key)) return []; const a = m.mix([[`build ${b.key}`, 1], ...m.usual(b.role, -1)]); return [[`${role} ${of}`, r2(Math.exp(a.mean / m.slope) - 1)]]; }))) }));
  const party = open.length < 60 ? {} : Object.fromEntries((['noTank', 'noHealer', 'twoHealers', 'good'] as const).map(id => { const extra: [string, number][] = id === 'noTank' ? [...usual('tank', -1), ...usual('damage', 1)].map(([a, b]) => [a, b]) : id === 'noHealer' ? [...usual('healer', -1), ...usual('damage', 1)].map(([a, b]) => [a, b]) : id === 'twoHealers' ? [...usual('healer', 1), ...usual('damage', -1)].map(([a, b]) => [a, b]) : [], a = mix([[id, 1], ...extra]); return [id, { much: r2(Math.exp(a.mean / slope) - 1), sure: r2(a.mean / Math.max(0.01, a.sd)) }]; }));
  return [{ stage, name: STAGES[stage].name, says: STAGES[stage].says, fights: all.length, open: open.length, stuck: here.length - all.length, spread: model.tau, slope: r2(slope), camps, builds: builds.map(b => ({ ...b, stands: standsOut(b) })), pairs, party }];
});
for (const s of told) {
  console.log(`\n${s.name} (${s.says}): ${s.fights} fights, ${s.open} of them open, slope ${s.slope}, spread ${s.spread}; ${Object.entries(s.party).map(([id, p]) => `${id} ${Math.round(p.much * 100)}% (${p.sure})`).join(', ')}`);
  for (const c of s.camps) console.log(`  ${c.name.padEnd(30)} wins ${String(Math.round(c.wins * 100)).padStart(3)}% (${Math.round(c.from * 100)}-${Math.round(c.to * 100)})  ${c.kind.padEnd(18)} seen ${c.goodWon}/${c.good} good, ${c.won}/${c.fights} all, falls ${c.falls}, ${c.seconds} s, late ${c.late} stuck ${c.stuck}, even at x${c.even}${c.aim ? `, for ${Math.round(c.aim * 100)}% x${c.times}` : ''}`);
  for (const role of ['tank', 'healer', 'damage']) for (const b of s.builds.filter(b => b.role === role).sort((a, c) => c.much - a.much)) console.log(`${b.stands === 'strong' ? '+' : b.stands === 'weak' ? '-' : ' '} ${role.padEnd(7)} ${b.key.split('.').slice(2).join('.').padEnd(12)} ${b.kind.padEnd(5)} ${String(Math.round(b.much * 100)).padStart(4)}% (${Math.round(b.from * 100)} to ${Math.round(b.to * 100)}, z ${b.sure}) n ${b.fights} falls ${b.falls} heals ${b.healed} alone ${b.alone}  ${Object.entries(b.parts).map(([id, p]) => `${id} ${Math.round(p.much * 100)}`).join(' ')}  ${b.rows.slice(2).map(r => r[0]).join(' ')}`);
}
if (OUT) writeFileSync(OUT, JSON.stringify({ made: new Date().toISOString(), stages: told }));
