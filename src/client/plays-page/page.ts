// The page at /plays: how people play the alpha (rules/plays.ts), for whoever has the family code. Strangers' browsers sent it, so it only ever goes in as plain text.
import { ALPHA } from '../../rules/alpha';
import { isImpKind } from '../../rules/features/feel-try';
import { kindOf } from '../../rules/features/kinds';
import { itemInfo, RECIPES, type ItemId } from '../../rules/items';
import { Land } from '../../rules/land';
import { HOME, isLandName, LANDS, type LandName } from '../../rules/lands';
import { PLAYS_PATH, SPOT, sumUp, type Deed, type KeptPlay, type Summary } from '../../rules/plays';
import { prototypeOfAlpha } from '../../rules/reports';
import { isThingKind, thingInfo } from '../../rules/things';
import { enter } from '../connection';
import { subbiomesOn, type Subbiome } from '../subbiomes';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...inside: (string | Node)[]) => { const e = document.createElement(tag); e.className = className; e.append(...inside); return e; };
const say = (text: string) => { get('say').textContent = text; };
const LOST = 'The server doesn’t answer right now. Try again in a moment.';
/** Where a spot opens, as on the page with the reports. */
const GAME = ALPHA ? prototypeOfAlpha(location.hostname) : location.origin;
const MOST_ROWS = 25;

const long = (seconds: number) => (seconds < 90 ? `${Math.round(seconds)} s` : seconds < 5400 ? `${Math.round(seconds / 60)} min` : `${(seconds / 3600).toFixed(1)} h`);
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const RUNS = { well: 'Runs well', okay: 'Playable', badly: 'Too slow' } as const;
const BOSSES: Record<string, string> = { wartlock: 'The Wartlock', seamantis: 'The Seamantis', bellwether: 'The Bellwether', knightshift: 'Brightbeard', snufferer: 'The Pandragon' };
const DID: Record<Exclude<Deed, 'goal'>, string> = { beat: 'Beat', boss: 'Boss beaten', lost: 'Lost all hearts to', puzzle: 'Solved puzzle', built: 'Put down', made: 'Crafted', level: 'Came to level', got: 'Got', wants: 'Picked as next patch', took: 'Got the picked patch', board: 'Opened the patchwork', sewing: 'Seconds at the patchwork', sewn: 'Sewed on', moved: 'Changed the patchwork', chain: 'Set off in a chain', xp: 'XP from', near: 'Seconds with a friend near' };
function nameOf(what: Deed, id: string): string {
  if ((what === 'beat' || what === 'lost') && isImpKind(id)) return upper(kindOf({ kind: id }).one);
  if (what === 'boss' || (what === 'lost' && id in BOSSES)) return BOSSES[id] ?? id;
  if (what === 'built' && isThingKind(id)) return thingInfo(id).name;
  if (what === 'made' && Object.hasOwn(RECIPES, id)) try { return itemInfo(id as ItemId).name; } catch { /* a recipe that makes no item of its name */ }
  return upper(id.replaceAll('_', ' '));
}

/** The names of places are worked out from the land, which takes a few seconds, so they come after everything else. */
const named = new Map<LandName, Subbiome[]>();
function placeName(land: string, x: number, z: number): string | null {
  const all = isLandName(land) ? named.get(land) : undefined;
  if (!all?.length) return null;
  const far = (s: Subbiome) => Math.hypot(s.at.x - x, s.at.z - z);
  return all.reduce((a, b) => (far(b) < far(a) ? b : a)).name;
}
interface Column { head: string; number?: true }
function table(title: string, note: string, columns: readonly Column[], rows: readonly (readonly (string | Node)[])[]) {
  const head = make('tr', '', ...columns.map(c => make('th', c.number ? 'n' : '', c.head)));
  return make('section', 'card', make('h2', '', title), make('p', 'note', note), rows.length ? make('div', 'wide', make('table', '', make('thead', '', head), make('tbody', '', ...rows.map(r => make('tr', '', ...r.map((cell, i) => (cell instanceof HTMLTableCellElement ? cell : make('td', columns[i]!.number ? 'n' : '', cell)))))))) : make('p', '', 'Nothing yet.'));
}
const bar = (share: number, tells: string) => { const i = make('i'), cell = make('td', 'bar', i); i.style.width = `${Math.max(0, Math.min(1, share)) * 100}%`; cell.title = tells; return cell; };

