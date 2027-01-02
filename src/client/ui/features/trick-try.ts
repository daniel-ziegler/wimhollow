// The page for the elements on trial (rules/element-tricks.ts): one tap for the element, the rule, the weapon, its patches, whom you fight and whether a friend helps, and a line that says what yours does right now. Over whoever stands in a Radiance light it says what they get.
import { armsOf, harder, type Held, isBase, type Of, trickBoard, TRICKS } from '../../../rules/element-tricks';
import type { Gift } from '../../../rules/shared-gifts';
import { NEW } from '../../../rules/new-board';
import { boardWith } from '../../../rules/features/build';
import { pack } from '../../../rules/patchwork';
import { fightOf } from '../../fight';
import { tricksOf } from '../../tricks';
import type { StartScreen } from './screen';
import './trick-try.css';

/** Names as in the address, see crowdOf in rules/features/feel-try.ts. */
const FOES = [['One', 'cub.elite'], ['Three', 'cub.veteran*3'], ['Group', 'imp*6'], ['Spread out', 'imp*6,apart'], ['Stands still', 'cub.elite,still']] as const;
const ELEMENTS = [['Shadow', 'shadow'], ['Radiance', 'radiance'], ['Fire', 'fire']] as const satisfies readonly (readonly [string, Of])[];
const ARMS: Record<Held, string> = { moonsliver: 'Sword', harvest_sickle: 'Sickle', bellringer: 'Hammer', cloud_staff: 'Wand' };
const part = (n: number) => `+${Math.round(n * 100)}%`;
/** What a light gives, in a few words each. */
const wordsOf = ({ stronger, quicker, crits, guards, heals }: Gift): string[] => [...(stronger ? [`${part(stronger)} damage`] : []), ...(quicker ? [`${part(quicker)} attack speed`] : []), ...(crits ? [`${part(crits)} critical hits`] : []), ...(guards ? [`${Math.round(guards * 100)}% less harm`] : []), ...(heals ? [`${Math.round(heals * 10) / 10} health a second`] : [])];

