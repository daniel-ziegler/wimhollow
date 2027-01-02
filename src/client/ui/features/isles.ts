// The page where enemy camps are tried (/?test=camps): which camp, alone or with friends, start over, and what is going on. The rules are in rules/features/isles/.
// The bar at the top asks about each camp by itself (newer.ts), because each has a line in fresh-camps.ts.
import { query, REST, TRY } from '../../address';
import { CAMPS, IN_ORDER } from '../../../rules/features/isles';
import { setHarder } from '../../../rules/features/kinds/ranks';
import { BALL, type Camp, type IsleNews } from '../../../rules/features/camp-grounds/stage';
import { isIsle, onIsle, type At, type IsleId } from '../../../rules/isles-land';
import { ITEMS, type ItemId } from '../../../rules/items';
import type { Group } from '../../allies/roles';
import { askAbout, without } from '../answered';
import { describeSetup } from '../setup';
import { fightOf } from '../../fight';
import { watchFight } from './fight-watch';
import { wayTo } from '../../allies/way';
import { alliesTry, groupOf, groupText } from './allies-try';
import { side, type StartScreen } from './screen';
import './isles.css';
import { sliderLine } from './feel-knobs';
import { othersSlider, restSlider } from './others-try';
import { treasureIn } from '../../../rules/features/camp-grounds/treasures';
import { hardMarks } from '../hard-marks';
import { numbersTry } from './source-try';

const HERE = TRY.includes('show=camps'), ENTRY = 'camp-', TICK_MS = 100;
const campOf = (entry: string) => { const id = entry.startsWith(ENTRY) ? entry.slice(ENTRY.length) : ''; return isIsle(id) ? id : null; };
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name = '', text = '') => { const e = document.createElement(tag); e.className = name; e.textContent = text; return e; };

/** How strong the enemies are, next to what the camp is meant to have: so many ranks higher. */
const STRENGTHS: readonly (readonly [number, string, string])[] = [[-1, 'Easier', 'Everyone is one rank lower'], [0, 'Planned', 'How the camp is meant to be'], [1, 'Harder', 'Everyone is one rank higher'], [2, 'Hardest', 'Everyone is two ranks higher']];

/** How a group that plays well and wears what people have by then fares. Measured with the AI groups (docs/guide/league.md). */
const KINDS: Readonly<Record<Camp['kind'], string>> = { struggle: 'A struggle. A good group gets through.', hard: 'Hard. Even a good group loses here now and then.', deadly: 'Deadly. A good group mostly loses here.' };

/** What the overview shows of the wider ones. */
const SEEN: Partial<Record<IsleId, { at: At; wide: number; deep: number }>> = { supper: { at: [0, -4], wide: 38, deep: 40 }, pier: { at: [0, -5], wide: 36, deep: 38 }, ring: { at: [0, -4], wide: 36, deep: 38 }, lair: { at: [0, -5], wide: 40, deep: 46 }, town: { at: [2, -8], wide: 108, deep: 122 }, den: { at: [0, -2], wide: 62, deep: 64 }, watch: { at: [0, -6], wide: 76, deep: 80 }, lamps: { at: [-3, -2], wide: 66, deep: 62 }, harbour: { at: [-3, -2], wide: 60, deep: 60 }, court: { at: [-3, -0.5], wide: 62, deep: 63 },
  shields: { at: [0, -5], wide: 50, deep: 52 }, well: { at: [-0.5, -2.5], wide: 58, deep: 54 }, brothers: { at: [0, -4], wide: 56, deep: 56 }, beds: { at: [0, -3], wide: 54, deep: 56 }, drill: { at: [0, -4], wide: 48, deep: 72 }, tower: { at: [0, -4], wide: 48, deep: 70 }, puffball: { at: [0, -2], wide: 52, deep: 78 } };

