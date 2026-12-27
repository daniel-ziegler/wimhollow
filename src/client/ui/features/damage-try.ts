// ?test=numbers: four looks for the damage numbers side by side, one over each enemy, or one of them to change as you fight.
import { query } from '../../address';
import { fightOf, type Harm } from '../../fight';
import type { Feel, FeelFoes } from '../../../rules/features/feel-try';
import type { Pin } from '../../view/view';
import { LOOKS, type DamageNumbers, type NumberLook } from './damage';
import './damage-try.css';
import { side, type App } from './screen';

type LookName = keyof typeof LOOKS;
const NAMES: Record<LookName, string> = { today: 'Today', bouncy: 'Bouncy', elements: 'Elements', total: 'Adds up' }, ALL = Object.keys(LOOKS) as LookName[];
const ABOUT: Record<LookName | 'all', string> = {
  all: 'Each enemy shows another look. A wide swing hits several, so you see them next to each other.',
  today: 'As on the test pages: small numbers that float up. Hits of 15 or more are big and gold.',
  bouncy: 'Round letters that jump out and stay in place. The last hit of a combo is big too.',
  elements: 'Orange for fire, blue for lightning, green for life. Without an element they are cream and gold.',
  total: 'One number over each enemy that adds up your whole combo.',
};
const GEAR: readonly { name: string; feel: Feel }[] = [
  { name: 'Thistle Sword', feel: { weapon: 'thorn_sword', offhand: null, pendant: null, boots: 'leather_boots', joints: {} } },
  { name: 'Silver, fire', feel: { weapon: 'moonsliver', offhand: 'silver_knives', pendant: 'fire_pendant', boots: 'leather_boots', joints: {} } },
  { name: 'Silver, lightning', feel: { weapon: 'moonsliver', offhand: 'silver_knives', pendant: 'lightning_pendant', boots: 'leather_boots', joints: {} } },
  { name: 'Two hands', feel: { weapon: 'frostfang', offhand: null, pendant: null, boots: 'leather_boots', joints: {} } },
];
const FIGHTS: Record<FeelFoes, string> = { still: 'Stand still', imps: 'Five imps', mixed: 'Mixed group' };
/** What can be changed about a look, and the words for it. */
const CHOICES = {
  motion: { title: 'Motion', all: { float: 'Float up', pop: 'Jump out', total: 'Add up' } },
  colors: { title: 'Colors', all: { plain: 'Cream and gold', element: 'By element' } },
  strong: { title: 'Big numbers for', all: { much: 'Hits of 15 or more', last: 'Those and combo ends', none: 'Nothing' } },
  letters: { title: 'Letters', all: { soft: 'Thin', round: 'Thick' } },
} as const satisfies { [K in Exclude<keyof NumberLook, 'size'>]: { title: string; all: Record<NumberLook[K], string> } };
const KEYS = Object.keys(CHOICES) as (keyof typeof CHOICES)[];

/** "bouncy,1.25,pop,plain,last,round" and back. */
function readLook(text: string | null): { name: LookName; look: NumberLook } | null {
  const [name = '', size, ...rest] = (text ?? '').split(',');
  if (!Object.hasOwn(LOOKS, name)) return null;
  const look: NumberLook = { ...LOOKS[name as LookName] }, big = Number(size);
  if (big >= 0.6 && big <= 2.5) look.size = big;
  KEYS.forEach((key, i) => { const value = rest[i]; if (value && Object.hasOwn(CHOICES[key].all, value)) Object.assign(look, { [key]: value }); });
  return { name: name as LookName, look };
}

