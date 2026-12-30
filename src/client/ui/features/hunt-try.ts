// The page for trying the hunting grounds (/?test=hunting): which enemy, alone or with friends, how many fall in a minute, and where the next home is. The rules are in rules/features/hunt-try.ts.
import { TRY } from '../../address';
import { HUNT_TRIES, type HuntNews, type HuntTry } from '../../../rules/features/hunt-try';
import { kindOf } from '../../../rules/features/kinds';
import { TIERS, TIER_IDS } from '../../../rules/features/kinds/ranks';
import { side, type App, type Screen } from './screen';
import './hunt-try.css';

export const HUNTING = TRY.includes('show=hunt');
const FRIENDS = 3, TICK_MS = 500, BEGINS_MS = 300;
/** Nobody kills forty a minute only because the first fell after a second. */
const LEAST_MINUTES = 0.25;
const first = (text: string) => text[0]!.toUpperCase() + text.slice(1);

export function huntTry(app: App): Screen {
  const box = document.createElement('details'), rate = document.createElement('summary'), way = document.createElement('p'), arrow = document.createElement('i'), far = document.createElement('span'), says = document.createElement('p'), picks = document.createElement('div'), more = document.createElement('div'), all = new Map<HuntTry, HTMLButtonElement>();
  // On a phone the rest would cover the fight.
  const small = matchMedia('(max-width: 740px), (max-height: 500px)').matches;
  const button = (text: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', () => { act(); b.blur(); }); return b; };
  let now: HuntTry = HUNT_TRIES[0], from = performance.now(), news: HuntNews | null = null, friends = 0;
  const go = (kind: HuntTry) => {
    now = kind; from = performance.now(); news = null;
    for (const [k, b] of all) b.setAttribute('aria-pressed', String(k === kind));
    // Friends are called again, so that they stand beside you there.
    if (friends) app.ask('testing', { helpers: 0 });
    app.ask('testing', { hunt: kind });
    if (friends) app.ask('testing', { helpers: friends });
    if (small) box.open = false;
  };
  const show = () => {
    const beaten = news?.beaten ?? [], sum = beaten.reduce((a, b) => a + b, 0), minutes = (performance.now() - from) / 60_000, { one, many } = kindOf({ kind: now });
    rate.textContent = `${sum ? (sum / Math.max(minutes, LEAST_MINUTES)).toFixed(1) : '0'} a minute`;
    const strong = beaten.flatMap((n, i) => (i && n ? [`${n} ${TIERS[TIER_IDS[i]!].name}`] : []));
    says.textContent = `${sum} ${sum === 1 ? one : many} in ${Math.floor(minutes)}:${String(Math.floor(minutes * 60) % 60).padStart(2, '0')}${strong.length ? ` (${strong.join(', ')})` : ''}`;
    const next = news?.next;
    arrow.hidden = !next || 'in' in next;
    if (next && !('in' in next)) arrow.style.rotate = `${Math.atan2(next.x, -next.z)}rad`;
    far.textContent = !next ? '' : 'in' in next ? next.in > 90 ? `All beaten, back in ${Math.ceil(next.in / 60)} minutes` : `Next camp in ${Math.ceil(next.in)} seconds` : `Next ${next.big ? 'stronghold' : 'camp'}, ${Math.round(Math.hypot(next.x, next.z))} steps`;
  };
  for (const kind of HUNT_TRIES) { const b = button(first(kindOf({ kind }).many), () => go(kind)); all.set(kind, b); picks.append(b); }
  const along = button('', () => { friends = friends ? 0 : FRIENDS; name(); go(now); }), name = () => { along.textContent = friends ? `With ${FRIENDS} friends` : 'Alone'; };
  name(); arrow.textContent = '↑'; way.append(arrow, far); more.append(button('To the stronghold', () => { app.ask('testing', { hunt: 'strong' }); if (small) box.open = false; }), button('Let night fall', () => { app.ask('testing', { hunt: 'night' }); if (small) box.open = false; }), along, button('Start over', () => go(now)));
  box.append(rate, says, picks, more); box.open = !small;
  const panel = document.createElement('div'); panel.className = 'hunt-try'; panel.append(box, way); side().append(panel);
  let started = false;
  window.setInterval(() => { if (started) app.ask('testing', { hunt: 'next' }); show(); }, TICK_MS);
  return {
    welcome() { if (!started) setTimeout(() => { started = true; go(now); }, BEGINS_MS); },
    news(heard) { const m = heard as Partial<HuntNews>; if (m.beaten) { news = m as HuntNews; show(); } },
  };
}