export const isles: StartScreen = app => {
  /** What rolls stops people here as on the server, in the world's camps too. */
  const stops = (m: IsleNews) => { if (m.t === 'ball') app.game.land.setBodies(BALL, m.ball ? [m.ball] : []); else if (m.t === 'begin') app.game.land.setBodies(BALL, []); };
  if (!HERE) return { news(heard) { stops(heard as unknown as IsleNews); } };
  // The camps are set for the harder enemies.
  setHarder(1);
  const small = matchMedia('(max-width: 740px), (max-height: 500px)').matches;
  let now: IsleId = [/isle=(\w+)/.exec(TRY)?.[1]].find(isIsle) ?? IN_ORDER[0]!, seen = false, began = performance.now(), took: number | null = null, state: Extract<IsleNews, { t: 'state' }> | null = null;
  const panel = make('div', 'isles-try'), box = make('details'), name = make('summary'), line = make('p'), facts = make('p', 'facts'), kind = make('p'), says = make('p', 'says'), row = make('div', 'row'), all = make('div', 'all'), picks = new Map<IsleId, HTMLButtonElement>();
  panel.id = 'isles-try'; box.open = !small;
  let ranks = Math.max(-2, Math.min(3, Math.round(Number(query.get('ranks'))) || 0));
  const button = (text: string, act: () => void) => { const b = make('button', '', text); b.type = 'button'; b.addEventListener('click', () => { act(); b.blur(); }); return b; };
  /** Whether the group is as large as each camp is meant for, until somebody chooses another size. */
  let fits = true;
  const group = alliesTry(groupOf(query.get('party')), (party, dresses) => { if (party) fits = party.size === CAMPS[now].group; bring(party, dresses); go(now, false); }), bring = (party: Group | null, dress: boolean) => app.ask('testing', { party: party && groupText(party), dress: dress || !party });
  const tell = () => {
    const camp = CAMPS[now], gets = [...(Object.entries({ ...treasureIn(now), ...camp.gives }) as [ItemId, number][]).map(([item, n]) => `${n} × ${ITEMS[item].name}`), ...(camp.rare && !camp.bonus?.includes('rare find') ? ['a rare find'] : [])].join(', ');
    name.textContent = `${IN_ORDER.indexOf(now) + 1}. ${camp.name} (${camp.size})`; line.textContent = camp.line;
    const hard = make('div'); hard.innerHTML = hardMarks(now);
    kind.replaceChildren(make('b', '', `${IN_ORDER.indexOf(now) + 1}. ${camp.name}`), hard, camp.idea, document.createElement('br'), `${KINDS[camp.kind]} Everyone wears gear for level ${camp.level}.`);
    facts.replaceChildren(make('b', '', 'For '), `${camp.people[0]!.toLowerCase()}${camp.people.slice(1)}`, document.createElement('br'), make('b', '', 'Everyone gets '), gets || 'what they dare to go for', ...(camp.bonus ? [document.createElement('br'), camp.bonus] : []));
    for (const [id, b] of picks) b.setAttribute('aria-pressed', String(id === now));
  };
  const clock = () => { const s = Math.floor(((took ?? performance.now()) - began) / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const show = () => { const text = state ? `${state.says}${state.left ? ` ${state.left} ${state.left === 1 ? 'enemy' : 'enemies'} here.` : ''} ${clock()}` : ''; if (says.textContent !== text) says.textContent = text; on.hidden = !state?.done || now === IN_ORDER.at(-1); };
  /** asks: whether the bar at the top asks about it now. */
  function go(id: IsleId, asks = true) {
    if (seen) { seen = false; overlook(); }
    if (id !== now && fits && group.now && group.now.size !== CAMPS[id].group) { group.show({ ...group.now, size: CAMPS[id].group }); bring(group.now, false); }
    now = id; began = performance.now(); took = null; state = null;
    app.ask('testing', { isle: id, ranks }); tell();
    if (asks) askAbout({ id: ENTRY + id, says: CAMPS[id].name });
    if (small) box.open = false;
  }
  /** From above, all at once, to see how it is laid out. */
  const whole = button('Overview', () => { seen = !seen; overlook(); }), overlook = () => { const { x, z } = onIsle(now, SEEN[now]?.at ?? [-4, -1.5]); whole.textContent = seen ? 'Back to you' : 'Overview'; app.look(seen ? { x, z, wide: SEEN[now]?.wide ?? 50, deep: SEEN[now]?.deep ?? 61 } : null); };
  const on = button('Next camp', () => step(1)); on.hidden = true;
  const step = (by: number) => go(IN_ORDER[(IN_ORDER.indexOf(now) + by + IN_ORDER.length) % IN_ORDER.length]!);
  const back = button('‹', () => step(-1)), next = button('›', () => step(1)); back.title = 'The camp before'; next.title = 'The next camp'; back.setAttribute('aria-label', back.title); next.setAttribute('aria-label', next.title);
  IN_ORDER.forEach((id, i) => { const b = button(String(i + 1), () => go(id)); b.title = CAMPS[id].name; b.setAttribute('aria-label', b.title); picks.set(id, b); all.append(b); });
  row.append(button('Start over', () => go(now, false)), whole); all.prepend(back); all.append(next);
  const strong = make('div', 'picks'), levels = STRENGTHS.map(([by, text, title]) => { const b = button(text, () => { ranks = by; press(); go(now, false); }); b.title = title; return { by, b }; });
  const press = () => { for (const { by, b } of levels) b.setAttribute('aria-pressed', String(by === ranks)); };
  strong.append(make('b', 'strength', 'How strong the enemies are'), ...levels.map(l => l.b)); press();
  const busy = make('div', 'feel-knobs'); busy.append(sliderLine(othersSlider, () => {}), sliderLine(restSlider, () => {}));
  const numbers = numbersTry(button);
  // On a phone all of it folds away but the name and what goes on. On a computer the text comes last, where it may be covered.
  if (small) { box.append(name, ...(numbers ? [numbers] : []), kind, all, row, strong, busy, group.element, line, facts); panel.append(box, says, on); } else { box.append(name, line, facts); panel.append(...(numbers ? [numbers] : []), kind, says, on, all, row, strong, busy, group.element, box); } side().append(panel);
  without.loads = { has: id => campOf(id) !== null, go: id => { const camp = campOf(id); if (camp && camp !== now) go(camp, false); } };
  describeSetup(() => ({ link: `/?test=camps&isle=${now}${group.now ? `&party=${groupText(group.now)}` : ''}${ranks ? `&ranks=${ranks}` : ''}`, enemies: STRENGTHS.find(s => s[0] === ranks)?.[1] ?? `${ranks} ranks`, camp: CAMPS[now].name, group: group.now ? groupText(group.now) : 'alone', seconds: Math.round(((took ?? performance.now()) - began) / 1000), says: state?.says ?? '', left: state?.left ?? null, done: state?.done ?? false }));
  tell();
  // For a script that plays a camp through: where everyone is, and which way to go around cliffs and fences.
  const fight = fightOf(app.game); watchFight(app);
  Object.assign(window, { campWatch: {
    now: () => { const { x, z } = app.game.position; return { x, z, camp: now, says: state?.says ?? '', left: state?.left ?? null, done: state?.done ?? false, foes: [...fight.imps.values()].filter(i => i.hp > 0 && i.state !== 'dead').map(({ id, kind, x, z }) => ({ id, kind, x, z })), chests: [...app.game.land.things.values()].filter(t => t.kind === 'camp_chest').map(({ x, z, state }) => ({ x, z, open: !!state.open })) }; },
    get land() { return app.game.land; },
    way: (x: number, z: number, near: number) => wayTo(app.game.land, app.game.position, { x, z }, near, 60_000),
  } });
  let started = false;
  // Once more when people can see it, so that its clock is right. An entry about all camps goes on being asked about.
  window.setInterval(() => {
    if (!started && !document.querySelector('#loading:not(.gone)')) { started = true; if (group.now) bring(group.now, true); go(now, !REST || campOf(REST) !== null); }
    if (started) show();
  }, TICK_MS);
  return {
    news(heard) {
      const m = heard as unknown as IsleNews;
      stops(m);
      if (m.t !== 'state') return;
      state = m; if (m.done) took ??= performance.now();
      show();
    },
  };
};
