// The Whirligill: a small chanterelle that spins like a top. It lives in the Mushroom Hollow. When it sees you it takes a
// run-up and whirs after you in slow, swaying curves, bounces off trees, stones and walls, and gets dizzy in the end.
// Hits hurt it but don't stop its spin, except one at the very last moment: then it flies off and stuns every enemy it meets for a moment.
// In worlds with gear it is faster, and nothing sends it far: a hit, a wall or someone it ran into only makes it hop back a
// little, and then it comes at you again. That is the older version. What hits do to the one people meet is NEW_WHIRL in lighter.ts.
import { PLAYER_RADIUS, STEP_MS } from '../../config';
import type { Player } from '../../world';
import type { Imp } from '../imps';
import { isScary, SIGNS } from './dread';
import type { Kind, KindStep } from './kind';
import { moreOf } from './more';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export const WHIRL = {
  /** It starts a run from this near, and hops back to at least `room` first. */
  from: 5.5, room: 2.2, every: 350,
  /** How fast it spins along and for how long at most. A walk is 4.4. */
  speed: 6, spin: 4200,
  /** It always turns towards you by this many radians in a second, so a step to the side gets you out of its way. */
  turn: 1.95,
  /** It sways to both sides of its way in an even beat: by `least` to `most` radians, different each time, and once around in `beat`. */
  sway: { least: 0.25, most: 0.55, beat: 1300 },
  /** After this many bounces it is dizzy. A bounce brings it at most `aim` radians nearer to you. */
  bounces: 5, aim: 0.6,
  /** How near its middle has to come, where you saw it `late` ago, and how long until it can hurt again. */
  touch: 1, late: 130, again: 900,
  /** It is light: a hit throws it back this fast, and it comes at you again at once. While it is dizzy it takes `sore` hits before that. */
  light: 13, sore: 3,
  /** A hit while it spins knocks it away only when it is this near to touching someone, and not within `calm` after another hit, so hitting wildly never does it. */
  parry: 0.5, calm: 700,
  /** Knocked away while it spins. */
  fly: { speed: 11, time: 750, near: 0.45, /** It harms no enemy that it meets. It and they are stunned for this long. */ stuns: 500 },
} as const;
/** How it gets going, each time it begins to spin: nearly on the spot at first, and then faster and faster. Tobias found that it dashed at people right from the start. Most are parts of its full swing, and `curve` bends how that becomes speed, so that it gains little at first and more later.
 * from: how fast it begins. over: how long it takes from there to full speed, in milliseconds. hurts: below this it goes round too slowly to hurt anybody. longer: how much longer each run lasts, to make up for the slow beginning.
 * thrown: what a hit, or running into somebody, leaves of its speed at most. wall: the same for a bounce. */
export const WHIRL_RISE = { from: 0.15, over: 1200, curve: 1.5, hurts: 0.35, longer: 700, thrown: 0.55, wall: 0.7 };
/** What is different in worlds with gear. */
export const WHIRL_WITH_GEAR = {
  speed: 7.2, spin: 3600, walk: 4, turn: 3, sway: { least: 0.1, most: 0.3 },
  /** After a bounce it turns at most this far toward you, in radians. */
  aim: 1.6,
  /** A hit while it spins makes it hop back, but not one that comes within `calm` after another. */
  calm: 400,
  /** How fast it hops back at first and for how long, slower and slower. Then it goes on from what WHIRL_RISE leaves it. */
  hit: { speed: 9, time: 400 }, wall: { speed: 3, time: 200 }, met: { speed: 6, time: 700 },
  /** Thrown back while it doesn't spin. */
  light: 7,
} as const;

