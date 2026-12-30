// The Clockmane, the rare one of the meadow: a large old lion whose mane is a dandelion clock. It pounces from far away.
// Twice in a fight it shakes itself and its mane blows away: the seeds drift out, root around you, and each grows into a small cub if nobody pops it in time.
// Without its mane it takes more from every hit. So people choose: hit the lion while it is bare, or pop the seeds first.
// Seeds and cubs are parts of it (`split` in kind.ts) that count for nothing by themselves, and they wilt once it is beaten. So nobody can farm them.
import type { Imp } from '../imps';
import { prowlers } from './cub';
import type { Kind, KindStep } from './kind';
import { tierOf, type TierId } from './ranks';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. A walk is 4.4. */
export const CLOCK = {
  hp: 70, damage: 19, near: 8.5, speed: 3.9,
  /** It crouches for `wind` and doesn't turn for the last `lock` of that. Then it flies `leap` tiles in `jump`, and hits this far to each side. bare: so much quicker it winds up without its mane. */
  wind: 680, lock: 220, leap: 4.2, jump: 380, wide: 0.75, rest: 1150, bare: 1.3,
  /** Its mane goes at these parts of its health. It shakes for `shakes` first, and hits do only `shell` of their damage meanwhile, so that no group skips it. */
  at: [0.68, 0.34], shakes: 950, shell: 0.35,
  /** Bare, each hit does this much more. Its mane is back after `grows`, but not the second time. */
  open: 1.3, grows: 9000,
  /** Seeds fly for `flies`, this far from whoever it is after, and take `roots` to grow. most: seeds and cubs of one lion at once. */
  flies: 1900, from: 2.4, to: 4.2, roots: 3600, most: 6,
  seeds: { grunt: 3, scrapper: 3, veteran: 3, elite: 4, master: 4, champion: 5 } satisfies Record<TierId, number>,
  /** Pounces in a row while it misses. */
  leaps: { grunt: 1, scrapper: 1, veteran: 2, elite: 2, master: 2, champion: 3 } satisfies Record<TierId, number>,
};
/** The small ones out of its seeds. */
export const KIT = { hp: 7, damage: 6, speed: 4.5, pops: 420, near: 1.7, wind: 440, lock: 120, hop: 1.5, jump: 230, wide: 0.45, rest: 1100 };
/** What `form` says: the lion with its mane or without it, a seed, a cub out of one. */
export const BARE = 0, MANED = 1, SEED = 2, SMALL_ONE = 3;
const isLion = ({ form }: { readonly form: number }) => form < SEED;
/** Stronger ones have stronger cubs, but only a little, or nobody would get through them. */
const FRAIL = { grunt: 1, scrapper: 0.85, veteran: 0.7, elite: 0.5, master: 0.42, champion: 0.35 } satisfies Record<TierId, number>;
const healthAt = (rank: number) => ({ form }: { readonly form: number }) => (form === SEED ? 1 : form === SMALL_ONE ? KIT.hp * FRAIL[tierOf(rank)] : CLOCK.hp);

