// The game's own words, and what each means. This is the only place that explains them: they are underlined in every tooltip, and holding Control or C there shows what they mean.
// To add one, give it a line in WORDS. Every text that has it gets the line and the explanation by itself. What stacks do comes from the rules (stateEffects). How to write a definition is in docs/guide/texts.md.
import { menus } from './menus-on';
import { RELEASES } from '../../rules/spirit';
import { ELEMENTALS } from '../../rules/elementals';
import { FIRE, LIFE } from '../../rules/features/elements';
import { GRUDGE, TAUNT } from '../../rules/features/grudges';
import { COMBAT } from '../../rules/features/in-combat';
import { KEEN } from '../../rules/features/keen';
import { GUARD, lessBy } from '../../rules/features/shield';
import { SPIRIT } from '../../rules/spirit';
import { KINDS, type Element, type Kind } from '../../rules/patchwork';
import { ITEMS, type ItemId } from '../../rules/items';
import { bullet, effectLines, time, WHENS, type Effect } from './effect';
import { releaseEffects, stateEffects } from './effects';
import { RATE } from './rate';
import { hands } from '../hands';
import './words.css';

/** means: what it says, as lines from effect.ts, or as one short definition for a word that is no effect by itself. */
interface Word { name: string; /** Its stacks are this element's. */ readonly state?: Element; /** Only with a capital letter, because it is a usual word too. */ capital?: true; /** How it stands in a text, as a regular expression. */ find: string; readonly means: string }
/** Every patch of a kind by its name. */
const allOf = (kind: Kind) => (Object.keys(KINDS) as ItemId[]).filter(item => KINDS[item] === kind).map(item => ITEMS[item].name).join(', ');
/** What the stacks of an element do, for whoever reads it. What applies them is what the tooltip says. */
const state = (e: Element, find: string, capital = false): Word => ({ name: ELEMENTALS[e].stack, state: e, find, ...(capital && { capital: true as const }), get means() { return effectLines(stateEffects(e, RATE.bends()).slice(1)); } });
const lines = (...all: Effect[]) => effectLines(all);
const rule = (...all: string[]) => all.map(bullet).join('');
const pct = (part: number) => `<span class="num">${Math.round(part * 100)}%</span>`, num = (n: number | string) => `<span class="num">${n}</span>`;
const GRUDGES: Effect[] = [{ when: 'hit', does: { k: 'grudge', much: GRUDGE.damage, per: 'damage' } }, { when: 'heal', does: { k: 'grudge', much: GRUDGE.heal, per: 'health' } }, { when: 'block', does: { k: 'grudge', much: GRUDGE.block } }];
export const WORDS = {
  // What sets something off. Each of these words stands in WHENS in effect.ts too.
  on_hit: { name: 'On Hit', find: 'on hit', means: rule('By attacks (left click) and by the Ability of your weapon (Right Click), for each enemy they hit.') },
  // What counts as one is in features/chains.ts, tags.ts and larder.ts, which all count the same way.
  weapon_hit: { name: 'Weapon Hit', find: 'weapon hits?', capital: true, means: rule('An attack or a Right Click that hits any enemy.', `Counts as ${num(1)}, however many enemies it hits at once.`, 'Ghosts, Burn and other gear don’t count.') },
  finisher: { name: 'Finisher', find: 'finishers?', means: rule('The last hit of a Combo.') },
  // Tobias calls the left click an attack, whose blows are hits, and everything else an ability. This is what sets off a patch at its green arrow, and nothing else, so it names the Finisher too, which does that although it is an attack. Whatever is only a part of this, such as the cooldown of the right click, says so itself.
  special: { name: 'Ability', find: 'abilit(?:y|ies)', capital: true, means: rule(`Weapon: ${WHENS.right}`, 'Boots: Dash', 'Pendant: Shift', 'Shield: Perfect Block', `Patches also count a ${WHENS.finisher} as one.`) },
  trigger: { name: 'On Trigger', find: 'on trigger|triggers?', means: rule('By the Ability of the gear behind the patch, or by a patch that points at it.') },
  combo: { name: 'Combo', find: 'combos?', means: rule('All hits of a weapon in a row, while you hold the button.') },
  fight: { name: 'In Combat', find: 'in combat', means: rule('While an enemy is after you or a friend close by.', `Lasts ${time(COMBAT.lasts)} longer.`) },
  // What is on an enemy.
  burn: { name: 'Burn', state: 'fire', find: 'burn(?:s|ing)?', get means() { return SPIRIT.on ? state('fire', '').means : rule(`More damage in ${FIRE.bites} parts over ${time(FIRE.bites * FIRE.every)}.`); } },
  charge: state('lightning', 'charge', true), life_spirit: state('life', 'life spirit'), gust: state('wind', 'gust', true), shadow: state('shadow', 'shadow(?! patch| tag)', true), glow: state('radiance', 'glow', true),
  stun: { name: 'Stun', find: 'stun(?:s|ned)?', means: rule('The enemy can’t move or attack.', 'Bosses: only once their stun bar is full.') },
  grudge: { name: 'Grudge', find: 'grudge', means: `${rule('An enemy attacks whoever it has the most Grudge against.')}${lines(...GRUDGES)}` },
  taunt: { name: 'Taunt', find: 'taunt(?:s|ed)?', means: lines({ does: { k: 'attacks' }, within: TAUNT.reach, to: 'all', lasts: TAUNT.lasts }) },
  // What people have.
  energy: { name: 'Energy', find: 'energy', capital: true, means: rule('Held by your pendant. Refills by itself.') },
  rush: { name: RELEASES.yellow.name, find: 'rush', capital: true, get means() { return effectLines(releaseEffects('yellow')); } },
  surge: { name: RELEASES.blue.name, find: 'surge', capital: true, get means() { return effectLines(releaseEffects('blue')); } },
  block: { name: 'Perfect Block', find: 'perfect blocks?', means: rule(`Raise your shield less than ${time(GUARD.clean)} before a hit.`, `You take ${num(0)} damage from that hit.`, `Once every ${time(GUARD.wait)}.`) },
  armor: { name: 'Armor', find: 'armor', means: rule(`Every hit deals less damage to you: ${[10, 25, 100].map(n => `${num(n)} Armor: −${pct(lessBy(n))}`).join(', ')}`, 'Poison ignores Armor.') },
  steal: { name: 'Life Steal', find: 'life steal|steals? life', means: rule('Heals you for this part of the damage you deal.', `Up to ${num(LIFE.steal.most)} health per second.`) },
  crit: { name: 'Critical Hit', find: 'critical hits?', means: rule(`Deals ${pct(1 + KEEN.crit)} damage.`) },
  speed: { name: 'Speed', find: '(?<!movement |attack )speed', capital: true, means: rule('Weapon: faster attacks', 'Other gear: shorter cooldown') },
  efficacy: { name: 'Efficacy', find: 'efficacy', means: rule('Multiplies every bonus of the gear or patch.', 'Penalties and cooldowns stay the same.') },
  pocket: { name: 'Pocket', find: 'pockets?', means: rule('A square on your patchwork that holds patches.', `+${num(1)} with each level.`) },
  tag: { name: 'Tag', find: 'tags?', get means() { return rule(`Patches count for their Tag while they have an effect. ${SPIRIT.on ? 'Gear counts for each of its elements.' : 'Gear counts for the pendant that points at it.'}`, `${num(2)}, ${num(4)} and ${num(8)} of the same Tag each add a bonus.`); } },
  bug: { name: 'Bug', find: 'bugs?', means: rule(`A kind of patch: ${allOf('bug')}`) },
  plant: { name: 'Plant', find: 'plants?', capital: true, means: rule(`A kind of patch: ${allOf('plant')}`) },
  bird: { name: 'Bird', find: 'birds?(?! bath)', capital: true, means: rule(`A kind of patch: ${allOf('bird')}`) },
  unique: { name: 'Unique', find: 'unique', capital: true, means: rule('Only one fits on your patchwork.') },
  loner: { name: 'Loner', find: 'loners?', capital: true, means: rule('No effect while it touches another of the same.') },
} satisfies Record<string, Word>;
export type WordId = keyof typeof WORDS;
const IDS = Object.keys(WORDS) as WordId[], ALL = new RegExp(`(?<![\\w’-])(?:${IDS.map(id => WORDS[id].find).join('|')})(?![\\w-])`, 'gi');
const idOf = (text: string) => IDS.find(id => new RegExp(`^(?:${WORDS[id].find})$`, 'i').test(text))!;

