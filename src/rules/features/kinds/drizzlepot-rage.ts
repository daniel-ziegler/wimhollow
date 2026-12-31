// What a Drizzlepot does once it is the last one left of those it watered: it drinks up its puddles, swells, and goes for people with all that water. So it pays to beat it before its friends.
// It never had a friend in this fight: it stays as it is. Others who come later don't calm it either, only the end of the fight does.
// Each of its three attacks shows on the ground in red for about a second, stays where that is, and can be walked out of. Between them it catches its breath.
import type { Player } from '../../world';
import { isIn, type Mark } from '../bosses/marks';
import { hurtPlayer, impsIn } from '../combat';
import type { Imp } from '../imps';
import { announce, drinks, fallsAt, mendsItself, type Shown } from '../tending';
import type { KindStep } from './kind';

/** `form` once it has turned. The browser shows it by that. */
export const RAGES = 2;
/** Distances are in tiles, times in milliseconds. They can change while people play, in the combat lab. */
export const RAGE = {
  /** Whoever fought within `band` of it was its friend. The change takes `turns`, and until then only `shell` of a blow gets through. After it, it has `holds` times its health, all of it, and is `grows` times as large. */
  band: 14, turns: 1500, shell: 0.2, holds: 2.4, grows: 1.35,
  /** It comes as near as `keeps`, and rests for `rests` after each attack. */
  keeps: 4.2, speed: 2.5, rests: 1000,
  /** A straight jet out of its mouth, that flows for `flows`. */
  jet: { warns: 900, flows: 650, long: 8.5, wide: 0.6, damage: 28, push: 2.4 },
  /** Water that it throws high up, `waves` times, one every `every`, and that comes down where people stood. */
  rain: { gulps: 550, waves: 3, every: 600, flies: 1050, wide: 1.3, damage: 18, push: 1.5, far: 10, most: 4 },
  /** All around itself, when somebody is near. */
  burst: { warns: 850, wide: 2.7, damage: 22, push: 2.8, lasts: 420 },
};
const JET = 1, RAIN = 2, BURST = 3;
/** Everyone who fought beside it. */
const BANDS = new WeakMap<Imp, Set<Imp>>();
/** Whom the jet that flows now has hit already. */
const HIT = new WeakMap<Imp, Set<Player>>();

/** How large it is in each form. */
export const grownIn = (form: number) => (form === RAGES ? RAGE.grows : 1);
/** So many times its health in each form. */
export const strongerIn = (form: number) => (form === RAGES ? RAGE.holds : 1);
/** Whether all who fought beside it are beaten. */
export function isLast(imp: Imp, { others, far, adventure }: KindStep): boolean {
  const all = impsIn(adventure);
  let band = BANDS.get(imp);
  for (const o of others) if (o.kind !== 'drizzlepot' && o.state !== 'dead' && o.target !== null && far(o) < RAGE.band) { if (!band) BANDS.set(imp, band = new Set()); band.add(o); }
  return !!band && ![...band].some(o => o.state !== 'dead' && all.has(o.id));
}
const forgets = ({ memory }: Imp) => { for (const key of Object.keys(memory)) delete memory[key]; };
/** Begins to change. */
export function turns(imp: Imp, { adventure, set }: KindStep) {
  imp.form = RAGES; imp.mad = false; forgets(imp); imp.memory.did = imp.memory.gulps = 0;
  drinks(adventure, imp);
  set('brace');
}
/** The fight is over, and it is as it was. */
export function calms(imp: Imp) { imp.form = 0; forgets(imp); BANDS.delete(imp); }

