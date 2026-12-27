// The page for trying a draft of the patchwork (SHOW=between): ways to play as ready boards, whom to fight, switches for the rules, and what one piece just set off in another.
// The rules themselves are in rules/features/between.ts.
import './between.css';
import { MOMENT, RULES, setRules, type Asked, type BetweenNews, type Rules, type WayName } from '../../../rules/features/between';
import type { FoesName } from '../../../rules/features/offhands-try';
import { ITEMS, WEAR_SLOTS, type ItemId } from '../../../rules/items';
import { BETWEEN, REACH } from '../../../rules/patchwork';
import { fightOf } from '../../fight';
import { row } from '../board-text';
import { draftTips } from '../tip';
import type { TipText } from '../tips';
import { hitNumbers } from './hit-numbers';
import { side, type App, type StartScreen } from './screen';

const TRYING = __TRY__.includes('show=between');
const WAYS: Record<WayName, { name: string; tank: boolean; how: string }> = {
  bugs: { name: 'Swarm of bugs', tank: false, how: 'New: the Beehive doubles every bug near it. Block, dash and swing in turn, so that each triggers the next.' },
  coal: { name: 'Hot coal', tank: false, how: 'New: the Waking Coal strengthens sword and pendant, but patches that touch it stop working. Penalties: longer cooldowns on shield and boots.' },
  blocks: { name: 'Blocks well', tank: false, how: 'Raise the shield just before a hit. Full combos and dashes shorten its cooldown, and your next combo heals you.' },
  dodges: { name: 'Dodges well', tank: false, how: 'You can dash twice in a row, and a full combo makes the next dash heal you. Penalty: a longer cooldown on the shield.' },
  behind: { name: 'Behind a tank', tank: true, how: 'A friend takes the hits, so you can go for damage. Penalties: longer cooldowns on shield and boots.' },
  today: { name: 'Today’s best five', tank: false, how: 'The patches and rules as they are in the game now, to compare.' },
};
const FIGHTS: Record<FoesName, string> = { imps: '30 imps', mixed: 'Mixed group', wartlock: 'The Wartlock' };
const SWITCHES: { key: keyof Omit<Rules, 'between'>; name: string; off: string; on: string }[] = [
  { key: 'prices', name: 'Penalties', on: 'On', off: 'Off, as today' },
  { key: 'copies', name: 'Several of the same', on: 'Allowed', off: 'One of each, as today' },
  { key: 'hearts', name: 'Hearts', on: '+30 each, less when close together', off: '+40 each, as today' },
];

/** What the tooltips of the draft's patches say. */
function tips(): { readonly [I in ItemId]?: TipText } {
  if (!BETWEEN.on) return {};
  const { prices, hearts } = RULES, limit = `once every ${MOMENT.every / 1000} s`, both = 'damage and healing', front = (text: string) => row('gains', 'Bonus', text), trigger = row('sets', 'Trigger', 'using the gear at the back'), penalty = row('pays', 'Penalty', 'main hand −25% damage, other gear +50% cooldown'), alone = (text: string) => `<p class="none">Nothing at the back: ${text}</p>`;
  const charm = (pockets: number, ...does: string[]): TipText => ({ is: `Charm · ${pockets} ${pockets === 1 ? 'pocket' : 'pockets'}`, does });
  const bug = (...does: string[]): TipText => ({ is: 'Bug · 1 pocket', does });
  return {
    bramble_thorn: prices ? charm(1, front(`+40% ${both}`), row('pays', 'Sharp left side', 'main hand −25% damage, other gear +50% cooldown, and a patch stops working')) : charm(1, front(`+20% ${both}`)),
    quick_feather: prices ? charm(1, front('+35% speed'), penalty, alone('+12%, no penalty')) : charm(1, front('+20% speed')),
    twin_cherry: prices ? charm(2, front('happens twice, the second at half strength'), penalty, alone('no effect')) : charm(2, front('happens twice, the second at half strength')),
    firefly: bug(trigger, front(`next use +60%, ${limit}`)),
    queen_bee: bug(trigger, front(`ready ${MOMENT.sooner / 1000} s sooner, ${limit}`)),
    balm_leaf: charm(1, trigger, front(`next use also heals 8, ${limit}`)),
    ladybird: bug(front(`+10% ${both}, front and back`)),
    beeswax: { is: 'Area · 3 pockets', does: [row('gains', `Bugs within ${REACH} steps`, 'bonus doubled')] },
    waking_coal: { is: 'Area · 3 pockets', does: [row('gains', `Gear within ${REACH} steps`, `+30% ${both}`), ...(prices ? [row('pays', 'Patches that touch it', 'stop working')] : [])] },
    ...(hearts && { quilted_heart: { is: 'Heart · 1 pocket', does: [row('gains', 'You', '+30 health'), row('pays', `Each heart within ${REACH} steps`, '−10 health')] } }),
  };
}

function page(app: App) {
  const small = matchMedia('(max-width: 740px), (max-height: 500px)').matches;
  let way: WayName = 'bugs', foes: FoesName | null = null, last: FoesName = 'imps', tank = false;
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
  marksAre.innerHTML = '<span><i class="gains"></i>Bonus</span><span><i class="pays"></i>Penalty</span><span><i class="sets"></i>Trigger</span>';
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
