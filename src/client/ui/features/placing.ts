// Putting a seed or workbench on the ground: a see-through one shows where it would go, with a sign over it.
// Taking one back: hold Q beside it, or the button below it. It takes a moment, because Q is right next to the keys for walking and E.
import { gathers } from '../../errand';
import { USE_REACH } from '../../../rules/config';
import { bramblesOn } from '../../../rules/features/grove';
import { removeWord } from '../../../rules/features/placing';
import { ahead } from '../../view/ahead';
import { isSeed, itemInfo, type ItemId } from '../../../rules/items';
import { useWord, type Thing } from '../../../rules/things';
import { wand } from '../../building';
import { fightOf } from '../../fight';
import { OUT, whyHere } from '../../old-puzzles';
import { canRotate, ghostAhead, ghostAt, glide, placing as hand, rotate, type Ghost } from '../../placing';
import { hint } from '../hints';
import { label, overButton, type Use } from '../use';
import './placing.css';
import type { StartScreen } from './screen';
import { hands } from '../../hands';

/** How long you stay beside something before the button shows, so that it doesn't come up all over a garden as you walk. Q works at once. */
const SHOWS_AFTER = 600;
/** How long to hold it, how near an angry enemy hides it, and how high the sign floats over each see-through thing. */
const HOLD_MS = 550, ANGRY = 5, OVER = { gem_seed: 1.55, workbench: 1.25, storage_chest: 0.95, planter: 0.8, planter_row: 0.8, long_planter: 0.8, garden_plot: 0.8, rain_chain: 2.7, shade_cover: 2, cooking_fire: 1.6, lantern: 1.55, spirit_lamp: 2.5, canoe: 0.9, dewberry_seed: 1.35, bellsquash_seed: 1.2, moonmorel_seed: 1.3, cloudberry_seed: 1.3, starberry_seed: 1.2,
  elderberry_seed: 1.65, acorn_squash_seed: 1.2, unicorn_carrot_seed: 1.2, bilberry_seed: 1.3, buckwheat_seed: 1.4, heartbeet_seed: 1.2, glowcap_seed: 1.2 } as const;
/** With something in hand E puts it down, unless a thing to use is even closer than this, in tiles. */
const FIRST = 0.6;
/** How long something has no room before it says why, so that it doesn't flicker as you walk past trees. */
const SAYS_AFTER = 250;
/** How often to look again while you stand still, because others move and build too. */
const AGAIN_MS = 250;

/** What E does with something in hand. */
const useOfItem = (item: ItemId): Use => ({ word: itemInfo(item).use ?? '', name: itemInfo(item).name });
/** Where the sign floats over a see-through thing. */
const above = ({ item, x, z }: Ghost) => ({ x, y: OVER[item as keyof typeof OVER] ?? 1, z });

