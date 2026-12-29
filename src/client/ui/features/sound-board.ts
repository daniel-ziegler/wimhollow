// The board of sounds: any weapon with any element on any enemy, at any length, heard at once. In ?test=feel it is the section "Sounds". It needs no game, so another page can show it with other recordings.
import { moveIn, WEAPONS, type WeaponName } from '../../../rules/features/combat';
import { IMP_KIND_IDS } from '../../../rules/features/kinds';
import { hitOf, isFlowing, LAYERS, soundOf, spanOf, strengthOf, swingOf, type Asked, type Layer, type Sounding } from '../../makings/sounds';
import { POWERS, type Foe } from '../../makings/matter';
import { ALL, type Element } from '../../pack/look';
import { LOUD } from './woven';
import './sound-board.css';

const LAYER_IDS = Object.keys(LAYERS) as Layer[], LONG = [150, 3000] as const, LASTS = [0.4, 4] as const;
const FOES: readonly Foe[] = [...IMP_KIND_IDS, 'wartlock', 'seamantis', 'bellwether'];
/** How long after one the next one begins, in seconds. */
const REST = 0.35;
export interface Board { element: HTMLElement; /** What somebody holds now. */ wears(weapon: WeaponName, element: Element | null, foe: Foe | null): void; asked(): Asked }
export interface BoardAsks { /** Plays these, so many seconds from now. first: everything from before stops. */ hear(parts: readonly Sounding[], after: number, first: boolean): void; weaponName(weapon: WeaponName): string; foeName(foe: Foe): string; /** Something was picked or moved. */ changed?(): void }

