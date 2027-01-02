// Its boards carry a shield beside a weapon, which the game no longer allows, so for the Tollstorm go by `npm run balance:story`.
// "npm run balance:solo": someone alone against the Wartlock and the Tollstorm as they are in a world of one's own (bosses/worlds.ts), with what people have by then. Whoever falls has lost, as in the game.
// "WORLD=shared" is someone alone in a world for several people. SOLO=400 and HARM=0.5 try another health and harm of the Wartlock alone.
// "-- 30 0.5 0.7" does 30 fights each, with players who see half and 70% of what comes.
import { bossesFor } from '../../src/rules/features/bosses/worlds';
import { TOAD } from '../../src/rules/features/toad';
import boards from './boards.mjs';
import { fight, type BossName, type Pieces } from './fight';

const [, , times = '16', ...skills] = process.argv, all = boards as unknown as Record<string, Pieces>, mean = (n: number[]) => Math.round(n.reduce((a, b) => a + b, 0) / n.length);
bossesFor(process.env.WORLD !== 'shared');
const { SOLO, HARM } = process.env; if (SOLO) Object.assign(TOAD.gear, { solo: Number(SOLO) }); if (HARM) Object.assign(TOAD.gear, { soloHarm: Number(HARM) });
const first: Pieces = [['thorn_sword', 2, 1, 0], ['leather_boots', 5, 2, 0], ['ladybird', 3, 2, 0], ['fire_patch', 3, 3, 2], ['wind_patch', 4, 2, 0], ['cloth_heart', 4, 3, 0]];
// Nobody has a pendant before the Wartlock.
const met: Pieces = [['thorn_sword', 2, 1, 0], ['leather_boots', 5, 2, 0], ['ladybird', 3, 2, 0], ['cloth_heart', 4, 2, 0]];
const FIGHTS: [BossName, string, Pieces][] = [['wartlock', 'level 2', met], ['wartlock', 'its stage', first], ['wartlock', 'level 4', all.alone4!.filter(([item]) => !item.includes('pendant'))], ['bellwether', 'level 7', all.alone7!], ['bellwether', 'level 10', all.alone10!]];
for (const [boss, gear, pieces] of FIGHTS.filter(f => !process.env.ONLY || f[0] === process.env.ONLY)) for (const skill of skills.length ? skills : ['0.5', '0.7']) {
  const runs = Array.from({ length: Number(times) }, (_, n) => fight([pieces], { boss, seed: n + 1, skill: Number(skill), walks: 25 }));
  console.log(`${boss.padEnd(10)} ${gear.padEnd(9)} sees ${skill}  won ${String(runs.filter(r => r.won).length).padStart(2)}/${times}  ${mean(runs.map(r => r.seconds))} s  hurt ${mean(runs.map(r => r.taken[0]!))}`);
}
