// The playground for how fighting feels (?test=feel): swap weapon, off-hand, pendant and the patches between them while you fight, and see which patch fires on which hit.
// The boards come from rules/features/feel-try.ts. "Copy this setup" makes a link that opens the same again.
import { query } from '../../address';
import { fightOf } from '../../fight';
import { LOOK, ORIGINAL, type Element, type Paint } from '../../pack/look';
import { ELEMENTS } from '../../../rules/features/build';
import type { BetweenNews } from '../../../rules/features/between';
import { WEAPONS } from '../../../rules/features/combat';
import { boardOfFeel, feelOf, HEARD, JOINT_IDS, JOINTS, PATCHES, type Feel, type FeelFoes, type JointId } from '../../../rules/features/feel-try';
import { CHOICES } from '../../../rules/features/offhands-try';
import { itemInfo, ITEMS, takesBoth, type ItemId } from '../../../rules/items';
import { whole } from '../../../rules/numbers';
import { attachedOn } from '../board-text';
import { picture } from '../pictures';
import './feel-try.css';
import { hitNumbers } from './hit-numbers';
import { side, type App } from './screen';
import { onQuickGear } from '../quick-gear';
import { describeSetup } from '../setup';

const FIGHTS: Record<FeelFoes, string> = { still: 'Stand still', imps: 'Five imps', mixed: 'Mixed group' };
const BETWEEN: Record<JointId, string> = { finish: 'Combo → off-hand', answer: 'Off-hand → combo', dash: 'Dash → combo', away: 'Combo → dash' };
/** Worth trying first. */
const READY: readonly { name: string; feel: Feel }[] = [
  { name: 'Knife finish', feel: { weapon: 'moonsliver', offhand: 'silver_knives', pendant: null, boots: 'leather_boots', joints: { finish: 'buckle', answer: 'firefly' } } },
  { name: 'Lightning loop', feel: { weapon: 'thorn_sword', offhand: 'silver_knives', pendant: 'lightning_pendant', boots: 'leather_boots', joints: { finish: 'queen_bee', answer: 'firefly' } } },
  { name: 'Dash and burn', feel: { weapon: 'frostfang', offhand: null, pendant: 'fire_pendant', boots: 'clover_boots', joints: { dash: 'firefly', away: 'queen_bee' } } },
  { name: 'Shield bash', feel: { weapon: 'bellringer', offhand: 'acorn_shield', pendant: 'life_pendant', boots: 'leather_boots', joints: { finish: 'buckle', answer: 'firefly', dash: 'balm_leaf' } } },
];
/** The few settings of an effect that change most, with the names and ends they had in the playground for effects. */
const SLIDERS: readonly [key: keyof Paint & ('size' | 'jump' | 'thick' | 'light' | 'last' | 'slivers'), name: string, min: number, max: number, step: number, only?: Element][] = [
  ['size', 'Size', 0.1, 3, 0.05], ['jump', 'Zaps between enemies', 0.1, 3, 0.05, 'lightning'], ['thick', 'Thickness', 0.2, 5, 0.1], ['light', 'Light around', 0, 2.5, 0.05], ['last', 'How long', 0.3, 3, 0.05], ['slivers', 'Sparks', 0, 30, 1],
];
/** A patch sets something off again after this long (MOMENT and BORROW in the rules), in milliseconds. */
const RESTS = { buckle: 3000, other: 4000 };

/** "moonsliver,silver_knives,-,leather_boots,finish.buckle" and back. */
const textOf = (f: Feel) => [f.weapon, f.offhand ?? '-', f.pendant ?? '-', f.boots, ...JOINT_IDS.flatMap(j => (f.joints[j] ? [`${j}.${f.joints[j]}`] : []))].join(',');
function readFeel(text: string | null): Feel | null {
  const [weapon, offhand, pendant, boots, ...joints] = (text ?? '').split(','), item = (s?: string) => (s === '-' ? null : s);
  const feel = feelOf({ weapon, offhand: item(offhand), pendant: item(pendant), boots, joints: Object.fromEntries(joints.map(j => j.split('.'))) });
  return feel && boardOfFeel(feel) ? feel : null;
}
/** "lightning.size.0.6" for each setting that isn't the game's own. */
const looksText = () => (['fire', 'lightning', 'life'] as const).flatMap(e => SLIDERS.flatMap(([key]) => (LOOK[e][key] === ORIGINAL[e][key] ? [] : [`${e}.${key}.${LOOK[e][key]}`]))).join(',');
function readLooks(text: string | null) {
  for (const part of (text ?? '').split(',')) {
    const [e, key, ...rest] = part.split('.'), slider = SLIDERS.find(s => s[0] === key), value = Number(rest.join('.'));
    if (slider && rest.length && (e === 'fire' || e === 'lightning' || e === 'life') && value >= slider[2] && value <= slider[3]) LOOK[e][slider[0]] = value;
  }
}