/** Underlines every one of these words in some HTML, but not in its headings. Pointing at one or tapping it explains it, see tip.ts. found: gets the words. told: not those. */
export function underlined(html: string, found = new Set<WordId>(), told: (id: WordId) => boolean = () => false): string {
  let heading = false;
  return html.split(/(<[^>]*>)/).map(part => {
    if (part.startsWith('<')) { if (/^<\/?h[1-6]\b/.test(part)) heading = part[1] !== '/'; return part; }
    return heading ? part : part.replace(ALL, text => { const id = idOf(text), word: Word = WORDS[id]; if (word.capital && text[0] !== word.name[0]) return text; if (told(id)) return text; found.add(id); return `<u data-tip="word-${id}">${text}</u>`; });
  }).join('');
}

// ---- holding a key ----
let held = false;
/** Whoever has done it once doesn't need to be told how in every tooltip. */
const KNOWN = 'wimhollow-explained', known = () => { try { return localStorage.getItem(KNOWN) !== null; } catch { return false; } };
const heard: (() => void)[] = [];
/** Whether someone holds Control or C now. */
export const explains = () => held;
/** Called when that changes. */
export const onExplain = (then: () => void) => { heard.push(then); };
/** Whether an explanation is on the screen. */
const shows = () => [...document.querySelectorAll<HTMLElement>('dl.words')].some(e => e.offsetWidth > 0);
/** Browsers close the tab with Ctrl+W, and W is for walking. No page can stop that key, but it can have the browser ask first. */
const ask = (e: BeforeUnloadEvent) => e.preventDefault();
const isKey = (e: KeyboardEvent) => e.key === 'Control' || (e.code === 'KeyC' && !menus.small && !e.ctrlKey && !e.metaKey && !e.altKey);
const down = new Set<string>();
function hold(now: boolean) {
  if (now === held) return;
  held = now;
  for (const then of heard) then();
  if (now && shows()) learned();
  if (down.has('Control') && shows()) addEventListener('beforeunload', ask); else removeEventListener('beforeunload', ask);
}
addEventListener('keydown', e => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  if (isKey(e)) { down.add(e.key === 'Control' ? 'Control' : e.code); hold(true); return; }
  // Nor should Ctrl+S, Ctrl+D or Ctrl+R do anything while someone reads. Copying still works.
  if (e.ctrlKey && held && /^Key[^C]$/.test(e.code) && shows()) e.preventDefault();
}, true);
addEventListener('keyup', e => { down.delete(e.key === 'Control' ? 'Control' : e.code); hold(down.size > 0); }, true);
addEventListener('blur', () => { down.clear(); hold(false); });
// Control and the wheel would make the whole page bigger or smaller.
addEventListener('wheel', e => { if (e.ctrlKey && held && shows()) e.preventDefault(); }, { passive: false, capture: true });

