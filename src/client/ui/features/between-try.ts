// The page for trying the patchwork (SHOW=between): ways to play as ready boards, levels, and whom to fight. The boards are in rules/features/between-try.ts.
import './between-try.css';
import { BEGINS_AT, type Asked, type WayName } from '../../../rules/features/between-try';
import type { FoesName } from '../../../rules/features/offhands-try';
import { hitNumbers } from './hit-numbers';
import { side, type App } from './screen';

const WAYS: Record<WayName, { name: string; tank: boolean; how: string }> = {
  own: { name: 'Start empty', tank: false, how: 'As in the game: your gear and two pockets. Each level gives one more pocket, which you put wherever you like.' },
  bugs: { name: 'Swarm of bugs', tank: false, how: 'The Beehive doubles the bonus of every bug near it. Throw your shield, dash and swing in turn, because each of them helps the next.' },
  coal: { name: 'Hot coal', tank: false, how: 'The Hot Coal strengthens sword and pendant, but patches that touch it stop working. Penalties: longer cooldowns on shield and boots.' },
  blocks: { name: 'Throws often', tank: false, how: 'Throw your shield whenever it is ready. Full combos and dashes shorten its cooldown, and your next combo heals you.' },
  dodges: { name: 'Dodges well', tank: false, how: 'You can dash twice in a row, and a full combo makes the next dash heal you. Penalty: a longer cooldown on the shield.' },
  behind: { name: 'Behind a tank', tank: true, how: 'A friend takes the hits, so you can go for damage. Penalties: longer cooldowns on shield and boots.' },
};
const FIGHTS: Record<FoesName, string> = { imps: '30 imps', mixed: 'Mixed group', wartlock: 'The Wartlock' };

export function tryPage(app: App) {
  const small = matchMedia('(max-width: 740px), (max-height: 500px)').matches;
  let level = BEGINS_AT, way: WayName = 'own', foes: FoesName | null = null, last: FoesName = 'imps', tank = false;
  document.body.classList.add('trying-between');
  const box = document.createElement('div'); box.className = 'between-try';
  const marks: (() => void)[] = [], mark = () => { for (const m of marks) m(); };
  const button = (text: string, act: () => void, is?: () => boolean) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', () => { act(); mark(); b.blur(); }); if (is) marks.push(() => b.setAttribute('aria-pressed', String(is()))); return b; };
  const group = (title: string, ...inside: HTMLElement[]) => { const part = document.createElement('div'), head = document.createElement('strong'), row = document.createElement('div'); head.textContent = title; row.className = 'picks'; row.append(...inside); part.append(head, row); return part; };
  const send = (asked: Asked) => app.ask('testing', { between: { ...asked } });
  const begin = (whom: FoesName | null) => { foes = whom; if (whom) { last = whom; numbers.clear(); } send({ fight: whom, tank }); };
  const how = document.createElement('p'); how.className = 'how';
  marks.push(() => { how.textContent = WAYS[way].how; });
  const load = (to: WayName) => { way = to; level = to === 'own' ? BEGINS_AT : 10; ({ tank } = WAYS[to]); app.ask('testing', { way: to }); begin(foes); };
  const see = button('Open the patchwork', () => { begin(null); app.ask('testing', { sees: true }); });
  see.className = 'see';
  box.append(see, group('Patchwork', ...(Object.keys(WAYS) as WayName[]).map(w => button(WAYS[w].name, () => load(w), () => way === w))), how);
  const levels = group('Your level, and your pockets', ...[1, 4, 7, 10].map(l => button(`${l}`, () => { level = l; app.ask('testing', { level: l }); }, () => level === l)));
  const pocketsAre = document.createElement('p'); marks.push(() => { pocketsAre.textContent = `Level ${level} has ${level + 1} pockets. New ones wait beside the patchwork.`; });
  box.append(levels, pocketsAre);
  const fights = group('Fight', ...(Object.keys(FIGHTS) as FoesName[]).map(f => button(FIGHTS[f], () => { begin(f); if (small) box.hidden = true; closeBag(); }, () => foes === f)), button('Nobody', () => begin(null), () => !foes),
    button('A friend takes the blows', () => { tank = !tank; begin(foes ?? last); }, () => tank));
  box.append(fights);
  const marksAre = document.createElement('p'); marksAre.className = 'marks';
  marksAre.innerHTML = '<span><i class="gains"></i>Bonus</span><span><i class="pays"></i>Penalty</span><span><i class="sets"></i>Triggered by</span>';
  box.append(marksAre);
  side().append(box);
  const toggle = button('Boards and fights', () => { box.hidden = !box.hidden; });
  toggle.className = 'between-toggle';
  side().append(toggle);
  if (small) box.hidden = true;
  mark();
  const numbers = hitNumbers(app);
  const closeBag = () => { if (document.querySelector('#bag:not([hidden])')) dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })); };
  /** The bag fills the page, so all this folds away whenever it opens, and comes back after. */
  let inBag = false;
  return {
    mark,
    frame(now: number) {
      const open = !!document.querySelector('#bag:not([hidden])');
      if (open !== inBag) { inBag = open; document.body.classList.toggle('in-bag', open); box.hidden = open || small; if (open) side().inert = false; }
      numbers.frame(now);
    },
  };
}
