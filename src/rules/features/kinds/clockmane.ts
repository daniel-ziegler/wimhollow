// The Clockmane, the rare one of the forest: a large old lion whose mane is a dandelion clock. It has as many lives as there are dandelions around it.
// Twice in a fight it shakes itself and its mane blows away: the seeds drift out, root some way off, and each becomes a dandelion with a small sleeping lion for a flower.
// If the lion falls while one of them still stands, its strength goes there, and it jumps out of that flower with part of its health. A lion that came back sheds no more seeds, so there is always an end.
// A fresh seed breaks at a touch, and a flower takes a few blows. So people look after the flowers before they finish the lion.
import type { Imp } from '../imps';
import { follow, soonAt } from './aim';
import { prowlers } from './cub';
import type { Kind, KindStep } from './kind';
import { isFrom, tierOf, type TierId } from './ranks';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. A walk is 4.4. */
export const CLOCK = {
  hp: 70, damage: 19, near: 8.5, speed: 4,
  /** It crouches for `wind` and doesn't turn for the last `lock` of that. Then it flies `leap` tiles in `jump`, and hits this far to each side. bare: so much quicker it winds up without its mane. next: and for the leap right after one that missed. */
  wind: 680, lock: 200, leap: 4.8, jump: 380, wide: 0.78, rest: 1050, bare: 1.25, next: 1.6,
  /** Its mane goes at these parts of its health. It shakes for `shakes` first, and hits do only `shell` of their damage meanwhile, so that no group skips it. */
  at: [0.68, 0.34], shakes: 950, shell: 0.35,
  /** Bare, each hit does this much more. Its mane is back after `grows`, but not the second time. */
  open: 1.2, grows: 9000,
  /** Seeds fly for `flies`, this far from the lion, and take `roots` to become a flower. most: seeds and flowers of one lion at once. */
  flies: 1900, from: 3.8, to: 6.4, roots: 4200, most: 4,
  seeds: { grunt: 1, scrapper: 2, veteran: 2, elite: 2, master: 3, champion: 3 } satisfies Record<TierId, number>,
  /** Leaps in a row while it misses. */
  leaps: { grunt: 1, scrapper: 2, veteran: 2, elite: 3, master: 3, champion: 4 } satisfies Record<TierId, number>,
};
/** Its flowers. wakes: once the lion has fallen, one of them shakes for this long, and breaking it is still in time. back: this part of its health the lion has then. */
export const FLOWER = { hp: 13, wakes: 1700, pops: 480, back: 0.42 };
/** What `form` says: the lion with its mane or without it, a seed, a flower. */
export const BARE = 0, MANED = 1, SEED = 2, BLOOM = 3;
const isLion = ({ form }: { readonly form: number }) => form < SEED;
/** Stronger ones have stronger flowers, but only a little, or nobody would get through them. */
const FRAIL = { grunt: 1, scrapper: 0.85, veteran: 0.7, elite: 0.5, master: 0.42, champion: 0.35 } satisfies Record<TierId, number>;
const healthAt = (rank: number) => ({ form }: { readonly form: number }) => (form === SEED ? 1 : form === BLOOM ? FLOWER.hp * FRAIL[tierOf(rank)] : CLOCK.hp);

export const CLOCKMANE: Kind = {
  one: 'Clockmane', many: 'Clockmanes', some: 'A Clockmane',
  get hp() { return CLOCK.hp; }, get damage() { return CLOCK.damage; }, get speed() { return CLOCK.speed; }, get tired() { return CLOCK.rest; },
  radius: 0.5, target: 0.85, stroll: 1.2, sight: 0, lose: 13, roam: 18, sprout: 700,
  range: 4, wind: CLOCK.wind, lock: CLOCK.lock, pounce: CLOCK.jump, leap: CLOCK.leap, bite: 0.7,
  hurt: 260, dead: 750, temper: Infinity, madPush: 0, killPush: 4, together: 1, tufts: false,
  // Only in the combat lab until Tobias has tried it.
  forest: null,
  form: MANED, full: healthAt(0), ofRank: rank => ({ full: healthAt(rank) }),
  bodyOf: form => (form === SEED ? 0.5 : form === BLOOM ? 0.6 : 1),
  steady: imp => !isLion(imp) || imp.state !== 'tired',
  takes: ({ form, state }, _angle, hit) => hit.damage * (state === 'swell' ? CLOCK.shell : form === BARE ? CLOCK.open : 1),
  // Hits push it a little and never stop it. Its mane goes in `lion`, on the very next step.
  struck: () => true,
  think: (imp, step) => (isLion(imp) ? lion(imp, step) : rooted(imp, step)),
};
/** How long it winds up. mad: right after a leap that missed. */
export const clockWind = (form: number, mad = false) => (form === BARE ? CLOCK.wind / CLOCK.bare : CLOCK.wind) / (mad ? CLOCK.next : 1);
/** Whether it is time for its mane to go. */
const due = (imp: Imp, full: number) => { const at = CLOCK.at[imp.memory.blown ?? 0]; return at !== undefined && imp.hp <= full * at; };