export function soundBoard({ hear, weaponName, foeName, changed }: BoardAsks): Board {
  const now: Asked & { foe: Foe; lasts: number } = { weapon: 'moonsliver', element: 'fire', foe: 'imp', long: 500, strong: 0.4, lasts: 1 };
  const element = document.createElement('div'), marks: (() => void)[] = []; element.className = 'sound-board';
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', kind = '') => { const e = document.createElement(tag); e.textContent = text; if (kind) e.className = kind; return e; };
  const mark = () => { for (const m of marks) m(); };
  const button = (text: string, act: () => void, on?: () => boolean) => { const b = make('button', text); b.type = 'button'; b.addEventListener('click', () => { act(); mark(); b.blur(); }); if (on) marks.push(() => b.setAttribute('aria-pressed', String(on()))); return b; };
  const row = (title: string, ...inside: HTMLElement[]) => { const part = make('div'), picks = make('div', '', 'picks'); picks.append(...inside); part.append(make('strong', title), picks); return part; };
  const one = () => soundOf(now);
  /** Several after each other, each when the one before is over. */
  const queue = (all: readonly (readonly Sounding[])[]) => { let after = 0; all.forEach((parts, i) => { const [from, to] = spanOf(parts); hear(parts, after - Math.min(0, from), i === 0); after += Math.max(0.35, to - Math.min(0, from)) + REST; }); };
  const play = () => hear(one(), Math.max(0, -spanOf(one())[0]), true);

  const choose = <T extends string>(title: string, all: readonly T[], name: (t: T) => string, get: () => T, set: (t: T) => void) => {
    const label = make('label', title, 'choose'), select = make('select');
    select.append(...all.map(t => { const o = make('option', name(t)); o.value = t; return o; })); select.addEventListener('change', () => { set(select.value as T); mark(); play(); changed?.(); }); marks.push(() => { select.value = get(); }); label.append(select); return label;
  };
  const slide = (title: string, [least, most]: readonly [number, number], says: () => string, get: () => number, set: (v: number) => void, even = false) => {
    const label = make('label', '', 'slide'), much = make('b'), input = make('input'), to = (v: number) => (even ? (v - least) / (most - least) : Math.log(v / least) / Math.log(most / least)), from = (x: number) => (even ? least + (most - least) * x : least * (most / least) ** x);
    input.type = 'range'; input.min = '0'; input.max = '1'; input.step = 'any'; input.setAttribute('aria-label', title);
    input.addEventListener('input', () => { set(from(Number(input.value))); mark(); }); input.addEventListener('change', () => { play(); changed?.(); });
    marks.push(() => { much.textContent = says(); input.value = `${to(get())}`; input.setAttribute('aria-valuetext', says()); }); label.append(make('span', title), much, input); return label;
  };
  const seconds = (s: number) => `${s.toFixed(2)} s`;
  const fits = (move: number) => { const m = moveIn(now.weapon, move); now.long = m.time; now.strong = strengthOf(m.stagger); };
  const hits = make('div', '', 'picks'), drawn = make('div', '', 'drawn'), says = make('p', '', 'hint');
  let shown = '';
  marks.push(() => {
    if (shown !== now.weapon) { shown = now.weapon; hits.replaceChildren(...WEAPONS[now.weapon].moves.map((_, i) => { const b = make('button', `${i + 1}`); b.type = 'button'; b.setAttribute('aria-label', `Hit ${i + 1}`); b.addEventListener('click', () => { fits(i); mark(); play(); changed?.(); b.blur(); }); return b; })); }
    [...hits.children].forEach((b, i) => { const m = moveIn(now.weapon, i); b.setAttribute('aria-pressed', String(Math.abs(now.long - m.time) < 1 && Math.abs(now.strong - strengthOf(m.stagger)) < 0.01)); });
  });
  // What it is made of, over time. The line is the moment in which the blow lands.
  marks.push(() => {
    const parts = one(), [from, to] = spanOf(parts), ends = Math.max(to, 0.4), all = ends - from, at = (t: number) => `${Math.max(0, Math.min(100, (t - from) / all * 100))}%`;
    drawn.replaceChildren(...LAYER_IDS.map(layer => {
      const line = make('div', '', 'line'), track = make('div', '', 'track'); track.dataset.layer = layer;
      for (const part of parts) if (part.layer === layer) { const bar = make('i'), long = isFlowing(part) ? part.long : 'fades' in part && part.fades ? part.fades : 0.05; bar.style.left = at(part.at); bar.style.width = `${long / all * 100}%`; bar.style.opacity = `${Math.min(1, 0.25 + part.loud * 0.75) * Math.min(1, LOUD[layer])}`; track.append(bar); }
      const lands = make('u'); lands.style.left = at(0); track.append(lands); line.append(make('span', LAYERS[layer]), track); return line;
    }));
    says.textContent = `${seconds(all)} altogether: ${seconds(-from)} before the blow lands and ${seconds(Math.max(0, to))} after it.`;
  });

  const loud = make('details'); loud.append(make('summary', 'How loud each layer is'), ...LAYER_IDS.map(layer => slide(LAYERS[layer], [0, 2], () => `${Math.round(LOUD[layer] * 100)}%`, () => LOUD[layer], v => { LOUD[layer] = v; }, true)));
  const main = button('▶ Play', play); main.classList.add('main');
  element.append(
    choose('Weapon', Object.keys(WEAPONS) as WeaponName[], weaponName, () => now.weapon, w => { now.weapon = w; fits(0); }),
    choose('Enemy', FOES, foeName, () => now.foe, f => { now.foe = f; }),
    row('Element', ...([null, ...ALL] as const).map(e => button(e ? POWERS[e].name : 'None', () => { now.element = e; play(); changed?.(); }, () => now.element === e))),
    row('Like this hit of its combo', hits),
    slide('How long the attack takes', LONG, () => seconds(now.long / 1000), () => now.long, v => { now.long = v; }),
    slide('How hard it hits', [0, 1], () => `${Math.round(now.strong * 100)}%`, () => now.strong, v => { now.strong = v; }, true),
    slide('How long the element goes on', LASTS, () => `× ${now.lasts.toFixed(1)}`, () => now.lasts, v => { now.lasts = v; }),
    row('', main, button('Only the swing', () => hear(swingOf(now), Math.max(0, -spanOf(swingOf(now))[0]), true)), button('Only the hit', () => hear(hitOf(now), 0, true))),
    drawn, says,
    row('One after another', button('Ten in a row', () => queue(Array.from({ length: 10 }, one))), button('Every element', () => queue(ALL.map(e => soundOf({ ...now, element: e })))), button('Short to long', () => queue([200, 400, 800, 1500, 3000].map(long => soundOf({ ...now, long })))), button('Every weapon', () => queue((Object.keys(WEAPONS) as WeaponName[]).map(weapon => soundOf({ ...now, weapon })))), button('Every enemy', () => queue(FOES.map(foe => soundOf({ ...now, foe })))), button('Stop', () => hear([], 0, true))),
    loud,
  );
  fits(0); mark();
  let worn = '';
  return { element, asked: () => ({ ...now }), wears(weapon, e, foe) { const key = `${weapon} ${e} ${foe}`; if (key === worn) return; worn = key; if (weapon !== now.weapon) { now.weapon = weapon; fits(0); } now.element = e; if (foe) now.foe = foe; mark(); } };
}
/** For whoever sends their setup. */
export const boardWords = () => LAYER_IDS.filter(l => Math.abs(LOUD[l] - 1) > 0.01).map(l => `Fight sounds, ${LAYERS[l]}: ${Math.round(LOUD[l] * 100)}%`);