export const CLOCKMANE: Kind = {
  one: 'Clockmane', many: 'Clockmanes', some: 'A Clockmane',
  get hp() { return CLOCK.hp; }, get damage() { return CLOCK.damage; }, get speed() { return CLOCK.speed; }, get tired() { return CLOCK.rest; },
  radius: 0.5, target: 0.85, stroll: 1.2, sight: 0, lose: 13, roam: 18, sprout: 700,
  range: 4, wind: CLOCK.wind, lock: CLOCK.lock, pounce: CLOCK.jump, leap: CLOCK.leap, bite: 0.7,
  hurt: 260, dead: 750, temper: Infinity, madPush: 0, killPush: 4, together: 1, tufts: false,
  // Only in the combat lab until Tobias has tried it.
  forest: null,
  form: MANED, full: healthAt(0), ofRank: rank => ({ full: healthAt(rank) }),
  bodyOf: form => (form === SEED ? 0.5 : form === SMALL_ONE ? 0.55 : 1),
  extra: imp => !isLion(imp),
  steady: imp => isLion(imp) && imp.state !== 'tired',
  takes: ({ form, state }, _angle, hit) => hit.damage * (state === 'swell' ? CLOCK.shell : form === BARE ? CLOCK.open : 1),
  // Hits push it a little and never stop it. Its mane goes in `lion`, on the very next step.
  struck: imp => (isLion(imp) || imp.form === SEED ? true : null),
  think: (imp, step) => (isLion(imp) ? lion(imp, step) : small(imp, step)),
};
/** How long it winds up. */
export const clockWind = (form: number) => (form === BARE ? CLOCK.wind / CLOCK.bare : CLOCK.wind);
/** Whether it is time for its mane to go. */
const due = (imp: Imp, full: number) => { const at = CLOCK.at[imp.memory.blown ?? 0]; return at !== undefined && imp.hp <= full * at; };

function lion(imp: Imp, step: KindStep): boolean {
  const { adventure, t, who, goal, set, slow, turn, go, to, far, sees } = step, { now } = adventure, { memory } = imp, { prey } = prowlers(step, CLOCK.near);
  const last = (memory.blown ?? 0) >= CLOCK.at.length, winds = clockWind(imp.form);
  if (imp.form === BARE && !last && now >= (memory.maned ?? 0)) imp.form = MANED;
  if (imp.state !== 'pounce' && imp.state !== 'swell' && imp.state !== 'idle' && due(imp, step.full)) { set('swell'); return true; }
  const pounce = (at: { x: number; z: number }) => { imp.dir = to(at); set('wind'); };
  switch (imp.state) {
    case 'idle': {
      const seen = prey();
      if (!seen) return false;
      imp.target = seen.id; set('chase');
      return true;
    }
    case 'swell':
      slow(12);
      if (who) turn(to(who), 5);
      if (t >= CLOCK.shakes) { memory.blown = (memory.blown ?? 0) + 1; memory.maned = now + CLOCK.grows; imp.form = BARE; blow(imp, step); set('tired'); }
      return true;
    case 'wind':
      slow(12);
      if (who && t < winds - CLOCK.lock) imp.dir = to(who);
      imp.facing = imp.dir;
      if (t >= winds) { imp.bitten = false; memory.leapt = (memory.leapt ?? 0) + 1; set('pounce'); }
      return true;
    case 'pounce': {
      if (t >= CLOCK.jump) {
        imp.vx *= 0.15; imp.vz *= 0.15;
        if (!imp.bitten && memory.leapt! < CLOCK.leaps[tierOf(imp.rank)] + Number(last) && who && far(who) < CLOCK.leap + 2 && sees(who)) pounce(who); else set('tired');
        return true;
      }
      const speed = CLOCK.leap * step.reach / CLOCK.jump * 1000;
      imp.vx = Math.sin(imp.dir) * speed; imp.vz = Math.cos(imp.dir) * speed;
      bites(imp, step, CLOCK.wide * step.reach, CLOCK.damage, 1.4);
      return true;
    }
    case 'chase':
      if (!who) {
        if (memory.angry) { memory.angry = 0; imp.target = null; if (!goal) set('idle'); return true; }
        const seen = t > 150 ? prey() : null;
        if (seen) imp.target = seen.id;
        return seen !== null;
      }
      memory.angry = 1;
      if (!sees(who)) return false;
      turn(to(who), 10);
      if (far(who) < CLOCK.leap * 0.85) { if (t > 250) { memory.leapt = 0; pounce(who); } if (imp.state === 'chase') go(1.8, to(who) + (imp.id % 2 ? 1.6 : -1.6)); } else go(CLOCK.speed * (last ? 1.2 : 1), to(who));
      return true;
    default: return false;
  }
}

