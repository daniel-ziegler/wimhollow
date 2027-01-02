// The page for Shadow on trial (rules/element-tricks.ts): one tap for the rule, the weapon, its patches and whom you fight, and a line that says what your shadow does right now.
import { type Arm, harder, isGloom, TRICK_BOARDS, TRICKS } from '../../../rules/element-tricks';
import { boardWith } from '../../../rules/features/build';
import { pack } from '../../../rules/patchwork';
import { tricksOf } from '../../tricks';
import type { StartScreen } from './screen';
import './trick-try.css';

/** Names as in the address, see crowdOf in rules/features/feel-try.ts. */
const FOES = [['One', 'cub.elite,still'], ['Group', 'imp.veteran*8'], ['Fights back', 'cub.elite,imp.veteran*3']] as const;

export const trickTry: StartScreen = app => {
  if (!TRICKS.on) return {};
  const box = document.createElement('div'); box.id = 'trick-try'; let foes = 0, arm: Arm = 'moonsliver', chain = false, said = '', best = 0, /** On a phone the buttons would cover the fight, so there they open from one. */ open = false;
  const draw = () => {
    const row = (...all: (readonly [string, boolean, string])[]) => `<div>${all.map(([text, on, does]) => `<button type="button" aria-pressed="${on}" data-do="${does}">${text}</button>`).join('')}</div>`;
    box.innerHTML = `<button type="button" class="fold" aria-expanded="${open}" data-do="fold:x">${open ? 'Close' : 'Change'}</button>` + row(['New', TRICKS.gloom, 'rule:new'], ['As in the game', !TRICKS.gloom, 'rule:old']) + row(['Sword', arm === 'moonsliver', 'arm:moonsliver'], ['Sickle', arm === 'harvest_sickle', 'arm:harvest_sickle'], ['Hammer', arm === 'bellringer', 'arm:bellringer']) + row(['Only Shadow', !chain, 'with:plain'], ['With a chain', chain, 'with:chain']) + row(...FOES.map(([name], i) => [name, i === foes, `foes:${i}`] as const)) + '<output></output>'; box.classList.toggle('open', open);
    said = ''; best = 0;
  };
  box.addEventListener('click', e => {
    const [does, what] = (e.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do?.split(':') ?? []; if (!does || !what) return;
    if (does === 'fold') { open = !open; draw(); return; }
    if (does === 'rule') TRICKS.gloom = what === 'new'; else if (does === 'arm') arm = what as Arm; else if (does === 'with') chain = what === 'chain'; else foes = Number(what);
    if (does === 'arm' || does === 'with') app.ask('patchwork', { board: pack(boardWith(TRICK_BOARDS[arm][chain ? 'chain' : 'plain'])) });
    // Everyone starts fresh, so that two are easy to compare.
    app.ask('testing', { meet: FOES[foes]![1] }); draw(); (document.activeElement as HTMLElement | null)?.blur();
  });
  draw(); document.getElementById('hud')!.append(box);
  return { frame() {
    const many = tricksOf(app.game).now.shadows.find(s => s.by === app.game.you)?.many ?? 0; best = Math.max(best, many);
    const text = !isGloom() ? '' : best ? `${many} ${many === 1 ? 'stack' : 'stacks'}<small>Your shadow hits ${Math.round((harder(many) - 1) * 100)}% harder<br>Your highest: ${best}</small>` : '<small>Hit an enemy to call your shadow</small>';
    if (text !== said) { said = text; box.querySelector('output')!.innerHTML = text; }
  } };
};
