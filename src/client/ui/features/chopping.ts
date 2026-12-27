// What you press to cut wood: a click, a tap or E at a tree in reach, when the light is on the gold.
import { AXES, axeFor, WOODS, type Wood } from '../../../rules/chopping';
import { itemInfo } from '../../../rules/items';
import { wand } from '../../building';
import { choppingOf } from '../../chopping/chopping';
import { Panel } from '../../chopping/panel';
import { fightOf } from '../../fight';
import { clickless, type Offer, type StartScreen } from './screen';

/** With an angry enemy this close, a press fights. A peaceful one counts only when you could hit it from here. */
const ANGRY = 5, IN_REACH = 1.8;
/** The explanation stays until this many good blows, on this device. */
const LEARNED = 4, KEPT = 'chopping-learned';
const learned = () => { try { return Number(localStorage.getItem(KEPT)) || 0; } catch { return 0; } };

export const chopping: StartScreen = app => {
  const { game } = app, trees = choppingOf(game), fight = fightOf(game), panel = new Panel(), canvas = document.getElementById('view')!;
  document.getElementById('hud')!.append(panel.root);
  let good = learned(), told = -Infinity;
  const danger = () => { const { x, z } = game.position, angry = fight.nearest(x, z, ANGRY, true); return fight.isDown || angry !== null && !(angry === fight.boss && fight.boss.resting) || fight.nearest(x, z, IN_REACH) !== null; };
  /** Says which axe a tree takes. */
  const without = (wood: Wood) => {
    if (performance.now() - told < 2500) return;
    told = performance.now(); const axe = axeFor(wood), best = AXES[axe].level === 3;
    app.say(wood === 'birch' ? 'You need an axe. Craft one at a workbench.' : `You need ${best ? 'a' : 'an'} ${itemInfo(axe).name}${best ? '' : ' or a better one'} to cut ${WOODS[wood].many}.`);
  };
  /** Stands for the button over a tree while you are at work on it, because it would hide the light. */
  const nothing = document.createElement('i');

  const hit = panel.hit.bind(panel);
  panel.hit = (word, look, under, at) => { hit(word, look, under, at); if (good < LEARNED && look !== 'miss') { good++; try { localStorage.setItem(KEPT, String(good)); } catch { /* private browsing */ } } };
  if (__TRY__) Object.assign(globalThis, { chopping: trees }); // for trying it from a script
  trees.links = { panel, strike: (tree, off, long) => app.ask('chopping', { tree, off, long }), say: text => app.say(text), onScreen: at => app.onScreen(at) };

  // Before the game's own listeners, for which a press on a phone means walking, and a click a punch.
  window.addEventListener('pointerdown', e => {
    if (e.target !== canvas || e.button !== 0) return;
    if (!e.isPrimary || app.aimed || wand.out || clickless() || danger()) { trees.stopWalking(); return; }
    const at = app.ground(e.clientX, e.clientY), tree = trees.engaged(at) ?? trees.treeAt(at);
    if (!tree) { trees.stopWalking(); return; }
    e.stopImmediatePropagation(); e.preventDefault(); window.focus(); trees.sounds.wake();
    if (trees.cuttable(tree)) trees.down(tree); else without(tree.wood);
  }, true);

  return {
    offer(): Offer | null {
      const near = trees.closest;
      if (!near || danger()) return null;
      const { tree, far } = near;
      return { word: 'Chop', name: WOODS[tree.wood].name, far: trees.busy ? 0 : far, at: { x: tree.x, y: 1.75 + trees.above, z: tree.z }, thing: tree.id, ...((trees.busy || trees.cuttable(tree) && good >= LEARNED) && { sign: nothing }), use() { trees.sounds.wake(); if (trees.cuttable(tree)) trees.down(tree); else without(tree.wood); } };
    },
    steer: move => trees.steer(move),
    frame(now) {
      if (trees.busy && danger()) trees.stopWalking();
      panel.frame(now);
      const near = good < LEARNED && !danger() ? trees.closest : null;
      panel.explain(near && trees.cuttable(near.tree) ? 'Press when the light is on the gold.' : null);
    },
  };
};
