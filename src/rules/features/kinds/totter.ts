// The Totterstack: three small mushrooms, or up to five in a stronger one, in one tall disguise, the brawler of the Mushroom Hollow. On their own they play.
// When someone comes, they scramble into a tower that slams down like a hammer, bounces up and slams once more.
// Hits knock mushrooms out of the tower. A shorter tower is faster but reaches less far, and the loose one runs to climb back on.
//
// Each part that stands or runs by itself is an enemy of this kind, and `form` says which mushrooms are in it.
import { STEP_MS } from '../../config';
import type { Imp } from '../imps';
import { follow, soonAt } from './aim';
import { closesIn } from './closers';
import { isScary, SIGNS } from './dread';
import type { Kind, KindStep } from './kind';
import { tierOf, type TierId } from './ranks';
import { REMADE } from './remade';
import { endsBig, LONGER, longer, rounds } from './tells';

/** The mushrooms in a form, from the ground up: 0 is the big one, and each further one is smaller. */
export const mushroomsIn = (form: number): number[] => [0, 1, 2, 3, 4].filter(i => form & (1 << i));
/** By how many mushrooms are in the tower, from none to three. */
const BY_HEIGHT = {
  /** The line it slams, from its middle. The second is for worlds with gear. */
  long: [0, 0.9, 1.6, 2.3], longWithGear: [0, 1.05, 1.85, 2.65], damage: [0, 15, 20, 25], speed: [0, 3.2, 2.5, 1.8],
  /** How long it takes for everything it does in a slam, next to a full tower. */
  pace: [1, 0.75, 0.87, 1],
} as const;
/** What its new version changes, see remade.ts. wind, bounce: how long it draws back for the first slam and the second. turns: for how long at the start of each slam it still turns to where people are, never ahead of them, and not at all after that. size: how long and wide a slam is, next to today's. damage: how much it does, next to today's. late: how often the second slam comes late, from 0 to 1, and `waits` is how long the tower holds back then. It shows that by throwing up the cap on top. */
export const STACK = { wind: 440, bounce: 333, size: 1.1, turns: 100, damage: 0.67, late: 0.5, waits: 950, tired: 1500,
  /** The second slam by tier: how much quicker it comes up again and lands, how much longer and wider it is than the first, and how often it still comes late, next to `late`. */
  second: { quicker: { grunt: 1, scrapper: 1.1, veteran: 1.25, elite: 1.6, master: 1.8, champion: 2 }, larger: { grunt: 1, scrapper: 1.02, veteran: 1.05, elite: 1.1, master: 1.12, champion: 1.15 }, late: { grunt: 1, scrapper: 0.75, veteran: 0.5, elite: 0, master: 0, champion: 0 } } satisfies Record<string, Record<TierId, number>>,
  /** How often it slams in a row, by tier. A third slam is as large as the second and quicker still, and the tower lies down only for `rests` before it, in milliseconds, so that the three speed up. */
  slams: { grunt: 2, scrapper: 2, veteran: 2, elite: 3, master: 3, champion: 3 } satisfies Record<TierId, number>, third: { quicker: { elite: 2, master: 2.3, champion: 2.6 } as { [T in TierId]?: number }, rests: 230 },
};
const heightOf = (form: number) => mushroomsIn(form).length;
export const TOTTER_EACH = 15;
/** How many stand on each other, by tier. A taller tower has the same health in all and slams as three do: it only has more of them to knock out, each with a smaller share. */
const STACKED = { grunt: 3, scrapper: 3, veteran: 3, elite: 4, master: 4, champion: 5 } satisfies Record<TierId, number>;
export const stackedAt = (rank: number) => STACKED[tierOf(rank)];
const eachAt = (rank: number) => TOTTER_EACH * 3 / stackedAt(rank);
export const SLAM = {
  /** How near the line someone has to be. The second is for worlds with gear. */
  wide: 0.55, wideWithGear: 0.7,
  /** The first time it draws back for `wind`, and the second time it bounces up for `bounce`. It stops turning for the last `lock`. */
  wind: 700, bounce: 430, lock: 170,
  /** It hits the ground after `fall`, and stays there until `down`. */
  fall: 150, down: 330,
  /** Whoever is on the line when it lands is only hurt if they still are this much later, so that a step aside in time on their screen counts. */
  mercy: 100,
  push: 1.1, tired: 1250,
  /** How fast it comes closer while it draws back and while it bounces up. */
  creep: 2.6, hop: 4,
  /** With its tower raised it runs after someone who got out of reach, for this long at most, and only then slams. */
  holds: 700,
} as const;
/** However quick it is, it doesn't fall more than this much faster, so that people see it fall. */
const FALLS = 1.5;
/** Everything a drawing needs to know about a slam by this form. */
/** size: how big this one is and how much further it reaches, see ranks.ts. after: for one that has slammed already, how often in a row, and its rank. */
export function slamOf(form: number, gear = false, size = 1, after?: { slams: number; rank: number; mild?: number | undefined }) {
  const n = Math.min(3, heightOf(form)) as 0 | 1 | 2 | 3, pace = BY_HEIGHT.pace[n], tier = REMADE.on && after?.slams ? tierOf(after.rank) : 'grunt', second = STACK.second.quicker[tier], quicker = after && after.slams > 1 ? STACK.third.quicker[tier] ?? second : second;
  // The third one of an Elite goes all around it (dread.ts).
  const sweeps = REMADE.on && after !== undefined && after.slams === 2 && n > 1 && isScary({ kind: 'totter', rank: after.rank, mild: after.mild });
  if (REMADE.on) size *= STACK.size * STACK.second.larger[tier];
  return { sweeps, long: (gear ? BY_HEIGHT.longWithGear : BY_HEIGHT.long)[n] * size * (sweeps ? SIGNS.totter.far : 1), wide: (gear ? SLAM.wideWithGear : SLAM.wide) * size, damage: BY_HEIGHT.damage[n] * (REMADE.on ? STACK.damage : 1), speed: BY_HEIGHT.speed[n], wind: (REMADE.on ? STACK.wind : SLAM.wind) * pace, bounce: sweeps ? (SIGNS.totter.wind + longer('totter', LONGER.totter.sweep)) * pace : Math.max(longer('totter', LONGER.totter.least), (REMADE.on ? STACK.bounce : SLAM.bounce) * pace / quicker), fall: SLAM.fall / Math.min(FALLS, quicker), down: after?.slams === 1 && STACK.slams[tier] > 2 ? STACK.third.rests : SLAM.down, late: STACK.waits * pace, tired: (REMADE.on ? STACK.tired : SLAM.tired) * pace };
}
export const TROUPE = {
  /** How long they need to climb up. */
  gather: 750,
  /** This much harm knocks one out, and more in worlds with gear, by as much as it has more health. It flies, sits there dizzy, and runs back this fast. People walk 4.4. */
  knock: 8, tumble: 1300, flight: 420, thrown: 8.5, run: 3.3,
  /** From here it climbs back on. */
  climb: 1.05,
} as const;

