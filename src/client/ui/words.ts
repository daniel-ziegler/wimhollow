// The game's own words, and what each means. This is the only place that explains them: they are underlined in every tooltip, and holding Control or C there shows what they mean.
// To add one, give it a line in WORDS. Every text that has it gets the line and the explanation by itself.
import { ELEMENTALS } from '../../rules/elementals';
import { FIRE, LIFE } from '../../rules/features/elements';
import { GRUDGE, TAUNT } from '../../rules/features/grudges';
import { KEEN } from '../../rules/features/keen';
import { GUARD, lessBy } from '../../rules/features/shield';
import { SPIRIT } from '../../rules/spirit';
import { KINDS, type Kind } from '../../rules/patchwork';
import { ITEMS, type ItemId } from '../../rules/items';
import './words.css';

interface Word { name: string; /** Only with a capital letter, because it is a usual word too. */ capital?: true; /** How it stands in a text, as a regular expression. */ find: string; means: string }
/** Every patch of a kind by its name. */
const allOf = (kind: Kind) => (Object.keys(KINDS) as ItemId[]).filter(item => KINDS[item] === kind).map(item => ITEMS[item].name).join(', ');
const s = (ms: number) => `${Math.round(ms / 100) / 10} s`;
export const WORDS = {
  grudge: { name: 'Grudge', find: 'grudge', means: `Each enemy attacks whoever it has the most Grudge against. You build ${GRUDGE.damage} for each damage you deal and each health you heal, and ${GRUDGE.block} with a Perfect Block.` },
  taunt: { name: 'Taunt', find: 'taunt(?:s|ed)?', means: `Every enemy within ${TAUNT.reach} tiles attacks you for ${s(TAUNT.lasts)}, whatever its Grudge says.` },
  block: { name: 'Perfect Block', find: 'perfect blocks?', means: `Raise your shield less than ${s(GUARD.clean)} before a hit lands. You take no damage from it.` },
  armor: { name: 'Armor', find: 'armor', means: `Every hit deals less damage to you: ${Math.round(lessBy(10) * 100)}% less with 10 Armor, ${Math.round(lessBy(25) * 100)}% with 25, ${Math.round(lessBy(100) * 100)}% with 100. It works all the time, also while you block. Poison ignores it.` },
  stun: { name: 'Stun', find: 'stun(?:s|ned)?', means: 'The enemy can’t move or attack. A boss is only Stunned once its stun bar is full.' },
  burn: { name: 'Burn', find: 'burn(?:s|ing)?', get means() { return SPIRIT.on ? `Fire on an enemy, in stacks. It takes damage all the time, more with each stack. Without another hit, Burn is gone after ${s(ELEMENTALS.fire.lasts)}.` : `More damage in ${FIRE.bites} parts over ${s(FIRE.bites * FIRE.every)}.`; } },
  steal: { name: 'Life Steal', find: 'life steal|steals? life', means: `Part of the damage you deal heals you, up to ${LIFE.steal.most} health a second.` },
  crit: { name: 'Critical Hit', find: 'critical hits?', means: `A hit that deals ${1 + KEEN.crit} times its damage.` },
  combo: { name: 'Combo', find: 'combos?', means: 'All hits of a weapon in a row. Hold the button to do them one after another.' },
  speed: { name: 'Speed', find: '(?<!movement )speed', means: 'Main hands swing faster. Other gear has a shorter cooldown.' },
  efficacy: { name: 'Efficacy', find: 'efficacy', means: 'Multiplies everything good that gear or a patch does: damage, healing, and how long Stun and Taunt last. Penalties and cooldowns stay the same.' },
  trigger: { name: 'Trigger', find: 'triggers?', means: 'The gear at the patch’s green arrow sets it off: a main hand by finishing a Combo, boots by dashing, a shield with a Perfect Block, other gear whenever you use it. A patch that points at it sets it off too.' },
  attached: { name: 'Attached', find: 'attached', means: 'On your patchwork, an arrow points from one to the other, and the arrow is lit.' },
  pocket: { name: 'Pocket', find: 'pockets?', means: 'A square on your patchwork that holds patches. You get one with each level.' },
  tag: { name: 'Tag', find: 'tags?', get means() { return `${SPIRIT.on ? 'Fire, Lightning, Life, Wind, Shadow or Radiance. Patches have one or more, and gear has those of the element patches that point at it' : 'Fire, Lightning or Life. Patches and pendants have one or more, and gear has that of the pendant attached to it'}. Patches count while they have an effect, and 2, 4 and 8 of the same Tag each bring a bonus.`; } },
  bug: { name: 'Bug', find: 'bugs?', means: `A kind of patch: ${allOf('bug')}.` },
  plant: { name: 'Plant', find: 'plants?', capital: true, means: `A kind of patch: ${allOf('plant')}.` },
  bird: { name: 'Bird', find: 'birds?(?! bath)', capital: true, means: `A kind of patch: ${allOf('bird')}.` },
  unique: { name: 'Unique', find: 'unique', capital: true, means: 'Only one of this patch fits on your patchwork.' },
  loner: { name: 'Loner', find: 'loners?', capital: true, means: 'Does nothing while it touches another of the same.' },
} as const satisfies Record<string, Word>;
export type WordId = keyof typeof WORDS;
const IDS = Object.keys(WORDS) as WordId[], ALL = new RegExp(`(?<![\\w’-])(?:${IDS.map(id => WORDS[id].find).join('|')})(?![\\w-])`, 'gi');
const idOf = (text: string) => IDS.find(id => new RegExp(`^(?:${WORDS[id].find})$`, 'i').test(text))!;

/** Underlines every one of these words in some HTML, but not in its headings. Pointing at one or tapping it explains it, see tip.ts. found: gets the words. */
export function underlined(html: string, found = new Set<WordId>()): string {
  let heading = false;
  return html.split(/(<[^>]*>)/).map(part => {
    if (part.startsWith('<')) { if (/^<\/?h[1-6]\b/.test(part)) heading = part[1] !== '/'; return part; }
    return heading ? part : part.replace(ALL, text => { const id = idOf(text), word: Word = WORDS[id]; if (word.capital && text[0] !== word.name[0]) return text; found.add(id); return `<u data-tip="word-${id}">${text}</u>`; });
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
const isKey = (e: KeyboardEvent) => e.key === 'Control' || (e.code === 'KeyC' && !e.ctrlKey && !e.metaKey && !e.altKey);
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
/** A whole tooltip with its words underlined, and below it what they mean, or how to see that. open: someone tapped one, which explains them all. A single word: the mouse points at that one. */
export function withWords(html: string, open: boolean | WordId = false): string {
  const found = new Set<WordId>(), text = underlined(html, found);
  if (!found.size) return text;
  if (!open && !held) return known() && !matchMedia('(pointer: coarse)').matches ? text : `${text}<p class="words">${matchMedia('(pointer: coarse)').matches ? 'Tap an <u>underlined</u> word to see what it means.' : 'Point at an <u>underlined</u> word to see what it means, or hold <kbd>C</kbd> for all of them.'}</p>`;
  if (typeof open === 'string' && !held) return `${text}<dl class="words"><div><dt>${WORDS[open].name}</dt><dd>${WORDS[open].means}</dd></div></dl>`;
  // An explanation may use another of these words.
  for (const id of found) underlined(WORDS[id].means, found);
  return `${text}<dl class="words">${[...found].map(id => `<div><dt>${WORDS[id].name}</dt><dd>${WORDS[id].means}</dd></div>`).join('')}</dl>`;
}