export function damagePage(app: App, numbers: DamageNumbers) {
  const small = matchMedia('(max-width: 740px), (max-height: 500px)').matches, fight = fightOf(app.game), asked = readLook(query.get('numbers'));
  let picked: LookName | 'all' = asked?.name ?? 'all', look: NumberLook = asked?.look ?? { ...LOOKS.today }, foes: FeelFoes = 'still', gear = GEAR[0]!, started = false;
  document.body.classList.add('trying-numbers');
  const box = document.createElement('div'); box.className = 'damage-try'; box.hidden = small;
  const marks: (() => void)[] = [], mark = () => { for (const each of marks) each(); };
  const button = (text: string, act: () => void, on?: () => boolean) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = text;
    b.addEventListener('click', () => { act(); mark(); b.blur(); });
    if (on) marks.push(() => b.setAttribute('aria-pressed', String(on())));
    return b;
  };
  const row = (title: string, ...inside: HTMLElement[]) => { const all = document.createElement('div'), head = document.createElement('strong'), list = document.createElement('div'); head.textContent = title; list.className = 'picks'; list.append(...inside); all.append(head, list); box.append(all); return { all, head }; };
  const single = (part: HTMLElement) => { marks.push(() => { part.hidden = picked === 'all'; }); };

  const about = document.createElement('p');
  row('Look', button('All four', () => { picked = 'all'; }, () => picked === 'all'), ...ALL.map(name => button(NAMES[name], () => { picked = name; look = { ...LOOKS[name] }; }, () => picked === name)));
  marks.push(() => { about.textContent = ABOUT[picked]; }); box.append(about);
  row('Enemies', ...(Object.keys(FIGHTS) as FeelFoes[]).map(f => button(FIGHTS[f], () => { foes = f; app.ask('testing', { meet: f }); if (small) box.hidden = true; }, () => foes === f)));
  row('You hold', ...GEAR.map(g => button(g.name, () => { gear = g; app.ask('testing', { feel: g.feel }); }, () => gear === g)));
  const slider = document.createElement('input'), size = row('Size', slider); single(size.all);
  slider.type = 'range'; slider.min = '0.6'; slider.max = '2.5'; slider.step = '0.05'; slider.setAttribute('aria-label', 'Size');
  marks.push(() => { slider.value = String(look.size); size.head.textContent = `Size: ${look.size}`; });
  slider.addEventListener('input', () => { look = { ...look, size: Number(slider.value) }; mark(); });
  for (const key of KEYS) single(row(CHOICES[key].title, ...Object.entries(CHOICES[key].all).map(([value, text]) => button(text, () => { look = { ...look, [key]: value }; }, () => look[key] === value))).all);
  const copy = button('Copy this look', () => {
    const text = `${location.origin}/?test=numbers&numbers=${[picked, look.size, ...KEYS.map(k => look[k])].join(',')}`, by = () => { prompt('Copy this link', text); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => { copy.textContent = 'Copied. Paste it to Claude.'; setTimeout(() => { copy.textContent = 'Copy this look'; }, 2500); }, by); else by();
  });
  single(copy); box.append(copy);
  if (small) side().append(button('Change the look', () => { box.hidden = !box.hidden; }));
  side().append(box);
  mark();

  // ---- all four at once: each enemy has one, with its name at its feet ----
  const names = new Map<number, { pin: HTMLElement; at: Pin; name: LookName }>();
  const nameOf = (who: Harm['who']): LookName => (who === 'boss' ? 'today' : names.get(who)?.name ?? 'today');
  numbers.lookFor = who => (picked === 'all' ? LOOKS[nameOf(who)] : look);
  return {
    welcome() { if (!started) { started = true; setTimeout(() => app.ask('testing', { feel: gear.feel }), 300); } },
    frame() {
      for (const [id, { pin }] of names) if (picked !== 'all' || !fight.imps.get(id)?.hp) { app.pin(pin, null); pin.remove(); names.delete(id); }
      if (picked !== 'all') return;
      for (const imp of fight.imps.values()) {
        if (!imp.hp) continue;
        let tag = names.get(imp.id);
        if (!tag) {
          // The one that the fewest others have.
          const count = (l: LookName) => [...names.values()].filter(t => t.name === l).length, name = ALL.reduce((best, l) => (count(l) < count(best) ? l : best)), pin = document.createElement('div'), word = document.createElement('span');
          pin.className = 'damage-name'; word.textContent = NAMES[name]; pin.append(word);
          tag = { pin, at: { x: imp.x, y: -0.25, z: imp.z, free: true }, name }; names.set(imp.id, tag);
          document.getElementById('hud')!.prepend(pin); app.pin(pin, tag.at);
        }
        tag.at.x = imp.x; tag.at.z = imp.z;
      }
    },
  };
}
