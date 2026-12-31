// Only for the experiment in rules/features/blows.ts: "npm run balance -- --blows 6" fights with every order of three blows. LONG=4 takes four, DAZE=0 leaves out what a slam does for a stab, and LIT=1 tries Fire on each blow.
import './tries';
import { arena, type Fight, type Habit } from './arena';
import { BLOW_IDS, DAZED, KINDS, layBlows, readBlows, writeBlows, type Slot } from '../../src/rules/features/blows';
import { boardWith, buildFrom, type Row } from '../../src/rules/features/build';
import { boardOfFeel } from '../../src/rules/features/feel-try';
import { wornOn } from '../../src/rules/patchwork';

const [, , count = '6'] = process.argv, long = Number(process.env.LONG ?? 3), many = <T>(n: number, foe: T): T[] => Array.from({ length: n }, () => foe);
if (process.env.DAZE) { DAZED.more = Number(process.env.DAZE); DAZED.on = DAZED.more > 0; }
if (process.env.STUN) DAZED.lasts = DAZED.rests = Number(process.env.STUN);
// SET='slam.usual.damage=11,stab.last.reach=2' tries other numbers.
for (const one of (process.env.SET ?? '').split(',').filter(Boolean)) { const [path, value] = one.split('=') as [string, string], [blow, which, key] = path.split('.') as ['slash', 'usual', 'damage']; (KINDS[blow][which] as Record<string, number>)[key] = Number(value); }
const FIGHTS: Record<string, Fight> = { one: { foes: [['cub', 'champion']], tough: 3 }, six: { foes: many(6, ['imp', 'elite'] as const), tough: 2 }, mixed: { foes: [['cub', 'elite'], ...many(4, ['imp', 'veteran'] as const)], tough: 2 } };
const BARE: Row[] = [['moonsliver', 2, 2, 0], ['blue_pendant', 0, 0, 0], ['leather_boots', 5, 6, 0]], habit: Habit = { right: 'never', dash: 'away', charge: true };
const chains: (readonly Slot[] | null)[] = process.env.CHAINS ? process.env.CHAINS.split(',').map(readBlows) : [null];
if (!process.env.CHAINS) for (let n = 0; n < 3 ** long; n++) chains.push(Array.from({ length: long }, (_, i) => ({ blow: BLOW_IDS[Math.floor(n / 3 ** (long - 1 - i)) % 3]!, lit: false })));
const fire = boardOfFeel({ weapon: 'moonsliver', offhand: null, pendant: 'yellow_pendant', boots: 'leather_boots', joints: {}, turns: ['fire.weapon'] } as never)!.pieces.map(({ item, x, y, turn }) => [item, x, y, turn] as Row).sort((a, b) => Number(b[0] === 'moonsliver') - Number(a[0] === 'moonsliver'));
const rows = process.env.LIT ? fire : BARE;
const { elements, embers = [] } = buildFrom(boardWith(rows), wornOn(boardWith(rows))).slots.weapon!;
if (process.env.LIT && !elements.length && !embers.length) throw new Error('No Fire on the sword');
const out = chains.map(chain => { layBlows(chain); return { name: chain ? writeBlows(chain) : 'own', all: Object.values(FIGHTS).map(f => { const runs = Array.from({ length: +count }, (_, i) => arena(rows, f, habit, i + 1)); return { s: runs.reduce((n, r) => n + r.seconds, 0) / runs.length, lost: runs.reduce((n, r) => n + r.lost, 0) / runs.length }; }) }; });
const best = Object.keys(FIGHTS).map((_, i) => Math.min(...out.map(o => o.all[i]!.s)));
console.log(`           ${Object.keys(FIGHTS).map(f => f.padStart(14)).join('')}    worst of the three, next to the best there`);
for (const o of out.map(o => ({ ...o, worst: Math.max(...o.all.map((a, i) => a.s / best[i]!)) })).sort((a, b) => a.worst - b.worst)) console.log(`${o.name.padEnd(11)}${o.all.map((a, i) => `${a.s.toFixed(1).padStart(6)}s ${(a.s / best[i]!).toFixed(2)}`.padStart(14)).join('')}    ${o.worst.toFixed(2)}`);
