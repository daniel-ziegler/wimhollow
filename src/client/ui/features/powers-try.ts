// The page for the abilities of pendants on trial (rules/powers.ts): which one Shift has, what the banner gives, whom you fight and who is with you, at the edge of the screen. On a phone it opens from one button.
import { CLOTHS, isCloth, isPower, POWER_IDS, POWER_INFO, POWERS, type Cloth } from '../../../rules/powers';
import type { ItemId } from '../../../rules/items';
import type { StartScreen } from './screen';
import './powers-try.css';

/** Names as in the address, see crowdOf in rules/features/feel-try.ts. */
const FOES = [['Group', 'imp.veteran*3,cub'], ['Eight small', 'imp*8'], ['One strong', 'cub.elite'], ['Never falls', 'cub.elite,still'], ['A boss', 'seamantis']] as const;
const ARMS = [['Sword', 'moonsliver'], ['Hammer', 'bellringer'], ['Shield', 'acorn_shield'], ['Staff', 'storm_staff'], ['Bow', 'willow_bow']] as const satisfies readonly (readonly [string, ItemId])[];
export const powersTry: StartScreen = app => {
  if (!POWERS.on) return {};
  const box = document.createElement('div'); let friends = 0, foes = 0, open = false;
  box.id = 'powers-try';
  const row = (name: string, all: readonly (readonly [string, boolean, string])[]) => `<div><b>${name}</b>${all.map(([text, on, does]) => `<button type="button" aria-pressed="${on}" data-do="${does}">${text}</button>`).join('')}</div>`;
  let held = app.game.worn.weapon ?? app.game.worn.offhand;
  const draw = () => {
    box.classList.toggle('open', open);
    box.innerHTML = `<button type="button" class="fold" aria-expanded="${open}" data-do="fold">${open ? 'Close' : `${POWER_INFO[POWERS.now].name} · Change`}</button>`
      + row('Shift', POWER_IDS.map(id => [id === 'banner' ? 'Banner' : POWER_INFO[id].name, POWERS.now === id, `power:${id}`] as const))
      + (POWERS.now === 'banner' ? row('Banner', (Object.keys(CLOTHS) as Cloth[]).map(id => [CLOTHS[id].name, POWERS.cloth === id, `cloth:${id}`] as const)) : '')
      + row('Enemies', FOES.map(([name], i) => [name, i === foes, `foes:${i}`] as const)) + row('Weapon', ARMS.map(([name, item]) => [name, held === item, `arms:${item}`] as const))
      + row('With you', [0, 1, 3].map(n => [n ? `${n} friend${n > 1 ? 's' : ''}` : 'Nobody', friends === n, `with:${n}`] as const));
  };
  box.addEventListener('click', e => {
    const does = (e.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do, [what, to = ''] = does?.split(':') ?? [];
    if (!what) return;
    if (what === 'fold') open = !open;
    if (what === 'power' && isPower(to)) { POWERS.now = to; app.ask('powers', { power: to }); app.say(`${POWER_INFO[to].name}: ${POWER_INFO[to].says}. Ready every ${POWER_INFO[to].wait / 1000} seconds.`); open = false; }
    if (what === 'cloth' && isCloth(to)) { app.ask('powers', { cloth: to }); POWERS.cloth = to; app.say(`${CLOTHS[to].name} banner: ${CLOTHS[to].says}.`); open = false; }
    if (what === 'foes') { foes = Number(to); app.ask('testing', { meet: FOES[foes]![1] }); open = false; }
    if (what === 'arms') { app.ask('gear', { wear: to }); open = false; }
    if (what === 'with') { friends = Number(to); app.ask('testing', { friends }); open = false; }
    draw(); (document.activeElement as HTMLElement | null)?.blur();
  });
  draw(); document.getElementById('hud')!.append(box);
  return { frame() { const now = app.game.worn.weapon ?? app.game.worn.offhand; if (now !== held) { held = now; draw(); } } };
};
