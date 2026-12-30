// What you press to cut wood: a click, a tap or E at a tree in reach, when the light is on the gold.
import { trial } from '../../skills';
import { AXE_IDS, AXES, axeFor, cuts, nameOf, WOODS, type Tree, type Wood } from '../../../rules/chopping';
import { itemInfo } from '../../../rules/items';
import { wand } from '../../building';
import { choppingOf } from '../../chopping/chopping';
import { Panel } from '../../chopping/panel';
import { companionOf } from '../../companion';
import { fightOf } from '../../fight';
import { clickless, type Offer, type StartScreen } from './screen';

/** With an angry enemy this close, a press fights. A peaceful one counts only when you could hit it from here. */
const ANGRY = 5, IN_REACH = 1.8;
/** The level of the best axe that any tree takes. Whoever needs that one needs no better one. */
const WOODS_TOP = Math.max(...Object.values(AXES).map(a => a.level));
/** The explanation stays until this many good blows, on this device. */
const LEARNED = 4, KEPT = 'chopping-learned';
const learned = () => { try { return Number(localStorage.getItem(KEPT)) || 0; } catch { return 0; } };

export const chopping: StartScreen = app => {
  const { game } = app, trees = choppingOf(game), fight = fightOf(game), panel = new Panel(), canvas = document.getElementById('view')!;
  document.getElementById('hud')!.append(panel.root);
  let good = learned(), told = -Infinity, key = false;
  const danger = () => { const { x, z } = game.position, angry = fight.nearest(x, z, ANGRY, true); return fight.isDown || angry !== null && !(angry === fight.boss && fight.boss.resting) || fight.nearest(x, z, IN_REACH) !== null; };
  /** Says which axe a tree takes, or what holds it. */
  const without = ({ wood }: Tree) => {
    if (performance.now() - told < 6000) return;
    // Where gathering is on trial, the axe before the right one does it too.
    told = performance.now(); const right = axeFor(wood), axe = trial.on ? AXE_IDS.find(id => cuts(id, wood, true))! : right, { name } = itemInfo(axe), best = AXES[axe].level === WOODS_TOP;
    app.say(cuts(trees.axe, wood, trial.on) ? 'The brambles hold this tree. Open the way first.' : `You need ${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name}${best ? '' : ' or a better one'} to cut ${WOODS[wood].many}.`);
  };
  /** Says once for each kind of tree that a better axe is much quicker. */
  const slow = new Set<Wood>(), begins = (tree: Tree) => {
    const { axe } = trees, { wood } = tree; trees.down(tree as never); if (!trial.on || !axe || cuts(axe, wood) || slow.has(wood)) return;
    slow.add(wood); app.say(`This takes long with your ${itemInfo(axe).name}. It is much quicker with the ${itemInfo(axeFor(wood)).name}.`);
  };
  /** Stands for the button over a tree while the light swings there, because it would hide the light. */
  const nothing = document.createElement('i');

  const hit = panel.hit.bind(panel);
  panel.hit = (word, look, under, at) => { hit(word, look, under, at); if (good < LEARNED && look !== 'miss') { good++; try { localStorage.setItem(KEPT, String(good)); } catch { /* private browsing */ } } };
  if (__TRY__) Object.assign(globalThis, { chopping: trees }); // for trying it from a script
  trees.links = { panel, strike: (tree, off, long) => app.ask('chopping', { tree, off, long }), clear: stump => app.ask('chopping', { stump }), say: text => app.say(text), onScreen: at => app.onScreen(at), danger };

  // A stump takes one blow after the other for as long as people hold the mouse, a finger or E.
  const hold = (stump: Tree) => { key = false; trees.sounds.wake(); trees.hew(stump); };
  for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, e => { if (e.isPrimary && !key) trees.letGo(); }, true);
  window.addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat) key = true; }, true);
  window.addEventListener('keyup', e => { if (e.code === 'KeyE') { key = false; trees.letGo(); } }, true);
  window.addEventListener('blur', () => { key = false; trees.letGo(); });

  // Before the game's own listeners, for which a press on a phone means walking, and a click a punch.
  window.addEventListener('pointerdown', e => {
    if (e.target !== canvas || e.button !== 0) return;
    if (!e.isPrimary || app.aimed || wand.out || clickless() || danger()) return;
    const at = app.ground(e.clientX, e.clientY), going = trees.engaged(at), stump = going && trees.swings ? null : trees.stumpAt(at), tree = stump ?? going ?? trees.treeAt(at);
    if (!tree || !trees.axe) return;
    if (stump && cuts(trees.axe, stump.wood, trial.on)) { e.stopImmediatePropagation(); e.preventDefault(); window.focus(); hold(stump); try { canvas.setPointerCapture(e.pointerId); } catch { /* up again already */ } return; }
    // The press is still a punch then, or a step.
    if (!trees.cuttable(tree)) { without(tree); return; }
    e.stopImmediatePropagation(); e.preventDefault(); window.focus(); trees.sounds.wake();
    begins(tree);
  }, true);

  return {
    offer(): Offer | null {
      const near = trees.closest, stump = trees.swings ? null : trees.closestStump, hews = trees.hewn;
      if (hews) return { word: 'Hold: Clear', name: 'Stump', far: 0, at: { ...trees.offerAt(hews), y: 1.1 }, sign: nothing, use() {} };
      if (!near && !stump || danger()) return null;
      if (stump && (!near || stump.far < near.far)) { const { tree } = stump; return { word: 'Hold: Clear', name: 'Stump', far: stump.far, at: { ...trees.offerAt(tree), y: 1.1 }, hold: () => hold(tree), use() { trees.sounds.wake(); trees.hew(tree); if (!key) trees.letGo(); } }; }
      if (!near) return null;
      const { tree, far } = near, at = trees.offerAt(tree);
      return { word: 'Chop', name: nameOf(tree), far: trees.busy ? 0 : far, at, ...((trees.busy || trees.swings) && { sign: nothing }), use() { trees.sounds.wake(); begins(tree); } };
    },
    steer: move => trees.steer(move),
    frame(now) {
      panel.frame(now);
      if (trees.isFelling) companionOf(game).fells();
      const near = good < LEARNED && !danger() && trees.swings;
      panel.explain(near ? 'Press when the light is on the gold.' : null);
    },
  };
};
