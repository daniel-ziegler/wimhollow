// The page for a tank whose Turtle goes off (rules/tank-trial.ts): the switch between new and old, of the Turtle, of Radiance or of critical hits, and whom you fight, at the edge of the screen.
import { FLASH } from '../../../rules/element-verbs';
import { PENDANTS, TANK } from '../../../rules/tank-trial';
import type { Energy } from '../../../rules/spirit';
import type { StartScreen } from './screen';
import './tank-try.css';

/** Names as in the address, see crowdOf in rules/features/feel-try.ts. */
const FOES = [['Veterans', 'imp.veteran*4,cub.veteran'], ['One strong', 'cub.elite'], ['Eight imps', 'imp*8'], ['Never falls', 'cub.elite,still']] as const;

/** The pendants to swap, in the words of PENDANTS. */
const KINDS = ['blue', 'yellow', 'white'] as const;

export const tankTry: StartScreen = app => {
  if (!TANK.on) return {};
  const box = document.createElement('div'); let foes = TANK.cat ? 3 : 0, /** On a phone the buttons would cover the fight, so there they open from one. */ open = false;
  box.id = 'tank-try';
  const draw = () => {
    const row = (name: string, all: readonly (readonly [string, boolean, string])[]) => `<div><b>${name}</b>${all.map(([text, on, does]) => `<button type="button" aria-pressed="${on}" data-do="${does}">${text}</button>`).join('')}</div>`;
    const now = TANK.pendants ? PENDANTS[KINDS.find(kind => app.game.worn.pendant === `${kind}_pendant`) ?? 'blue'].name : FOES[foes]![0];
    box.classList.toggle('open', open);
    box.innerHTML = `<button type="button" class="fold" aria-expanded="${open}" data-do="fold">${open ? 'Close' : `${now} · Change`}</button>${TANK.pendants ? row('Shift', KINDS.map(kind => [PENDANTS[kind].name, app.game.worn.pendant === `${kind}_pendant`, `wear${kind}`] as const)) : TANK.cat ? row('Critical hits', [['Set off patches', TANK.crits, 'new'], ['Only damage', !TANK.crits, 'old']]) : TANK.radiant ? row('Extra Glow', [['Flashes', FLASH.on, 'new'], ['Does nothing', !FLASH.on, 'old']]) : row('Turtle', [['New', TANK.breaks, 'new'], ['Old', !TANK.breaks, 'old']])}${row('Enemies', FOES.map(([name], i) => [name, i === foes, `foes${i}`] as const))}`;
  };
  box.addEventListener('click', e => {
    const does = (e.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do;
    if (!does) return;
    if (does === 'fold') { open = !open; draw(); return; }
    if (does.startsWith('wear')) { app.ask('gear', { wear: `${does.slice(4)}_pendant` }); app.say(`Shift: ${PENDANTS[does.slice(4) as Energy].says}.`); (document.activeElement as HTMLElement | null)?.blur(); return; }
    if (does === 'new' || does === 'old') { if (TANK.cat) TANK.crits = does === 'new'; else if (TANK.radiant) FLASH.on = does === 'new'; else TANK.breaks = does === 'new'; } else { foes = Number(does.slice(4)); app.ask('testing', { meet: FOES[foes]![1] }); }
    draw(); (document.activeElement as HTMLElement | null)?.blur();
  });
  draw(); document.getElementById('hud')!.append(box);
  let worn = app.game.worn.pendant;
  return { frame() { if (TANK.pendants && app.game.worn.pendant !== worn) { worn = app.game.worn.pendant; draw(); } } };
};
