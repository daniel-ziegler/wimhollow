// What you press to cut wood: a click, a tap or E at a tree in reach, when the light is on the gold.
import { onForget } from '../../firsts';
import { axeFor, cuts, nameOf, type Tree } from '../../../rules/chopping';
import { itemInfo } from '../../../rules/items';
import { wand } from '../../building';
import { choppingOf } from '../../chopping/chopping';
import { Panel } from '../../chopping/panel';
import { companionOf } from '../../companion';
import { fightOf } from '../../fight';
import { hands } from '../../hands';
import { aName } from '../a-name';
import { clickless, type Offer, type StartScreen } from './screen';

/** With an angry enemy this close, a press fights. A peaceful one counts only when you could hit it from here. */
const ANGRY = 5, IN_REACH = 1.8;
/** A tree that is too hard waits behind everything else that E could do here, as if it stood this much further away. */
const LATER = 1;
/** The explanation stays until this many good blows, on this device. */
const LEARNED = 4, KEPT = 'chopping-learned';
const learned = () => { try { return Number(localStorage.getItem(KEPT)) || 0; } catch { return 0; } };

export const chopping: StartScreen = app => {
  const { game } = app, trees = choppingOf(game), fight = fightOf(game), panel = new Panel(), canvas = document.getElementById('view')!;
  document.getElementById('hud')!.append(panel.root);
  let good = learned(), told = -Infinity, key = false;
  onForget(() => { good = 0; });
  const danger = () => { const { x, z } = game.position, angry = fight.nearest(x, z, ANGRY, true); return fight.isDown || angry !== null && !(angry === fight.boss && fight.boss.resting) || fight.nearest(x, z, IN_REACH) !== null; };
  const held = () => { if (performance.now() - told < 6000) return; told = performance.now(); app.say('The brambles hold this tree. Open the way first.'); };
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
    if (stump && cuts(trees.axe, stump.wood)) { e.stopImmediatePropagation(); e.preventDefault(); window.focus(); hold(stump); try { canvas.setPointerCapture(e.pointerId); } catch { /* up again already */ } return; }
    // The press is still a punch then, or a step.
    if (!trees.cuttable(tree) && !trees.tooHard(tree)) { held(); return; }
    e.stopImmediatePropagation(); e.preventDefault(); window.focus(); trees.sounds.wake();
    if (trees.tooHard(tree)) trees.tries(tree); else trees.down(tree);
  }, true);

  return {
    offer(): Offer | null {
      const near = trees.closest, stump = trees.swings ? null : trees.closestStump, hews = trees.hewn;
      if (hews) return { word: 'Hold: Clear', name: 'Stump', far: 0, at: { ...trees.offerAt(hews), y: 1.1 }, sign: nothing, use() {} };
      if (danger()) return null;
      // An axe that is too weak bounces off, and the button says beforehand what it takes.
      const hard = near || stump ? null : trees.hardest;
      if (hard) return { word: 'Chop', name: `${nameOf(hard.tree)}, needs ${aName(itemInfo(axeFor(hard.tree.wood)).name)}`, far: hard.far + LATER, at: trees.offerAt(hard.tree), ...((trees.busy || trees.tellsHard) && { sign: nothing }), use() { trees.sounds.wake(); trees.tries(hard.tree); } };
      if (stump && (!near || stump.far < near.far)) { const { tree } = stump; return { word: 'Hold: Clear', name: 'Stump', far: stump.far, at: { ...trees.offerAt(tree), y: 1.1 }, hold: () => hold(tree), use() { trees.sounds.wake(); trees.hew(tree); if (!key) trees.letGo(); } }; }
      if (!near) return null;
      const { tree, far } = near, at = trees.offerAt(tree);
      return { word: 'Chop', name: nameOf(tree), far: trees.busy ? 0 : far, at, ...((trees.busy || trees.swings) && { sign: nothing }), use() { trees.sounds.wake(); trees.down(tree); } };
    },
    steer: move => trees.steer(move),
    frame(now) {
      panel.frame(now);
      if (trees.isFelling) companionOf(game).fells();
      const near = good < LEARNED && !danger() && trees.swings;
      panel.explain(near ? hands.touch ? 'Tap the tree when the light is on the gold.' : 'Click, or press E, when the light is on the gold.' : null);
    },
  };
};
