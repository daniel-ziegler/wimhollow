// The thistle cub, which plays a game with you. When it sees you it crouches, turned to you, ready to jump.
// While anyone near looks at it, it only lurks like that. Once every back is turned it wiggles, runs
// up faster than you can walk, and slashes. If it misses, the game goes on.
// Once it has hit someone or someone has hit it, the game is over: it is angry and goes on attacking them, watched or not,
// until they are knocked out or far away. After three hits in a row it jumps back and comes again.
// In a raid it goes for walls, plants and chests as imps do, and for people who turn their backs on it.
import type { Player } from '../../world';
import type { Kind } from './kind';

/** Its game. Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export const AMBUSH = {
  /** How near someone has to be for it to lurk and attack them. */
  near: 7,
  /** Someone who looks at it from this near holds it back, whoever it is after. Friends can watch each other's backs. */
  watch: 9,
  /** How long it lurks at least, and then how long it wiggles before it runs. Looking at it makes it lurk again. */
  lurk: 300, peek: 380,
  /** Once it runs, looking doesn't stop it. A walk is 4.4. It gives up after `tire`. */
  speed: 6.6, tire: 5000,
  /** It starts to slash this near, lands it after `swipe` and still reaches this far then. It keeps running meanwhile. */
  start: 1.6, swipe: 180, reach: 2.2, slash: 420,
  /** Hits in a row until it runs off, and for how long. */
  scare: 3, flee: 500,
  /** Angry, it follows a little slower than a walk, so that people can get away. This near it crouches for `aim`, and then it runs. */
  follow: 4.2, close: 3.2, aim: 380,
} as const;

export const CUB: Kind = {
  one: 'thistle cub', many: 'thistle cubs', some: 'A thistle cub',
  hp: 18, radius: 0.32, target: 0.58, speed: 3.7, stroll: 1.3, sight: 0, lose: 9, roam: 14, sprout: 600,
  // What it does to walls and plants in a raid. For people it has the slash.
  range: 2.5, wind: 450, lock: 150, pounce: 250, leap: 2, tired: 900, bite: 0.55, damage: 15,
  hurt: 420, dead: 600, temper: Infinity, madPush: 7, killPush: 8, together: 2, tufts: true,
  // Hunts alone, each in a wide stretch of its own.
  forest: { share: 3, group: [1], nearest: 18, alone: 24 },

  think(imp, step) {
    const { adventure, t, goal, who } = step, { now } = adventure;
    const watched = () => [...adventure.players.values()].some(p => step.far(p) < AMBUSH.watch && step.faces(p) && step.sees(p));
    const prey = () => {
      let best: Player | null = null, near: number = AMBUSH.near;
      for (const p of adventure.players.values()) if (step.far(p) < near && step.may(p) && step.keeps(p) && step.sees(p)) { best = p; near = step.far(p); }
      return best;
    };
    const angry = () => imp.memory.angry === 1;
    /** Calm again, and back to its walk, or to what it was sent for. */
    const leave = () => { imp.target = null; imp.memory.angry = 0; imp.row = 0; step.set(goal ? 'chase' : 'idle'); };

    switch (imp.state) {
      case 'idle': {
        const seen = prey();
        if (!seen) return false;
        imp.target = seen.id;
        step.set('lurk');
        return true;
      }
      case 'lurk':
        step.slow(12);
        // Its eyes stay on whoever is nearest.
        imp.target = prey()?.id ?? imp.target;
        if (who) step.turn(step.to(who), 12);
        if (!who) leave(); else if (t >= AMBUSH.lurk && !watched()) step.set('peek');
        return true;
      case 'peek':
        step.slow(12);
        if (who) step.turn(step.to(who), 9);
        if (angry()) { if (!who) leave(); else if (t >= AMBUSH.aim) step.set('rush'); return true; }
        if (!who || (goal && watched())) leave(); else if (watched()) step.set('lurk'); else if (t >= AMBUSH.peek) step.set('rush');
        return true;
      case 'rush':
        if (!who || t > AMBUSH.tire) { leave(); return true; }
        step.turn(step.to(who), 16); step.go(AMBUSH.speed, step.to(who));
        if (step.far(who) < AMBUSH.start && step.sees(who)) { imp.bitten = false; step.set('slash'); }
        return true;
      case 'slash':
        if (t < AMBUSH.swipe && who) {
          step.turn(step.to(who), 16);
          if (step.far(who) > 0.8) step.go(AMBUSH.speed, step.to(who)); else step.slow(14);
          return true;
        }
        step.slow(10);
        if (!imp.bitten) { imp.bitten = true; if (who && step.far(who) < AMBUSH.reach && step.sees(who) && step.hurt(who, CUB.damage)) imp.memory.angry = 1; }
        if (t >= AMBUSH.slash) step.set('tired');
        return true;
      case 'chase': {
        // It comes here when it has rested or was hit, and stays here only on its way to something or someone.
        if (imp.row) imp.memory.angry = 1;
        if (angry() && !who) { leave(); if (!goal) return true; }
        if (imp.row >= AMBUSH.scare) { imp.row = 0; imp.memory.flee = now + AMBUSH.flee; }
        if (who && now < (imp.memory.flee ?? 0)) { const away = step.to(who) + Math.PI; step.turn(away, 14); step.go(AMBUSH.speed, away); return true; }
        if (angry() && who) {
          // Someone behind a wall: it breaks through, as imps do.
          if (!step.sees(who)) return false;
          if (step.far(who) < AMBUSH.close) { step.set('peek'); return true; }
          step.turn(step.to(who), 12); step.go(AMBUSH.follow, step.to(who));
          return true;
        }
        if (!goal) { step.set('lurk'); return true; }
        const back = t > 150 && !watched() ? prey() : null;
        imp.target = back?.id ?? null;
        if (!back) return false;
        step.set('peek');
        return true;
      }
      default: return false;
    }
  },
};
