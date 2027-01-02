// Sliders for how each weapon is swung, worked out from the numbers of its combo, so that a new combo in combat.ts has them by itself. Only on test links (client/tune.ts).
import { BLADE_WAYS } from '../../../rules/features/blade-way';
import { COMBO, WEAPONS, type Weapon, type WeaponName } from '../../../rules/features/combat';
import { PULL_SHAPES, type PullShape } from '../../../rules/features/swing-pull';
import { SPIN } from '../../../rules/features/twirl';
import { knobsFor, tuned, type Words } from '../../tune';
import type { Blade } from '../../game';
import { WHIPPED } from '../moves/whip';
import type { Cut, Stance } from './combat';

/** How wide the trail is, how long it stays behind the blade and takes to go, in milliseconds, and how strong it is. */
export interface TrailLook { wide: number; tail: number; fade: number; strong: number }
type Changing<T> = { -readonly [K in keyof T]: T[K] };
const RAD = Math.PI / 180, degrees = (much: number) => Math.round(Math.abs(much) / RAD);

/** The combo of these runs on one clock of its own, so only what doesn't touch the time or the poses can be moved here. */
const OWN_CLOCK: ReadonlySet<WeaponName> = new Set(['storm_staff']);

/** For all weapons that swing at once: how much of their time to draw back and to rest between two hits they take. 1 is the game's own. */
export const RHYTHM = { wind: 1, wait: 1 };
const again: (() => void)[] = [];
/** After RHYTHM changed. */
export const retime = () => { for (const apply of again) apply(); };

