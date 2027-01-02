// The page for a tank whose Turtle goes off (rules/tank-trial.ts): the switch between new and old, of the Turtle, of Radiance or of critical hits, and whom you fight, at the edge of the screen.
import { FLASH } from '../../../rules/element-verbs';
import { TRICKS } from '../../../rules/element-tricks';
import { layoutWorth } from '../../../rules/patch-ideas';
import { areaWorth } from '../../../rules/area-patches';
import { AREA_MOST, areaBoard, WHOLE_BOARDS, EDGE_BOARDS, IDEA_BOARDS, IDEA_POCKETS, PENDANTS, TANK, type AreaKind } from '../../../rules/tank-trial';
import type { Energy } from '../../../rules/spirit';
import type { ItemId } from '../../../rules/items';
import { RINGS } from '../../../rules/ringing';
import { STRONG } from '../../../rules/strong-edge';
import { boardNow } from './patchwork';
import { boardWith } from '../../../rules/features/build';
import { pack, work } from '../../../rules/patchwork';
import type { StartScreen } from './screen';
import './tank-try.css';

/** Names as in the address, see crowdOf in rules/features/feel-try.ts. */
const FOES = [['Veterans', 'imp.veteran*4,cub.veteran'], ['One strong', 'cub.elite'], ['Eight imps', 'imp*8'], ['Never falls', 'cub.elite,still']] as const;

/** For the page with three whole boards: bosses last long enough to feel one, and groups show what reaches many. */
const LONG_FOES = [['Never falls', 'cub.elite,still'], ['A boss', 'seamantis'], ['Five', 'imp.veteran*4,cub.veteran'], ['Ten', 'imp.veteran*10']] as const;
/** What to do with each of those boards, said when it is chosen. */
const BUILD_SAYS: Record<AreaKind, string> = { candle: 'Fire: each Finisher makes the flames hotter and throws them on everyone near', black_cat: 'Shadow: land a Finisher, then dash through that enemy, and your clone does it again', star_lantern: 'Radiance: fill enemies with light, and your Finisher bursts all of it at once' };
const BUILD_NAMES = [['Fire', 'candle'], ['Shadow', 'black_cat'], ['Radiance', 'star_lantern']] as const satisfies readonly (readonly [string, AreaKind])[];

/** The pendants to swap, in the words of PENDANTS. */
const KINDS = ['blue', 'yellow', 'white'] as const;

/** Some whose gold notch is somewhere else. */
const ARMS = [['Shield', 'acorn_shield'], ['Sword', 'moonsliver'], ['Hammer', 'bellringer'], ['Wand', 'cloud_staff']] as const satisfies readonly (readonly [string, ItemId])[];

/** The patches whose best place has to be found. */
type Idea = keyof typeof IDEA_BOARDS | AreaKind;
const IDEA_NAMES = [['Pinwheel', 'pinwheel'], ['Twin Cherry', 'twin_cherry'], ['Hand Mirror', 'hand_mirror'], ['All three', 'all']] as const satisfies readonly (readonly [string, Idea])[];
const AREA_NAMES = [['Candle', 'candle'], ['Star Lantern', 'star_lantern'], ['Black Cat', 'black_cat']] as const satisfies readonly (readonly [string, AreaKind])[];
const isArea = (idea: Idea): idea is AreaKind => AREA_NAMES.some(([, i]) => i === idea);
/** The layout of an idea that is laid carelessly, or well. */
const layoutOf = (idea: Idea, good: boolean) => boardWith(isArea(idea) ? TANK.builds ? WHOLE_BOARDS[idea][good ? 'good' : 'begins'] : areaBoard(idea, good ? 'good' : 'begins') : IDEA_BOARDS[idea][good ? 'good' : 'begins'], IDEA_POCKETS);

