// What you press to cut wood: a click, a tap or E at a tree in reach, when the light is on the gold.
import { AXES, axeFor, cuts, nameOf, WOODS, type Tree } from '../../../rules/chopping';
import { itemInfo } from '../../../rules/items';
import { wand } from '../../building';
import { choppingOf } from '../../chopping/chopping';
import { Panel } from '../../chopping/panel';
import { companionOf } from '../../companion';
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
  /** Says which axe a tree takes, or what holds it. */
  const without = ({ wood }: Tree) => {
    if (performance.now() - told < 6000) return;
    told = performance.now(); const axe = axeFor(wood), best = AXES[axe].level === 3;
    app.say(cuts(trees.axe, wood) ? 'The brambles hold this tree. Open the way first.' : `You need ${best ? 'a' : 'an'} ${itemInfo(axe).name}${best ? '' : ' or a better one'} to cut ${WOODS[wood].many}.`);
  };
  /** Stands for the button over a tree while the light swings there, because it would hide the light. */
  const nothing = document.createElement('i');

  const hit = panel.hit.bind(panel);
  panel.hit = (word, look, under, at) => { hit(word, look, under, at); if (good < LEARNED && look !== 'miss') { good++; try { localStorage.setItem(KEPT, String(good)); } catch { /* private browsing */ } } };
  if (__TRY__) Object.assign(globalThis, { chopping: trees }); // for trying it from a script
  trees.links = { panel, strike: (tree, off, long) => app.ask('chopping', { tree, off, long }), clear: stump => app.ask('chopping', { stump }), say: text => app.say(text), onScreen: at => app.onScreen(at), danger };

  // Before the game's own listeners, for which a press on a phone means walking, and a click a punch.
  window.addEventListener('pointerdown', e => {
    if (e.target !== canvas || e.button !== 0) return;
    if (!e.isPrimary || app.aimed || wand.out || clickless() || danger()) return;
    const at = app.ground(e.clientX, e.clientY), going = trees.engaged(at), stump = going ? null : trees.stumpAt(at), tree = going ?? stump ?? trees.treeAt(at);
    if (!tree || !trees.axe) return;
    if (stump && cuts(trees.axe, stump.wood)) { e.stopImmediatePropagation(); e.preventDefault(); window.focus(); trees.sounds.wake(); trees.hew(stump); return; }
    // The press is still a punch then, or a step.
    if (!trees.cuttable(tree)) { without(tree); return; }
    e.stopImmediatePropagation(); e.preventDefault(); window.focus(); trees.sounds.wake();
    trees.down(tree);
  }, true);

  return {
    offer(): Offer | null {
      const near = trees.closest, stump = trees.swings ? null : trees.closestStump;
      if (!near && !stump || danger()) return null;
      if (stump && (!near || stump.far < near.far)) { const { tree } = stump; return { word: 'Clear', name: 'Stump', far: stump.far, at: { ...trees.offerAt(tree), y: 1.1 }, use() { trees.sounds.wake(); trees.hew(tree); } }; }
      if (!near) return null;
      const { tree, far } = near, at = trees.offerAt(tree);
      return { word: 'Chop', name: nameOf(tree), far: trees.busy ? 0 : far, at, ...((trees.busy || trees.swings) && { sign: nothing }), use() { trees.sounds.wake(); trees.down(tree); } };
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