/** base: the combo as it stands in the code. stops: how long each hit holds the picture, which is changed in place. trail: the same. put: takes the combo with everything that was moved. */
export function tuneSwings(weapon: Exclude<WeaponName, 'fists'>, base: readonly Cut[], stops: number[], trail: TrailLook, put: (cuts: readonly Cut[]) => void) {
  const own: Weapon = WEAPONS[weapon], more = [...(own.special ? [own.special] : []), ...(own.then ?? [])], combo = [...own.moves, ...more], steps = base.map((_, i) => combo[i] ?? { ...own.moves[0]! }), rules = steps.map(step => ({ ...step }));
  const clocked = OWN_CLOCK.has(weapon), all = tuned(weapon, 'Every hit', { speed: 1, body: 1 }, clocked ? {} : { speed: ['Speed', 0.3, 2.5], body: ['How much the body moves', 0, 2.5] }, () => apply());
  if (base.some(cut => !cut.thrust)) {
    const look: Record<keyof TrailLook, number> = tuned(weapon, 'Trail of the blade', { ...trail }, { wide: ['Width', 0, 3], tail: ['Length', 20, 500], fade: ['How long it takes to fade', 30, 800], strong: ['Strength', 0, 1] }, () => { Object.assign(trail, look); });
  }
  const shapes: readonly (PullShape | undefined)[] = PULL_SHAPES[weapon] ?? [];
  const hits = base.map((cut, i) => {
    const rule = rules[i]!, nth = i - own.moves.length, posed = !cut.acts && !clocked && !cut.hurls, aimed = !clocked && !cut.hurls && !cut.arc && !cut.path && !cut.thrust, name = nth < 0 ? `Hit ${i + 1}` : more.length > 1 ? `Ability ${nth + 1}` : 'Ability', [back, land] = cut.body;
    const values = {
      wind: cut.from, cut: cut.for, after: Math.max(0, rule.time - cut.from - cut.for), stop: stops[i] ?? 0, holds: cut.holds, strong: cut.oomph ?? 1, push: rule.push, pull: rule.pull, begins: shapes[i]?.before ?? 0, fades: shapes[i]?.after ?? 0, aside: shapes[i]?.aside ?? 0,
      away: degrees(back[0]), into: degrees(land[0]), lean: Math.round(land[1] / RAD), low: land[2], step: Math.abs(land[3]), high: cut.leaps?.high ?? 0,
      behind: degrees(cut.blade[0].yaw), past: degrees(cut.blade[1].yaw), up: Math.round(cut.blade[0].elev / RAD), end: Math.round(cut.blade[1].elev / RAD), reach: 1,
    };
    const words: { [K in keyof typeof values]?: Words } = {
      ...(!clocked && { wind: ['Drawing back, ms', 10, Math.max(500, cut.from * 2)], cut: ['The swing itself, ms', 20, 500], ...((nth < 0 || nth === more.length - 1) && { after: ['Until the next hit, ms', 0, 1000] as Words }), ...(!cut.hurls && { reach: ['Arm stretched out', 0.5, 2] as Words }) }), stop: ['Slowdown on this hit, ms', 0, 300], ...(!cut.hurls && { holds: ['Holds the end, ms', 0, 500] as Words }), strong: ['Weight: trail, shake and dust', 0, 4],
      push: ['Pushes enemies away', 0, 12], ...((nth < 0 || rule.pull > 0) && { pull: ['Pulls you along, tiles', 0, 2] }),
      ...(shapes[i] && { begins: ['Pull begins before the hit, ms', 10, 500], fades: ['Pull runs out after the hit, ms', 10, 600], aside: ['Pull to the side of the swing', -1, 1] }),
      ...(posed && { away: ['Body turns back, °', 0, 180], into: ['Body turns into it, °', 0, 180], lean: ['Leans forward, °', -45, 60], low: ['Crouches', -3, 9], step: ['Step', 0, 3] }),
      ...(aimed && { behind: ['Blade starts behind, °', 0, 260], past: ['Blade goes past, °', 0, 260], up: ['Blade’s height at first, °', -60, 90], end: ['Blade’s height at the hit, °', -60, 90] }),
      ...(cut.leaps && !clocked && { high: ['Jump', 0, 15] }),
    };
    return { was: { ...values }, is: tuned(weapon, name, values, words, () => apply()) };
  });
  // A combo in pairs: from one slash to the other, and from there to the next pair.
  const first = own.moves.findIndex(move => move.leads), rests = own.moves.findIndex((move, i) => !move.leads && own.moves[i + 1]?.leads), pairs = first < 0 ? null : { within: rules[first]!.time, between: rules[rests]!.time };
  const beat = pairs && tuned(weapon, 'Rhythm of the pairs', { ...pairs }, { within: ['From the first slash to the second, ms', 170, 450], between: [rests < first ? 'From the bash to the slashes, ms' : 'Pause between the pairs, ms', 200, 1200] }, () => apply());
  const longer = (i: number) => (!pairs || !beat ? 0 : own.moves[i]?.leads ? beat.within - pairs.within : own.moves[i + 1]?.leads ? beat.between - pairs.between : 0);
  // The same number for every weapon. It only says whether a tap goes on with the combo, and never makes a blow come sooner.
  if (own.moves.length > 1) knobsFor(weapon, 'Tapping', COMBO, { part: ['Time to go on with the combo, as a part of the time between two hits', 0, 2] });
  const pause = own.pause, paced = WHIPPED.has(weapon) && !clocked;
  const apply = () => { const next = base.map((cut, i) => {
    const { was, is: set } = hits[i]!, paces = paced && i < own.moves.length ? RHYTHM : { wind: 1, wait: 1 }, is = { ...set, wind: set.wind * paces.wind, after: set.after * paces.wait + longer(i) }, rule = rules[i]!, by = <K extends keyof typeof was>(key: K) => is[key] - was[key], end = cut.from + cut.for;
    // Moments before the swing move with its beginning, and later ones with its end.
    const when = (ms: number) => (ms <= cut.from ? ms * is.wind / cut.from : ms <= end ? is.wind + (ms - cut.from) * is.cut / cut.for : ms + by('wind') + by('cut') + (ms >= rule.time ? by('after') : 0)) / all.speed;
    const span = (ms: readonly [number, number]) => [when(ms[0]), when(ms[1])] as const;
    const turn = (key: 'away' | 'into' | 'behind' | 'past', of: number) => Math.sign(of || 1) * by(key) * RAD;
    const moved = (stance: Stance, twist: number, lean = 0, drop = 0, stride = 0) => stance.map((v, k) => (k === 0 ? (v! + twist) * all.body : k === 1 ? (v! + lean) * all.body : k === 2 ? (v! + drop) * all.body : k === 3 ? (v! + stride) * all.body : k === 8 ? v! * all.body : v)) as unknown as Stance;
    const [back, land, last] = cut.body, into = turn('into', land[0]), step = Math.sign(land[3] || 1) * by('step');
    const held = (blade: Blade, yaw = 0, elev = 0): Blade => ({ ...blade, yaw: blade.yaw + yaw, elev: blade.elev + elev, far: blade.far * is.reach });
    const past = turn('past', cut.blade[1].yaw), rises = by('end') * RAD, { arc, path } = cut;
    // The rules run in this page too, so the blow lands when it looks like it.
    const rulesOwn = steps[i] as Changing<Weapon['moves'][number]>;
    Object.assign(rulesOwn, { time: Math.round((rule.time + by('wind') + by('cut') + by('after')) / all.speed), contact: Math.round(when(rule.contact)), push: is.push, pull: is.pull });
    if (shapes[i]) Object.assign(shapes[i], { before: Math.max(1, when(rule.contact) - when(rule.contact - is.begins)), after: is.fades / all.speed, aside: is.aside });
    const blade = BLADE_WAYS[weapon]?.[i]; if (blade) blade.stretch = is.cut / cut.for / all.speed;
    stops[i] = is.stop;
    const moves: Cut = {
      ...cut, from: is.wind / all.speed, for: is.cut / all.speed, rest: Math.max((is.wind + is.cut) / all.speed + 30, (cut.rest + by('wind') + by('cut') + by('after')) / all.speed), holds: is.holds, oomph: is.strong,
      body: [moved(back, turn('away', back[0])), moved(land, into, by('lean') * RAD, by('low'), step), moved(last, into, by('lean') * RAD, by('low'), step)],
      blade: [held(cut.blade[0], turn('behind', cut.blade[0].yaw), by('up') * RAD), held(cut.blade[1], past, rises), held(cut.blade[2], past, rises)],
      ...(arc && { arc: t => held(arc(t)) }), ...(path && { path: t => held(path(t)) }),
      ...(cut.stays && { stays: cut.stays / all.speed }), ...(cut.lifts && { lifts: cut.lifts * is.wind / cut.from / all.speed }),
      ...(cut.acts && { acts: cut.acts.map(([ms, stance]) => [when(ms), moved(stance, 0)] as const) }), ...(cut.strains && { strains: span(cut.strains) }),
      ...(cut.tracks && { tracks: Object.fromEntries(Object.entries(cut.tracks).map(([part, spots]) => [part, spots.map(([ms, at]) => [when(ms), at] as const)])) }),
      ...(cut.leaps && { leaps: { high: is.high, from: when(cut.leaps.from), to: when(cut.leaps.to) } }),
    };
    return moves;
  });
    if (pause) (own as Changing<Weapon>).pause = Math.round(pairs && beat ? pause + beat.between - pairs.between : pause * own.moves[0]!.time / rules[0]!.time);
    put(next);
  };
  if (paced) again.push(apply);
}