export const trickTry: StartScreen = app => {
  if (!TRICKS.on || NEW.on) return {};
  const box = document.createElement('div'); box.id = 'trick-try'; let of: Of = TRICKS.of, foes = of === 'shadow' ? 1 : 2, arm: Held = 'moonsliver', more = of === 'radiance', friend = false, met = false, said = '', best = 0, /** The strongest hit of your shadow, and the stacks that it had then. */ top = { much: 0, many: 0 }, /** On a phone the buttons would cover the fight, so there they open from one. */ open = false;
  const over = new Map<number, HTMLElement>(), name = () => ELEMENTS.find(([, e]) => e === of)![0];
  const draw = () => {
    const row = (...all: (readonly [string, boolean, string])[]) => `<div>${all.map(([text, on, does]) => `<button type="button" aria-pressed="${on}" data-do="${does}">${text}</button>`).join('')}</div>`;
    box.innerHTML = `<button type="button" class="fold" aria-expanded="${open}" data-do="fold:x">${open ? 'Close' : `${name()} · Change`}</button>` + row(...ELEMENTS.map(([text, e]) => [text, e === of, `of:${e}`] as const)) + row(['New', TRICKS.base, 'rule:new'], ['As in the game', !TRICKS.base, 'rule:old']) + row(...armsOf(of).map(a => [ARMS[a], a === arm, `arm:${a}`] as const)) + row([`Only ${name()}`, !more, 'with:plain'], [of === 'radiance' ? 'With patches to share' : 'With a chain', more, 'with:chain']) + row(...FOES.map(([text], i) => [text, i === foes, `foes:${i}`] as const)) + row(['Alone', !friend, 'friend:no'], ['With a friend', friend, 'friend:yes']) + (of === 'fire' && TRICKS.base ? row(['Burn always the same', !TRICKS.share, 'burn:same'], ['Burn from your hits', TRICKS.share, 'burn:share']) + row(['Ends at once', !TRICKS.drops, 'ends:once'], ['One by one', TRICKS.drops, 'ends:drops']) : '') + '<output></output>'; box.classList.toggle('open', open);
    said = ''; best = 0; top = { much: 0, many: 0 }; tricksOf(app.game).light = null;
  };
  const meets = (who = friend) => { friend = who; app.ask('testing', { friends: friend ? 1 : 0, fights: true }); };
  box.addEventListener('click', e => {
    const [does, what] = (e.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do?.split(':') ?? []; if (!does || !what) return;
    if (does === 'fold') { open = !open; draw(); return; }
    if (does === 'of') { of = what as Of; more = of === 'radiance'; if (!armsOf(of).includes(arm)) arm = 'moonsliver'; foes = of === 'shadow' ? 1 : Math.max(2, foes); if (friend !== (of === 'radiance')) meets(of === 'radiance'); }
    else if (does === 'rule') TRICKS.base = what === 'new'; else if (does === 'burn') TRICKS.share = what === 'share'; else if (does === 'ends') TRICKS.drops = what === 'drops'; else if (does === 'arm') arm = what as Held; else if (does === 'with') more = what === 'chain'; else if (does === 'friend') meets(what === 'yes'); else foes = Number(what);
    if (does === 'of' || does === 'arm' || does === 'with') app.ask('patchwork', { board: pack(boardWith(trickBoard(of, arm, more))) });
    // Everyone starts fresh, so that two are easy to compare.
    app.ask('testing', { meet: FOES[foes]![1] }); draw(); (document.activeElement as HTMLElement | null)?.blur();
  });
  draw(); document.getElementById('hud')!.append(box);
  const says = (): string => {
    if (!isBase()) return '';
    const { now, light } = tricksOf(app.game), { you } = app.game, small = (...lines: string[]) => `<small>${lines.join('<br>')}</small>`;
    if (of === 'shadow') { const many = now.shadows.find(s => s.by === you)?.many ?? 0; best = Math.max(best, many); for (const h of fightOf(app.game).harmed) if (h.from === 'shadow' && h.by === you && h.much > top.much) top = { much: h.much, many }; return best ? `${many} ${many === 1 ? 'stack' : 'stacks'}${small(`Your shadow hits ${Math.round((harder(many) - 1) * 100)}% harder`, ...(top.much ? [`Its biggest hit: ${Math.round(top.much)}, at ${top.many}`] : []))}` : small('Hit an enemy to call your shadow'); }
    if (of === 'radiance') { const own = now.gifts.find(g => g.who === you)?.gift; best = Math.max(best, light?.glow ?? 0); return light ? `${light.glow} Glow${small(`Your last light took in ${light.touched} ${light.touched === 1 ? 'enemy' : 'enemies'}`, `Your highest: ${best}`, ...(own ? [`You get ${wordsOf(own).join(', ')}`] : []))}` : small('Hit enemies to make them glow, then hit them again'); }
    const { all, full } = now.fires; best = Math.max(best, full);
    return all ? `${full} of ${all} at full${small(`Your most at full at once: ${best}`)}` : small(best ? `All fires are out. Your most at full at once: ${best}` : 'Hit enemies to light them');
  };
  return { frame() {
    if (!met) { met = true; if (of !== 'shadow') { if (of === 'radiance') meets(true); app.ask('testing', { meet: FOES[foes]![1] }); draw(); } }
    const text = says(); if (text !== said) { said = text; box.querySelector('output')!.innerHTML = text; }
    // Yours stands at the side, where no crowd covers it.
    const gifts = isBase() ? tricksOf(app.game).now.gifts.filter(g => g.who !== app.game.you) : [];
    for (const { who, gift } of gifts) {
      const p = app.game.people.get(who)?.shown; if (!p) continue;
      let tag = over.get(who); if (!tag) { over.set(who, tag = document.createElement('div')); tag.className = 'light-gift'; document.getElementById('labels')!.append(tag); }
      const words = wordsOf(gift).join('<br>'); if (tag.dataset.says !== words) { tag.dataset.says = words; tag.innerHTML = words; }
      const at = app.onScreen({ x: p.x, y: 2.1, z: p.z }), { x, z } = app.game.position, mine = app.onScreen({ x, y: 2.1, z }), foot = app.onScreen({ x, y: 0, z }), half = tag.offsetWidth / 2, high = tag.offsetHeight;
      // Never over you, nor down where the buttons of a phone are.
      const top = Math.abs(at.x - mine.x) < half + 26 && at.y > mine.y && at.y - high < foot.y ? mine.y - 6 : at.y; tag.style.visibility = innerWidth < innerHeight && top > innerHeight * 0.62 ? 'hidden' : '';
      tag.style.translate = `${Math.round(Math.max(half + 6, Math.min(innerWidth - half - (innerWidth < innerHeight && top > innerHeight * 0.44 ? 102 : 6), at.x)))}px ${Math.round(top)}px`;
    }
    for (const [who, tag] of over) if (!gifts.some(g => g.who === who)) { tag.remove(); over.delete(who); }
  } };
};