export const WHIRLIGILL: Kind = {
  one: 'Whirligill', many: 'Whirligills', some: 'A Whirligill',
  hp: 18, radius: 0.3, target: 0.55, speed: 3, stroll: 1.2, sight: 6.5, lose: 11.5, roam: 12.5, sprout: 600,
  // It spins in `rush`, and flies in `slash`. It doesn't jump, so `leap` and `bite` are 0.
  range: WHIRL.from, wind: 540, lock: 150, pounce: 0, leap: 0, tired: 1250, bite: 0, damage: 15,
  hurt: 380, dead: 600, temper: Infinity, madPush: 0, killPush: 9, together: 2, tufts: false,
  forest: null, 
  // Mostly in pairs, so that there is something to knock them into.
  hollow: { share: 3, group: [1, 4, 1], nearest: 0 },
  struck: (imp, angle, was, _blow, gear) => {
    const { memory } = imp;
    if (gear && was === 'rush') {
      const wild = memory.clock! < (memory.struck ?? 0) + WHIRL_WITH_GEAR.calm;
      memory.struck = memory.clock!;
      if (!wild) hopBack(imp, angle, WHIRL_WITH_GEAR.hit);
      return true;
    }
    if (was === 'rush') {
      const wild = memory.clock! < (memory.struck ?? 0) + WHIRL.calm;
      memory.struck = memory.clock!;
      if (wild || memory.gap! > WHIRL.touch + WHIRL.parry) return true;
    }
    if (was === 'rush' || was === 'slash') { imp.dir = angle; memory.met = 0; memory.sore = 0; memory.crashed = 0; return 'slash'; }
    memory.sore = (memory.sore ?? 0) + 1;
    if (was === 'tired' && memory.sore < WHIRL.sore) return true;
    // Once it winds up nothing stops it, so step aside or wait and hit it as it comes. More hits don't keep it from
    // winding up either, however many people hit it.
    if (was === 'wind' || (was === 'hurt' && memory.angry)) return true;
    memory.sore = 0; memory.angry = 1;
    const light = gear ? WHIRL_WITH_GEAR.light : WHIRL.light;
    imp.vx = Math.sin(angle) * light; imp.vz = Math.cos(angle) * light;
    return 'hurt';
  },
  think: (imp, step) => today(imp, step),
};

const TAU = Math.PI * 2, wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI, clamp = (v: number, most: number) => Math.max(-most, Math.min(most, v));

/** It goes on spinning, but this way for a moment. */
export function hopBack({ memory }: Imp, way: number, { speed, time }: { speed: number; time: number }, wall = false) {
  memory.back = memory.clock! + time; memory.backFor = time; memory.backWay = way; memory.backSpeed = speed;
  // Off a wall it goes on around it, and otherwise straight at whoever it is after.
  memory.wall = wall ? 1 : 0;
}

/** How near it hits people. `form` says how many it has hit in this run, for an Elite (dread.ts). */
export const touchOf = (form: number) => WHIRL.touch * (1 + SIGNS.whirl.wider * form);
/** An Elite that hit somebody is faster and wider from there, and goes for the next one. */
function goOn(imp: Imp, { adventure, may, sees, far }: KindStep, from: Player, way: number) {
  imp.form = Math.min(SIGNS.whirl.most, imp.form + 1); imp.memory.hit = adventure.now + SIGNS.whirl.hop;
  hopBack(imp, way, { ...WHIRL_WITH_GEAR.met, time: SIGNS.whirl.hop });
  const next = [...adventure.players.values()].filter(p => p !== from && may(p) && sees(p) && far(p) < 9).sort((a, b) => far(a) - far(b))[0];
  if (next) imp.target = next.id;
}

/** Turns it off whatever stands in its way. Returns whether it bounced. */
function bounce(imp: Imp, { adventure: { land } }: KindStep, speed: number): boolean {
  const ahead = speed * STEP_MS / 1000 + 0.05, free = (a: number, far: number) => land.isFree(imp.x + Math.sin(a) * far, imp.z + Math.cos(a) * far, PLAYER_RADIUS);
  if (free(imp.dir, ahead)) return false;
  // Away from every side that is blocked.
  let x = 0, z = 0;
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; if (!free(a, ahead)) { x -= Math.sin(a); z -= Math.cos(a); } }
  const long = Math.hypot(x, z), dx = Math.sin(imp.dir), dz = Math.cos(imp.dir);
  if (long < 1e-6) { imp.dir = wrap(imp.dir + Math.PI); return true; }
  const into = Math.min(0, (dx * x + dz * z) / long);
  imp.dir = into ? Math.atan2(dx - 2 * into * x / long, dz - 2 * into * z / long) : Math.atan2(x, z);
  return true;
}

