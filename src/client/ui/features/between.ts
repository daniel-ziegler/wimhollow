// The page for trying a draft of the patchwork (SHOW=between): ways to play as ready boards, whom to fight, switches for the rules, and what one piece just set off in another.
// The rules themselves are in rules/features/between.ts.
import './between.css';
import { MOMENT, RULES, setRules, type Asked, type BetweenNews, type Rules, type WayName } from '../../../rules/features/between';
import type { FoesName } from '../../../rules/features/offhands-try';
import { ITEMS, WEAR_SLOTS, type ItemId } from '../../../rules/items';
import { BETWEEN } from '../../../rules/patchwork';
import { fightOf } from '../../fight';
import { draftTips } from '../tip';
import type { TipText } from '../tips';
import { hitNumbers } from './hit-numbers';
import { side, type App, type StartScreen } from './screen';

const TRYING = __TRY__.includes('show=between');
const WAYS: Record<WayName, { name: string; tank: boolean; how: string }> = {
  blocks: { name: 'Blocks well', tank: false, how: 'Raise the shield just before a blow lands. Each combo you finish makes the shield ready sooner, and your next whole block heals you.' },
  dodges: { name: 'Dodges well', tank: false, how: 'Dash often: you have two dashes, and the sword pays for them. Shield and pendant pay for the sword.' },
  behind: { name: 'Behind a tank', tank: true, how: 'A friend takes the blows. Shield, boots and pendant all pay for the sword, so just keep hitting.' },
  today: { name: 'Today’s best five', tank: false, how: 'The patches and rules as they are in the game now, to compare.' },
};
const FIGHTS: Record<FoesName, string> = { imps: '30 imps', mixed: 'Mixed group', wartlock: 'The Wartlock' };
const SWITCHES: { key: keyof Omit<Rules, 'between'>; name: string; off: string; on: string }[] = [
  { key: 'prices', name: 'Prices', on: 'The piece behind pays', off: 'Nobody pays, as today' },
  { key: 'copies', name: 'Several of the same', on: 'As many as you like', off: 'One of each, as today' },
  { key: 'oneHeart', name: 'Hearts', on: 'One, +25 for each piece it touches', off: 'Many, +40 each, as today' },
];

/** What the tooltips of the draft's patches say. */
function tips(): { readonly [I in ItemId]?: TipText } {
  if (!BETWEEN.on) return {};
  const { prices, oneHeart } = RULES, few = `once every ${MOMENT.every / 1000} s at most`, charm = (pockets: number, ...does: string[]): TipText => ({ is: `Charm · ${pockets} ${pockets === 1 ? 'pocket' : 'pockets'}`, does }), pays = 'The piece behind pays: a main hand with 25% of its damage, anything else with waits half again as long. Each piece can pay for one patch.';
  return {
    bramble_thorn: prices ? charm(1, 'In front: +40% damage and healing.', pays, 'With nothing behind it: +15%, for free.') : charm(1, 'In front: +20% damage and healing.'),
    quick_feather: prices ? charm(1, 'In front: +35% speed.', pays, 'With nothing behind it: +12%, for free.') : charm(1, 'In front: +20% speed.'),
    twin_cherry: prices ? charm(2, 'In front: happens a second time, at half strength.', pays, 'It needs a piece behind it.') : charm(2, 'In front: happens a second time, at half strength.'),
    firefly: charm(1, `Whenever you use the piece behind it, the next use of the one in front is 60% stronger, ${few}.`),
    queen_bee: charm(1, `Whenever you use the piece behind her, the one in front is ready ${MOMENT.sooner / 1000} s sooner, ${few}.`),
    balm_leaf: charm(1, `Whenever you use the piece behind it, the next use of the one in front also heals you and friends close by for 8, ${few}.`),
    ladybird: charm(1, 'On both sides: +10% damage and healing, for free.'),
    ...(oneHeart && { quilted_heart: { is: 'Heart · 1 pocket', does: ['+25 health for each piece of gear that it touches.'] } }),
  };
}

