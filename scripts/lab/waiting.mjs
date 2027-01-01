// "npm run lab:waiting" says what of the list for trying (/?test=feel) still waits for Tobias: the number in the bar first, then the rest.
// The lines are those of this checkout, so pull `dev` first. The answers come from the server, where the list keeps them, and nothing is changed there. --json is for other scripts.
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';

const from = async file => (await runnerImport(fileURLToPath(new URL(`../../src/${file}`, import.meta.url)))).module;
const { isFirst, ONE_LIST, waitsFor } = await from('client/one-list.ts'), { fitsPhone } = await from('client/phone-list.ts'), { GIVEN } = await from('client/given.ts'), { MARKS_PATH } = await from('rules/marks.ts');
const at = process.argv.indexOf('--url'), address = at < 0 ? null : process.argv[at + 1];
if (!address) { console.error('Say where the list is: npm run lab:waiting -- --url https://…'); process.exit(1); }
const answer = await fetch(new URL(`${MARKS_PATH}?who=tobias`, address));
if (!answer.ok) throw new Error(`The server says ${answer.status}, so what was answered isn't known`);
const { did, undid } = await answer.json(), marks = [...GIVEN.map(([id, round]) => `${id} ${round}`).filter(m => !undid.includes(m)), ...did];
const left = ONE_LIST.filter(f => waitsFor(f, marks)).map(({ id, round = 0, name }) => ({ id, round, name })), first = left.filter(isFirst), more = left.filter(f => !isFirst(f));
if (process.argv.includes('--json')) console.log(JSON.stringify({ first, more, phone: left.filter(fitsPhone).length }, null, 1));
else { const tell = f => console.log(`  ${f.id} ${f.round}  ${f.name}`); console.log(`${first.length} first`); first.forEach(tell); console.log(`${more.length} more, when there is time`); more.forEach(tell); console.log(`${left.filter(fitsPhone).length} of all these can be tried on a phone, under Mobile`); }