/** What its new version changes: what it does to people, and how long it and every enemy that it is batted into are stunned. */
export interface Top { damage: number; stuns: number; /** Batted away, it is dizzy only if it hit a tree or a wall. Otherwise it winds up again at once. 0: it is always dizzy. */ rallies?: number; /** How many tiles it flies when batted, and for how long. Without it, as WHIRL.fly says. */ flies?: number; flight?: number }
/** While it flies it gets slower, down to this share of its speed. */
const ENDS = 0.35;
export const spinner = (own: Top) => function think(imp: Imp, step: KindStep): boolean {
  const { adventure, t, who } = step, { now, gear } = adventure, { memory } = imp, walk = gear ? WHIRL_WITH_GEAR.walk : WHIRLIGILL.speed;
  /** So fast at once, the way it is going. */
  const fly = (speed: number) => { imp.vx = Math.sin(imp.dir) * speed * step.quick; imp.vz = Math.cos(imp.dir) * speed * step.quick; imp.facing = imp.dir; };
  /** It loses speed, down to this part of it. */
  const slows = (to: number) => { memory.pace = Math.min(memory.pace ?? to, to); };
  const { thrown } = imp, flung = !!thrown && now < thrown.at + thrown.ms;
  // Flying, it goes straight on through whoever it meets, and stuns them. That stuns itself too, as it lands.
  if (thrown?.flies && flung) for (const other of step.others) if (other.state !== 'dead' && other.state !== 'sprout' && !thrown.met.has(other.id) && step.far(other) < WHIRL.fly.near + step.wide(other)) { thrown.met.add(other.id); step.daze(other, own.stuns); }
  if (thrown?.flies && !flung && thrown.met.size) { imp.thrown = undefined; memory.ready = now + own.stuns + WHIRL.every; step.daze(imp, own.stuns); return true; }
  switch (imp.state) {
    case 'chase': {
      if (!who) return false;
      const gap = step.far(who), busy = [...step.others].filter(o => o.kind === imp.kind && o.target === who.id && (o.state === 'wind' || o.state === 'rush')).length;
      step.turn(step.to(who), 9);
      if (memory.angry && step.sees(who)) { memory.angry = 0; imp.dir = step.to(who); step.set('wind'); return true; }
      if (gap < WHIRL.from && step.sees(who) && busy < WHIRLIGILL.together && now >= (memory.ready ?? 0) && (gap > WHIRL.room || t > 900)) { imp.dir = step.to(who); step.set('wind'); return true; }
      // Hops to where it has room for a run, and around you while it waits.
      if (gap < WHIRL.room + 0.6) step.go(walk, step.to(who) + Math.PI);
      else if (gap < WHIRL.from - 0.5 && step.sees(who)) step.go(walk * 0.6, step.to(who) + (imp.id % 2 ? 1.5 : -1.5));
      else step.go(walk, step.to(who));
      return true;
    }
    case 'wind':
      step.slow(12);
      // Shoved at the last moment, it needs a little longer before it comes, once.
      if (memory.shoved) { memory.shoved = 0; if (!memory.waited && t > WHIRLIGILL.wind - 300) { memory.waited = 1; imp.since += 300; } }
      if (who && t < WHIRLIGILL.wind - WHIRLIGILL.lock) imp.dir += clamp(wrap(step.to(who) - imp.dir), 0.35);
      imp.facing = imp.dir;
      if (t >= WHIRLIGILL.wind) { if (!memory.again) imp.form = 0; memory.waited = 0; memory.runs = memory.again ? memory.runs! + 1 : 0; memory.again = 0; memory.bounces = 0; memory.hit = 0; memory.sore = 0; memory.way = imp.dir; memory.even = 0; memory.gap = Infinity; memory.clock = now; memory.back = 0; memory.struck = 0; memory.pace = WHIRL_RISE.from; const { least, most } = (gear ? WHIRL_WITH_GEAR : WHIRL).sway; memory.sway = (adventure.random() < 0.5 ? -1 : 1) * (least + adventure.random() * (most - least)); step.set('rush'); }
      return true;
    case 'rush': {
      /** Goes on this way, and begins to sway anew from there. */
      if (flung) { imp.facing = imp.dir = Math.atan2(thrown.to.x - thrown.from.x, thrown.to.z - thrown.from.z); slows(WHIRL_RISE.thrown); memory.clock = now; memory.back = now; memory.wall = 0; if (who) memory.way = step.to(who); memory.even = t; return true; }
      const off = (way: number) => { imp.dir = memory.way = way; memory.even = t; };
      const { speed: usual, spin, turn, aim } = gear ? WHIRL_WITH_GEAR : WHIRL, speed = usual * (1 + SIGNS.whirl.faster * imp.form), hops = now < (memory.back ?? 0);
      if (!hops) memory.pace = Math.min(1, (memory.pace ?? WHIRL_RISE.from) + STEP_MS / WHIRL_RISE.over * (1 - WHIRL_RISE.from));
      if (hops) {
        imp.dir = memory.backWay!;
        if (bounce(imp, step, memory.backSpeed!)) memory.backWay = imp.dir;
      } else if (bounce(imp, step, speed * memory.pace! ** WHIRL_RISE.curve)) {
        memory.bounces!++; slows(WHIRL_RISE.wall);
        if (gear) hopBack(imp, imp.dir, WHIRL_WITH_GEAR.wall, true);
        off(imp.dir + (who ? clamp(wrap(step.to(who) - imp.dir), aim) : 0));
      } else {
        if (who) memory.way! += clamp(wrap(step.to(who) - memory.way!), turn * STEP_MS / 1000);
        imp.dir = memory.way! + memory.sway! * Math.sin((t - memory.even!) / WHIRL.sway.beat * TAU);
      }
      const seen = trail(imp, now - WHIRL.late);
      memory.clock = now; memory.gap = Math.min(...[...adventure.players.values()].filter(p => step.may(p)).map(p => Math.hypot(p.x - seen.x, p.z - seen.z)));
      // While it hops back it hurts nobody, although people still see it come for a moment.
      if (!hops && memory.pace! >= WHIRL_RISE.hurts && now >= memory.hit!) for (const p of adventure.players.values()) if (Math.hypot(p.x - seen.x, p.z - seen.z) < touchOf(imp.form) * step.reach && !step.strikes(p) && step.may(p) && step.sees(p) && step.hurt(p, own.damage)) { memory.hit = now + WHIRL.again; if (isScary(imp)) { goOn(imp, step, p, away(p, seen)); break; } slows(WHIRL_RISE.thrown); if (gear) hopBack(imp, away(p, seen), WHIRL_WITH_GEAR.met); else off(away(p, seen)); }
      // An Elite that has hit as often as it can is out of breath, however many people are still around it.
      const spent = isScary(imp) && imp.form >= SIGNS.whirl.most;
      if (memory.bounces! > WHIRL.bounces || t > spin + WHIRL_RISE.longer + SIGNS.whirl.longer * imp.form || spent) {
        // A higher one takes another run-up at once.
        if (who && !spent && memory.runs! < moreOf('whirl', imp.rank)) { memory.again = 1; imp.dir = step.to(who); step.set('wind'); return true; }
        memory.ready = now + WHIRLIGILL.tired + WHIRL.every; step.set('tired'); return true; }
      const left = ((memory.back ?? 0) - now) / (memory.backFor || 1);
      if (left > 0) { imp.dir = memory.backWay!; fly(memory.backSpeed! * left); if (who && !memory.wall) memory.way = step.to(who); memory.even = t; return true; }
      fly(speed * memory.pace! ** WHIRL_RISE.curve);
      return true;
    }
    case 'slash': {
      if (thrown) {
        if (flung) return true;
        imp.thrown = undefined;
        if (own.rallies && !thrown.short && who && step.sees(who)) { imp.dir = step.to(who); step.set('wind'); return true; }
        memory.ready = now + WHIRLIGILL.tired + WHIRL.every; step.set('tired');
        return true;
      }
      const { near } = WHIRL.fly, time = own.flight ?? WHIRL.fly.time, left = 1 - t / time, speed = own.flies ? (memory.flies ?? own.flies) * 2000 / (time * (1 + ENDS)) : WHIRL.fly.speed;
      if (bounce(imp, step, speed)) memory.crashed = 1;
      fly(speed * (ENDS + (1 - ENDS) * left));
      for (const other of step.others) if (other.state !== 'dead' && other.state !== 'sprout' && other.id !== memory.met && step.far(other) < near + step.wide(other)) {
        const angle = Math.atan2(other.x - imp.x, other.z - imp.z);
        memory.met = other.id;
        step.daze(other, own.stuns);
        // It glances off, as one ball off another.
        imp.dir = angle + (wrap(imp.dir - angle) >= 0 ? 1.4 : -1.4);
        break;
      }
      if (left <= 0) {
        if (memory.met && !memory.crashed) { memory.ready = now + own.stuns + WHIRL.every; step.daze(imp, own.stuns); return true; }
        if (own.rallies && !memory.crashed && who && step.sees(who)) { imp.dir = step.to(who); step.set('wind'); return true; }
        memory.ready = now + WHIRLIGILL.tired + WHIRL.every; step.set('tired');
      }
      return true;
    }
    default: return false;
  }
};
const today = spinner({ damage: WHIRLIGILL.damage, stuns: WHIRL.fly.stuns });
const away = (from: Player, at: { x: number; z: number }) => Math.atan2(at.x - from.x, at.z - from.z);
/** Where it was at that moment, which is about where people see it now. */
function trail(imp: Imp, when: number): { x: number; z: number } {
  for (let i = imp.trail.length - 1; i >= 0; i--) if (imp.trail[i]!.at <= when) return imp.trail[i]!;
  return imp;
}
