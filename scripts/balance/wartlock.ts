// "npm run balance:wartlock": one to four computer players with what people have when they first meet the Wartlock, some with a Wooden Staff among them, against it as it is in the game and with what it does to groups (CROWD in toad.ts).
// Whoever falls is gone for 25 seconds, and once everybody is gone the fight is lost, as in the game.
// "-- 40 0.4" does 40 fights each, with players who see 40% of what comes. SET=crowd.pause=1,lob.damage=30 tries other numbers. ONLY=now or ONLY=new does one of both.
import * as toad from '../../src/rules/features/toad';
import { fight, type Pieces } from './fight';

const [, , times = '20', ...skills] = process.argv, mean = (all: number[]) => all.reduce((a, b) => a + b, 0) / all.length;
// As in the stage "The Wartlock" (features/stages.ts). Nobody has a pendant yet, so nobody has energy.
const board = (weapon: string): Pieces => [[weapon, 2, 1, 0], ['leather_boots', 5, 2, 0], ['ladybird', 3, 2, 0], ['fire_patch', 3, 3, 2], ['wind_patch', 4, 2, 0], ['cloth_heart', 4, 3, 0]];
const sword = board('thorn_sword'), staff = board('bloom_staff');
const PARTIES: [string, Pieces[]][] = [['1 sword', [sword]], ['2 swords', [sword, sword]], ['1 sword, staff', [sword, staff]], ['3 swords', [sword, sword, sword]], ['2 swords, staff', [sword, sword, staff]], ['4 swords', [sword, sword, sword, sword]], ['3 swords, staff', [sword, sword, sword, staff]]];
const parts = toad as unknown as Record<string, Record<string, unknown>>;
for (const part of (process.env.SET ?? '').split(',').filter(Boolean)) { const [name, value] = part.split('='), [whose, key] = name!.split('.'); parts[whose!.toUpperCase()]![key!] = Number(value); }
for (const skill of skills.length ? skills : ['0.4', '0.6']) for (const [name, roles] of PARTIES) for (const on of [false, true]) {
  if ((process.env.ONLY === 'now' && on) || (process.env.ONLY === 'new' && !on) || (on && !parts.CROWD)) continue;
  if (parts.CROWD) parts.CROWD.on = on;
  const runs = Array.from({ length: +times }, (_, i) => fight(roles, { boss: 'wartlock', seed: i + 1, skill: +skill, walks: 25 })), acts = (a: string) => mean(runs.map(r => r.acts[a] ?? 0)).toFixed(1);
  const row = (get: (r: (typeof runs)[number]) => number[]) => roles.map((_, k) => Math.round(mean(runs.map(r => get(r)[k]!)))).join('/');
  console.log(`sees ${skill}  ${name.padEnd(16)} ${on ? 'new' : 'now'}  won ${runs.filter(r => r.won).length}/${runs.length}  ${String(Math.round(mean(runs.map(r => r.seconds)))).padStart(3)} s  falls ${mean(runs.map(r => r.downs)).toFixed(1)}  hurt ${row(r => r.taken).padEnd(16)} healed ${row(r => r.healed).padEnd(14)} stuns ${mean(runs.map(r => r.stuns)).toFixed(1)}${on ? `  lob ${acts('lob')} great ${acts('great')} hunt ${acts('hunt')}` : ''}`);
}
