// Works out where the giant trunks and stumps stop people: at the trunk itself, and where a root is still too high to step over. Lower parts of the roots are walked over.
// node scripts/areas/trunk-feet.mjs writes src/rules/trunk-feet.json. Shapes are those of `bigWide` in paint/kit.ts.
import { writeFileSync } from 'node:fs';
import { build } from 'esbuild';

const here = new URL('../../', import.meta.url).pathname;
const { outputFiles } = await build({ stdin: { contents: "export { seeded } from './src/rules/map'; export { BIG, rootsOf } from './src/rules/big-trunks';", resolveDir: here, loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', write: false });
const { BIG, rootsOf } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);

const TOO_HIGH = 2, WIDE = 0.34, APART = 0.4; // tiles: how high a root still stops people, and how wide each circle on it is
const out = {};
for (const [key, { core }] of Object.entries(BIG)) {
  const { roots, reach } = rootsOf(key);
  out[key] = [[0, 0, core]];
  for (const [way, long] of roots) for (let r = core + 0.1, end = reach(long, TOO_HIGH) - WIDE; r < end + APART / 2; r += APART) { const at = Math.min(r, end); out[key].push([Math.cos(way) * at, Math.sin(way) * at, WIDE].map(v => Math.round(v * 100) / 100)); }
}
writeFileSync(`${here}src/rules/trunk-feet.json`, `${JSON.stringify(out).replaceAll(']],"', ']],\n"')}\n`);