function draw(s: Summary) {
  if (!s.players) { get('all').replaceChildren(); say('Nobody who agreed has played in this time yet.'); return; }
  say('');
  const tile = (value: string, label: string) => make('div', 'card', make('b', '', value), make('span', '', label));
  const spot = (land: string, x: number, z: number) => {
    const a = make('a', '', placeName(land, x + SPOT / 2, z + SPOT / 2) ?? `${x + SPOT / 2}, ${z + SPOT / 2}`);
    if (GAME) { a.href = `${GAME}/?${new URLSearchParams({ alone: '', world: HOME, at: `${x + SPOT / 2},${z + SPOT / 2}` })}`; a.target = '_blank'; a.rel = 'noopener'; }
    return make('td', '', a, make('small', '', `around ${x + SPOT / 2}, ${z + SPOT / 2}`));
  };
  const good = s.computers.filter(c => c.runs === 'well').reduce((sum, c) => sum + c.seconds, 0), all = s.computers.reduce((sum, c) => sum + c.seconds, 0), most = s.places[0]?.seconds ?? 1;
  const stops = [...s.places].filter(p => p.stopped).sort((a, b) => b.stopped - a.stopped);
  get('all').replaceChildren(
    make('div', 'tiles', tile(String(s.players), 'players'), tile(long(s.seconds), 'played in all'), tile(long(s.usual), 'usual time per player (half play longer)'), tile(all ? `${Math.round(good / all * 100)}%` : '–', 'of the time it ran well')),
    table('How far players get', 'Every goal in the order in which players come to it. “Stopped here” had this goal when they last played, so a high number shows where people get stuck or lose interest.',
      [{ head: 'Goal' }, { head: 'Came this far' }, { head: 'Players', number: true }, { head: 'Stopped here', number: true }],
      s.steps.map(g => [g.goal, bar(g.came / s.players, `${g.came} of ${s.players} players`), String(g.came), String(g.stopped)])),
    table('Where players stopped', 'Where they were when they last played. Open a place to see it on the prototype.', [{ head: 'Place' }, { head: 'Share of players' }, { head: 'Players', number: true }],
      stops.slice(0, MOST_ROWS).map(p => [spot(p.land, p.x, p.z), bar(p.stopped / s.players, `${p.stopped} of ${s.players} players`), String(p.stopped)])),
    table('How smoothly it runs', 'The slowest computers first. 60 pictures a second is perfect, and below 25 it is hard to play. A stutter is a short stop that people see.',
      [{ head: 'Graphics chip and browser' }, { head: '' }, { head: 'Pictures a second', number: true }, { head: 'Stutters a minute', number: true }, { head: 'Players', number: true }, { head: 'Played', number: true }],
      s.computers.map(c => [make('td', '', c.chip, make('small', '', c.browser)), make('td', 'runs', RUNS[c.runs]), String(Math.round(c.rate)), c.stutters.toFixed(1), String(c.players), long(c.seconds)])),
    table('Where players spend their time', 'The time of all players together.', [{ head: 'Place' }, { head: 'Time' }, { head: '', number: true }, { head: 'Players', number: true }],
      s.places.filter(p => p.seconds > 0).slice(0, MOST_ROWS).map(p => [spot(p.land, p.x, p.z), bar(p.seconds / most, long(p.seconds)), long(p.seconds), String(p.players)])),
    table('What players do', 'Fights, puzzles, building and crafting.', [{ head: 'What' }, { head: '' }, { head: 'Times', number: true }, { head: 'Players', number: true }],
      s.did.map(d => [DID[d.what as Exclude<Deed, 'goal'>], nameOf(d.what, d.id), String(d.times), String(d.players)])),
  );
}

let asked = 0;
async function look() {
  const mine = ++asked;
  try {
    const answer = await fetch(`${PLAYS_PATH}?days=${get<HTMLSelectElement>('days').value}`, { cache: 'no-store', signal: AbortSignal.timeout(60_000) });
    if (answer.status === 401) { get('enter').hidden = false; say('Type the family code once to open this page.'); return; }
    if (!answer.ok) throw new Error(String(answer.status));
    const plays = (await answer.text()).split('\n').filter(Boolean).map(line => JSON.parse(line) as KeptPlay), sum = sumUp(plays);
    if (mine !== asked) return;
    get('enter').hidden = true; get('when').hidden = false;
    draw(sum);
    const lands = [...new Set(plays.map(p => p.land))].filter(isLandName).filter(land => !named.has(land));
    if (!lands.length) return;
    // First what is there already gets onto the screen.
    await new Promise(done => setTimeout(done, 100));
    for (const land of lands) try { named.set(land, subbiomesOn(new Land(LANDS[land]()), true)); } catch (error) { console.warn('No names for the places', error); named.set(land, []); }
    if (mine === asked) draw(sum);
  } catch (error) { console.warn(error); say(LOST); }
}
get('days').addEventListener('change', () => void look());
get('enter').addEventListener('submit', event => {
  event.preventDefault();
  void enter(get<HTMLInputElement>('code').value).then(state => {
    if (state === 'inside') { get<HTMLInputElement>('code').value = ''; void look(); } else say(state === 'wrong-code' ? 'That isn’t the family code.' : state === 'wait' ? 'Too many tries. Wait a minute, then try again.' : LOST);
  });
});
void look();