function page(app: App) {
  const small = matchMedia('(max-width: 740px), (max-height: 500px)').matches;
  let way: WayName = 'blocks', foes: FoesName | null = null, last: FoesName = 'imps', tank = false;
  document.body.classList.add('trying-between');
  draftTips(tips);
  const box = document.createElement('div'); box.className = 'between-try';
  const marks: (() => void)[] = [], mark = () => { for (const m of marks) m(); };
  const button = (text: string, act: () => void, is?: () => boolean) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', () => { act(); mark(); b.blur(); }); if (is) marks.push(() => b.setAttribute('aria-pressed', String(is()))); return b; };
  const group = (title: string, ...inside: HTMLElement[]) => { const part = document.createElement('div'), head = document.createElement('strong'), row = document.createElement('div'); head.textContent = title; row.className = 'picks'; row.append(...inside); part.append(head, row); return part; };
  const send = (asked: Asked) => app.ask('testing', { between: { ...asked } });
  const begin = (whom: FoesName | null) => { foes = whom; if (whom) { last = whom; numbers.clear(); } send({ fight: whom, tank }); };
  const how = document.createElement('p'); how.className = 'how';
  marks.push(() => { how.textContent = WAYS[way].how; });
  const load = (to: WayName) => { way = to; ({ tank } = WAYS[to]); app.ask('testing', { way: to }); begin(foes); };
  const see = button('Open the patchwork', () => { begin(null); app.ask('testing', { sees: true }); });
  see.className = 'see';
  box.append(see, group('A ready patchwork', ...(Object.keys(WAYS) as WayName[]).map(w => button(WAYS[w].name, () => load(w), () => way === w))), how);
  const fights = group('Fight', ...(Object.keys(FIGHTS) as FoesName[]).map(f => button(FIGHTS[f], () => { begin(f); if (small) box.hidden = true; closeBag(); }, () => foes === f)), button('Nobody', () => begin(null), () => !foes),
    button('A friend takes the blows', () => { tank = !tank; begin(foes ?? last); }, () => tank));
  box.append(fights);
  const marksAre = document.createElement('p'); marksAre.className = 'marks';
  marksAre.innerHTML = '<span><i class="gains"></i>gains</span><span><i class="pays"></i>pays</span><span><i class="sets"></i>sets it off</span>';
  box.append(marksAre);
  const rules = document.createElement('details'), title = document.createElement('summary'); title.textContent = 'Rules to switch'; rules.append(title);
  for (const s of SWITCHES) {
    const b = button('', () => {
      setRules({ ...RULES, between: true, [s.key]: !RULES[s.key] });
      // The page lays its board again, so that everything on it is counted by the new rules.
      begin(foes);
    });
    b.className = 'switch'; b.setAttribute('role', 'switch');
    marks.push(() => { const on = RULES[s.key]; b.setAttribute('aria-checked', String(on)); b.disabled = !RULES.between; b.innerHTML = `<b>${s.name}</b><span>${on ? s.on : s.off}</span><i></i>`; });
    rules.append(b);
  }
  box.append(rules);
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

export const between: StartScreen = app => {
  if (!TRYING) return {};
  const trying = page(app), fight = fightOf(app.game);
  /** The slots left of the bar. */
  const slotAt = (slot: string) => document.querySelector<HTMLElement>(`#worn [data-wear="${slot}"]`);
  let lit: readonly string[] = [];
  return {
    changed() { trying.mark(); },
    news(news) {
      const m = news as BetweenNews;
      if ('lit' in m) { lit = m.lit; return; }
      if ('shield' in m) { fight.shieldAgain = { until: performance.now() + m.shield, every: m.every }; return; }
      const a = slotAt(m.moment.back)?.getBoundingClientRect(), b = slotAt(m.moment.front)?.getBoundingClientRect();
      if (!a || !b) return;
      // A light hops from the piece that set it off to the other one.
      const spark = document.createElement('i'), x = (r: DOMRect) => r.left + r.width / 2, y = a.top + a.height * 0.3;
      spark.className = 'between-spark'; spark.title = ITEMS[m.moment.item].name;
      document.getElementById('hud')!.append(spark);
      void spark.animate([{ transform: `translate(${x(a)}px, ${y}px)` }, { transform: `translate(${(x(a) + x(b)) / 2}px, ${y - 46}px) scale(1.5)`, offset: 0.5 }, { transform: `translate(${x(b)}px, ${y}px)` }], { duration: 420, easing: 'ease-in-out' }).finished.then(() => spark.remove(), () => spark.remove());
    },
    frame(now) {
      trying.frame(now);
      for (const slot of WEAR_SLOTS) slotAt(slot)?.classList.toggle('set-off', lit.includes(slot));
    },
  };
};
