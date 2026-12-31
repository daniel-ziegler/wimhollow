// "npm run arcs" looks for bends in what a swing leaves in the air, both in the fire (pack/blaze.ts) and in the arc of the wind and of every other element, which goes along the cut itself: it plays the combo of every weapon, facing two ways, and measures how sharply the arc turns, picture by picture.
// A swing is one smooth curve, so its arc turns only a little on each stretch. A hook at its end, or a corner anywhere, turns a lot at once. docs/guide/makings.md says what to do about one.
import { build } from 'esbuild';
import { mkdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url)), given = process.argv.slice(2), take = (name, or) => { const at = given.indexOf(`--${name}`); return at < 0 ? or : given.splice(at, 2)[1]; };
const out = take('out', '/tmp/arcs'), only = take('weapons')?.split(','), most = Number(take('most', 45)), all = given.includes('--all');
mkdirSync(out, { recursive: true });
const entry = `import * as THREE from 'three'; import { comboOf, cutOf, trailNow } from './src/client/view/features/combat'; import { onBlade, tipOf } from './src/client/view/people'; import { Blaze } from './src/client/pack/blaze'; import { WEAPONS } from './src/rules/features/combat';
export const weapons = Object.keys(WEAPONS);
/** The arc of each picture: which hit, how far into it, and the way of its tip as [x, y, z, how strong]. */
export function arcs(weapon, facing, each) {
  const none = () => ({ value: 0 }), paint = new THREE.ShaderMaterial(); for (const k of ['uLong', 'uTorn', 'uLicks', 'uEmbers', 'uMany', 'uTaper', 'uFuller']) paint.uniforms[k] = none();
  const blaze = new Blaze(paint), eye = new THREE.Vector3(0, 0.72, 0.7).normalize(), body = new THREE.Vector3(0, 0.7, 0), low = new THREE.Vector3(), tip = new THREE.Vector3(), at = { x: 0, z: 0, facing }, found = [];
  const p = new THREE.Vector3(), many = WEAPONS[weapon].moves.length, combo = comboOf(weapon, 2); let seen = -1e9, cut = [], was = -1;
  for (const { ms, move, into, pose } of combo) {
    const { wide, tail, fade, strong } = trailNow(weapon, move % many), turned = { ...pose, turn: facing + (pose.turn ?? 0) };
    onBlade(at, turned, 0.2, low); onBlade(at, turned, tipOf(weapon), tip);
    const { from, for: goes } = cutOf(weapon, move % many); if (move !== was) { cut = []; was = move; }
    if (weapon !== 'edelweiss_spear' && into >= from && into <= from + goes) { // The spear stabs, and a stab has no arc.
      cut.push([...tip.toArray(), 1]); if (into + 2 > from + goes) each({ kind: 'air', move: move % many, into, line: cut }); }
    if (ms - seen < 16) continue; seen = ms;
    blaze.frame(ms, body, low, tip, 1, { wide, full: tail, out: fade, strong, licks: 1, thick: 1, torn: 1, rises: 1, embers: 0, many: 1 }, eye);
    if (!blaze.mesh.visible) continue;
    const { position, aWay } = blaze.mesh.geometry.attributes, line = []; for (let i = 0; i < position.count; i += 2) { p.fromBufferAttribute(position, i); line.push([p.x, p.y, p.z, aWay.getZ(i) < 0.62 ? aWay.getW(i) : 0]); }
    each({ kind: 'fire', move: move % many, into, line });
  }
}`;
await build({ stdin: { contents: entry, resolveDir: root, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: `${out}/arcs.mjs`, loader: { '.css': 'empty', '.png': 'empty', '.webp': 'empty', '.jpg': 'empty', '.mp3': 'empty', '.woff2': 'empty', '.svg': 'text' }, define: { 'import.meta.env.DEV': 'false', __TRY__: '""', __LINK__: '""' }, logLevel: 'error' });
// The drawing asks for a page as it loads, but nothing here is drawn on one.
const nothing = new Proxy(function () {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : key === 'length' ? 0 : key === Symbol.iterator ? [][Symbol.iterator] : nothing), apply: () => nothing, construct: () => nothing, set: () => true });
for (const name of ['document', 'window', 'location', 'localStorage', 'sessionStorage', 'matchMedia', 'addEventListener', 'history', 'Image', 'AudioContext', 'HTMLElement']) if (!(name in globalThis)) globalThis[name] = name === 'location' ? { search: '', hash: '', href: 'http://localhost/', origin: 'http://localhost', host: 'localhost', hostname: 'localhost', pathname: '/' } : name === 'matchMedia' ? () => ({ matches: false, addEventListener() {} }) : nothing;
const { arcs, weapons } = await import(pathToFileURL(`${out}/arcs.mjs`).href);

/** Over how many tiles of its way a turn counts as one bend, and how strong fire has to be to be seen. */
const OVER = 0.4, SEEN = 0.2, FACES = 2;
/** Below this height a blow is in the ground, where its arc ends anyway, in tiles. */
const GROUND = 0.12;
const way = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
/** The sharpest turn of a line, in degrees, and how far before its end that is. */
function sharpest(line) {
  let worst = 0, left = 0; const far = [0]; for (let i = 1; i < line.length; i++) far.push(far[i - 1] + way(line[i - 1], line[i]));
  for (let i = 0; i < line.length; i++) {
    let a = i, b = i; while (a > 0 && far[i] - far[a] < OVER) a--; while (b < line.length - 1 && far[b] - far[i] < OVER) b++;
    if (far[i] - far[a] < OVER || far[b] - far[i] < OVER || line.slice(a, b + 1).some(p => p[3] < SEEN || p[1] < GROUND)) continue;
    const u = [0, 1, 2].map(k => line[i][k] - line[a][k]), v = [0, 1, 2].map(k => line[b][k] - line[i][k]), turn = Math.acos(Math.max(-1, Math.min(1, u.reduce((sum, x, k) => sum + x * v[k], 0) / Math.hypot(...u) / Math.hypot(...v)))) * 180 / Math.PI;
    if (turn > worst) { worst = turn; left = far.at(-1) - far[i]; }
  }
  return [worst, left];
}
let bent = 0;
for (const weapon of only ?? weapons) {
  const worst = { fire: [], air: [] };
  try { for (let f = 0; f < FACES; f++) arcs(weapon, f * Math.PI * 2 / FACES, ({ kind, move, into, line }) => { const [turn, left] = sharpest(line); if (turn > (worst[kind][move]?.turn ?? 0)) worst[kind][move] = { turn, left, into, f }; }); } catch (e) { console.log(`${weapon}: no combo (${e.message.slice(0, 60)})`); continue; }
  for (const kind of ['fire', 'air']) worst[kind].forEach((w, move) => { if (!w || (!all && w.turn <= most)) return; if (w.turn > most) bent++; console.log(`${w.turn > most ? 'BENT  ' : '      '}${weapon} hit ${move + 1}, ${kind}: turns ${w.turn.toFixed(0)}° at once, ${w.left.toFixed(1)} tiles before its end, ${w.into} ms into it, facing ${w.f * 45}°`); });
}
console.log(bent ? `${bent} arcs have a bend.` : 'Every arc is one smooth curve.'); process.exit(bent ? 1 : 0);
