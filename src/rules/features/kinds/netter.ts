// The Snare imp: a cousin of the thistle imp that never comes close. It whirls a net of vines over its head and throws it at people, see nets.ts,
// so that the others get them.
// Between two nets it throws rocks. Whoever walks up to it makes it run, and it soon runs out of breath.
import { castNet, castRock, isNetted, mayNet, mayRock, NET, ROCK } from '../nets';
import { soonAt } from './aim';
import { isScary, SIGNS } from './dread';
import { LONGER, longer, weightOf } from './tells';
import type { Player } from '../../world';
import type { Imp } from '../imps';
import { QUICK, type Kind, type KindStep } from './kind';
import { moreOf } from './more';

/** Distances are in tiles, times in milliseconds. */
export const SNARE = {
  hp: 22, speed: 3,
  /** It keeps between these two from whoever it goes for, and throws from there. */
  near: 3.4, far: 7.5,
  /** It whirls its net this long before it throws, and stands there for `rests` after that. */
  wind: 900, rests: 900,
  /** From one of its throws to the next. */
  again: 5500,
  /** It runs from people for this long at most, and then has to catch its breath for `breath`. */
  runs: 1300, breath: 1500,
  /** Hit three times in a row, it stops running and throws its net at whoever is there, and nothing stops that. If they dodge, it holds any of its friends who stand there (NET.tangles). 0: it only runs. */
  corners: 1,
};
/** How long its arm takes, once the net or the rock is out of its hands, and how long it stands there after a rock. */
const THROWS = 300, STANDS = 450;
/** How long it holds a rock up before it throws. */
export const heaves = () => ROCK.wind + longer('netter', LONGER.rock.wind);

/** An Elite's nets are wider, and fly to where the one it goes for will be if they walk on. */
function netAt(imp: Imp, { adventure, who, to, far, blow, reach }: KindStep, p: Player) {
  if (!isScary(imp)) return castNet(adventure, imp, p, blow(NET.damage), reach);
  // Only how the one it goes for walks is known.
  const { dir, far: long } = p === who ? soonAt(imp, p, NET.flies) : { dir: to(p), far: far(p) };
  castNet(adventure, imp, p, blow(NET.damage * SIGNS.netter.hits), reach * SIGNS.netter.wide, { x: imp.x + Math.sin(dir) * long, z: imp.z + Math.cos(dir) * long });
}

