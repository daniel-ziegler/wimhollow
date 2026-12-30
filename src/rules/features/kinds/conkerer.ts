// The Conkerer, the rare one of the forest: a chestnut that thinks it is an emperor, in a thick husk full of spines, with a horn to call its army.
// Its army are conkers, chestnuts that roll at people. Whoever hits one sends it flying, and one that flies into the Conkerer cracks its husk.
// Hardly anything else gets through the husk. After a few cracks it bursts, and the Conkerer sits there bare and dizzy until a new one has grown.
// So its own army is the weapon against it: people get a conker between themselves and it, and strike.
import type { Imp } from '../imps';
import { follow, soonAt } from './aim';
import { prowlers } from './cub';
import type { Kind, KindStep } from './kind';
import { isFrom, tierOf, type TierId } from './ranks';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. A walk is 4.4. */
export const CONKER = {
  hp: 104, near: 8.5, speed: 3.3, /** It likes to be this far away. */ around: 4.6,
  /** What gets through the husk, and how much more a blow does without it. */
  husk: 0.22, open: 1.4, dizzy: 3600,
  /** So many conkers burst it. */
  cracks: { grunt: 2, scrapper: 2, veteran: 2, elite: 3, master: 3, champion: 3 } satisfies Record<TierId, number>,
  /** It blows its horn for `toots`, and again after `again`. calls: so many come each time, and never more than `most` are there. */
  first: 700, toots: 850, again: 6200, most: 5,
  calls: { grunt: 2, scrapper: 2, veteran: 3, elite: 3, master: 4, champion: 4 } satisfies Record<TierId, number>,
  /** It rolls up and runs people over: it warns for `wind` and doesn't turn for the last `lock`, then goes `long` tiles in `run`. */
  roll: { wind: 760, lock: 200, run: 520, long: 6.8, wide: 0.72, damage: 20, push: 1.9, from: 6.5 },
  rolls: { grunt: 9000, scrapper: 8000, veteran: 6000, elite: 4200, master: 3700, champion: 3200 } satisfies Record<TierId, number>,
  rest: 1000,
};
/** One of its army. */
export const NUT = {
  /** They jump out for `out`, `thrown` tiles a second fast, and spread around whoever they are after, this far away. */
  out: 520, thrown: 6.5, speed: 4.6, around: 3.1,
  wind: 620, lock: 160, run: 400, long: 4.6, wide: 0.36, damage: 9, push: 0.8, rest: 900,
  /** From one of them that rolls to the next. */
  turns: 520,
  /** Hit, it flies this fast for so long. bends: within this angle of the Conkerer it goes right at it. */
  flies: 700, fast: 14, bends: 0.5,
  /** What it does to the Conkerer, with a push that nobody else has, and to anyone else in its way. */
  damage2: 9, mark: 5.25, bowls: 9,
};
/** `form`: how cracked its husk is, without it, or one of its army. */
export const OPEN = 3, ARMY = 4;
const isArmy = ({ form }: { readonly form: number }) => form === ARMY;

export const CONKERER: Kind = {
  one: 'Conkerer', many: 'Conkerers', some: 'A Conkerer',
  get hp() { return CONKER.hp; }, get damage() { return CONKER.roll.damage; }, get speed() { return CONKER.speed; }, get tired() { return CONKER.rest; },
  radius: 0.46, target: 0.78, stroll: 1.1, sight: 0, lose: 14, roam: 18, sprout: 700,
  range: 5, wind: CONKER.roll.wind, lock: CONKER.roll.lock, pounce: CONKER.roll.run, leap: CONKER.roll.long, bite: 0.7,
  hurt: 240, dead: 750, temper: Infinity, madPush: 0, killPush: 4, together: 4, tufts: false,
  // Only in the combat lab until Tobias has tried it.
  forest: null,
  form: 0, extra: isArmy, covered: isArmy, bodyOf: form => (form === ARMY ? 0.62 : 1),
  steady: imp => !isArmy(imp) && imp.state !== 'tired' && imp.state !== 'dizzy',
  takes: ({ form }, _angle, hit) => (form === ARMY ? 0 : form === OPEN ? hit.damage * CONKER.open : hit.push === NUT.mark ? hit.damage : hit.damage * CONKER.husk),
  struck: (imp, angle, was) => {
    if (!isArmy(imp)) return true;
    // The first blow says where it goes.
    if (was === 'scoot') return true;
    imp.memory.flies = angle; imp.memory.aimed2 = 0;
    return 'scoot';
  },
  think: (imp, step) => (isArmy(imp) ? soldier(imp, step) : emperor(imp, step)),
};
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

