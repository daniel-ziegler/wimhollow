import { WEAPONS, type WeaponName } from '../../src/rules/features/combat';
import { finishersOf, nameOf } from './finishers';

const [only = '', seconds = '40'] = process.argv.slice(2), names = (only ? only.split(',') : Object.keys(WEAPONS)) as WeaponName[];
const all = names.map(weapon => ({ weapon, ...finishersOf(weapon, Number(seconds)) })).sort((a, b) => b.perMinute - a.perMinute);
console.log(`${'Held left click, no patches'.padEnd(28)} blows  seconds  a minute  Finisher / usual blow  share of damage  damage a second`);
for (const { weapon, blows, every, perMinute, times, share, second } of all) console.log(`${nameOf(weapon).padEnd(28)} ${String(blows).padStart(5)}  ${every.toFixed(2).padStart(7)}  ${perMinute.toFixed(1).padStart(8)}  ${`${times.toFixed(1)} times`.padStart(21)}  ${`${Math.round(share * 100)}%`.padStart(15)}  ${second.toFixed(1).padStart(15)}`);
process.exit(0);
