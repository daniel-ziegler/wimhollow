// The page for trying a draft of the patchwork (SHOW=between): ways to play as ready boards, whom to fight, switches for the rules, and what one piece just set off in another.
// The rules themselves are in rules/features/between.ts.
import './between.css';
import { BEGINS_AT, MOMENT, RULES, setRules, type Asked, type BetweenNews, type Rules, type WayName } from '../../../rules/features/between';
import type { FoesName } from '../../../rules/features/offhands-try';
import { ITEMS, WEAR_SLOTS, type ItemId } from '../../../rules/items';
import { BETWEEN, REACH } from '../../../rules/patchwork';
import { fightOf } from '../../fight';
import { row } from '../board-text';
import { draftTips, draftWords } from '../tip';
import type { TipText } from '../tips';
import { hitNumbers } from './hit-numbers';
import { side, type App, type StartScreen } from './screen';

const TRYING = __TRY__.includes('show=between');
const WAYS: Record<WayName, { name: string; tank: boolean; how: string }> = {
  own: { name: 'Start empty', tank: false, how: 'As in the game: your gear and two pockets. Each level gives one more pocket, which you put wherever you like.' },
  bugs: { name: 'Swarm of bugs', tank: false, how: 'The Beehive doubles the bonus of every bug near it. Block, dash and swing in turn, because each of them helps the next.' },
  coal: { name: 'Hot coal', tank: false, how: 'The Waking Coal strengthens sword and pendant, but patches that touch it stop working. Penalties: longer cooldowns on shield and boots.' },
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

/** What each patch does, in plain words. */
function words(): { readonly [I in ItemId]?: string } {
  const { prices, hearts } = RULES, back = ' The gear at its back gets worse for it.';
  return {
    beeswax: 'Makes bugs near it twice as good. Bugs are the Ladybird, Firefly, Queen Bee and Shy Snail. Without a bug close by, it does nothing.',
    waking_coal: `Makes all gear near it stronger.${prices ? ' It is too hot for other patches: those right beside it stop working.' : ''}`,
    bramble_thorn: `Makes the gear in front of it hit harder.${prices ? ' Its left side is sharp, so leave that empty.' : ''}`,
    quick_feather: `Makes the gear in front of it faster.${prices ? back : ''}`,
    twin_cherry: `The gear in front of it does its thing twice.${prices ? back : ''}`,
    firefly: 'Lies between two pieces of gear. When you use the one at its back, the one in front does 60% more damage the next time. Say you dash, and then your sword hits harder.',
    queen_bee: 'Lies between two pieces of gear. When you use the one at its back, the one in front is ready again 1 second sooner. Say you dash, and then your pendant is ready sooner.',
    balm_leaf: 'Lies between two pieces of gear. When you use the one at its back, the one in front also heals 8 the next time. Say you block, and then your next combo heals.',
    ladybird: 'Makes the gear at both of its ends a little stronger.',
    shy_snail: 'Makes the gear in front of it stronger. It likes to be alone: more empty pockets beside it are better.',
    puffcap: 'Gives gear more range. It has two arrows, so it can help two pieces.',
    grumpy_stone: 'Makes the gear in front of it much stronger, but slower.',
    magpie_nest: 'Collects patches: the more of them touch the nest, the stronger the gear in front of it.',
    acorn_rattle: 'Enemies go for you more because of the gear in front of it. F turns it over, and then they go for you less.',
    bluebell: 'Enemies go for you more, whatever you use. F turns it over, and then they go for you less.',
    root_knot: 'Makes room for two more patches on the gear in front of it.',
    quilted_heart: `Gives you more health.${hearts ? ' Hearts close together give less, so spread them out.' : ''}`,
  };
}
/** What the tooltips of the draft's patches say. */
function tips(): { readonly [I in ItemId]?: TipText } {
  if (!BETWEEN.on) return {};
  const { prices, hearts } = RULES, both = 'damage and healing', front = (text: string) => row('gains', 'Bonus', text), seconds = `<p class="none">This can happen once every ${MOMENT.every / 1000} seconds.</p>`, penalty = row('pays', 'Penalty', 'main hand −25% damage, other gear +50% cooldown'), alone = (text: string) => `<p class="none">Nothing at the back: ${text}</p>`;
  const charm = (pockets: number, ...does: string[]): TipText => ({ is: `Charm · ${pockets} ${pockets === 1 ? 'pocket' : 'pockets'}`, does });
  const bug = (...does: string[]): TipText => ({ is: 'Bug · 1 pocket', does });
  return {
    bramble_thorn: prices ? charm(1, front(`+40% ${both}`), row('pays', 'Sharp left side', 'main hand −25% damage, other gear +50% cooldown, and a patch stops working')) : charm(1, front(`+20% ${both}`)),
    quick_feather: prices ? charm(1, front('+35% speed'), penalty, alone('+12%, no penalty')) : charm(1, front('+20% speed')),
    twin_cherry: prices ? charm(2, front('happens twice, the second at half strength'), penalty, alone('no effect')) : charm(2, front('happens twice, the second at half strength')),
    firefly: bug(seconds),
    queen_bee: bug(seconds),
    balm_leaf: charm(1, seconds),
    shy_snail: bug(front(`+10% ${both} for each empty pocket beside it`)),
    puffcap: charm(2, front('+30% range, on both arrows')),
    grumpy_stone: charm(2, front(`+45% ${both}`), row('pays', 'Penalty', '−20% speed for the same gear')),
    magpie_nest: charm(4, front(`+7% ${both} and range for each patch that touches it`)),
    acorn_rattle: charm(1, front('+20% grudge. Turned over: −20%')),
    bluebell: charm(1, row('gains', 'You', '+20% grudge. Turned over: −20%')),
    root_knot: { is: 'Connector · 1 pocket', does: [front('+2 room for patches')] },
    ladybird: bug(front(`+10% ${both}, front and back`)),
    beeswax: { is: 'Area · 3 pockets', does: [row('gains', `Bugs within ${REACH} squares`, 'bonus doubled')] },
    waking_coal: { is: 'Area · 3 pockets', does: [row('gains', `Gear within ${REACH} squares`, `+30% ${both}`), ...(prices ? [row('pays', 'Patches that touch it', 'stop working')] : [])] },
    ...(hearts && { quilted_heart: { is: 'Heart · 1 pocket', does: [row('gains', 'You', '+30 health'), row('pays', `Each heart within ${REACH} squares`, '−10 health')] } }),
  };
}

function page(app: App) {
  const small = matchMedia('(max-width: 740px), (max-height: 500px)').matches;
  let level = BEGINS_AT, way: WayName = 'own', foes: FoesName | null = null, last: FoesName = 'imps', tank = false;
  document.body.classList.add('trying-between');
  draftTips(tips); draftWords(item => (BETWEEN.on ? words()[item] : undefined));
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
  marksAre.innerHTML = '<span><i class="gains"></i>Bonus</span><span><i class="pays"></i>Penalty</span><span><i class="sets"></i>Use this first</span>';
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
