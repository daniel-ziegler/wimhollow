// What you press to mine: hold the mouse, a finger or E at a rock, and let go when the ring is in the band.
import { trial } from '../../skills';
import { breaks, ORES, PICK_IDS, pickFor, PICKS, type Ore } from '../../../rules/mining';
import { itemInfo } from '../../../rules/items';
import { wand } from '../../building';
import { fightOf } from '../../fight';
import { miningOf } from '../../mining/mining';
import { Panel } from '../../mining/panel';
import { clickless, type Offer, type StartScreen } from './screen';

/** With an angry enemy this close, a press fights. A peaceful one counts only when you could hit it from here. */
const ANGRY = 5, IN_REACH = 1.8;
/** The explanation stays until this many good blows, on this device. */
const LEARNED = 4, KEPT = 'mining-learned';
const learned = () => { try { return Number(localStorage.getItem(KEPT)) || 0; } catch { return 0; } };

export const mining: StartScreen = app => {
  const { game } = app, rocks = miningOf(game), fight = fightOf(game), panel = new Panel(), canvas = document.getElementById('view')!;
  document.getElementById('hud')!.append(panel.root);
  let good = learned(), key = false, told = -Infinity;
  const danger = () => { const { x, z } = game.position; const angry = fight.nearest(x, z, ANGRY, true); return fight.isDown || angry !== null && !(angry === fight.boss && fight.boss.resting) || fight.nearest(x, z, IN_REACH) !== null; };
  /** Says what a rock takes. */
  /** Says once for each kind of rock that a better pickaxe is much quicker, where gathering is on trial. */
  const slow = new Set<Ore>(), begins = (ore: Ore) => { const { pick } = rocks; if (!trial.on || !pick || PICKS[pick].level >= ORES[ore].tier || slow.has(ore)) return; slow.add(ore); app.say(`This takes long with your ${itemInfo(pick).name}. It is much quicker with the ${itemInfo(PICK_IDS.find(id => PICKS[id].level >= ORES[ore].tier)!).name}.`); };
  const without = (ore: Ore) => { if (performance.now() - told > 2500) { told = performance.now(); app.say(rocks.pick ? `You need the ${itemInfo(trial.on ? PICK_IDS.find(id => breaks(id, ore, true))! : pickFor(ore)).name} for this rock.` : 'You need a pickaxe. Craft one at a workbench.'); } };
  /** Stands for the button over a rock while you are at work on it, because it would hide the ring. */
  const nothing = document.createElement('i');

  const hit = panel.hit.bind(panel);
  panel.hit = (quality, streak, at) => { hit(quality, streak, at); if (good < LEARNED && (quality === 'good' || quality === 'perfect')) { good++; try { localStorage.setItem(KEPT, String(good)); } catch { /* private browsing */ } } };
  if (__TRY__) Object.assign(globalThis, { mining: rocks }); // for trying it from a script
  rocks.links = { panel, strike: (rock, off) => app.ask('mining', { rock, off }), say: text => app.say(text), onScreen: at => app.onScreen(at) };

  // Before the game's own listeners, for which a press on a phone means walking, and a click a punch.
  window.addEventListener('pointerdown', e => {
    if (e.target !== canvas || e.button !== 0) return;
    if (!e.isPrimary || app.aimed || wand.out || clickless() || danger()) { rocks.stopWalking(); return; }
    const at = app.ground(e.clientX, e.clientY), rock = rocks.rockAt(at) ?? rocks.engaged(at);
    if (!rock) { rocks.stopWalking(); return; }
    e.stopImmediatePropagation(); e.preventDefault(); window.focus(); rocks.sounds.wake();
    if (!rocks.breaks(rock)) { without(rock.ore); return; }
    try { canvas.setPointerCapture(e.pointerId); } catch { /* up again already */ }
    key = false; begins(rock.ore); rocks.down(rock);
  }, true);
  for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, e => { if (e.isPrimary && !key) rocks.up(); }, true);
  window.addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat) key = true; }, true);
  window.addEventListener('keyup', e => { if (e.code === 'KeyE') { key = false; rocks.up(); } }, true);
  window.addEventListener('blur', () => { key = false; rocks.letGoOfAll(); });

  return {
    offer(): Offer | null {
      const near = rocks.closest;
      if (!near || danger()) return null;
      const { rock, far } = near;
      return { word: 'Mine', name: ORES[rock.ore as Ore].name, far: rocks.busy ? 0 : far, at: { x: rock.x, y: 1.35, z: rock.z }, thing: rock.id, ...(rocks.busy && { sign: nothing }), use() {
        rocks.sounds.wake();
        // On a phone the button is let go before this runs, so it only brings people there.
        if (!rocks.breaks(rock)) without(rock.ore); else { begins(rock.ore); rocks.down(rock, key); }
      } };
    },
    steer: move => rocks.steer(move),
    frame(now) {
      if (rocks.busy && danger()) rocks.letGoOfAll();
      panel.frame(now);
      panel.explain(good < LEARNED && !danger() && rocks.closest && rocks.breaks(rocks.closest.rock) ? 'Hold on the rock. Let go when the ring reaches the gold.' : null);
    },
  };
};