export const TOTTER: Kind = {
  one: 'Totterstack', many: 'Totterstacks', some: 'A Totterstack',
  hp: 3 * TOTTER_EACH, radius: 0.42, target: 0.6, speed: 1.8, stroll: 0.9, sight: 6.5, lose: 11.5, roam: 14, sprout: 750,
  range: 2.4, wind: SLAM.wind, lock: SLAM.lock, pounce: SLAM.down, leap: 2.3, tired: SLAM.tired, bite: 0, damage: 25,
  hurt: 420, dead: 700, temper: Infinity, madPush: 0, killPush: 5, together: 2, tufts: false,
  forest: null,
  // Three of them already.
  hollow: { share: 2, group: [1], nearest: 0 },
  form: 0b111, full: imp => TOTTER_EACH * heightOf(imp.form),
  ofRank: rank => ({ form: (1 << stackedAt(rank)) - 1, full: imp => eachAt(rank) * heightOf(imp.form) }),
  steady: imp => heightOf(imp.form) > 1,
  think,
};

/** The one of a troupe that the others run to. */
const leads = (a: Imp, b: Imp) => heightOf(b.form) - heightOf(a.form) || a.id - b.id;

function think(imp: Imp, step: KindStep): boolean {
  const { t, who, adventure } = step, { memory } = imp;
  const tower = [imp, ...step.kin].sort(leads)[0]!;
  shed(imp, step);
  if (tower !== imp) return runBack(imp, tower, step);
  const slams = REMADE.on ? STACK.slams[tierOf(imp.rank ?? 0)] : 2, most = isScary(imp) && !endsBig(imp) ? 2 : slams, going = imp.state === 'bounce' || imp.state === 'crouch' || imp.state === 'pounce', slam = slamOf(imp.form, adventure.gear, step.size * step.reach, going ? { slams: memory.slams ?? 0, mild: imp.mild, rank: imp.rank ?? 0 } : undefined);
  follow(imp, who);
  // Only a tower can jump like that. It lands on its feet with all it has, and goes on slamming.
  if (heightOf(imp.form) > 1 && closesIn(imp, step, { damage: slam.damage, push: SLAM.push * 1.5, lands: true, done: () => { memory.up = 1; step.set('chase'); } })) return true;

  switch (imp.state) {
    case 'idle':
      memory.up = 0;
      if (!who) return false;
      step.set('gather');
      return true;
    case 'gather':
      step.slow(12);
      if (who) step.turn(step.to(who), 8);
      if (t >= TROUPE.gather) { memory.up = 1; step.set('chase'); }
      return true;
    case 'chase': {
      // One that saw someone comes here by itself, before it has climbed up.
      if (!memory.up) { step.set(heightOf(imp.form) > 1 ? 'gather' : 'chase'); memory.up = 1; return true; }
      if (!who) { memory.up = 0; return false; }
      const gap = step.far(who);
      step.turn(step.to(who), 7);
      // Not at someone who will be out of reach by then.
      if (t > 250 && gap < slam.long + 0.1 && soonAt(imp, who, slam.wind + SLAM.fall).far - SLAM.creep * slam.wind / 1000 < slam.long + slam.wide / 2 && step.sees(who)) { memory.slams = memory.held = 0; imp.dir = step.to(who); step.set('wind'); if ((imp.state as string) === 'wind') rounds(imp); }
      else step.go(slam.speed, imp.facing);
      return true;
    }
    case 'wind': case 'bounce': case 'crouch': {
      const long = imp.state === 'wind' ? slam.wind : imp.state === 'crouch' ? slam.late : slam.bounce;
      const still = REMADE.on, third = still && imp.state === 'bounce' && (memory.slams ?? 0) > 1;
      // The third comes so quickly that it hops all the way, or whoever was hit would be pushed out of its reach.
      const aims = who && t < long - (third ? 0 : SLAM.lock) ? who : null;
      // The new one aims once, at where they are right then, and keeps to it.
      if (still ? who && t <= STACK.turns : aims) step.turn(still ? step.to(who!) : soonAt(imp, who!, LEAD + 1000 / TURNS).dir, still ? 30 : TURNS);
      // Nobody would be there: the moment before it stops turning lasts a little longer.
      const holds = !still && !!aims && t >= long - SLAM.lock - STEP_MS && (memory.held ?? 0) < SLAM.holds && soonAt(imp, aims, LEAD).far > slam.long + slam.wide * 0.6;
      if (holds) { memory.held = (memory.held ?? 0) + STEP_MS; imp.since += STEP_MS; }
      // It hops after someone who backs off, so walking away isn't enough.
      if (!slam.sweeps && aims && step.far(aims) > slam.long * 0.7) step.go(imp.state === 'wind' && !holds ? SLAM.creep : SLAM.hop, still ? imp.facing : step.to(aims)); else step.slow(16);
      imp.dir = imp.facing;
      if (t >= long) { memory.landed = memory.held = 0; step.set('pounce'); }
      return true;
    }
    case 'pounce':
      step.slow(12);
      if (!memory.landed && t >= slam.fall) { memory.landed = 1; for (const p of adventure.players.values()) memory[`under${p.id}`] = under(imp, p, slam) ? 1 : 0; }
      if (memory.landed === 1 && t >= slam.fall + SLAM.mercy) {
        memory.landed = 2;
        for (const p of adventure.players.values()) if (memory[`under${p.id}`] && under(imp, p, slam) && step.may(p) && step.sees(p)) step.hurt(p, slam.damage, SLAM.push);
      }
      if (t >= slam.down) {
        memory.slams = (memory.slams ?? 0) + 1;
        // Nobody left to slam: it goes after them instead of hitting the bare ground.
        if (memory.slams < most && who && soonAt(imp, who, slam.bounce + SLAM.fall).far - SLAM.hop * slam.bounce / 1000 > slam.long + slam.wide) { step.set('chase'); return true; }
        step.set(memory.slams >= most ? 'tired' : REMADE.on && memory.slams === 1 && heightOf(imp.form) > 1 && adventure.random() < STACK.late * STACK.second.late[tierOf(imp.rank ?? 0)] ? 'crouch' : 'bounce');
      }
      return true;
    case 'tired':
      step.slow(9);
      if (t >= slam.tired - (most > 2 ? longer('totter', LONGER.totter.rests) : 0)) step.set('chase');
      return true;
    // Thrown out, and by now the others are gone.
    case 'tumble': return dizzy(imp, step);
    default: return false;
  }
}

