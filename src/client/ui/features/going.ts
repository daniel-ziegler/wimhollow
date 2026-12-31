// Round signs below your health for whoever has a knack that needs them: how many perfect blows in a row, how many things in this run, how many kinds, and how many things on this outing. In the lab also a panel to try the four ways out in the world.
import { KITS, PLACES, WAYS } from '../../../rules/features/gather-try';
import { bigsOf, KNACK, knacksAt, levelAt, OUT_TEXT, RUN_TEXT, type Flow, type KnackId } from '../../../rules/professions';
import { AXE_IDS, bestAxe } from '../../../rules/chopping';
import { flow, hasKnack, hunt, learned, picked } from '../../skills';
import { picture } from '../pictures';
import { MORE_TIPS } from '../tip';
import { side, type App } from './screen';
import './going.css';
import { button, marking, row } from './try-parts';
import type { ItemId } from '../../../rules/items';

interface Going { name: string; item: ItemId; text: string; of: readonly KnackId[]; /** How full the ring is, from 0 to 1. */ full(flow: Flow): number }
const GOING: { readonly [K in keyof Flow]: Going } = {
  chain: { name: 'Perfect blows in a row', item: 'axe_silver', text: 'A good blow keeps them, and a miss ends them. The next has to come within two minutes', of: ['hot_streak', 'in_flow', 'unbroken', 'fifth_beat', 'full_chain'], full: f => f.chain / KNACK.chain.most },
  run: { name: 'Your run', item: 'clover_boots', text: RUN_TEXT, of: ['tailwind', 'flying_start', 'on_the_go', 'lucky_run', 'wind_walker'], full: f => f.run / KNACK.run.full },
  kinds: { name: 'Different kinds in a row', item: 'golden_acorn', text: `${KNACK.kinds} of them bring a sure rare find. The same kind again starts over`, of: ['collector'], full: f => f.kinds / KNACK.kinds },
  out: { name: 'Your outing', item: 'deeper_backpack', text: OUT_TEXT, of: ['trail_snack', 'new_ground', 'grand_tour'], full: f => f.out / KNACK.out.from },
};

/** From how many tiles away the star over a marked thing shows. */
const CLOSE = 24;
export function goingSigns(app: App) {
  const signs = document.createElement('div'), all = new Map<keyof Flow, HTMLElement>();
  signs.id = 'going'; signs.hidden = true; signs.setAttribute('role', 'list'); signs.setAttribute('aria-label', 'What you are in the middle of');
  for (const key of Object.keys(GOING) as (keyof Flow)[]) {
    const { name, item, text } = GOING[key], el = document.createElement('span');
    MORE_TIPS.set(`going-${key}`, () => `<div class="tip-text"><h2>${name}: ${flow[key]}</h2><p>${text}.</p></div>`);
    el.dataset.tip = `going-${key}`; el.tabIndex = 0; el.setAttribute('role', 'listitem'); el.hidden = true;
    el.innerHTML = `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21"/><circle class="full" cx="24" cy="24" r="21" pathLength="100"/></svg>${picture(item, false, true)}<b></b>`;
    all.set(key, el); signs.append(el);
  }
  // The same star as on the map, over the marked thing once it is close.
  const star = document.createElement('div');
  star.id = 'marked'; star.hidden = true; star.setAttribute('aria-hidden', 'true');
  star.innerHTML = '<svg viewBox="-13 -13 26 26"><path d="M0 -10L3 -3.6L10 -3L4.8 1.6L6.4 8.6L0 4.8L-6.4 8.6L-4.8 1.6L-10 -3L-3 -3.6Z" fill="#f39ad0" stroke="#1d1830" stroke-width="2.6" stroke-linejoin="round" paint-order="stroke"/></svg>';
  document.getElementById('hud')!.prepend(star);
  const { marks, mark, pressed } = marking();
  let panel: HTMLElement | null = null;
  return {
    draw() {
      if (!signs.isConnected) { const fed = document.getElementById('fed'); if (fed) fed.after(signs); else document.getElementById('tracks')?.prepend(signs); }
      for (const [key, el] of all) {
        const { of, full, name } = GOING[key], says = String(flow[key]), count = el.querySelector('b')!;
        el.hidden = !flow[key] || !of.some(hasKnack);
        el.style.setProperty('--full', (100 * Math.min(1, full(flow))).toFixed(0)); el.classList.toggle('whole', full(flow) >= 1); el.setAttribute('aria-label', `${name}: ${says}`);
        if (count.textContent !== says) { if (count.textContent && !matchMedia('(prefers-reduced-motion: reduce)').matches) count.animate([{ transform: 'scale(1.5)' }, { transform: 'none' }], 260); count.textContent = says; }
      }
      signs.hidden = [...all.values()].every(el => el.hidden);
      mark();
    },
    frame() {
      const { mark: at } = hunt, me = app.game.position;
      star.hidden = !at || Math.hypot(at.x - me.x, at.z - me.z) > CLOSE;
      if (at && !star.hidden) app.pin(star, { x: at.x, y: at.of === 'tree' ? 3.1 : 1.5, z: at.z });
    },
    /** The panel for trying it. */
    trial() {
      if (panel) return;
      const asks = (ask: Record<string, unknown>) => app.ask('knacks', ask), level = () => levelAt('gathering', learned.gathering), big = bigsOf('gathering');
      const has = (way: number) => { const open = big.filter(at => at <= level()); return open.length > 0 && open.every(at => picked.has(knacksAt('gathering', at)[way]!)); };
      const details = document.createElement('details'), head = document.createElement('summary');
      head.textContent = 'Gathering'; marks.push(() => { head.textContent = `Gathering, level ${level()}`; });
      details.append(head, row('Your level', ...[1, ...big].map(at => pressed(button(`${at}`, () => asks({ level: at })), () => level() === at)), button('Almost the next', () => asks({ almost: true }))).part,
        row('All picks of one way', ...WAYS.map((name, way) => pressed(button(name, () => asks({ way })), () => has(way)))).part, row('Your axe and pickaxe', ...KITS.map((name, tools) => pressed(button(name, () => asks({ tools })), () => bestAxe(app.game.bag) === AXE_IDS[tools]))).part, row('Take me to', ...Object.entries(PLACES).map(([go, name]) => button(name, () => asks({ go })))).part, row('Your stacks', button('Give me a big haul', () => asks({ haul: true }))).part, row('Your farm', ...[1, 4, 7, 10].map(at => pressed(button(`Farming ${at}`, () => asks({ farmer: at })), () => levelAt('farming', learned.farming) === at)), button('Planters and seeds', () => asks({ garden: true })), button('An hour goes by', () => asks({ hour: true }))).part, row('Your outing', button(`As if you had gathered ${KNACK.out.from} things`, () => asks({ long: true }))).part);
      details.open = !matchMedia('(max-width: 740px), (max-height: 500px)').matches;
      panel = document.createElement('div'); panel.className = 'gather-try'; panel.append(details); side().append(panel); mark();
    },
  };
}