export function rage(imp: Imp, step: KindStep): boolean {
  const { memory } = imp, { adventure, t, who, set, slow, go, turn, to, far, sees, blow, reach, haste } = step, { now } = adventure, at = { x: imp.x, z: imp.z };
  /** Goes into this state, and shows what is coming. It may have to wait for its turn. */
  const begin = (state: 'wind' | 'snarl' | 'crouch', did: number, shown?: (ms: (long: number) => number) => Shown) => {
    set(state);
    if (imp.state !== state) return;
    memory.did = did;
    if (shown) memory.mark = announce(adventure, imp, shown(long => long / haste));
  };
  const strikes = (mark: Mark, damage: number, push: number, angle: (p: Player) => number, hit?: Set<Player>) => {
    for (const p of adventure.players.values()) if (!hit?.has(p) && isIn(mark, p) && sees(p)) { hit?.add(p); hurtPlayer(adventure, p, blow(damage), angle(p), push, imp.id); }
  };
  const lane = (): Mark => ({ shape: 'lane', ...at, way: imp.dir, long: memory.long!, wide: RAGE.jet.wide * reach });
  const breathes = () => { memory.mark = 0; set('tired'); };
  switch (imp.state) {
    case 'brace':
      slow(12); if (who) turn(to(who), 5);
      // Three gulps, and each fills it up a little more.
      if (memory.gulps! < 3 && t >= RAGE.turns * (0.2 + 0.2 * memory.gulps!)) { memory.gulps!++; mendsItself(adventure, imp, memory.gulps! / 3); }
      if (t >= RAGE.turns) set('chase');
      return true;
    case 'chase': {
      if (!who) return false;
      const gap = far(who), clear = sees(who), near = [...adventure.players.values()].some(p => step.may(p) && far(p) < RAGE.burst.wide * reach - 0.5);
      turn(to(who), 9);
      if (gap > RAGE.keeps || !clear) go(RAGE.speed, imp.facing); else slow(9);
      if (t < 250) return true;
      if (near && memory.did !== BURST) begin('crouch', BURST, ms => ({ shape: 'burst', ...at, wide: RAGE.burst.wide * reach, ms: ms(RAGE.burst.warns), harm: RAGE.burst.damage }));
      else if (memory.did !== RAIN && memory.rained !== 1 && gap < RAGE.rain.far) { memory.rained = 1; begin('snarl', RAIN); }
      else if (clear && gap < RAGE.jet.long * reach - 0.5) {
        memory.rained = 0; imp.dir = to(who);
        // As far as the way is clear.
        let long = 1; while (long < RAGE.jet.long * reach && adventure.land.canShoot(at, { x: at.x + Math.sin(imp.dir) * (long + 0.25), z: at.z + Math.cos(imp.dir) * (long + 0.25) }, 0.1)) long += 0.25;
        memory.long = long;
        begin('wind', JET, ms => ({ shape: 'lane', ...at, way: imp.dir, long, wide: RAGE.jet.wide * reach, ms: ms(RAGE.jet.warns), harm: RAGE.jet.damage, flows: RAGE.jet.flows }));
      }
      return true;
    }
    case 'wind':
      slow(14); turn(imp.dir, 16);
      if (t >= RAGE.jet.warns) { HIT.set(imp, new Set()); set('blow'); }
      return true;
    case 'blow':
      slow(14); imp.facing = imp.dir;
      strikes(lane(), RAGE.jet.damage, RAGE.jet.push, () => imp.dir, HIT.get(imp));
      if (t >= RAGE.jet.flows) breathes();
      return true;
    case 'snarl':
      slow(12); turn(to(who ?? at), 8);
      if (t >= RAGE.rain.gulps) { memory.waves = 0; set('toot'); }
      return true;
    case 'toot': {
      slow(12); if (who) turn(to(who), 6);
      const { waves, every, flies, wide, damage, push, most } = RAGE.rain;
      if (memory.waves! < waves && t >= memory.waves! * every) {
        memory.waves!++;
        const near = [...adventure.players.values()].filter(p => step.may(p) && far(p) < RAGE.rain.far + 2).sort((a, b) => far(a) - far(b)).slice(0, most);
        for (const p of near) fallsAt(adventure, imp, p, wide * reach, flies, blow(damage), damage, push);
      }
      if (t >= waves * every) breathes();
      return true;
    }
    case 'crouch':
      slow(14);
      if (t >= RAGE.burst.warns) { strikes({ shape: 'spot', ...at, radius: RAGE.burst.wide * reach }, RAGE.burst.damage, RAGE.burst.push, p => Math.atan2(p.x - at.x, p.z - at.z)); set('snap'); }
      return true;
    case 'snap': slow(14); if (t >= RAGE.burst.lasts) breathes(); return true;
    case 'tired': slow(9); if (who) turn(to(who), 5); if (t >= RAGE.rests) set('chase'); return true;
    default: if (imp.state !== 'idle' && now - imp.since > 3000) set('chase'); return false;
  }
}