export const NETTER: Kind = Object.defineProperties({
  one: 'Snare imp', many: 'Snare imps', some: 'A Snare imp',
  hp: 22, radius: 0.36, target: 0.6, speed: 3, stroll: 1, sight: 0, lose: 11, roam: 11.5, sprout: 750,
  // `pounce` is the throw. It never jumps or bites.
  range: 9.5, wind: 900, lock: 200, pounce: THROWS, leap: 0, tired: 900, bite: 0, damage: 0,
  // Once it is mad, it throws its net or, while nobody may be netted, runs. No hit stops either.
  hurt: 520, dead: 700, temper: 3, madPush: 4, killPush: 7, together: 1, tufts: true,
  // Only where a camp or the combat lab calls it.
  forest: null,
  think(imp, step) {
    const { adventure, t, who, set, slow, turn, go, to, far, may, sees, blow, reach, haste } = step;
    const { memory } = imp, { now, land } = adventure;
    switch (imp.state) {
      case 'chase': {
        if (!who) return false;
        const gap = far(who);
        // Away from whoever is close. `ran`: how long it has been running, which it forgets while it stands.
        if (gap < SNARE.near) {
          memory.ran = (memory.ran ?? 0) + 50;
          if (memory.ran >= SNARE.runs) { memory.ran = 0; memory.rest = SNARE.breath; set('tired'); return true; }
          const away = to(who) + Math.PI, clear = (a: number) => [0.6, 1.2, 1.8].every(d => land.isFree(imp.x + Math.sin(a) * d, imp.z + Math.cos(a) * d));
          const way = [0, 0.5, -0.5, 1, -1, 1.5, -1.5].map(a => away + a).find(clear) ?? away;
          turn(way, 14); go(SNARE.speed, way);
          return true;
        }
        memory.ran = Math.max(0, (memory.ran ?? 0) - 25);
        if (gap > (now >= (memory.rock ?? 0) && mayRock(adventure, who) ? ROCK.far : SNARE.far) || !sees(who)) return false;
        turn(to(who), 8); slow(10);
        if (t > 300 && gap <= SNARE.far && now >= (memory.ready ?? 0) && may(who) && mayNet(adventure, who)) { imp.dir = to(who); set('wind'); }
        else if (t > 300 && now >= (memory.rock ?? 0) && may(who) && mayRock(adventure, who)) { imp.dir = to(who); memory.rocks = 0; set('snarl'); }
        return true;
      }
      case 'wind':
        slow(12);
        // They got away, or another one was quicker.
        if (!who || far(who) > SNARE.far + 2 || !mayNet(adventure, who)) { set('chase'); return true; }
        turn(to(who), 12); imp.dir = to(who);
        if (t < SNARE.wind * (imp.mad ? QUICK : 1)) return true;
        memory.ready = now + SNARE.again / haste * (isScary(imp) ? SIGNS.netter.again : 1); memory.rest = SNARE.rests;
        netAt(imp, step, who); if (isScary(imp)) { memory.volley = now; memory.again = 1; memory[`net${who.id}`] = now; }
        // An Elite throws one at the next as well, but never at the last one who is free.
        if (isScary(imp)) {
          const free = [...adventure.players.values()].filter(p => p !== who && may(p) && far(p) < SNARE.far + 2 && !isNetted(adventure, p));
          for (const p of free.filter(p => mayNet(adventure, p)).sort((a, b) => far(a) - far(b)).slice(0, Math.min(SIGNS.netter.at - 1, free.length - 1))) { netAt(imp, step, p); memory[`net${p.id}`] = now; }
        }
        set('pounce');
        return true;
      // The same with a rock.
      case 'snarl':
        slow(12);
        if (!who || far(who) > ROCK.far + 1.5 || (memory.rocks ? isNetted(adventure, who) : !mayRock(adventure, who))) { set('chase'); return true; }
        turn(to(who), 12); imp.dir = to(who);
        if (t < heaves()) return true;
        memory.rock = now + ROCK.every / haste; memory.rest = STANDS;
        castRock(adventure, imp, who, blow(ROCK.damage * weightOf(imp) * (isScary(imp) ? SIGNS.netter.hits : 1)), reach);
        if (isScary(imp)) for (const p of [...adventure.players.values()].filter(p => p !== who && may(p) && far(p) < ROCK.far && !isNetted(adventure, p)).sort((a, b) => far(a) - far(b)).slice(0, SIGNS.netter.at - 1)) castRock(adventure, imp, p, blow(ROCK.damage * weightOf(imp) * (isScary(imp) ? SIGNS.netter.hits : 1)), reach);
        set('snap');
        return true;
      case 'snap': case 'pounce':
        slow(12);
        // An Elite sees where they dodge to, and throws a second net at each of them right there.
        if (t >= THROWS && imp.state === 'pounce' && memory.again) {
          memory.again = 0;
          for (const p of adventure.players.values()) if (memory[`net${p.id}`] === memory.volley && may(p) && far(p) < SNARE.far + 3 && !isNetted(adventure, p)) netAt(imp, step, p);
          imp.dir = who ? to(who) : imp.dir; set('pounce'); return true;
        }
        // A higher one has another rock at hand.
        if (t >= THROWS && imp.state === 'snap' && who && memory.rocks! < moreOf('rocks', imp.rank)) { memory.rocks!++; imp.dir = to(who); set('snarl'); return true; }
        if (t >= THROWS) set('tired');
        return true;
      case 'tired': slow(9); if (t >= (memory.rest ?? SNARE.rests)) set('chase'); return true;
      default: return false;
    }
  },
} satisfies Kind, { hp: { get: () => SNARE.hp, enumerable: true }, wind: { get: () => SNARE.wind, enumerable: true }, speed: { get: () => SNARE.speed, enumerable: true }, strikesBack: { get: () => (SNARE.corners ? 'wind' : 'chase'), enumerable: true } });
