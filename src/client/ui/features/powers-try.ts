// The page for the abilities of pendants on trial (rules/powers.ts): which one Shift has, what the banner gives, whom you fight and who is with you, at the edge of the screen. On a phone it opens from one button.
import { CLOTHS, isCloth, isPower, POWER_IDS, POWER_INFO, POWERS, type Cloth } from '../../../rules/powers';
import type { ItemId } from '../../../rules/items';
import { NEW, readPlaced } from '../../../rules/new-board';
import { sharesOf } from '../../../rules/features/powers';
import { opensAt, PENDANT_IDS } from '../../../rules/weapon-maps';
import { standingOf } from '../../levels';
import { boardNow } from './patchwork';
import { hands } from '../../hands';
import { powerSays } from '../../powers';
import type { StartScreen } from './screen';
import './powers-try.css';

/** Names as in the address, see crowdOf in rules/features/feel-try.ts. */
const FOES = [['Group', 'imp.veteran*3,cub'], ['Eight small', 'imp*8'], ['One strong', 'cub.elite'], ['Never falls', 'cub.elite,still'], ['A boss', 'seamantis']] as const;
const ARMS = [['Sword', 'moonsliver'], ['Hammer', 'bellringer'], ['Shield', 'acorn_shield'], ['Staff', 'storm_staff'], ['Bow', 'willow_bow']] as const satisfies readonly (readonly [string, ItemId])[];
export const powersTry: StartScreen = app => {
  if (!POWERS.on || POWERS.swaps) return {};
  const box = document.createElement('div'); let friends = 0, foes = 0, open = false, told = '', until = 0;
  box.id = 'powers-try';
  const maps = new URLSearchParams(location.search).get('test') === 'maps', levels = [...new Set(PENDANT_IDS.map(id => opensAt(id)!))].sort((a, b) => a - b);
  box.classList.toggle('beside-maps', maps); box.classList.toggle('beside-board', NEW.on);
  const row = (name: string, all: readonly (readonly [string, boolean, string])[]) => `<div><b>${name}</b>${all.map(([text, on, does]) => `<button type="button" aria-pressed="${on}" data-do="${does}">${text}</button>`).join('')}</div>`;
  /** What a banner would give right now, from the patches at the pendant. */
  const gives = () => {
    const { gift, elements, steals } = sharesOf(readPlaced(boardNow()?.pieces ?? [])), part = (n: number) => `${Math.round(n * 100)}%`;
    const all = [...(gift.stronger ? [`${part(gift.stronger)} more damage`] : []), ...(gift.quicker ? [`${part(gift.quicker)} faster attacks`] : []), ...(gift.crits ? [`${part(gift.crits)} critical hits`] : []), ...(steals ? [`${part(steals)} of their damage as health`] : []), ...(gift.heals ? [`${gift.heals} health a second`] : []), ...elements.map(e => `${e.replace(/^./, c => c.toUpperCase())} on every hit`)];
    return all.length ? `Patches at your pendant add, for everyone beside the banner: ${all.join(', ')}.` : 'Patches that touch your pendant also work for everyone beside the banner.';
  };
  let held = app.game.worn.weapon ?? app.game.worn.offhand;
  /** On an upright phone the usual card would lie right over you and hide what you try, so it stands down here for a while. */
  const tell = (text: string) => {
    if (!matchMedia('(max-aspect-ratio: 1/1)').matches) { app.say(text); return; }
    told = text; clearTimeout(until); until = window.setTimeout(() => { told = ''; draw(); }, 6000);
  };
  const draw = () => {
    box.classList.toggle('open', open);
    // Beside the board that sells the maps there is nobody to fight, and the pendants that you make decide what Shift does.
    if (maps) { const { level } = standingOf(app.game); box.innerHTML = `<button type="button" class="fold" aria-expanded="${open}" data-do="fold">${open ? 'Close' : `Level ${level} · Change`}</button>` + row('Your level', levels.filter(n => n >= level).map(n => [String(n), n === level, `level:${n}`] as const)); return; }
    box.innerHTML = (told && !open ? `<p>${told}</p>` : '') + `<button type="button" class="fold" aria-expanded="${open}" data-do="fold">${open ? 'Close' : `${POWER_INFO[POWERS.now].name} · Change`}</button>`
      + row(hands.touch ? 'Ability' : 'Shift', POWER_IDS.map(id => [id === 'banner' ? 'Banner' : POWER_INFO[id].name, POWERS.now === id, `power:${id}`] as const));
    // The new patchwork has buttons of its own for the rest, and its patches decide what a banner gives.
    if (NEW.on) { if (POWERS.now === 'banner') box.innerHTML += `<p>${gives()}</p>`; return; }
    box.innerHTML += ''
      + (POWERS.now === 'banner' ? row('Banner', (Object.keys(CLOTHS) as Cloth[]).map(id => [CLOTHS[id].name, POWERS.cloth === id, `cloth:${id}`] as const)) : '')
      + row('Enemies', FOES.map(([name], i) => [name, i === foes, `foes:${i}`] as const)) + row('Weapon', ARMS.map(([name, item]) => [name, held === item, `arms:${item}`] as const))
      + row('With you', [0, 1, 3].map(n => [n ? `${n} friend${n > 1 ? 's' : ''}` : 'Nobody', friends === n, `with:${n}`] as const));
  };
  box.addEventListener('click', e => {
    const does = (e.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do, [what, to = ''] = does?.split(':') ?? [];
    if (!what) return;
    if (what === 'fold') open = !open;
    if (what === 'power' && isPower(to)) { POWERS.now = to; app.ask('powers', { power: to }); tell(`${POWER_INFO[to].name}: ${powerSays(to)}. Ready every ${POWER_INFO[to].wait / 1000} seconds.`); open = false; }
    if (what === 'cloth' && isCloth(to)) { app.ask('powers', { cloth: to }); POWERS.cloth = to; tell(`${CLOTHS[to].name} banner: ${CLOTHS[to].says}.`); open = false; }
    if (what === 'level') { app.ask('powers', { level: Number(to) }); open = false; }
    if (what === 'foes') { foes = Number(to); app.ask('testing', { meet: FOES[foes]![1] }); open = false; }
    if (what === 'arms') { app.ask('gear', { wear: to }); open = false; }
    if (what === 'with') { friends = Number(to); app.ask('testing', { friends }); open = false; }
    draw(); (document.activeElement as HTMLElement | null)?.blur();
  });
  draw(); document.getElementById('hud')!.append(box);
  let was = 0, board = boardNow(), asked = maps;
  return { frame() {
    // Not earlier: before the first picture there is no world yet that could hear it.
    if (!asked) { asked = true; app.ask('powers', { waits: true }); }
    if (NEW.on) { const next = boardNow(); if (next !== board) { board = next; draw(); } return; }
    if (maps) { const { level } = standingOf(app.game); if (level !== was) { was = level; draw(); } return; } const now = app.game.worn.weapon ?? app.game.worn.offhand; if (now !== held) { held = now; draw(); } } };
};
