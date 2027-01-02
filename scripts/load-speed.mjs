// "npm run load-speed" fails when a test link such as ?test&foes=imp*5 has become slow to open. GitHub runs it after each merge.
// Computers differ too much for a limit in seconds, so it compares the link with the game itself, on the same computer.
// If it fails, look for what your change loads or makes at the start of every page, and leave it out where APART (client/address.ts) is true.
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { open } from './look.mjs';

/** The most time a test link may take, as a share of the game's own, and the most kilobytes of pictures it may load. In December 2026 it was about 0.13 and 310. In January 2027 the whole game came to open in about 14.5 s instead of 19 while the link stayed at 3.7 s, so the same link became a larger share (0.26). */
const MOST = { share: 0.3, pictures: 450 };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
if (!existsSync(join(dist, 'index.html'))) { console.log('Run "npm run build" first.'); process.exit(2); }
const server = createServer((ask, answer) => {
  const path = normalize(new URL(ask.url, 'http://localhost').pathname), file = join(dist, path === '/' ? 'index.html' : path);
  if (!file.startsWith(dist) || !existsSync(file)) { answer.writeHead(404).end(); return; }
  answer.setHeader('content-type', TYPES[extname(file)] ?? 'application/octet-stream'); answer.end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));

/** Opens it in a new browser and says how long that took, in milliseconds, and how many kilobytes of pictures came. */
async function load(query) {
  const game = await open(`http://127.0.0.1:${server.address().port}/?${query}`), { page, loaded } = await game.player('speed');
  await loaded();
  const measured = await page.evaluate(() => ({ ms: performance.now(), pictures: performance.getEntriesByType('resource').filter(r => /\.(webp|png)$/.test(r.name)).reduce((all, r) => all + r.decodedBodySize, 0) / 1024 }));
  await game.close();
  if (game.errors.length) process.exitCode = 1;
  return measured;
}
/** The faster of two, because anything else on the computer only makes it slower. */
const best = async query => { const [a, b] = [await load(query), await load(query)]; return a.ms < b.ms ? a : b; };
const link = await best('test&wear=moonsliver,silver_knives,leather_boots&foes=imp*5'), whole = await load('alone');
server.close();

const share = link.ms / whole.ms, slow = share > MOST.share, heavy = link.pictures > MOST.pictures;
console.log(`A test link opens in ${(link.ms / 1000).toFixed(1)} s with ${Math.round(link.pictures)} KB of pictures. The whole game takes ${(whole.ms / 1000).toFixed(1)} s here, so that is ${share.toFixed(2)} of it.`);
if (slow) console.log(`Too slow: at most ${MOST.share} of the whole game's time.`);
if (heavy) console.log(`Too many pictures: at most ${MOST.pictures} KB.`);
if (slow || heavy) process.exitCode = 1;
