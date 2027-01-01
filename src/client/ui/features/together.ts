// The panel of the page where several people fight the camps together (/?test=together). What it shows comes from the server (client/allies/together.ts), and whatever anybody presses there counts for everyone.
import { buildCards, BUILDS, mine, TOGETHER } from '../../together';
import { CAMPS, IN_ORDER } from '../../../rules/features/isles';
import type { IsleNews } from '../../../rules/features/camp-grounds/stage';
import { useDread } from '../../../rules/features/kinds/dread';
import { setHarder } from '../../../rules/features/kinds/ranks';
import type { IsleId } from '../../../rules/isles-land';
import type { TogetherNews } from '../../../rules/together';
import { fightOf } from '../../fight';
import { wayTo } from '../../allies/way';
import { watchFight } from './fight-watch';
import { side, type StartScreen } from './screen';
import './isles.css';

const STRENGTHS = [[-2, 'Much easier'], [-1, 'Easier'], [0, 'Planned'], [1, 'Harder']] as const;
const ALLIES = [['healer', 'Healer ally'], ['tank', 'Tank ally'], ['damage', 'Damage ally']] as const;
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name = '', text = '') => { const e = document.createElement(tag); e.className = name; e.textContent = text; return e; };

export const togetherTry: StartScreen = app => {
  if (!TOGETHER) return {};
  // The page draws by the same rules as the server fights.
  setHarder(1); useDread(true);
  const small = matchMedia('(max-width: 740px), (max-height: 500px)').matches;
  let news: TogetherNews | null = null, state: Extract<IsleNews, { t: 'state' }> | null = null, began = 0, took: number | null = null;
  const ask = (what: Record<string, unknown>) => app.ask('testing', what), panel = make('div', 'isles-try together-try'), box = make('details'), title = make('summary'), about = make('p'), says = make('p', 'says'), row = make('div', 'row'), all = make('div', 'all'), who = make('div'), marks: (() => void)[] = [];
  panel.id = 'isles-try'; box.open = !small;
  const button = (text: string, act: () => void, on?: () => boolean) => { const b = make('button', '', text); b.type = 'button'; b.addEventListener('click', () => { act(); b.blur(); }); if (on) marks.push(() => b.setAttribute('aria-pressed', String(on()))); return b; };
  const go = (isle: IsleId) => ask({ isle }), step = (by: number) => { if (news) go(IN_ORDER[(IN_ORDER.indexOf(news.isle) + by + IN_ORDER.length) % IN_ORDER.length]!); };
  const next = button('Next camp', () => step(1));
  row.append(button('Start over', () => { if (news) go(news.isle); }), next);
  all.append(button('‹', () => step(-1)), ...IN_ORDER.map((id, i) => { const b = button(String(i + 1), () => go(id), () => news?.isle === id); b.title = CAMPS[id].name; return b; }), button('›', () => step(1)));
  const mineNow = () => news?.people.find(p => p.id === app.game.you), cards = buildCards(() => { const me = mineNow(); return me ? me.next ?? me.build : mine.who?.build ?? null; }, build => { if (mine.who) mine.who.build = build; ask({ build }); });
  const strong = make('div', 'picks'), fills = make('div', 'picks');
  strong.append(make('b', 'strength', 'Enemies'), ...STRENGTHS.map(([ranks, text]) => button(text, () => { if (news) ask({ isle: news.isle, ranks }); }, () => news?.ranks === ranks)));
  fills.append(make('b', 'strength', 'Your group'), button('Fill up to the camp\u2019s size', () => ask({ fills: true }), () => news?.fills === true), button('Only us', () => ask({ fills: false }), () => news?.fills === false && !news.roles.length));
  const allies = make('div', 'picks');
  allies.append(make('b', 'strength', 'Computer allies'), ...ALLIES.map(([role, text]) => button(text, () => { if (news) ask({ ally: role, on: !news.roles.includes(role) }); }, () => news?.roles.includes(role) === true)));
  const build = make('div', 'picks'); build.append(make('b', 'strength', 'Your build'), cards.all);
  const keys = make('p', 'keys', 'I: weapons and other gear. P: patchwork. You have all of it, and can change it at any time.');
  box.append(title, about, keys, row, all, allies, build, fills, strong, who); panel.append(box, says); side().append(panel);
  const clock = () => { const s = Math.max(0, Math.floor(((took ?? performance.now()) - began) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const show = () => {
    if (!news) return;
    const camp = CAMPS[news.isle];
    title.textContent = `${IN_ORDER.indexOf(news.isle) + 1}. ${camp.name}`; about.textContent = `${camp.line} Made for ${camp.group} people.`;
    who.replaceChildren(...news.people.map(p => make('p', 'who', `${p.name}: ${BUILDS[p.build][0]}${p.next ? `, then ${BUILDS[p.next][0]} when the camp starts over` : ''}`)), ...(news.allies.length ? [make('p', 'who', `Computer: ${news.allies.join(', ')}`)] : []));
    cards.mark(); for (const m of marks) m();
  };
  window.setInterval(() => { if (news) says.textContent = state ? `${state.says}${state.left ? ` ${state.left} ${state.left === 1 ? 'enemy' : 'enemies'} left.` : ''} ${clock()}` : clock(); }, 250);
  // For a script that plays a camp through: where everyone is and how the enemies are.
  const fight = fightOf(app.game); watchFight(app);
  Object.assign(window, { campWatch: {
    now: () => { const { x, z } = app.game.position; return { x, z, camp: news?.isle, says: state?.says ?? '', left: state?.left ?? null, done: state?.done ?? false, foes: [...fight.imps.values()].filter(i => i.hp > 0 && i.state !== 'dead').map(({ id, kind, hp, x, z }) => ({ id, kind, hp, x, z })), health: fight.health, down: [...fight.down], you: app.game.you }; },
    ask: (feature: 'combat', what: Record<string, unknown>) => app.ask(feature, what),
    way: (x: number, z: number, near: number) => wayTo(app.game.land, app.game.position, { x, z }, near, 60_000),
  } });
  return {
    news(heard) {
      const m = heard as unknown as IsleNews | TogetherNews;
      if (m.t === 'begin') { state = null; took = null; }
      else if (m.t === 'state') { state = m; if (m.done) took ??= performance.now(); }
      else if (m.t === 'together') { news = m; began = performance.now() - m.since; show(); }
    },
  };
};
