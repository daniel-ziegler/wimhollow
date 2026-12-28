// "npm run mixes" puts many combinations of weapon, material, element and enemy side by side, each at the moment of a hit, to spot the ones that look wrong.
// It works on the page ?test=feel by its own buttons, so new materials, elements, weapons and enemies need nothing here. docs/guide/makings.md says more.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { film } from './film.mjs';

const root = fileURLToPath(new URL('../', import.meta.url)), given = process.argv.slice(2), take = (name, or) => { const at = given.indexOf(`--${name}`); return at < 0 ? or : given.splice(at, 2)[1]; };
const list = text => text.split(',').map(s => s.trim()), out = take('out', '/tmp/mixes'), url0 = take('url'), link = take('link', '');
const weapons = list(take('weapons', 'Silver Sword')), materials = list(take('materials', 'As made')), elements = list(take('elements', 'None,Fire,Lightning,Life,Frost,Wind,Shadow,Radiance')), foes = list(take('foes', 'Imp'));
/** After the click, in milliseconds. By default it is once for each combination, a moment after the first hit lands. */
const times = list(take('at', '')).filter(Boolean).map(Number), name = take('name', 'mixes'), hit = Number(take('hit', '1')), late = Number(take('late', '50')), near = Number(take('near', '0')), columns = Number(take('columns', 0)), wide = Number(take('wide', 330)), tall = Number(take('tall', 260));
if (given.length) { console.log('npm run mixes -- [--weapons "Silver Sword,Silver Hammer"] [--materials "As made,Wood"] [--elements "None,Frost"] [--foes "Imp,Hive"] [--hit 1] [--at 60,120,180] [--late 50] [--near 300] [--link "&hit=edge"] [--name mixes] [--url address] [--out folder]'); process.exit(2); }
mkdirSync(out, { recursive: true });

let url = url0, server;
if (!url) {
  const made = spawnSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--logLevel', 'error'], { cwd: root, stdio: 'inherit' }); if (made.status) process.exit(made.status);
  const kinds = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
  server = createServer((ask, answer) => { let path = `${root}dist${decodeURIComponent(new URL(ask.url, 'http://x').pathname)}`; if (!existsSync(path) || statSync(path).isDirectory()) path = `${root}dist/index.html`; answer.setHeader('content-type', kinds[extname(path)] ?? 'application/octet-stream'); answer.end(readFileSync(path)); });
  await new Promise(done => server.listen(0, '127.0.0.1', done)); url = `http://127.0.0.1:${server.address().port}`;
}
const { page, tick, close } = await film(`${url}/?test=feel&time=day&fight=imp,still${link}`, { warm: 90 });
await tick(1500);
/** Presses a button of the panels by what it says. */
const press = text => page.evaluate(t => { const b = [...document.querySelectorAll('.feel-side button')].find(b => (b.title || b.textContent.trim() || b.getAttribute('aria-label') || '').trim() === t || b.textContent.replace(/\d+$/, '').trim() === t); if (!b) return false; b.click(); return true; }, text);
const must = async text => { if (!await press(text)) { console.log(`No button "${text}"`); process.exit(1); } };
if (near) { await page.mouse.move(640, 300); await page.mouse.wheel(0, -near); await tick(600); }
const hits = () => page.evaluate(() => window.feelWatch.hits);
await page.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<style>.feel-side, .feel-tab, .feel-strip, #newer, #labels, .labels, #hud > * { opacity: 0 !important; }</style>'); });

const shots = [];
for (const foe of foes) {
  await must('Clear all'); await tick(300); await must('Stand still'); await must(foe); await tick(2600);
  for (const weapon of weapons) { await must(weapon); for (const material of materials) { await must(material); for (const element of elements) {
    await must(element); await tick(900);
    // They stand beside the enemy, so that neither hides the other.
    for (let i = 0; i < 40; i++) {
      const [me, foe] = await page.evaluate(() => [window.feelWatch.me(), window.feelWatch.foe()]); if (!foe) break;
      const x = foe.x - 88 - me.x, y = foe.y + 22 - me.y, keys = [...(Math.abs(x) > 9 ? [x > 0 ? 'd' : 'a'] : []), ...(Math.abs(y) > 9 ? [y > 0 ? 's' : 'w'] : [])]; if (!keys.length) break;
      for (const key of keys) await page.keyboard.down(key); await tick(34); for (const key of keys) await page.keyboard.up(key);
    }
    await tick(250);
    const spot = await page.evaluate(() => window.feelWatch.foe()), aim = spot ?? { x: 640, y: 300 };
    await page.mouse.move(aim.x, aim.y); await tick(60);
    const before = await hits(); await page.mouse.down(); let ms = 0;
    const box = { x: Math.max(0, Math.min(1280 - wide, aim.x - wide / 2)), y: Math.max(0, Math.min(800 - tall, aim.y - tall * 0.45)), width: wide, height: tall };
    const shot = async more => { await tick(1000 / 60, true); shots.push({ png: (await page.screenshot({ clip: box, type: 'jpeg', quality: 92, timeout: 90_000 })).toString('base64'), title: [weapon, material === 'As made' ? '' : material, element === 'None' ? '' : element, foe, more].filter(Boolean).join(' · ') }); };
    if (times.length) for (const time of times) { await tick(time - ms - 1000 / 60); await shot(`${time} ms`); ms = time; }
    else { while (ms < 6000 && await hits() < before + hit) { await tick(1000 / 60); ms += 1000 / 60; } await tick(late); await shot(ms >= 6000 ? 'no hit' : ''); }
    await page.mouse.up(); await tick(1500);
  } } }
}
const many = columns || (times.length ? times.length * Math.max(1, Math.floor(4 / times.length)) : Math.min(5, elements.length > 1 ? Math.ceil(elements.length / (elements.length > 5 ? 2 : 1)) : 4)), sheet = await page.context().browser().newPage();
const png = await sheet.evaluate(async ([shots, many, w, h]) => {
  const canvas = document.createElement('canvas'), top = 20; canvas.width = many * w; canvas.height = Math.ceil(shots.length / many) * (h + top); const g = canvas.getContext('2d'); g.fillStyle = '#1d1830'; g.fillRect(0, 0, canvas.width, canvas.height); g.font = '13px sans-serif'; g.fillStyle = '#fff3c0';
  for (const [i, s] of shots.entries()) { const p = new Image(); p.src = `data:image/jpeg;base64,${s.png}`; await p.decode(); const x = (i % many) * w, y = Math.floor(i / many) * (h + top); g.drawImage(p, x, y + top, w - 2, h); g.fillText(s.title, x + 4, y + 15); }
  return canvas.toDataURL('image/png').split(',')[1];
}, [shots, many, wide, tall]);
writeFileSync(`${out}/${name}.png`, Buffer.from(png, 'base64')); console.log(`${out}/${name}.png`);
await close(); server?.close(); process.exit(0);
