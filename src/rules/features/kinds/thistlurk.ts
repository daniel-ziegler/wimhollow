// The Thistlurk, the new version of the thistle cub: a golden thistle that stands there as a closed bud while anyone looks, and creeps closer when nobody does.
// Look at it while it creeps and it gets a fright: its petals droop, and every hit counts more. Once it has been found out it fights in the open: it opens up,
// shows its way on the ground, whirls along it like a saw blade, and once more if it missed. Then it is out of breath.
// A few hits in a row make it close up. Small hits hardly hurt it then, but a heavy one cracks it open.
import { prowlers } from './cub';
import { isHeavy, type Kind } from './kind';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export const LURK = {
  hp: 26, damage: 18,
  /** How near someone has to be for it to come, how fast it creeps, and how fast it runs once it was found out. A walk is 4.4. */
  near: 8, creep: 4.8, speed: 4.1,
  /** Someone who only stands there and stares gets it to come out in the end. */
  patience: 4500,
  /** It opens up for `wind` and doesn't turn for the last `lock` of that. Then it whirls `leap` tiles in `whirl`, and hits this far to each side. */
  wind: 620, lock: 200, leap: 3.4, whirl: 330, wide: 0.75, times: 2,
  rest: 1150,
  /** How long it stands there after a fright, how near you have to be for that, and how much more each hit does then. */
  fright: 1400, frights: 6, open: 1.5,
  /** After this many hits it closes up for `hides`, and not again for `again`. shell: what a small hit still does. */
  hits: 3, hides: 1300, again: 5000, shell: 0.3,
};
/** What `form` says. */
export const SHUT = 1;

export const THISTLURK: Kind = {
  one: 'Thistlurk', many: 'Thistlurks', some: 'A Thistlurk',
  get hp() { return LURK.hp; }, get damage() { return LURK.damage; }, get speed() { return LURK.speed; }, get tired() { return LURK.rest; },
  radius: 0.32, target: 0.6, stroll: 1.3, sight: 0, lose: 11.5, roam: 18, sprout: 600,
  // What it does to walls and plants in a raid. For people it has the whirl.
  range: 2.5, wind: 450, lock: 150, pounce: 250, leap: 2, bite: 0.55,
  hurt: 320, dead: 600, temper: Infinity, madPush: 0, killPush: 8, together: 2, tufts: true, opens: true, form: 0,
  forest: { share: 3, group: [1], nearest: 18, alone: 24 },
  takes: ({ form, state }, _angle, hit) => (state === 'dizzy' ? hit.damage * LURK.open : form === SHUT && !isHeavy(hit) ? hit.damage * LURK.shell : hit.damage),
  struck: (imp, _angle, was, hit) => {
    const { memory } = imp;
    memory.angry = 1;
    if (imp.form === SHUT) { if (!isHeavy(hit)) return true; imp.form = 0; memory.sore = 0; return 'dizzy'; }
    if (was === 'dizzy' || was === 'peek' || was === 'slash') return true;
    memory.sore = (memory.sore ?? 0) + 1;
    // It closes up as soon as it has shaken off the last one. Nothing holds it until then, or quick fists could keep it from ever doing anything.
    if (memory.sore < LURK.hits) return null;
    memory.shutting = 1;
    return was === 'hurt' ? true : null;
  },
  think(imp, step) {
    const { adventure, t, goal, who, set, slow, turn, to, far, sees } = step, { now } = adventure, { memory } = imp, { watched, prey } = prowlers(step, LURK.near);
    const calm = () => { imp.target = null; imp.form = 0; memory.angry = memory.sore = memory.shutting = 0; set(goal ? 'chase' : 'idle'); };
    const open = (at: { x: number; z: number }) => { imp.form = 0; imp.dir = to(at); set('peek'); };
    switch (imp.state) {
      case 'idle': {
        const seen = prey();
        if (!seen) return false;
        imp.target = seen.id; set('lurk');
        return true;
      }
      case 'lurk':
        slow(14);
        if (!who) { calm(); return true; }
        if (memory.angry) { if (t >= LURK.hides) { memory.goes = 0; open(who); } return true; }
        // A plain flower doesn't turn while somebody looks.
        if (t >= 300 && !watched()) set('rush'); else if (t >= LURK.patience) { memory.angry = 1; set('chase'); }
        return true;
      case 'rush':
        if (!who) { calm(); return true; }
        turn(to(who), 14); step.go(LURK.creep, to(who));
        if (watched()) { slow(30); const near = far(who) < LURK.frights; if (near) memory.angry = 1; set(near ? 'dizzy' : 'lurk'); return true; }
        if (far(who) < LURK.leap * 0.75 && sees(who)) { memory.goes = 0; open(who); }
        return true;
      case 'dizzy': slow(12); if (t >= LURK.fright) set('chase'); return true;
      case 'peek':
        slow(13);
        if (who && t < LURK.wind - LURK.lock) imp.dir = to(who);
        imp.facing = imp.dir;
        if (t >= LURK.wind) { imp.bitten = false; memory.goes = (memory.goes ?? 0) + 1; set('slash'); }
        return true;
      case 'slash': {
        if (t >= LURK.whirl) {
          imp.vx *= 0.2; imp.vz *= 0.2; memory.angry = 1;
          if (!imp.bitten && memory.goes! < LURK.times && who && far(who) < LURK.leap + 1.5 && sees(who)) open(who); else set('tired');
          return true;
        }
        const speed = LURK.leap * step.reach / LURK.whirl * 1000;
        imp.vx = Math.sin(imp.dir) * speed; imp.vz = Math.cos(imp.dir) * speed;
        for (const p of adventure.players.values()) if (memory[`cut${p.id}`] !== imp.since && far(p) < LURK.wide * step.reach && step.may(p) && sees(p)) { memory[`cut${p.id}`] = imp.since; if (step.hurt(p, LURK.damage, 1)) imp.bitten = true; }
        return true;
      }
      case 'chase':
        if (!who) { if (memory.angry) { calm(); return true; } return false; }
        if (!memory.angry) { if (!goal) { set('lurk'); return true; } return false; }
        if (memory.shutting) { memory.shutting = memory.sore = 0; if (now >= (memory.shut ?? 0)) { memory.shut = now + LURK.again; imp.form = SHUT; set('lurk'); return true; } if (far(who) < LURK.leap && sees(who)) { memory.goes = 0; open(who); return true; } }
        if (!sees(who)) return false;
        turn(to(who), 12);
        // Waits for its turn a little way off.
        if (far(who) < LURK.leap * 0.85) { if (t > 200) { memory.goes = 0; open(who); } step.go(1.6, to(who) + (imp.id % 2 ? 1.6 : -1.6)); } else step.go(LURK.speed, to(who));
        return true;
      default: return false;
    }
  },
};
