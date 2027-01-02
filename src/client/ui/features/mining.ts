// What you press to mine: hold the mouse, a finger or E at a rock, and let go when the ring is in the band.
import { onForget } from '../../firsts';
import { firstFor, ORES, pickFor, type Ore } from '../../../rules/mining';
import { itemInfo } from '../../../rules/items';
import { wand } from '../../building';
import { fightOf } from '../../fight';
import { miningOf } from '../../mining/mining';
import { Panel } from '../../mining/panel';
import { aName } from '../a-name';
import { clickless, type Offer, type StartScreen } from './screen';

/** With an angry enemy this close, a press fights. A peaceful one counts only when you could hit it from here. */
const ANGRY = 5, IN_REACH = 1.8;
/** The explanation stays until this many good blows, on this device. */
const LEARNED = 4, KEPT = 'mining-learned';
const learned = () => { try { return Number(localStorage.getItem(KEPT)) || 0; } catch { return 0; } };

export const mining: StartScreen = app => {
  const { game } = app, rocks = miningOf(game), fight = fightOf(game), panel = new Panel(), canvas = document.getElementById('view')!;
  document.getElementById('hud')!.append(panel.root);
  let good = learned(), key = false, told = -Infinity, sawScenery = false;
  onForget(() => { good = 0; });
  const danger = () => { const { x, z } = game.position; const angry = fight.nearest(x, z, ANGRY, true); return fight.isDown || angry !== null && !(angry === fight.boss && fight.boss.resting) || fight.nearest(x, z, IN_REACH) !== null; };
  /** Without any pickaxe. One that is too weak bounces off, and says what it takes. */
  const without = () => { if (performance.now() - told > 2500) { told = performance.now(); app.say('You need a pickaxe. Craft one at a workbench.'); } };
  /** Whether a boulder that nobody can mine is there, within reach. People struck one again and again and wondered why. What is under the pointer may stand a little in front of that spot. */
  const isScenery = (at: { x: number; z: number }) => { const { x, z } = game.position; return game.land.map.scenery.some(s => (s.kind === 'rock' || s.kind === 'boulder') && s.radius > 0.35 && Math.hypot(s.x - x, s.z - z) < s.radius + 2.5 && [0, 0.7, 1.4].some(d => Math.hypot(at.x + 0.6691 * d - s.x, at.z + 0.7431 * d - s.z) < s.radius + 0.15)); };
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
    if (!rock) { rocks.stopWalking(); if (rocks.pick && !sawScenery && isScenery(at)) { sawScenery = true; app.say('This rock can’t be mined. Look for rocks that say “Mine” when you stand beside them.'); } return; }
    e.stopImmediatePropagation(); e.preventDefault(); window.focus(); rocks.sounds.wake();
    if (!rocks.pick) { without(); return; }
    try { canvas.setPointerCapture(e.pointerId); } catch { /* up again already */ }
    key = false; rocks.down(rock);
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
      const first = firstFor(rocks.pick, rock.ore);
      return { word: 'Mine', name: rocks.pick && !rocks.breaks(rock) ? `${ORES[rock.ore as Ore].name}, needs ${aName(itemInfo(pickFor(rock.ore)).name)}${first ? `. Craft ${aName(itemInfo(first).name)} first` : ''}` : ORES[rock.ore as Ore].name, far: rocks.busy ? 0 : far, at: { x: rock.x, y: 1.35, z: rock.z }, thing: rock.id, ...((rocks.busy || rocks.tellsHard) && { sign: nothing }), use() {
        rocks.sounds.wake();
        // On a phone the button is let go before this runs, so it only brings people there.
        if (!rocks.pick) without(); else rocks.down(rock, key);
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