function emperor(imp: Imp, step: KindStep): boolean {
  const { adventure, t, who, goal, set, slow, turn, go, to, far, sees } = step, { now } = adventure, { memory } = imp, { prey } = prowlers(step, CONKER.near), tier = tierOf(imp.rank), R = CONKER.roll;
  follow(imp, who);
  // Its conkers count the cracks, and here it feels them.
  if (imp.form !== OPEN) {
    const cracks = memory.cracks ?? 0;
    if (cracks >= CONKER.cracks[tier]) { imp.form = OPEN; memory.cracks = 0; set('dizzy'); return true; }
    imp.form = Math.min(2, Math.ceil(cracks / (CONKER.cracks[tier] - 1) * 2));
  }
  const aim = (ms: number) => { if (who) imp.dir = isFrom('elite', imp.rank) ? soonAt(imp, who, ms).dir : to(who); };
  switch (imp.state) {
    case 'idle': {
      const seen = prey();
      if (!seen) { memory.cracks = 0; return false; }
      imp.target = seen.id; memory.calls = now + CONKER.first; memory.rolls = now + 3500; set('chase');
      return true;
    }
    case 'dizzy': slow(8); if (t >= CONKER.dizzy) { imp.form = 0; memory.cracks = 0; memory.calls = Math.min(memory.calls ?? 0, now + 500); set('chase'); } return true;
    case 'toot':
      slow(12);
      if (who) turn(to(who), 6);
      if (t >= CONKER.toots) { call(imp, step); memory.calls = now + CONKER.again; set('chase'); }
      return true;
    case 'crouch':
      slow(14);
      if (t < R.wind - R.lock) aim(R.lock + R.run / 2);
      imp.facing = imp.dir;
      if (t >= R.wind) set('spring');
      return true;
    case 'spring': {
      if (t >= R.run) { imp.vx *= 0.2; imp.vz *= 0.2; set('tired'); return true; }
      const { long, wide } = rollOf(step.size, step.reach), speed = long / R.run * 1000;
      imp.vx = Math.sin(imp.dir) * speed; imp.vz = Math.cos(imp.dir) * speed;
      runsOver(imp, step, wide, R.damage, R.push);
      return true;
    }
    case 'tired': slow(9); if (t >= CONKER.rest) set('chase'); return true;
    case 'chase': {
      if (!who) {
        if (memory.angry) { memory.angry = 0; imp.target = null; if (!goal) set('idle'); return true; }
        const seen = t > 150 ? prey() : null;
        if (seen) imp.target = seen.id;
        return seen !== null;
      }
      memory.angry = 1; memory.calls ||= now + CONKER.first; memory.rolls ||= now + 3500;
      if (!sees(who)) return false;
      const gap = far(who), army = step.kin.filter(isArmy).length;
      if (now >= memory.calls && army < 2 && gap < 9) { set('toot'); return true; }
      if (now >= memory.rolls && t > 250 && gap < R.from * step.reach) { imp.dir = to(who); set('crouch'); if ((imp.state as string) === 'crouch') { memory.rolls = now + CONKER.rolls[tier]; return true; } }
      turn(to(who), 9);
      // It struts around behind its army, and gives way when someone comes close.
      const side = (imp.id % 2 ? 1 : -1) * (1.57 + Math.max(-1.2, Math.min(1.2, (CONKER.around - gap) * 0.8)));
      if (gap > CONKER.around + 2) go(CONKER.speed, to(who)); else go(CONKER.speed * 0.62, to(who) + side);
      return true;
    }
    default: return false;
  }
}

/** Everyone it rolls over is hurt once in this attack. */
function runsOver(imp: Imp, step: KindStep, wide: number, damage: number, push: number) {
  for (const p of step.adventure.players.values()) if (imp.memory[`cut${p.id}`] !== imp.since && step.far(p) < wide + 0.12 && step.may(p) && step.sees(p)) { imp.memory[`cut${p.id}`] = imp.since; step.hurt(p, damage, push); }
}