export function feelPage(app: App) {
  const small = matchMedia('(max-width: 740px), (max-height: 500px)').matches, fight = fightOf(app.game);
  let feel: Feel = readFeel(query.get('feel')) ?? READY[0]!.feel, joint: JointId = 'finish', foes: FeelFoes = Object.keys(FIGHTS).find((f): f is FeelFoes => f === query.get('fight')) ?? 'still', started = false;
  readLooks(query.get('look'));
  document.body.classList.add('trying-feel');

  const button = (html: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = html; b.addEventListener('click', () => { act(); b.blur(); }); return b; };
  const row = (title: string, ...inside: HTMLElement[]) => { const part = document.createElement('div'), head = document.createElement('strong'), picks = document.createElement('div'); head.textContent = title; picks.className = 'picks'; picks.append(...inside); part.append(head, picks); return { part, head, picks }; };
  const marks: (() => void)[] = [], mark = () => { for (const m of marks) m(); };
  const pressed = (b: HTMLElement, is: () => boolean) => { marks.push(() => b.setAttribute('aria-pressed', String(is()))); return b; };
  const box = document.createElement('div'); box.className = 'feel-try'; box.hidden = small;

  /** What was asked for last, also what doesn't fit just now: whoever tries a weapon for both hands gets the off-hand and its patches back with the next one. */
  let wish = feel;
  /** Puts on as much of a wish as fits. keep: the place whose patch goes last. */
  const wear = (next: Feel, keep: JointId | null = null) => {
    // Somebody who picks an off-hand wants it more than the weapon for both hands.
    wish = takesBoth(next.weapon) && next.offhand && next.offhand !== wish.offhand ? { ...next, weapon: 'thorn_sword' } : next;
    let to: Feel = takesBoth(wish.weapon) ? { ...wish, offhand: null } : wish;
    const lost: JointId[] = [], drop = (j: JointId) => { const { [j]: _, ...joints } = to.joints; to = { ...to, joints }; lost.push(j); };
    // Those that can do nothing there go first, and then, where all of them together find no room, one after another.
    for (const j of JOINT_IDS) if (to.joints[j] && !boardOfFeel({ ...to, joints: { [j]: to.joints[j] } })) drop(j);
    for (const j of [...JOINT_IDS.filter(id => id !== keep).reverse(), ...(keep ? [keep] : [])]) if (to.joints[j] && !boardOfFeel(to)) drop(j);
    if (!boardOfFeel(to)) return;
    const had = lost.filter(j => feel.joints[j]);
    feel = to;
    app.ask('testing', { feel });
    if (had.length) app.say(`Not with this: ${had.map(j => BETWEEN[j].toLowerCase()).join(', ')}`);
    mark(); lay();
  };
  const meet = (whom: FeelFoes) => { foes = whom; numbers.clear(); app.ask('testing', { meet: whom }); mark(); if (small) box.hidden = true; };

  box.append(row('Enemies', ...(Object.keys(FIGHTS) as FeelFoes[]).map(f => pressed(button(FIGHTS[f], () => meet(f)), () => foes === f))).part);
  box.append(row('Ready to try', ...READY.map(r => pressed(button(r.name, () => { joint = JOINT_IDS.find(j => r.feel.joints[j]) ?? joint; wear(r.feel); }), () => textOf(r.feel) === textOf(feel)))).part);
  const picks = <K extends 'weapon' | 'offhand' | 'pendant' | 'boots'>(key: K, title: string, all: readonly Feel[K][]) => {
    const { part, head } = row(title, ...all.map(item => {
      const name = item ? ITEMS[item].name : 'None', b = button(item ? picture(item, false, true) : '<i>–</i>', () => wear({ ...wish, [key]: item }));
      b.title = name; b.setAttribute('aria-label', name); b.className = 'pick';
      return pressed(b, () => feel[key] === item);
    }));
    marks.push(() => { const item = feel[key]; head.textContent = `${title}: ${item ? ITEMS[item].name : 'None'}`; });
    box.append(part);
  };

  // The bag does the same as these buttons. A main hand and boots are always on, so a click on their slot does nothing.
  onQuickGear(what => {
    if ('off' in what) { if (what.off === 'offhand' || what.off === 'pendant') wear({ ...wish, [what.off]: null }); return true; }
    const to = feelOf({ ...wish, [itemInfo(what.item).wear!]: what.item });
    if (to) wear(to);
    return to !== null;
  });

  const chips = JOINT_IDS.map(j => { const b = button('', () => { joint = j; mark(); }); b.className = 'joint'; marks.push(() => { const patch = feel.joints[j]; b.innerHTML = `<span>${BETWEEN[j]}</span>${patch ? picture(patch, false, true) : '<i>–</i>'}`; }); return pressed(b, () => joint === j); });
  box.append(row('Patches: what sets off what', ...chips).part);
  const patches = row('', ...[null, ...PATCHES].map(patch => {
    const name = patch ? ITEMS[patch].name : 'None', b = button(patch ? picture(patch, false, true) : '<i>–</i>', () => {
      // There is only one Buckle, so it moves over.
      const joints = Object.fromEntries(Object.entries(wish.joints).filter(([j, p]) => j !== joint && !(patch === 'buckle' && p === 'buckle')));
      wear({ ...wish, joints: patch ? { ...joints, [joint]: patch } : joints }, joint);
    });
    b.title = name; b.setAttribute('aria-label', name); b.className = 'pick';
    // By itself in this place, so that it says whether it can do anything there at all.
    marks.push(() => { b.disabled = patch !== null && !boardOfFeel({ ...feel, joints: { [joint]: patch } }); });
    return pressed(b, () => (feel.joints[joint] ?? null) === patch);
  }));
  marks.push(() => { const patch = feel.joints[joint]; patches.head.textContent = `${BETWEEN[joint]}: ${patch ? ITEMS[patch].name : 'no patch'}`; });
  const does = document.createElement('p'); does.className = 'does';
  marks.push(() => {
    const patch = feel.joints[joint], { from, to } = JOINTS[joint], said = patch ? attachedOn(boardOfFeel(feel)!).filter(a => a.patch === patch && [feel[from], feel[to]].includes(a.item as never)) : [];
    does.textContent = [...new Set(said.map(a => `${a.text}.`))].join(' '); does.hidden = !said.length;
  });
  box.append(patches.part, does);
  const open = button('Open the patchwork', () => app.ask('testing', { sees: true }));

  picks('weapon', 'Main hand', CHOICES.weapon); picks('offhand', 'Off-hand', CHOICES.offhand); picks('pendant', 'Pendant on your weapon', CHOICES.pendant); picks('boots', 'Boots', ['leather_boots', 'clover_boots']);
  // The effect of the pendant that is on. Without one there is nothing to set.
  const tune = document.createElement('details'), title = document.createElement('summary'), list = document.createElement('div'); tune.append(title, list);
  const element = (): Element | null => (feel.pendant ? ELEMENTS[feel.pendant] ?? null : null);
  let shown: Element | null = null;
  marks.push(() => {
    const e = element(); tune.hidden = !e;
    if (!e || e === shown) return;
    shown = e; title.textContent = `Tune the ${ITEMS[feel.pendant!].name}’s effects`; list.replaceChildren();
    for (const [key, name, min, max, step, only] of SLIDERS) {
      if (only && only !== e) continue;
      const label = document.createElement('label'), text = document.createElement('span'), input = document.createElement('input'), say = () => { text.textContent = `${name}: ${LOOK[e][key]}`; };
      input.type = 'range'; input.min = `${min}`; input.max = `${max}`; input.step = `${step}`; input.value = `${LOOK[e][key]}`; say();
      input.addEventListener('input', () => { LOOK[e][key] = Number(input.value); say(); });
      label.append(text, input); list.append(label);
    }
    list.append(button('As in the game', () => { for (const [key] of SLIDERS) LOOK[e][key] = ORIGINAL[e][key]; shown = null; mark(); }));
  });
  const link = () => { const looks = looksText(); return `/?test=feel&feel=${textOf(feel)}${looks ? `&look=${looks}` : ''}${foes === 'still' ? '' : `&fight=${foes}`}`; };
  describeSetup(() => ({ link: link(), ...feel, enemies: foes, looks: looksText() || 'as in the game' }));
  const copy = button('Copy this setup', () => {
    const text = `${location.origin}${link()}`, by = () => { prompt('Copy this link', text); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => { copy.textContent = 'Copied. Paste it to Claude.'; setTimeout(() => { copy.textContent = 'Copy this setup'; }, 2500); }, by); else by();
  });
  box.append(tune, open, copy);
  if (small) side().append(button('Change gear', () => { box.hidden = !box.hidden; }));
  side().append(box);

  // ---- which patch fires on which hit ----
  const strip = document.createElement('div'); strip.className = 'feel-strip'; document.getElementById('hud')!.append(strip);
  let pips: HTMLElement[] = [], total: HTMLElement | null = null, move = -1, sum = 0, last = 0, latest: unknown = null;
  /** The chips of the patches, by where they lie, and when each may fire again. */
  const fired = new Map<JointId, { chip: HTMLElement; until: number }>();
  const lay = () => {
    const { moves } = WEAPONS[feel.weapon], e = element();
    strip.replaceChildren(); fired.clear(); pips = []; sum = 0;
    const chipOf = (j: JointId) => {
      const patch = feel.joints[j], chip = document.createElement('span'), to = feel[JOINTS[j].to];
      if (!patch) return null;
      chip.className = 'chip'; chip.title = `${BETWEEN[j]}: ${ITEMS[patch].name}`; chip.innerHTML = `${picture(patch, false, true)}<b>→</b>${to ? picture(to as ItemId, false, true) : ''}`;
      fired.set(j, { chip, until: 0 });
      return chip;
    };
    const before = document.createElement('div'); before.className = 'before';
    for (const j of ['dash', 'answer'] as const) { const chip = chipOf(j); if (chip) { const from = feel[JOINTS[j].from]; if (from) chip.insertAdjacentHTML('afterbegin', `${picture(from, false, true)}<b>→</b>`); before.append(chip); } }
    const combo = document.createElement('div'); combo.className = 'combo';
    moves.forEach((_, i) => { const pip = document.createElement('div'); pip.className = i === moves.length - 1 ? 'pip last' : 'pip'; if (e) pip.dataset.element = e; pip.textContent = `${i + 1}`; combo.append(pip); pips.push(pip); });
    const after = document.createElement('div'); after.className = 'after';
    for (const j of ['finish', 'away'] as const) { const chip = chipOf(j); if (chip) after.append(chip); }
    total = document.createElement('div'); total.className = 'total'; total.textContent = 'Damage of a whole combo: –';
    strip.append(before, combo, after, total);
  };
  const again = (el: HTMLElement, name: string) => { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); };
  const fire = (j: JointId) => { const at = fired.get(j); if (at) { at.until = performance.now() + (feel.joints[j] === 'buckle' ? RESTS.buckle : RESTS.other); again(at.chip, 'fires'); } };
  addEventListener(HEARD, event => {
    const { feature, news } = (event as CustomEvent<{ feature: string; news: unknown }>).detail;
    if (feature === 'between') {
      const m = news as BetweenNews;
      if ('lit' in m) strip.classList.toggle('charged', m.lit.includes('weapon'));
      else if ('moment' in m) {
        const { back, front, item } = m.moment;
        // A Buckle works both ways.
        for (const j of JOINT_IDS) { const { from, to } = JOINTS[j]; if (feel.joints[j] === item && ((from === back && to === front) || (item === 'buckle' && from === front && to === back))) fire(j); }
      }
    }
  });
  const numbers = hitNumbers(app, much => { sum += much; last = performance.now(); const pip = pips[move]; if (pip) again(pip, 'hits'); if (total) total.textContent = `Damage of ${move === pips.length - 1 ? 'a whole combo' : 'this combo'}: ${whole(sum)}`; });

  mark(); lay();
  return {
    welcome() { if (!started) { started = true; setTimeout(() => { app.ask('testing', { feel }); app.ask('testing', { meet: foes }); }, 300); } },
    frame(now: number) {
      document.body.classList.toggle('in-bag', !!document.querySelector('#bag:not([hidden])'));
      numbers.frame(now);
      const swing = fight.swings.get(app.game.you), at = swing ? swing.move : -1;
      if (swing && swing !== latest) { latest = swing; if (at === 0) sum = 0; }
      if (at !== move && (at >= 0 || now - last > 900)) { move = at; pips.forEach((pip, i) => { pip.classList.toggle('now', i === at); pip.classList.toggle('done', i < at); }); }
      for (const { chip, until } of fired.values()) chip.classList.toggle('rests', performance.now() < until);
    },
  };
}