export const placing: StartScreen = app => {
  const { game } = app, fight = fightOf(game), sign = overButton(() => place(), () => hand.ghost !== null && isSeed(hand.ghost.item)), remove = document.createElement('button'), refusal = document.createElement('div'), turner = document.createElement('button');
  refusal.id = 'no-place'; refusal.hidden = true; refusal.setAttribute('role', 'status');
  sign.id = 'place-sign'; remove.id = 'remove-sign'; remove.type = 'button'; remove.hidden = true;
  turner.id = 'turn-sign'; turner.type = 'button'; turner.hidden = true; turner.innerHTML = '<kbd aria-hidden="true">R</kbd>Rotate'; turner.setAttribute('aria-keyshortcuts', 'R');
  // Under everything else on the screen.
  document.getElementById('hud')!.prepend(remove, turner, refusal);

  // ---- putting down ----
  /** What the last ghost was worked out from. */
  let key = '', looked = 0;
  let refused: number | null = null;
  /** Where you last put something down, as in `key`. */
  let placed: string | null = null;
  /** How wide the words are that say why not, so that they stay on the screen. Measured once. */
  let refusalWide = 0;
  /** Why it can't go where you point. Or, below a cooking fire that can, that it can't grow there: it would only have to move later. */
  function refuse(now: number) {
    const { ghost } = hand, why = ghost && !ghost.allowed ? ghost.why ?? ghost.says : undefined, tight = ghost?.allowed === true && ghost.grows === false;
    // Right where you just put something, the next one of it can't go, and nobody has to hear that before they point elsewhere.
    if ((!why && !tight) || (why && key === placed)) { refused = null; app.pin(refusal, null); return; }
    refused ??= now;
    const reason = tight ? '' : whyHere(game, why!, ghost!), words = tight ? 'No room for a full kitchen' : ghost!.says ?? `Can’t go here: ${reason}${ghost!.item === 'workbench' && reason !== OUT ? '. Try open ground' : ''}`;
    if (refusal.textContent !== words) { refusal.textContent = words; refusalWide = 0; }
    if (!refusalWide && !refusal.hidden) refusalWide = refusal.offsetWidth;
    refusal.classList.toggle('later', tight);
    app.pin(refusal, now - refused > SAYS_AFTER ? { ...above({ ...ghost!, ...hand.shown }), ...(tight && { y: 0 }), wide: refusalWide } : null);
  }
  const place = () => { const { ghost } = hand; placed = ghost?.allowed ? key : null; if (ghost) app.useItem(ghost.item, ghost); };
  /** Turns what is in hand by 45 degrees, if it is something that people rotate. Nothing turns by itself. */
  const turn = () => { const { ghost } = hand; if (!ghost || !canRotate(ghost.item)) return false; rotate(ghost.item); key = ''; return true; };
  turner.addEventListener('click', () => { turner.blur(); turn(); });
  function aim(now: number) {
    const item = app.aimed, { facing } = game.position, { x, z } = game.me?.shown ?? game.position, { pointer } = app;
    if (!item || fight.isDown) { hand.ghost = null; key = ''; return; }
    const from = [item, x.toFixed(2), z.toFixed(2), ...(pointer ? [pointer.x.toFixed(2), pointer.z.toFixed(2)] : [facing.toFixed(1)])].join();
    if (from === key && now - looked < AGAIN_MS) return;
    key = from; looked = now;
    hand.ghost = pointer ? ghostAt(game, item, pointer) : ghostAhead(game, item);
    label(sign, useOfItem(item));
  }

  // ---- taking back ----
  let near: Thing | null = null, came = 0, ripe = false, since: number | null = null;
  const stop = () => { since = null; };
  function nearest(): Thing | null {
    const { x, z } = game.position;
    if (app.aimed || wand.out || document.body.matches('.at-pot, .at-table') || fight.isDown || fight.inCombat || fight.nearest(x, z, ANGRY, true)) return null;
    // What E is for right now comes first. Another thing's sign would lie across the button over that one.
    const { using } = app, one = using && ('kind' in using ? using : using.thing !== undefined ? game.land.things.get(using.thing) : undefined);
    if (one && removeWord(one) !== null) return one;
    // Twigs, reeds and the like have no button to cover.
    if (one && !gathers(one)) return null;
    return game.land.nearestThing({ x, z }, USE_REACH, thing => removeWord(thing) !== null && game.land.reaches(game.position, thing));
  }
  function takeBack(now: number, elapsed: number) {
    const thing = nearest();
    if (thing?.id !== near?.id) {
      near = thing; ripe = false; came = now; stop();
      if (thing) { remove.innerHTML = `<kbd aria-hidden="true">Q</kbd>Hold: ${removeWord(thing)}`; remove.setAttribute('aria-keyshortcuts', 'Q'); remove.classList.toggle('calm', thing.kind === 'workbench'); }
    }
    // Harvesting it starts the wait again, so that nothing covers what comes out of the ground.
    const ripeNow = thing !== null && useWord(thing) === 'Pick';
    if (ripe && !ripeNow) came = now;
    ripe = ripeNow;
    // With Q it is said for a few seconds and then not for a good while, because a base is full of these. Fingers need the button.
    // Over a lantern E already says so, while holding Q still works. At a workbench it is there every time, small, because people move theirs and looked for how.
    const shows = near !== null && useWord(near) !== 'Pick up' && (since !== null || (now - came > SHOWS_AFTER && (hands.touch || near.kind === 'workbench' || hint('take-back', elapsed) !== null)));
    app.pin(remove, near && shows ? { x: near.x, y: 0, z: near.z } : null);
    const full = since === null ? 0 : Math.min(1, (now - since) / HOLD_MS);
    remove.style.setProperty('--full', full.toFixed(2));
    if (full < 1 || !near) return;
    stop();
    app.ask('placing', { remove: near.id });
  }
  const start = () => { if (near) since = performance.now(); };
  remove.addEventListener('pointerdown', e => { e.preventDefault(); remove.setPointerCapture(e.pointerId); start(); });
  for (const name of ['pointerup', 'pointercancel'] as const) remove.addEventListener(name, stop);
  remove.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('keyup', e => { if (e.code === 'KeyQ') stop(); });
  window.addEventListener('blur', stop);

  return {
    // Where the brambles stand takes long to work out, and the first thing in hand asks for it. So it is done behind the loading screen.
    welcome() { ahead(() => bramblesOn(game.land)); hand.ghost = null; key = ''; near = null; stop(); },
    changed() { key = ''; },
    frame(now, elapsed) {
      aim(now); glide(game, elapsed); takeBack(now, elapsed);
      const { ghost } = hand;
      refuse(now);
      app.pin(turner, ghost && canRotate(ghost.item) ? { ...(hand.shown ?? ghost), y: 0 } : null);
      app.pin(sign, ghost?.allowed ? above({ ...ghost, ...hand.shown }) : null);
    },
    offer() {
      const { ghost } = hand, { x, z } = game.position;
      return ghost?.allowed ? { ...useOfItem(ghost.item), at: above(ghost), far: /* With a mouse you chose the spot, so nothing near you covers its sign. */ app.pointer ? 0 : Math.min(FIRST, Math.hypot(ghost.x - x, ghost.z - z)), through: true, use: place, sign } : null;
    },
    key(code) {
      if (code === 'KeyR') return turn();
      if (code !== 'KeyQ' || !near) return false;
      start();
      return true;
    },
  };
};