/** They come out from behind it to all sides, each after somebody else if there are several people. */
function call(imp: Imp, step: KindStep) {
  const { adventure } = step, near = [...adventure.players.values()].filter(p => step.far(p) < 11 && step.may(p)), many = Math.min(CONKER.calls[tierOf(imp.rank)], CONKER.most - step.kin.filter(isArmy).length), from = imp.facing + adventure.random() - 0.5;
  for (let i = 0; i < many; i++) {
    const nut = step.split(ARMY);
    if (!nut) break;
    const a = from + (i + 0.5 - many / 2) * 1.15;
    nut.hp = 1; nut.facing = a; nut.vx = Math.sin(a) * NUT.thrown; nut.vz = Math.cos(a) * NUT.thrown; nut.memory.place = i;
    if (near.length) nut.target = near[i % near.length]!.id;
  }
}

function soldier(imp: Imp, step: KindStep): boolean {
  const { adventure, t, who, set, slow, turn, go, to, far, sees } = step, { now } = adventure, { memory } = imp, lord = step.kin.find(o => !isArmy(o));
  if (!lord || lord.state === 'idle' || lord.returning) { imp.vx = imp.vz = 0; set('dead'); return true; }
  imp.hp = 1;
  follow(imp, who);
  switch (imp.state) {
    case 'tumble': slow(3.5); if (t >= NUT.out) set('chase'); return true;
    // Somebody hit it.
    case 'scoot': {
      if (!memory.aimed2) { memory.aimed2 = 1; const at = to(lord); if (Math.abs(wrap(at - memory.flies!)) < NUT.bends) memory.flies = at; }
      const dir = memory.flies!;
      imp.facing = dir; imp.vx = Math.sin(dir) * NUT.fast; imp.vz = Math.cos(dir) * NUT.fast;
      if (far(lord) < step.wide(lord) + 0.4) {
        if (lord.form !== OPEN) lord.memory.cracks = (lord.memory.cracks ?? 0) + 1;
        step.bowl(lord, NUT.damage2, NUT.mark, dir);
        imp.vx = imp.vz = 0; set('dead'); return true;
      }
      for (const other of step.others) if (other.troupe !== imp.troupe && other.state !== 'dead' && !memory[`met${other.id}`] && far(other) < step.wide(other) + 0.3) { memory[`met${other.id}`] = 1; step.bowl(other, NUT.bowls, 2.4, dir); }
      if (t >= NUT.flies || (t > 80 && !adventure.land.isFree(imp.x + Math.sin(dir) * 0.45, imp.z + Math.cos(dir) * 0.45))) { imp.vx = imp.vz = 0; set('dead'); }
      return true;
    }
    case 'wind':
      slow(14);
      if (who && t < NUT.wind - NUT.lock) imp.dir = to(who);
      imp.facing = imp.dir;
      if (t >= NUT.wind) set('pounce');
      return true;
    case 'pounce': {
      if (t >= NUT.run) { imp.vx *= 0.2; imp.vz *= 0.2; set('tired'); return true; }
      const { long, wide } = nutOf(step.size, step.reach), speed = long / NUT.run * 1000;
      imp.vx = Math.sin(imp.dir) * speed; imp.vz = Math.cos(imp.dir) * speed;
      runsOver(imp, step, wide, NUT.damage, NUT.push);
      return true;
    }
    case 'tired': slow(9); if (t >= NUT.rest) set('chase'); return true;
    case 'chase': {
      if (!who) { imp.target = lord.target; slow(8); return true; }
      if (!sees(who)) return false;
      // Each has a place of its own all around them, and none between them and the Conkerer. So people have to move for a good shot.
      const from = Math.atan2(lord.x - who.x, lord.z - who.z) + ((memory.place ?? 0) + 0.5) / CONKER.calls[tierOf(imp.rank)] * Math.PI * 2, spot = { x: who.x + Math.sin(from) * NUT.around, z: who.z + Math.cos(from) * NUT.around };
      if (far(spot) > 0.4) { const a = to(spot); turn(a, 11); go(NUT.speed, a); } else { slow(9); turn(to(who), 11); }
      if (t > 350 && far(who) < NUT.long && now >= (lord.memory.turn ?? 0)) { imp.dir = to(who); set('wind'); if ((imp.state as string) === 'wind') lord.memory.turn = now + NUT.turns; }
      return true;
    }
    default: return false;
  }
}
/** Where it rolls, and one of its army, for the drawing too. */
export const rollOf = (size: number, reach: number) => ({ long: CONKER.roll.long * reach, wide: CONKER.roll.wide * size });
export const nutOf = (size: number, reach: number) => ({ long: NUT.long * reach, wide: NUT.wide * size });