/** Everyone it passes is hurt once in this attack. */
function bites(imp: Imp, step: KindStep, wide: number, damage: number, push: number) {
  for (const p of step.adventure.players.values()) if (imp.memory[`cut${p.id}`] !== imp.since && step.far(p) < wide && step.may(p) && step.sees(p)) { imp.memory[`cut${p.id}`] = imp.since; if (step.hurt(p, damage, push)) imp.bitten = true; }
}

/** The seeds go out all around whoever it is after. */
function blow(imp: Imp, step: KindStep) {
  const { adventure, who, kin } = step, { land } = adventure, many = Math.min(CLOCK.seeds[tierOf(imp.rank)], CLOCK.most - kin.length), middle = who ?? imp, from = adventure.random() * Math.PI * 2;
  for (let i = 0; i < many; i++) {
    const seed = step.split(SEED);
    if (!seed) continue;
    let at = { x: imp.x, z: imp.z };
    for (let turn = 0; turn < 8; turn++) {
      const a = from + (i + turn * 0.13) / many * Math.PI * 2, r = CLOCK.from + adventure.random() * (CLOCK.to - CLOCK.from), spot = { x: middle.x + Math.sin(a) * r, z: middle.z + Math.cos(a) * r };
      if (land.isFree(spot.x, spot.z, 0.35)) { at = spot; break; }
    }
    seed.memory.toX = at.x; seed.memory.toZ = at.z; seed.facing = adventure.random() * Math.PI * 2;
  }
}

/** A seed, and the cub that it becomes. */
function small(imp: Imp, step: KindStep): boolean {
  const { t, who, set, slow, turn, go, to, far, sees } = step, { memory } = imp, whole = step.kin.find(isLion);
  // It wilts with the lion, and when that has given up.
  if (!whole || whole.state === 'idle' || whole.returning) { set('dead'); return true; }
  switch (imp.state) {
    case 'tumble': {
      const left = CLOCK.flies - t, at = { x: memory.toX ?? imp.x, z: memory.toZ ?? imp.z };
      if (left <= 60) { imp.vx = imp.vz = 0; set('scoot'); return true; }
      // Fast at first, then slower and slower, as seeds do.
      const speed = Math.min(9, 2.1 * far(at) / left * 1000), a = to(at);
      imp.vx = Math.sin(a) * speed; imp.vz = Math.cos(a) * speed;
      return true;
    }
    case 'scoot':
      imp.vx = imp.vz = 0;
      // A seed has 1 point of health, so its full health is what its step makes of one point.
      if (t >= CLOCK.roots) { imp.form = SMALL_ONE; imp.hp = Math.round(step.full * KIT.hp * FRAIL[tierOf(imp.rank)]); set('gather'); }
      return true;
    case 'gather': slow(12); if (who) turn(to(who), 8); if (t >= KIT.pops) set('chase'); return true;
    case 'crouch':
      slow(12);
      if (who && t < KIT.wind - KIT.lock) imp.dir = to(who);
      imp.facing = imp.dir;
      if (t >= KIT.wind) { imp.bitten = false; set('spring'); }
      return true;
    case 'spring':
      if (t >= KIT.jump) { imp.vx *= 0.2; imp.vz *= 0.2; set('tired'); return true; }
      imp.vx = Math.sin(imp.dir) * KIT.hop / KIT.jump * 1000; imp.vz = Math.cos(imp.dir) * KIT.hop / KIT.jump * 1000;
      bites(imp, step, KIT.wide, KIT.damage, 0.5);
      return true;
    case 'tired': slow(9); if (t >= KIT.rest) set('chase'); return true;
    case 'chase':
      if (!who) { imp.target = whole.target; slow(8); return true; }
      if (!sees(who)) return false;
      turn(to(who), 12);
      if (far(who) < KIT.near) { if (t > 200) { imp.dir = to(who); set('crouch'); } if (imp.state === 'chase') go(1.5, to(who) + (imp.id % 2 ? 1.7 : -1.7)); } else go(KIT.speed, to(who));
      return true;
    default: return false;
  }
}