function lion(imp: Imp, step: KindStep): boolean {
  const { adventure, t, who, goal, set, slow, turn, go, to, far, sees } = step, { now } = adventure, { memory } = imp, { prey } = prowlers(step, CLOCK.near);
  const last = (memory.blown ?? 0) >= CLOCK.at.length, winds = clockWind(imp.form, imp.mad);
  if (imp.form === BARE && !last && now >= (memory.maned ?? 0)) imp.form = MANED;
  follow(imp, who);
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
      if (who && t < winds - CLOCK.lock) imp.dir = isFrom('elite', imp.rank) ? soonAt(imp, who, CLOCK.lock + CLOCK.jump / 2).dir : to(who);
      imp.facing = imp.dir;
      if (t >= winds) { imp.bitten = false; memory.leapt = (memory.leapt ?? 0) + 1; set('pounce'); }
      return true;
    case 'pounce': {
      if (t >= CLOCK.jump) {
        imp.vx *= 0.15; imp.vz *= 0.15;
        if (!imp.bitten && memory.leapt! < CLOCK.leaps[tierOf(imp.rank)] + Number(last) && who && far(who) < CLOCK.leap + 2 && sees(who)) { pounce(who); imp.mad = true; } else set('tired');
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
      if (far(who) < CLOCK.leap * 0.85) { if (t > 250) { memory.leapt = 0; imp.mad = false; pounce(who); } if (imp.state === 'chase') go(1.8, to(who) + (imp.id % 2 ? 1.6 : -1.6)); } else go(CLOCK.speed * (last ? 1.2 : 1), to(who));
      return true;
    // It jumps out of a flower.
    case 'gather': slow(10); if (who) turn(to(who), 8); if (t >= FLOWER.pops) set('chase'); return true;
    default: return false;
  }
}

/** Everyone it passes is hurt once in this attack. */
function bites(imp: Imp, step: KindStep, wide: number, damage: number, push: number) {
  for (const p of step.adventure.players.values()) if (imp.memory[`cut${p.id}`] !== imp.since && step.far(p) < wide && step.may(p) && step.sees(p)) { imp.memory[`cut${p.id}`] = imp.since; if (step.hurt(p, damage, push)) imp.bitten = true; }
}

/** The seeds go out all around it. */
function blow(imp: Imp, step: KindStep) {
  const { adventure, kin } = step, { land } = adventure, many = Math.min(CLOCK.seeds[tierOf(imp.rank)], CLOCK.most - kin.length), from = adventure.random() * Math.PI * 2;
  for (let i = 0; i < many; i++) {
    const seed = step.split(SEED);
    if (!seed) continue;
    let at = { x: imp.x, z: imp.z };
    for (let turn = 0; turn < 8; turn++) {
      const a = from + (i + turn * 0.13) / many * Math.PI * 2, r = CLOCK.from + adventure.random() * (CLOCK.to - CLOCK.from), spot = { x: imp.x + Math.sin(a) * r, z: imp.z + Math.cos(a) * r };
      if (land.isFree(spot.x, spot.z, 0.35) && step.sees(spot)) { at = spot; break; }
    }
    seed.memory.toX = at.x; seed.memory.toZ = at.z; seed.facing = adventure.random() * Math.PI * 2;
  }
}

/** A seed, and the flower that it becomes. */
function rooted(imp: Imp, step: KindStep): boolean {
  const { t, who, set, turn, to, far, kin } = step, { now } = step.adventure, { memory } = imp, lion = kin.find(isLion);
  // They wilt when the lion has given up.
  if (lion && (lion.state === 'idle' || lion.returning)) { set('dead'); return true; }
  if (imp.state === 'tumble') {
    const left = CLOCK.flies - t, at = { x: memory.toX ?? imp.x, z: memory.toZ ?? imp.z };
    if (left <= 60) { imp.vx = imp.vz = 0; set('scoot'); return true; }
    // Fast at first, then slower and slower, as seeds do.
    const speed = Math.min(11, 2.1 * far(at) / left * 1000), a = to(at);
    imp.vx = Math.sin(a) * speed; imp.vz = Math.cos(a) * speed;
    return true;
  }
  imp.vx = imp.vz = 0;
  if (lion) {
    memory.woke = 0; imp.target = lion.target;
    // A seed has 1 point of health, so its full health is what its step makes of one point.
    if (imp.form === SEED && t >= CLOCK.roots) { imp.form = BLOOM; imp.hp = Math.max(1, Math.round(step.full * FLOWER.hp * FRAIL[tierOf(imp.rank)])); set('scoot'); }
    if (imp.state !== 'scoot') set('scoot');
    return true;
  }
  // The lion is gone, and the oldest flower wakes up. Seeds in the air land first.
  if (kin.some(o => o.id < imp.id || o.state === 'swell')) return true;
  if (imp.state !== 'swell') { set('swell'); return true; }
  if (who) turn(to(who), 6);
  if (t < FLOWER.wakes) return true;
  const flower = step.full / (imp.form === SEED ? 1 : FLOWER.hp * FRAIL[tierOf(imp.rank)]);
  imp.form = MANED; imp.hp = Math.max(1, Math.round(flower * CLOCK.hp * FLOWER.back)); memory.blown = CLOCK.at.length; memory.maned = now; memory.angry = 0;
  set('gather');
  return true;
}