/** Whether someone is where it lands. */
function under(imp: Imp, p: { x: number; z: number }, { long, wide, sweeps }: { long: number; wide: number; sweeps: boolean }) {
  const dx = p.x - imp.x, dz = p.z - imp.z;
  if (sweeps) return Math.hypot(dx, dz) < long;
  const along = Math.max(0, Math.min(long, dx * Math.sin(imp.facing) + dz * Math.cos(imp.facing)));
  return Math.hypot(dx - Math.sin(imp.facing) * along, dz - Math.cos(imp.facing) * along) < wide;
}

/** It aims at where they will be when it lands, if they go on like this, with a step more because it hears of theirs late. */
const LEAD = SLAM.lock + SLAM.fall + SLAM.mercy / 2 + 50, TURNS = 16;

/** Enough harm knocks the top one out, and it takes its share of the health along. */
function shed(imp: Imp, step: KindStep) {
  const { memory } = imp, inside = mushroomsIn(imp.form), each = eachAt(imp.rank ?? 0), tougher = step.full / (each * inside.length);
  memory.hp ??= imp.hp;
  if (inside.length < 2 || memory.hp - imp.hp < TROUPE.knock * each / TOTTER_EACH * tougher || imp.hp < inside.length) return;
  const top = 1 << inside.at(-1)!, share = Math.min(each * tougher, Math.floor(imp.hp / inside.length));
  // Away from whoever did it, and a little to one side.
  const from = step.who ? step.to(step.who) + Math.PI : imp.facing, angle = from + (step.adventure.random() - 0.5) * 1.6;
  const loose = step.split(top);
  if (!loose) return;
  loose.hp = share; loose.vx = Math.sin(angle) * TROUPE.thrown; loose.vz = Math.cos(angle) * TROUPE.thrown; loose.facing = angle + Math.PI;
  imp.form &= ~top; imp.hp -= share; memory.hp = imp.hp;
}

function dizzy(imp: Imp, step: KindStep) {
  step.slow(step.t < TROUPE.flight ? 2.2 : 14);
  if (step.t >= TROUPE.tumble) { imp.memory.up = 1; step.set('chase'); }
  return true;
}

/** A loose one runs to the tower and climbs back on. */
function runBack(imp: Imp, tower: Imp, step: KindStep) {
  if (imp.state === 'tumble') return dizzy(imp, step);
  if (imp.state !== 'chase') { step.set('chase'); return true; }
  const busy = tower.state === 'pounce' || tower.state === 'bounce' || tower.state === 'tumble' || tower.state === 'hurt';
  step.turn(step.to(tower), 12);
  if (step.far(tower) > TROUPE.climb) step.go(TROUPE.run, step.to(tower));
  else if (busy) step.slow(12);
  else { tower.form |= imp.form; tower.hp += imp.hp; tower.memory.hp = tower.hp; step.leave(); }
  return true;
}