/** Someone found out how, so no tooltip says it any more. */
export function learned() { try { localStorage.setItem(KNOWN, 'yes'); } catch { /* private browsing */ } }
/** The line below the name, such as "Charm · 2 pockets · Unique". It says what sort of thing it is, not what it does. */
/** One word and what it means. */
export const wordText = (id: WordId) => `<dt>${WORDS[id].name}</dt><dd>${WORDS[id].means}</dd>`;
/** The words that a whole tooltip can explain. */
export const wordsIn = (html: string): WordId[] => { const found = new Set<WordId>(); underlined(html, found); return [...found]; };
const KIND = /(<p class="kind">[\s\S]*?<\/p>)/;
/** A whole tooltip with its words underlined, and below it what they mean, or how to see that. open: someone tapped it, which explains them all. A single word: the mouse points at that one. tapped: the word under the finger, if there was one.
 * All of them are those that say what it does. Words of an explanation aren't explained too, and those in the line below the name only when someone points at one or taps it. */
export function withWords(html: string, open: boolean | WordId = false, tapped: WordId | null = null): string {
  // The tooltip of an element patch says all about its stacks already.
  const told = (id: WordId) => { const { state: of }: Word = WORDS[id]; return !!of && html.includes(`data-state="${of}"`); };
  const found = new Set<WordId>(), beside = new Set<WordId>(), text = html.split(KIND).map((part, i) => underlined(part, i % 2 ? beside : found, told)).join('');
  if (!found.size && !beside.size) return text;
  const wanted = held || open === true ? [...new Set([...found, ...(tapped ? [tapped] : [])])] : open ? [open] : [];
  if (wanted.length) return `${text}<dl class="words">${wanted.map(id => `<div>${wordText(id)}</div>`).join('')}</dl>`;
  const touch = hands.touch;
  return known() && !touch ? text : `${text}<p class="words">${touch ? 'Tap an <u>underlined</u> word to see what it means.' : `Point at an <u>underlined</u> word to see what it means${found.size ? ', or hold <kbd>' + (menus.small ? 'Ctrl' : 'C') + '</kbd> for all of them' : ''}.`}</p>`;
}
