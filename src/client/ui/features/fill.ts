// Holding on after planting: the same seed goes into the rest of that half of the planter, and then into the other half.
// It doesn't matter how the first seed went in (E, the wheel, the button on a phone or a seed in hand), only that whoever planted it still presses.
import { onForget } from '../../firsts';
import { hands } from '../../hands';
import { USE_REACH, USE_SLACK } from '../../../rules/config';
import { bedOf, cropFrom, cropInfo, cropOf, growsHere, seedsIn } from '../../../rules/crops';
import type { ItemId, Items } from '../../../rules/items';
import { halfOf } from '../../../rules/planters';
import type { Thing } from '../../../rules/things';
import { sweepsOf, type Sweep } from '../../filling';
import type { App, Offer } from './screen';

/** In milliseconds: a press shorter than this plants one seed and shows nothing more, how long one half takes, the moment before the next, how long it waits for the server, and how it fades. */
const TAP = 260, HALF = 560, BETWEEN = 180, WAITS = 1500, FADES = 220;
/** Someone who walks this far, in tiles, stops. */
const WALKS = 0.4;
/** The explanation stays until this many halves, on this device. */
const LEARNED = 3, KEPT = 'filling-learned';
const learned = () => { try { return Number(localStorage.getItem(KEPT)) || 0; } catch { return 0; } };

interface Press { at: number; key: string | null; bag: Items; empty: ReadonlySet<number>; x: number; z: number }
interface Fill { planter: number; seed: ItemId; half: 0 | 1; since: number; asked: number; sweep: Sweep }

export function filling(app: App, busy: () => boolean) {
  const { game } = app, sweeps = sweepsOf(game), leaving: { sweep: Sweep; since: number }[] = [], nothing = document.createElement('i');
  let press: Press | null = null, fill: Fill | null = null, done = learned();
  onForget(() => { done = 0; });
  const things = () => game.land.things, bed = (planter: Thing) => bedOf(things().values(), planter);
  const empties = (planter: Thing, seed: ItemId) => { const crop = cropFrom(seed); return crop ? bed(planter).filter(p => cropOf(p) === null && growsHere(p, crop)) : []; };

  function begin(key: string | null) {
    if (press || !game.gear) return;
    const { x, z } = game.position;
    press = { at: performance.now(), key, bag: { ...game.bag }, empty: new Set([...things().values()].filter(t => t.kind === 'planter' && cropOf(t) === null).map(t => t.id)), x, z };
  }
  function stop() {
    press = null;
    if (fill) { leaving.push({ sweep: fill.sweep, since: performance.now() }); fill = null; }
  }
  /** The strip of that half, which begins at whichever end is nearer to you. */
  function strip(squares: readonly Thing[]): Sweep {
    const xs = squares.map(t => t.x), zs = squares.map(t => t.z), [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2, wide = x1 - x0 + 1, deep = z1 - z0 + 1, at = game.position;
    return { x, z, wide, deep, k: 0, shows: 0, back: wide >= deep ? at.x > x : at.z > z };
  }
  /** The next half that has room for this seed, first the one where it already grows. */
  function next(planter: Thing, seed: ItemId, since: number): Fill | null {
    const room = game.bag[seed] ? empties(planter, seed) : [], own = halfOf(planter), half = room.some(p => halfOf(p) === own) ? own : room[0] && halfOf(room[0]);
    return half === undefined ? null : { planter: planter.id, seed, half, since, asked: 0, sweep: strip(bed(planter).filter(p => halfOf(p) === half)) };
  }

  const typing = (e: Event) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
  addEventListener('keydown', e => { if (!e.repeat && !typing(e) && !(e.ctrlKey || e.metaKey || e.altKey) && (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space')) begin(e.code); }, true);
  addEventListener('keyup', e => { if (press?.key === e.code) stop(); }, true);
  addEventListener('pointerdown', e => { if (e.isPrimary && e.button === 0) begin(null); }, true);
  for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, e => { if (e.isPrimary && press && press.key === null) stop(); }, true);
  addEventListener('blur', stop);

  /** Whether holding does more here than one press. */
  const helps = (planter: Thing) => done < LEARNED && bed(planter).filter(p => cropOf(p) === null).length > 1;
  const finger = () => hands.touch;
  return {
    stop,
    get fills() { return fill !== null; },
    /** Something in the world or the bag changed: was it a seed of yours, and do you still press? */
    changed() {
      if (!press || fill) return;
      const { x, z } = game.position;
      for (const id of press.empty) {
        const planter = things().get(id), crop = planter && cropOf(planter);
        if (!crop || Math.hypot(planter.x - x, planter.z - z) > USE_REACH + USE_SLACK) continue;
        const { seed } = cropInfo(crop);
        if ((game.bag[seed] ?? 0) >= (press.bag[seed] ?? 0)) continue;
        fill = next(planter, seed, Math.max(performance.now(), press.at + TAP));
        if (!fill) press = null;
        return;
      }
    },
    /** While it fills, E means nothing else, and no button hides it. */
    offer(): Offer | null {
      const planter = fill && things().get(fill.planter);
      return planter ? { word: 'Plant', name: 'Planter', far: 0, at: { x: planter.x, y: 1, z: planter.z }, sign: nothing, use() {} } : null;
    },
    /** For the wheel. */
    about: (planter: Thing): string | null => (helps(planter) ? (finger() ? 'Hold “Plant” to fill the planter' : 'Hold E or the mouse to fill the planter') : null),
    /** For the sign over what someone just planted, when E goes on with the same seed. */
    hint(planter: Thing): string {
      const { seed } = cropInfo(cropOf(planter)!), held = app.held ?? app.aimed;
      if (done >= LEARNED || !game.bag[seed] || !empties(planter, seed).length || (held !== seed && seedsIn(game.bag, planter).length !== 1)) return '';
      return `<span class="more">Hold ${finger() ? '' : 'E '}to fill the planter</span>`;
    },
    frame(now: number) {
      if (fill && press) {
        const planter = things().get(fill.planter), { x, z } = game.position, { sweep } = fill;
        if (!planter || busy() || Math.hypot(x - press.x, z - press.z) > WALKS || Math.hypot(planter.x - x, planter.z - z) > USE_REACH + USE_SLACK || !game.land.reaches(game.position, planter)) stop();
        else if (!fill.asked) {
          sweep.k = Math.max(0, Math.min(1, (now - fill.since) / HALF)); sweep.shows = sweep.k > 0 ? 1 : 0;
          if (sweep.k === 1) { app.ask('farming', { plant: planter.id, seed: fill.seed, half: fill.half }); fill.asked = now; }
        } else if (!empties(planter, fill.seed).some(p => halfOf(p) === fill!.half) || !game.bag[fill.seed]) {
          leaving.push({ sweep, since: now });
          if (done < LEARNED) { done++; try { localStorage.setItem(KEPT, String(done)); } catch { /* private browsing */ } }
          fill = next(planter, fill.seed, now + BETWEEN);
          if (!fill) press = null;
        } else if (now - fill.asked > WAITS) stop();
      }
      for (let i = leaving.length - 1; i >= 0; i--) { const { sweep, since } = leaving[i]!; sweep.shows = Math.min(sweep.shows, 1 - (now - since) / FADES); if (sweep.shows <= 0) leaving.splice(i, 1); }
      document.body.classList.toggle('fills', fill !== null);
      sweeps.length = 0;
      for (const { sweep } of leaving) sweeps.push(sweep);
      if (fill?.sweep.shows) sweeps.push(fill.sweep);
    },
  };
}
