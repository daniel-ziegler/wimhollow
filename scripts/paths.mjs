// "npm run paths" draws where the tip of each weapon goes through its whole combo and the first swing of the next round, as the camera sees it, with its speed as color: slow is blue and fast is red.
// --rounds uou draws a usual round, one from the other side (rules/features/turned.ts), and the first swing of a usual one again.
// --back follows the other end of a staff, and --only new leaves out how it was. A good strike is one clean arc with a single peak, and between two strikes there is a loop and no corner. docs/guide/moves.md says how to read it.
import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url)), given = process.argv.slice(2), take = (name, or) => { const at = given.indexOf(`--${name}`); return at < 0 ? or : given.splice(at, 2)[1]; };
const out = take('out', '/tmp/paths'), weapons = take('weapons', 'moonsliver').split(','), only = take('only', ''), rounds = take('rounds', ''), back = given.includes('--back');
mkdirSync(out, { recursive: true });
const entry = `import * as THREE from 'three'; import { comboOf } from './src/client/view/features/combat'; import { onBlade, tipOf } from './src/client/view/people'; import { WHIP } from './src/client/view/moves/whip'; import { TURNED } from './src/rules/features/turned'; import { moveIn, WEAPONS } from './src/rules/features/combat';
export function trace(weapon, on, back, rounds) { WHIP.on = on; TURNED.on = !!rounds; const all = comboOf(weapon, 2, rounds ? [...rounds].map(r => r === 'o') : undefined), at = { x: 0, z: 0, facing: 0 }; return all.map(({ ms, move, into, pose }) => { const p = onBlade(at, { ...pose, turn: (pose.turn ?? 0) }, (back ? -0.95 : tipOf(weapon)), new THREE.Vector3()), h = onBlade(at, pose, 0, new THREE.Vector3()); return { ms, move, into, hits: moveIn(weapon, move % WEAPONS[weapon].moves.length).contact, p: p.toArray(), h: h.toArray(), twist: pose.twist, yaw: pose.blade.yaw, arm: pose.blade.hands?.yaw ?? pose.blade.yaw }; }); }`;
await build({ stdin: { contents: entry, resolveDir: root, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', outfile: `${out}/trace.mjs`, loader: { '.css': 'empty', '.png': 'empty', '.webp': 'empty', '.jpg': 'empty', '.mp3': 'empty', '.woff2': 'empty', '.svg': 'text' }, define: { 'import.meta.env.DEV': 'false', __TRY__: '""', __LINK__: '""' }, logLevel: 'error' });
// The drawing asks for a page as it loads, but nothing here is drawn on one.
const nothing = new Proxy(function () {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : key === 'length' ? 0 : key === Symbol.iterator ? [][Symbol.iterator] : nothing), apply: () => nothing, construct: () => nothing, set: () => true });
for (const name of ['document', 'window', 'location', 'localStorage', 'sessionStorage', 'matchMedia', 'addEventListener', 'history', 'Image', 'AudioContext', 'HTMLElement']) if (!(name in globalThis)) globalThis[name] = name === 'location' ? { search: '', hash: '', href: 'http://localhost/', origin: 'http://localhost', host: 'localhost', hostname: 'localhost', pathname: '/' } : name === 'matchMedia' ? () => ({ matches: false, addEventListener() {} }) : nothing;
const { trace } = await import(pathToFileURL(`${out}/trace.mjs`).href);

const BIG = Number(take('big', 270)), W = 400, H = 420, FACES = 0.6; // They face down to the right a little, so that both sides of a swing show.
const seen = ([x, y, z]) => { const c = Math.cos(FACES), s = Math.sin(FACES), rx = x * c + z * s, rz = -x * s + z * c; return [W / 2 + rx * BIG * 0.42, H * 0.6 + (rz * 0.72 - y * 0.7) * BIG * 0.42]; };
const color = v => `hsl(${Math.round(240 - 240 * Math.min(1, v))} 85% 55%)`;
let sheet = '', row = 0, wide = 0;
for (const weapon of weapons) for (const on of only === 'new' ? [true] : [false, true]) {
  const all = trace(weapon, on, back, rounds), moves = Math.max(...all.map(a => a.move)) + 1, speed = all.map((a, i) => { const b = all[Math.min(all.length - 1, i + 1)], c = all[Math.max(0, i - 1)]; return Math.hypot(...a.p.map((_, k) => b.p[k] - c.p[k])) / (b.ms - c.ms || 1) * 1000; }), most = Math.max(...speed);
  // How sharply it turns on the screen while it still goes somewhere, for each 10 pixels of its way.
  let words = '';
  for (let m = 0; m < moves; m++) {
    const part = all.map((a, i) => ({ ...a, v: speed[i], at: seen(a.p) })).filter(a => a.move === m), x0 = m * W, y0 = row * (H + 70);
    let lines = '', corner = 0, when = 0;
    for (let i = 1; i < part.length; i++) lines += `<line x1="${part[i - 1].at[0]}" y1="${part[i - 1].at[1]}" x2="${part[i].at[0]}" y2="${part[i].at[1]}" stroke="${color(part[i].v / most)}" stroke-width="4" stroke-linecap="round"/>`;
    const way = [part[0]]; for (const p of part) if (Math.hypot(p.at[0] - way.at(-1).at[0], p.at[1] - way.at(-1).at[1]) > 8) way.push(p);
    for (let i = 1; i < way.length - 1; i++) { const a = way[i - 1].at, b = way[i].at, c = way[i + 1].at, turn = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))); if (turn > corner) { corner = turn; when = way[i].into; } }
    const hit = part.find(a => a.into >= a.hits) ?? part[0], start = seen([0, 0, 0]), peak = Math.max(...part.map(a => a.v));
    const peaks = part.filter((a, i) => i && i < part.length - 1 && a.v > part[i - 1].v && a.v >= part[i + 1].v && a.v > peak * 0.25).length;
    const graph = (key, scale, stroke) => `<polyline fill="none" stroke="${stroke}" stroke-width="1.6" points="${part.map(a => `${a.into / part.at(-1).into * (W - 20) + 10},${H + 30 - a[key] * scale}`).join(' ')}"/>`;
    sheet += `<g transform="translate(${x0} ${y0})"><rect width="${W - 4}" height="${H + 64}" fill="#fbf7ee"/><ellipse cx="${start[0]}" cy="${start[1]}" rx="26" ry="16" fill="#cfc6b4"/>${lines}<circle cx="${part[0].at[0]}" cy="${part[0].at[1]}" r="6" fill="none" stroke="#222" stroke-width="2"/><circle cx="${hit.at[0]}" cy="${hit.at[1]}" r="7" fill="#fff" stroke="#c22" stroke-width="3"/>${graph('v', 60 / most, '#d33')}${graph('twist', 14, '#2a7')}${graph('arm', 10, '#27c')}${graph('yaw', 10, '#222')}<text x="10" y="22" font-family="sans-serif" font-size="16">${weapon} ${on ? 'NEW' : 'today'} ${m + 1}: corner ${(corner * 57.3).toFixed(0)}° at ${when}, ${peaks} peak${peaks === 1 ? '' : 's'}</text></g>`;
    words += ` ${m + 1}: ${(corner * 57.3).toFixed(0)}°@${when} hit yaw ${hit.yaw.toFixed(2)} v${hit.v.toFixed(0)}/${peak.toFixed(0)} peaks ${peaks};`;
  }
  // The whole combo in one, which also shows where one swing goes over into the next.
  const x = moves * W, y = row * (H + 70), spots = all.map(a => seen(a.p)), way = [0]; let corner = 0, when = 0;
  spots.forEach((s, i) => { if (Math.hypot(s[0] - spots[way.at(-1)][0], s[1] - spots[way.at(-1)][1]) > 6) way.push(i); });
  for (let i = 1; i < way.length - 1; i++) { const [a, b, c] = [way[i - 1], way[i], way[i + 1]].map(k => spots[k]), turn = Math.abs(Math.atan2((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), (b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]))); if (turn > corner) { corner = turn; when = way[i]; } }
  sheet += `<g transform="translate(${x} ${y})"><rect width="${W - 4}" height="${H + 64}" fill="#fff"/>${spots.slice(1).map((s, i) => `<line x1="${spots[i][0]}" y1="${spots[i][1]}" x2="${s[0]}" y2="${s[1]}" stroke="${color(speed[i] / most)}" stroke-width="3" stroke-linecap="round"/>`).join('')}<circle cx="${spots[when][0]}" cy="${spots[when][1]}" r="9" fill="none" stroke="#c0c" stroke-width="2"/><text x="10" y="22" font-family="sans-serif" font-size="16">${weapon} ${on ? 'NEW' : 'today'}, whole combo: corner ${(corner * 57.3).toFixed(0)}°</text></g>`;
  words += ` all: ${(corner * 57.3).toFixed(0)}° in ${all[when].move + 1}@${all[when].into}`;
  console.log(weapon, on ? 'new  ' : 'today', words); row++; wide = Math.max(wide, (moves + 1) * W);
}
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${wide}" height="${row * (H + 70)}">${sheet}</svg>`;
writeFileSync(`${out}/paths.svg`, svg);
let playwright; const find = createRequire(import.meta.url); try { playwright = find('playwright'); } catch { playwright = find(`${execSync('npm root -g', { encoding: 'utf8' }).trim()}/playwright`); }
const browser = await playwright.chromium.launch(), page = await browser.newPage({ viewport: { width: wide, height: row * (H + 70) } });
await page.setContent(`<body style="margin:0">${svg}`); await page.screenshot({ path: `${out}/paths.png` }); await browser.close(); console.log(`${out}/paths.png`);
process.exit(0);