/** The Silver Greatsword's spin. Its numbers belong to the rules, which run in this page too. */
export function tuneSpin() {
  const special = WEAPONS.frostfang.special as Changing<Weapon['moves'][number]>, { damage, reach = 0, push, contact, time } = special;
  const own = tuned('frostfang', 'Spin', { turns: SPIN.turns, long: time - contact, wind: contact, runs: SPIN.runs, damage, reach, walks: SPIN.walks, push, flings: SPIN.flings, wait: SPIN.wait }, {
    turns: ['Turns at normal speed', 1, 12], long: ['How long it spins, ms', 500, 5000], wind: ['Until the body begins to turn, ms', 20, 700], runs: ['Goes on after the last cut, radians', 4.6, 6.6], damage: ['Damage of each turn', 1, 50], reach: ['Reach, tiles', 1, 5],
    walks: ['Walking speed', 0, 1.2], push: ['Each turn pushes', 0, 8], flings: ['The last turn pushes', 0, 12], wait: ['Cooldown, ms', 0, 15_000],
  }, () => {
    Object.assign(SPIN, { turns: own.turns, runs: own.runs, walks: own.walks, flings: own.flings, wait: own.wait });
    Object.assign(special, { contact: own.wind, time: own.wind + own.long, damage: own.damage, reach: own.reach, push: own.push });
  });
}