export const tankTry: StartScreen = app => {
  if (!TANK.on || TRICKS.on) return {};
  const box = document.createElement('div'); const crowds: readonly (readonly [string, string])[] = TANK.builds ? LONG_FOES : FOES; let friends = 0, foes = TANK.builds ? 0 : TANK.cat ? 3 : TANK.ideas ? 3 : 0, idea: Idea = TANK.areas ? 'candle' : 'pinwheel', good = false, /** On a phone the buttons would cover the fight, so there they open from one. */ open = false;
  box.id = 'tank-try';
  const /** The board of each weapon as they left it. */ left = new Map<ItemId, ReturnType<typeof pack>>(), wields = () => app.game.worn.weapon ?? app.game.worn.offhand;
  const /** Their own layout for each idea. */ mine = new Map<Idea, ReturnType<typeof pack>>();
  /** How good the layout is, over the open patchwork, where they move things. */
  const score = document.createElement('div'); score.id = 'layout-score'; let scored: object | null = null;
  /** Pages where the best layout has to be found. */
  const finds = TANK.ideas || TANK.areas, names: readonly (readonly [string, Idea])[] = TANK.builds ? BUILD_NAMES : TANK.areas ? AREA_NAMES : IDEA_NAMES;
  const draw = () => {
    const row = (name: string, all: readonly (readonly [string, boolean, string])[]) => `<div><b>${name}</b>${all.map(([text, on, does]) => `<button type="button" aria-pressed="${on}" data-do="${does}">${text}</button>`).join('')}</div>`;
    const now = finds ? names.find(([, i]) => i === idea)![0] : TANK.edge ? ARMS.find(([, item]) => item === wields())?.[0] ?? 'Weapon' : TANK.pendants ? PENDANTS[KINDS.find(kind => app.game.worn.pendant === `${kind}_pendant`) ?? 'blue'].name : crowds[foes]![0];
    box.classList.toggle('open', open);
    box.innerHTML = `<button type="button" class="fold" aria-expanded="${open}" data-do="fold">${open ? 'Close' : `${now} · Change`}</button>${finds ? row(TANK.builds ? 'Build' : 'Patch', names.map(([name, i]) => [name, i === idea, `idea${i}`] as const)) + row('Layout', [['Yours', !good, 'layyours'], ['A good one', good, 'laygood']]) : TANK.hearts ? row('Heart and Bluebell', [['New', RINGS.on, 'ringnew'], ['Old', !RINGS.on, 'ringold']]) : TANK.edge ? row('Gold notch', [['Twice as strong', STRONG.on, 'edgenew'], ['Without', !STRONG.on, 'edgeold']]) + row('Weapon', ARMS.map(([name, item]) => [name, wields() === item, `arms${item}`] as const)) : TANK.pendants ? row('Shift', KINDS.map(kind => [PENDANTS[kind].name, app.game.worn.pendant === `${kind}_pendant`, `wear${kind}`] as const)) : TANK.cat ? row('Critical hits', [['Set off patches', TANK.crits, 'new'], ['Only damage', !TANK.crits, 'old']]) : TANK.radiant ? row('Extra Glow', [['Flashes', FLASH.on, 'new'], ['Does nothing', !FLASH.on, 'old']]) : row('Turtle', [['New', TANK.breaks, 'new'], ['Old', !TANK.breaks, 'old']])}${row('Enemies', crowds.map(([name], i) => [name, i === foes, `foes${i}`] as const))}${TANK.builds ? row('With you', [['Nobody', !friends, 'with0'], ['Three friends', friends > 0, 'with3']]) : ''}`;
  };
  box.addEventListener('click', e => {
    const does = (e.target as Element).closest<HTMLElement>('[data-do]')?.dataset.do;
    if (!does) return;
    if (does === 'fold') { open = !open; draw(); return; }
    if (does.startsWith('idea') || does.startsWith('lay')) {
      const now = boardNow(); if (now && !good) mine.set(idea, pack(now));
      if (does.startsWith('idea')) { idea = does.slice(4) as Idea; good = false; } else good = does === 'laygood';
      app.ask('patchwork', { board: (good ? null : mine.get(idea)) ?? pack(layoutOf(idea, good)) });
      if (TANK.builds && isArea(idea) && does.startsWith('idea')) app.say(BUILD_SAYS[idea]);
      scored = null; draw(); (document.activeElement as HTMLElement | null)?.blur(); return;
    }
    if (does.startsWith('with')) { friends = Number(does.slice(4)); app.ask('testing', { friends }); draw(); (document.activeElement as HTMLElement | null)?.blur(); return; }
    if (does.startsWith('edge')) { STRONG.on = does === 'edgenew'; app.ask('testing', { places: 'off' }); draw(); (document.activeElement as HTMLElement | null)?.blur(); return; }
    if (does.startsWith('ring')) { RINGS.on = does === 'ringnew'; app.ask('testing', { places: 'off' }); draw(); (document.activeElement as HTMLElement | null)?.blur(); return; }
    if (does.startsWith('arms')) { const to = does.slice(4) as ItemId, now = boardNow(), held = wields(); if (now && held) left.set(held, pack(now)); app.ask('patchwork', { board: left.get(to) ?? pack(boardWith(EDGE_BOARDS[to]!)) }); (document.activeElement as HTMLElement | null)?.blur(); return; }
    if (does.startsWith('wear')) { app.ask('gear', { wear: `${does.slice(4)}_pendant` }); app.say(`Shift: ${PENDANTS[does.slice(4) as Energy].says}.`); (document.activeElement as HTMLElement | null)?.blur(); return; }
    if (does === 'new' || does === 'old') { if (TANK.cat) TANK.crits = does === 'new'; else if (TANK.radiant) FLASH.on = does === 'new'; else TANK.breaks = does === 'new'; } else { foes = Number(does.slice(4)); app.ask('testing', { meet: crowds[foes]![1] }); }
    draw(); (document.activeElement as HTMLElement | null)?.blur();
  });
  draw(); document.getElementById('hud')!.append(box);
  if (finds) document.body.append(score);
  let worn = app.game.worn.pendant, held = wields();
  return { frame() {
    const board = finds ? boardNow() : null;
    if (board && board !== scored) { scored = board; const has = TANK.areas ? areaWorth(work(board)) : layoutWorth(work(board)), most = isArea(idea) ? TANK.builds ? WHOLE_BOARDS[idea].most : AREA_MOST : IDEA_BOARDS[idea].most; score.innerHTML = `<b>${has}</b> layout points<i style="--part:${Math.min(1, has / most)}"></i><small>The best we found: ${most}</small>`; }
    if (TANK.edge && wields() !== held) { held = wields(); draw(); } if (TANK.pendants && app.game.worn.pendant !== worn) { worn = app.game.worn.pendant; draw(); } } };
};
