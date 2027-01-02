// What healing looks like.
import * as THREE from 'three';
import { WEAPONS } from '../../../rules/features/combat';
import { STAFF, type HealingNews } from '../../../rules/features/healing';
import { elementsOf } from '../../elements';
import { fightOf, msOf } from '../../fight';
import type { Game } from '../../game';
import { hands } from '../../hands';
import { BIG_BOSS, legible, YOU } from '../../legible';
import { mixOf } from '../../makings/mix';
import { LOOK } from '../../pack/look';
import { tuned } from '../../tune';
import { BLOOM_BEAM, onAgain, PULSE } from '../bloom-beam';
import { EM, lettersFor, lettersReady } from '../../ui/features/damage-letters';
import { LittleFlowers } from '../little-flowers';
import { blossoms } from '../people';
import { StaffLight } from '../staff-light';
import { forgetLight, GUARD_TONES, lightUp } from '../body-light';
import { FACING } from './combat';
import type { FeatureView, Scene } from './scene';
import { clamp, smooth, whole } from '../../../rules/numbers';
import { actor, fewer, isQuiet, others, shareOf } from '../../others';

/** How long a word stays over somebody's head, in milliseconds. */
const COUNTS = 1100;
/** A word over somebody's head. */
interface Count { who: number; at: number; x: number; z: number; sprite: THREE.Sprite; /** From somebody else for somebody else. */ quiet: boolean; /** How big it is beside the others. */ size: number }
/** Health that somebody gets, in the letters of the numbers over enemies (ui/features/damage-letters.ts), in green and with a plus. It comes out of their chest in the moment they are healed, white at first, and rises beside their head: harm is thrown to the side, help goes up. Each heal has a number of its own.
 * Sizes in tiles, times in milliseconds. little: up to so much is a small one, as each beat of a Simmering Pot, which is smaller and gone sooner. from, to: how high it begins and where it slows down, over the health bar of a friend. side: so far beside the head, the next one on the other side. joins: what friends give somebody within so long adds up in one number, because five healers in one fight buried whoever they healed in numbers. Your own heals always have theirs. */
const GIVEN = { little: 2, big: 0.62, small: 0.52, stays: 800, short: 600, fades: 240, white: 50, waits: 25, takes: 230, pops: 1.3, from: 0.7, to: 2.4, rises: 0.3, side: 0.5, over: 0.42, quiet: 0.55, same: 60, close: 260, joins: 450 } as const;
interface Given { who: number; by: number; from: string; much: number; at: number; x: number; z: number; side: number; up: number; sprite: THREE.Sprite; white: boolean; quiet: boolean }
/** A friend's shield protects someone: in the same moment a small shield of light shows over their head and a line of light runs down over their body, which leaves a calm rim for as long as it lasts (body-light.ts). The shield soon drifts up and is gone. In milliseconds: it pops, it stays, it is gone, how long its light takes to run down over them, and to go at the end. big: in tiles. */
const SIGN = { pops: 70, stays: 250, gone: 480, runs: 340, fades: 500, big: 0.74 };
/** That small shield, made of light: one sees through it, its rim is bright, and a slanted gleam lies in it. No ink, because it isn't a solid thing. */
const shieldSign = () => {
  const c = document.createElement('canvas'), pen = c.getContext('2d')!; c.width = c.height = 160; pen.lineJoin = 'round';
  const shape = (k: number) => { const p = new Path2D(), at = (x: number, y: number): [number, number] => [80 + x * k, 78 + y * k]; p.moveTo(...at(0, -60)); p.bezierCurveTo(...at(16, -50), ...at(34, -46), ...at(50, -46)); p.bezierCurveTo(...at(54, 0), ...at(38, 40), ...at(0, 64)); p.bezierCurveTo(...at(-38, 40), ...at(-54, 0), ...at(-50, -46)); p.bezierCurveTo(...at(-34, -46), ...at(-16, -50), ...at(0, -60)); p.closePath(); return p; };
  pen.globalAlpha = 0.45; pen.lineWidth = 15; pen.strokeStyle = GUARD_TONES[1]; pen.stroke(shape(1));
  pen.save(); pen.clip(shape(1)); pen.globalCompositeOperation = 'copy'; pen.globalAlpha = 0.52; pen.fillStyle = GUARD_TONES[1]; pen.fillRect(0, 0, 160, 160);
  pen.globalCompositeOperation = 'source-over'; pen.globalAlpha = 0.5; pen.fillStyle = GUARD_TONES[2]; for (const [from, wide] of [[52, 26], [88, 9]] as const) { pen.beginPath(); pen.moveTo(from + 30, 0); pen.lineTo(from + 30 + wide, 0); pen.lineTo(from - 30 + wide, 160); pen.lineTo(from - 30, 160); pen.fill(); } pen.restore();
  pen.globalAlpha = 1; pen.lineWidth = 6.5; pen.strokeStyle = GUARD_TONES[2]; pen.stroke(shape(0.98));
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; return new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false });
};
/** What your own staff says each time it tries and finds nobody. A new word takes the place of the last one. higher: above the puffs of the staff. small: on a small screen, where the other would be too small to read. */
const NOBODY = { text: 'No target', color: '#d9dbe6', size: 0.44, small: 0.6, higher: 1 };
/** So long after the swing begins the staff is in front of them, and the beam shoots out of it, in milliseconds. */
const COMES = 150;
/** In milliseconds: the beam gets there, lets go, and a wave of health runs along it before it heals. */
const REACHES = 110, LETS_GO = 90, WAVE = 260;
/** It waits so long for the next cast, which can come late over a slow connection, before it lets go by itself. */
const WAITS = 600;
/** With an element other than life, each pulse also shoots a ray of it along the beam. last: how much thicker the third one is. */
const WALKS = tuned('bloom_staff', 'Walking', { beams: WEAPONS.bloom_staff.beams }, { beams: ['Walking speed while the beam is on somebody', 0, 1] }, () => { Object.assign(WEAPONS.bloom_staff, { beams: WALKS.beams }); });
const RAY = tuned('bloom_staff', 'Ray of an element', { thick: 0.45, last: 1.7, lasts: 440 }, { thick: ['Thickness', 0.2, 4], last: ['Third pulse: how much thicker', 1, 4], lasts: ['How long you see it, ms', 80, 900] });
/** The garden around someone with 8 Life tags, and the flowers that burst with 4. In milliseconds and tiles. */
const GARDEN = tuned('life_patch', 'Life garden', { wisps: 10, big: 1.7, lasts: 1150, curl: 1, flowers: 4, bloom: 0.5, stands: 1700, around: 1.3 }, {
  wisps: ['Wisps with each heal', 0, 24], big: ['Size of the wisps', 0.2, 3], lasts: ['How long they fly, ms', 300, 3000], curl: ['How much they curl', 0, 3], flowers: ['Flowers with each heal', 0, 12], bloom: ['Height of the flowers', 0.1, 1.5], stands: ['How long the flowers stand, ms', 700, 5000], around: ['Wisps that stay around you', 0, 2],
});
const BURST = tuned('life_patch', 'Flowers that burst', { wisps: 16, big: 1.7, lasts: 800, flowers: 7, bloom: 0.6, stands: 1400 }, {
  wisps: ['Wisps', 0, 40], big: ['Size of the wisps', 0.2, 3], lasts: ['How long they fly, ms', 200, 2500], flowers: ['Flowers', 0, 16], bloom: ['Height of the flowers', 0.1, 1.5], stands: ['How long the flowers stand, ms', 700, 5000],
});
/** So long after the last heal, in milliseconds, the wisps of a garden stay around someone. A bit more than the time between two. */
const STAYS = 1500;
interface Beam { to: number | null; foe: number | null; at: number; /** Since when it is on this one. It stays while somebody goes on. */ since: number; ms: number; ended: number; /** Whether its fireflies are on their way. */ drawn: boolean; /** Where it last went. */ last: { x: number; z: number } | null; }
/** A beam that jumps on (features/jumps.ts): a smaller, fainter one from whoever the first is on to the next. thick and wisps: of a whole beam. lasts: how long it stays after a hit of it, in milliseconds. */
const BENT = { thick: 0.5, wisps: 0.45, lasts: 1000 };
interface Bent { to: number | null; foe: number | null; since: number; until: number; drawn: boolean; last: { x: number; z: number } | null }
/** So long after your beam went over to somebody else, what the server says doesn't turn it back, in milliseconds. */
const LAGS = 600;

function live(game: Game): Scene {
  const group = new THREE.Group(), flowers = new LittleFlowers(), fight = fightOf(game), elements = elementsOf(game), beams = new Map<number, Beam>(), pulsed = new Map<number, number>(), glows = new Map<number, { at: number; ends: number }>(), tended = new Map<number, { at: number; ends: number; /** When it last healed. */ beat: number }>();
  group.add(flowers.group);
  /** Whether someone's beam is yours and went over just now, which the server hears of later. */
  const ahead = (who: number, now: number) => who === game.you && now - fight.turned < LAGS;
  /** Whether someone's beam heals, which looks the same with Life and without. Without, it never goes to whoever holds it. */
  const heals = (who: number, b: Beam | undefined) => elements.edges.get(who) === 'life' || (!!b && b.to !== null && b.to !== who);
  const yours = () => { const b = beams.get(game.you); fight.beam = b && !b.ended ? b : null; };
  const target = (b: Beam) => (b.to !== null ? game.people.get(b.to)?.shown : b.foe !== null && b.foe <= 0 ? fight.boss : fight.imps.get(b.foe!));
  /** Where the light of someone's staff comes from. Whoever is off the screen isn't drawn and has no tip, so it comes from where they stand: from the corner of the land, a beam would be so long that it got hundreds of fireflies. */
  const tipOf = (who: number) => { const at = game.people.get(who)?.shown, tip = blossoms.get(who); return at && { x: at.x + (tip?.x ?? 0), y: tip?.y ?? 1.15, z: at.z + (tip?.z ?? 0) }; };
  const bents = new Map<number, Bent>();
  const highOf = (b: Pick<Beam, 'to' | 'foe'>) => (b.to === null && b.foe !== null && b.foe <= 0 ? 0.9 : 0.6);
  const shownOf = (b: Bent, now: number) => clamp((now - b.since) / REACHES) * clamp((b.until - now) / LETS_GO);
  /** The fireflies of one that jumped on to a friend. */
  const refract = (who: number, since: number) => {
    const mine = () => { const b = bents.get(who); return b?.since === since ? b : null; };
    let from = { x: 0, y: 0.6, z: 0 }, to = { x: 0, y: 0.6, z: 0 };
    const start = () => { const b = beams.get(who); if (b?.last) from = { ...b.last, y: 0.6 }; return from; }, end = () => { const b = mine(); if (b?.last) to = { ...b.last, y: 0.6 }; return to; };
    elements.life.push(fx => fx.stream('life', start, end, () => { const b = mine(), main = beams.get(who), now = performance.now(); return b && main ? { ...pulseOf(main, now), swell: 1, lands: 0, shown: shownOf(b, now) } : null; }, { ...BLOOM_BEAM, thick: BLOOM_BEAM.thick * BENT.thick, wisps: BLOOM_BEAM.wisps * BENT.wisps, big: BLOOM_BEAM.big * 0.7 }));
  };
  /** What runs along a beam now. Each pulse arrives as it hits, and that of the Finisher is larger, gathers at the tip first and flares up where it lands. */
  const pulseOf = (b: Beam, now: number) => {
    const quick = b.ms / WEAPONS.bloom_staff.moves[0].time, end = STAFF.pulses.length - 1, { at } = STAFF.pulses[end]!, nth = STAFF.pulses.findIndex(p => { const k = (now - b.at - p.at * quick + WAVE) / WAVE; return k >= 0 && k <= 1; }), since = now - b.at - at * quick, gathers = clamp((since + WAVE + PULSE.before) / PULSE.before);
    return { wave: nth < 0 ? null : (now - b.at - STAFF.pulses[nth]!.at * quick + WAVE) / WAVE, swell: nth === end ? PULSE.last : PULSE.each, lands: since >= 0 && !b.ended ? PULSE.lands * (1 - clamp(since / PULSE.after)) ** 2 : 0, tip: 1 + PULSE.gathers * (since < -WAVE ? smooth(gathers) : 1 - clamp((since + WAVE) / 140)) };
  };
  /** Whose doing a beam is, for how strong it shows: nobody's when it is on you, because help for you is never fainter. Only its pulses of light cover you less, see `BIG_BOSS`. */
  const ownerIn = (who: number, b: Beam) => (b.to === game.you ? null : who);
  /** The fireflies of a beam. They stay for as long as it goes on at the same one, also when the next swing keeps it up. */
  const shine = (who: number, since: number) => {
    const mine = () => { const b = beams.get(who); return b?.since === since && heals(who, b) ? b : null; };
    let from = { x: 0, y: 1.15, z: 0 }, to = { x: 0, y: 0.6, z: 0 };
    const aim = () => { const b = mine(); if (b?.last) to = { ...b.last, y: b.to === null && b.foe !== null && b.foe <= 0 ? 0.9 : 0.6 }; return to; };
    // Out of the burl in its crook, wherever the staff is right now.
    const staff = () => (from = tipOf(who) ?? from);
    elements.life.push(fx => fx.stream('life', staff, aim, () => {
      const b = mine(), now = performance.now();
      if (!b) return null;
      const pulse = pulseOf(b, now), part = legible.big && who !== game.you && b.to === game.you ? BIG_BOSS.helps : 1, calm = legible.you && who !== game.you && b.to === game.you;
      return { ...pulse, ...(calm ? { around: YOU.around, short: YOU.short } : {}), swell: 1 + (pulse.swell - 1) * part, lands: pulse.lands * part * (calm ? YOU.around : 1), shown: clamp((now - since) / REACHES) * (1 - clamp((now - (b.ended || b.at + b.ms + WAITS)) / LETS_GO)) };
    }, BLOOM_BEAM));
  };
  /** Whose staff is on and finds nobody, so that nothing comes out of it. A puff waits until the staff points ahead, and at most READY milliseconds for the staff to be in their hands. */
  const idle = new Set<number>(), fizzles = new Map<number, { at: number; part: number }>(), AHEAD = 170, READY = 600;
  const light = new StaffLight(), lit = new Map<number, number>(); group.add(light.group);
  /** The beam of a staff without life, and the glow at the tip of any that is on. */
  const glowing = (now: number, passed: number) => {
    light.begin();
    for (const who of game.people.keys()) {
      const swing = fight.swings.get(who), b = beams.get(who), on = (swing?.weapon === 'bloom_staff' && !swing.move) || (who === game.you && fight.channel);
      const much = clamp((lit.get(who) ?? 0) + passed / (on ? 50 : -110)), at = game.people.get(who)?.shown, tip = blossoms.get(who);
      if (!at || !tip || (!much && !fizzles.has(who))) { lit.delete(who); continue; }
      lit.set(who, much);
      const element = elements.edges.get(who) ?? null, from = { x: at.x + tip.x, y: tip.y, z: at.z + tip.z }, to = b?.last ? { ...b.last, y: b.to === null && b.foe !== null && b.foe <= 0 ? 0.9 : 0.6 } : null;
      const tries = fizzles.get(who);
      if (tries && now >= tries.at) { fizzles.delete(who); if (now - tries.at < READY) { if (who === game.you && tries.part === 1) { const had = counts.findIndex(c => c.who === who); if (had >= 0) group.remove(counts.splice(had, 1)[0]!.sprite); word(who, NOBODY.text, now, NOBODY.color, hands.touch ? NOBODY.small : NOBODY.size); } light.fizzle(who, from, now, tries.part); fight.note({ t: 'fizzle', who, part: tries.part }); } }
      light.glow(who, element, from, shareOf(who) * (idle.has(who) ? much * light.sputter(who, now) : b && !b.ended ? much * pulseOf(b, now).tip : much), now, passed);
      if (!b || !to || heals(who, b) || now < b.since) continue;
      const stays = 1 - clamp((now - (b.ended || b.at + b.ms + WAITS)) / LETS_GO), shown = clamp((now - b.since) / REACHES);
      // It lets go of the staff first, and what is left of it still arrives.
      actor(ownerIn(who, b)); light.beam(who, element, from, to, { ...pulseOf(b, now), steady: BLOOM_BEAM.steady, tail: 1 - stays, head: shown, open: clamp((shown - 0.8) / 0.2), left: stays }, now, FACING); actor(null);
      const next = bents.get(who);
      if (next?.last && !b.ended) { const far = shownOf(next, now); actor(-1); light.beam(-1 - who, element, to, { ...next.last, y: highOf(next) }, { ...pulseOf(b, now), swell: 1, lands: 0, steady: BLOOM_BEAM.steady, tail: 0, head: far, open: 0, left: far * BENT.thick }, now, FACING); actor(null); }
    }
    light.end(now);
  };
  onAgain(() => { for (const b of beams.values()) { b.since = performance.now() - REACHES; b.drawn = false; } });
  /** One pulse of a staff with another element in it. */
  const shoot = (who: number, nth: number) => {
    const b = beams.get(who), element = elements.edges.get(who) ?? null, last = nth === STAFF.pulses.length - 1;
    if (!b || b.foe === null || element === null || element === 'life') return;
    const jumps = mixOf('bloom_staff', element, null).item.sorts.some(s => s.jumps > 0.5), boss = b.foe <= 0;
    let from = { x: 0, y: 1.15, z: 0 }, to = { x: b.last?.x ?? 0, y: boss ? 0.9 : 0.6, z: b.last?.z ?? 0 };
    const staff = () => (from = tipOf(who) ?? from);
    const aim = () => { const at = target(b); if (at) to = { ...to, x: at.x, z: at.z }; return to; };
    elements.life.push(fx => { fx.chain(element, staff, [{ at: aim, front: 0, body: true, lands: () => {} }], { thick: RAY.thick * (last ? RAY.last : 1), jagged: jumps ? 0.3 : 0, corners: 3.4, gap: 60, lasts: RAY.lasts * (last ? 1.4 : 1), forks: jumps ? 2 : 0, colors: [LOOK[element].deep, LOOK[element].bright, LOOK[element].core] }); });
  };
  /** The fireflies around somebody who glows. */
  const swarm = (who: number) => {
    let last = { x: 0, z: 0 };
    elements.life.push(fx => fx.circle('life', () => { const at = game.people.get(who)?.shown; if (at) last = { x: at.x, z: at.z }; return last; }, () => {
      const g = glows.get(who), now = performance.now();
      return g ? clamp((now - g.at) / 200) * clamp((g.ends - now) / 500) : null;
    }));
  };
  const seen = (who: number) => { let last = { x: 0, z: 0 }; return () => { const p = game.people.get(who)?.shown; if (p) last = { x: p.x, z: p.z }; return last; }; };
  /** Small flowers that spring up here and there around someone, one after the other. */
  const grow = (who: number, reach: number, many: number, tall: number, lasts: number) => {
    const at = seen(who)(), from = Math.random() * 6.283, n = fewer(Math.round(many));
    for (let i = 0; i < n; i++) { const a = from + (i + 0.6 * Math.random()) / n * 6.283, r = reach * (0.3 + 0.6 * Math.random()); flowers.add(at.x + Math.sin(a) * r, at.z + Math.cos(a) * r, tall * (0.75 + 0.5 * Math.random()), lasts * (0.8 + 0.4 * Math.random()), 300 * Math.random()); }
  };
  /** The wisps that stay around whoever a garden heals, for as long as it goes on. */
  const tend = (who: number) => {
    elements.life.push(fx => fx.circle('life', seen(who), () => {
      const g = tended.get(who), now = performance.now();
      return g ? clamp((now - g.at) / 400) * clamp((g.ends - now) / 500) * (1 + 0.5 * Math.exp(-(((now - g.beat - 700) / 200) ** 2))) * GARDEN.around : null;
    }));
  };
  /** Fireflies rise from whoever an ethereal blade touched. */
  const touch = (who: number) => {
    let last = { x: 0, z: 0 };
    const at = () => { const p = game.people.get(who)?.shown; if (p) last = { x: p.x, z: p.z }; return last; };
    elements.life.push(fx => fx.lift('life', at, 2, 700));
  };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const counts: Count[] = [], words = new Map<string, THREE.SpriteMaterial>();
  const written = (text: string, color: string) => {
    let paint = words.get(text);
    if (!paint) {
      const c = document.createElement('canvas'), pen = c.getContext('2d')!; c.width = 384; c.height = 96;
      pen.font = '800 54px Nunito, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineJoin = 'round';
      pen.lineWidth = 16; pen.strokeStyle = '#1c2340'; pen.strokeText(text, 192, 50); pen.fillStyle = color; pen.fillText(text, 192, 50);
      const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
      words.set(text, paint = new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false }));
    }
    return paint;
  };
  const given: Given[] = [], letters = new Map<string, { map: THREE.CanvasTexture; wide: number; high: number }>();
  const lettered = (much: number, white: boolean) => {
    const text = `+${Math.max(1, whole(much))}`, key = `${text}${white}`, had = letters.get(key);
    if (had) return had;
    const { sheet, wide, high } = lettersFor(text, 'heal'), c = document.createElement('canvas'), pen = c.getContext('2d')!; c.width = wide; c.height = high; pen.drawImage(sheet, 0, 0);
    if (white) { pen.globalCompositeOperation = 'source-atop'; pen.fillStyle = 'rgba(255, 255, 255, .72)'; pen.fillRect(0, 0, wide, high); }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
    const made = { map, wide: wide / EM, high: high / EM };
    if (lettersReady()) letters.set(key, made);
    return made;
  };
  const numbered = (much: number) => { const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: lettered(much, true).map, transparent: true, depthTest: false, depthWrite: false })); sprite.renderOrder = 7; return sprite; };
  const gone = (g: Given) => { group.remove(g.sprite); g.sprite.material.dispose(); given.splice(given.indexOf(g), 1); };
  const count = (who: number, by: number, from: string, much: number, now: number) => {
    const at = game.people.get(who)?.shown;
    if (!at) return;
    // One heal that is told in parts.
    const had = given.find(g => g.who === who && g.by === by && g.from === from && now - g.at < GIVEN.same);
    if (had) { had.much += much; return; }
    const joins = legible.you && by !== game.you ? given.find(g => g.who === who && g.by !== game.you && now - g.at < GIVEN.joins) : undefined;
    if (joins) { joins.much += much; return; }
    // Beside the head where the last one is the longest ago, and higher if even that one is still close.
    const last = (side: number) => Math.max(-1e9, ...given.filter(g => g.who === who && g.side === side).map(g => g.at)), side = last(1) <= last(-1) ? 1 : -1, before = given.filter(g => g.who === who && g.side === side && now - g.at < GIVEN.close);
    const sprite = numbered(much); sprite.scale.setScalar(0); group.add(sprite);
    given.push({ who, by, from, much, at: now, x: at.x, z: at.z, side, up: before.length ? Math.max(...before.map(g => g.up)) + GIVEN.over : 0, sprite, white: true, quiet: isQuiet() });
  };
  /** A word over someone's head. */
  const word = (who: number, text: string, now: number, color: string, size: number) => {
    const at = game.people.get(who)?.shown;
    if (!at) return;
    const sprite = new THREE.Sprite(written(text, color)); sprite.renderOrder = 7; group.add(sprite);
    counts.push({ who, at: now, x: at.x, z: at.z, sprite, quiet: isQuiet(), size });
  };
  const sign = shieldSign(), guarded = new Map<number, { at: number; ends: number; sprite: THREE.Sprite }>();
  const guard = (who: number, ms: number, now: number) => {
    const had = guarded.get(who); if (had) { had.ends = now + ms; return; }
    const sprite = new THREE.Sprite(sign.clone()); sprite.renderOrder = 7; sprite.scale.setScalar(0); group.add(sprite); guarded.set(who, { at: now, ends: now + ms, sprite });
  };
  const bare = (who: number) => { const g = guarded.get(who); if (!g) return; group.remove(g.sprite); g.sprite.material.dispose(); guarded.delete(who); const own = lightUp(who); own.guard = own.covers = 0; if (own.power < 0.01) forgetLight(who); };
  return {
    group, first: () => [numbered(1), new THREE.Sprite(sign), ...light.first(), new LittleFlowers().group],
    welcome() { for (const c of counts.splice(0)) group.remove(c.sprite); for (const g of [...given]) gone(g); beams.clear(); bents.clear(); idle.clear(); fizzles.clear(); pulsed.clear(); glows.clear(); tended.clear(); for (const who of [...guarded.keys()]) bare(who); flowers.clear(); },
    news(news) {
      const m = news as HealingNews, now = performance.now();
      if ('well' in m) for (const [who, health, most] of m.well) { const person = game.people.get(who); if (person) person.well = health / most; }
      else if ('balm' in m) for (const who of m.to) { let last = { x: 0, z: 0 }; const at = () => { const p = game.people.get(who)?.shown; if (p) last = { x: p.x, z: p.z }; return last; }; elements.life.push(fx => { fx.coil('life', at, 900, { r: 0.45, high: 1.4, loose: 0.3, turns: 2 }); fx.lift('life', at, 6, 900); }); }
      else if ('heal' in m) { if (m.from !== 'steal' && (m.got !== 0 || m.heal === game.you || !legible.you)) count(m.to, m.heal, m.from, m.much, now); if (m.got === 0) return; if (m.from === 'ethereal' || (m.from === 'sickle' && m.to !== m.heal) || (m.from === 'staff' && m.to !== m.heal && (['cloud_staff', 'moonwood_lantern'].includes(game.people.get(m.heal)?.holds ?? '') || ![...beams.values()].some(b => b.to === m.to && !b.ended)))) touch(m.to); if (m.from !== 'staff' && m.from !== 'steal' && m.from !== 'food') fight.note({ t: 'healed', who: m.to }); }
      else if ('ends' in m) { const b = beams.get(m.ends); if (b && !b.ended) b.ended = now; if (m.ends !== game.you || m.lost) fight.letGo(m.ends); }
      else if ('glow' in m) { if (m.ms) { const had = glows.get(m.glow); glows.set(m.glow, { at: had?.at ?? now, ends: now + m.ms }); if (!had) swarm(m.glow); } else glows.delete(m.glow); }
      else if ('guarded' in m) guard(m.guarded, m.ms, now);
      else if ('garden' in m) {
        for (const who of m.to) {
          const had = tended.get(who); tended.set(who, { at: had?.at ?? now, ends: now + STAYS, beat: now }); if (!had) tend(who);
          elements.life.push(fx => fx.wisps('life', seen(who), who === m.garden ? m.reach : 1.3, Math.round(GARDEN.wisps * (who === m.garden ? 1 : 0.6)), GARDEN.lasts, { big: GARDEN.big, curl: GARDEN.curl }));
        }
        grow(m.garden, m.reach, GARDEN.flowers, GARDEN.bloom, GARDEN.stands);
      }
      else if ('flowers' in m) { elements.life.push(fx => fx.wisps('life', seen(m.flowers), m.reach, Math.round(BURST.wisps), BURST.lasts, { big: BURST.big, out: true })); grow(m.flowers, m.reach, BURST.flowers, BURST.bloom, BURST.stands); }
      else if ('bends' in m) {
        const had = bents.get(m.bends);
        if (had && had.to === m.to && had.foe === m.foe) had.until = now + BENT.lasts; else bents.set(m.bends, { to: m.to, foe: m.foe, since: now, until: now + BENT.lasts, drawn: false, last: null });
      }
      else if ('turns' in m) {
        idle.delete(m.turns);
        const b = beams.get(m.turns), swing = fight.swings.get(m.turns);
        if (b && !b.ended) { if (!ahead(m.turns, now)) { b.to = m.to; b.foe = m.foe; } }
        else if (!b && swing) beams.set(m.turns, { to: m.to, foe: m.foe, at: swing.at, since: Math.max(now, swing.at + COMES / swing.quick), ms: WEAPONS.bloom_staff.moves[0].time / swing.quick, ended: 0, drawn: false, last: null });
      }
      else if ('beam' in m) {
        const had = beams.get(m.beam), { to, foe } = had && !had.ended && ahead(m.beam, now) ? had : m, goes = had !== undefined && !had.ended && had.to === to && had.foe === foe;
        // It is on whoever holds it when it finds nobody else. Only Life heals them, and only if they are hurt.
        if (m.to === m.beam && !(elements.edges.get(m.beam) === 'life' && (game.people.get(m.beam)?.well ?? 1) < 1)) { idle.add(m.beam); fizzles.set(m.beam, { at: now + AHEAD, part: 1 }); } else idle.delete(m.beam);
        if (m.to !== m.beam) beams.set(m.beam, { to, foe, at: now, since: goes ? had.since : had && !had.ended ? now : now + COMES * m.ms / WEAPONS.bloom_staff.moves[0].time, ms: m.ms, ended: 0, drawn: goes && had.drawn, last: goes ? had.last : null }); else beams.delete(m.beam);
      }
    },
    frame(now, passed) {
      flowers.frame(now);
      yours(); fight.points?.();
      for (const [who, swing] of fight.swings) {
        if (swing.weapon !== 'bloom_staff' || swing.move) continue;
        const ms = msOf(swing, now), n = STAFF.pulses.filter(p => p.at <= ms).length, had = pulsed.get(who) ?? 0;
        if (n > had && idle.has(who)) { if (n === 2) fizzles.set(who, { at: now, part: 0.5 }); }
        else if (n > had) { fight.note({ t: 'pulse', who, n: n - 1, to: beams.get(who)?.to ?? who }); shoot(who, n - 1); }
        pulsed.set(who, n);
      }
      for (const who of idle) if (!game.people.has(who) || (!fight.swings.has(who) && !lit.has(who) && !fizzles.has(who))) idle.delete(who);
      for (const who of pulsed.keys()) if (!fight.swings.has(who)) pulsed.delete(who);
      for (const [who, b] of beams) {
        const at = target(b), me = game.people.get(who)?.shown;
        // Yours ends as you press, before the server says so.
        if (who === game.you && !fight.channel && !b.ended) b.ended = now;
        // They turn to whoever it is on, also when one of them walks.
        if (at && me && !b.ended && fight.busy(who, now) && Math.hypot(at.x - me.x, at.z - me.z) > 0.05) fight.looks.set(who, Math.atan2(at.x - me.x, at.z - me.z));
        // A beam at an enemy that is just beaten ends where it was.
        if (at) b.last = { x: at.x, z: at.z };
        if (!game.people.has(who) || !b.last || now - (b.ended || b.at + b.ms + WAITS) >= LETS_GO) beams.delete(who);
        else if (!heals(who, b)) b.drawn = false;
        else if (!b.drawn) { b.drawn = true; actor(ownerIn(who, b)); shine(who, b.since); actor(null); }
      }
      for (const [who, b] of bents) {
        const at = b.to !== null ? game.people.get(b.to)?.shown : b.foe !== null && b.foe <= 0 ? fight.boss : fight.imps.get(b.foe!), main = beams.get(who);
        if (at) b.last = { x: at.x, z: at.z };
        if (now >= b.until || !main || main.ended || !b.last) { bents.delete(who); continue; }
        if (b.to !== null && !b.drawn) { b.drawn = true; actor(-1); refract(who, b.since); actor(null); }
      }
      yours();
      for (const [who, g] of guarded) {
        const at = game.people.get(who)?.shown, age = now - g.at; if (!at || now >= g.ends) { bare(who); continue; }
        const pops = clamp(age / SIGN.pops), goes = clamp((age - SIGN.stays) / (SIGN.gone - SIGN.stays)), own = lightUp(who);
        g.sprite.visible = goes < 1; g.sprite.scale.setScalar(SIGN.big * (0.7 + 0.3 * smooth(pops) + 0.16 * goes)); g.sprite.material.opacity = smooth(pops) * (1 - goes); g.sprite.position.set(at.x, (who === game.you ? 1.95 : 2.4) /* over the name of somebody else */ + 0.22 * goes, at.z);
        // The line is at the top of their head as soon as the shield shows.
        own.covers = 0.25 + 1.45 * smooth(clamp(age / SIGN.runs)); own.guard = Math.min(1, (g.ends - now) / SIGN.fades) * (0.75 + 0.25 * (1 - clamp((age - SIGN.runs) / 400)) + 0.04 * Math.sin(age / 320));
      }
      glowing(now, passed);
      for (const c of [...counts]) {
        const t = (now - c.at) / COUNTS, at = game.people.get(c.who)?.shown;
        if (t >= 1) { group.remove(c.sprite); counts.splice(counts.indexOf(c), 1); continue; }
        if (at) { c.x = at.x; c.z = at.z; }
        const size = 0.75 * (c.quiet ? Math.sqrt(others.strength) : 1) * c.size * Math.min(1, t * 9) * (1 - clamp((t - 0.8) / 0.2));
        c.sprite.position.set(c.x, 2.15 + (1 - c.size) * NOBODY.higher + 0.5 * (1 - (1 - t) ** 2), c.z); c.sprite.scale.set(size * 4, size, 1);
      }
      for (const g of [...given]) {
        const age = now - g.at, small = g.much <= GIVEN.little, stays = small ? GIVEN.short : GIVEN.stays, at = game.people.get(g.who)?.shown;
        if (age >= stays) { gone(g); continue; }
        if (at) { g.x = at.x; g.z = at.z; }
        const white = age < GIVEN.white, { map, wide, high } = lettered(g.much, white), t = calm.matches ? 1 : clamp((age - GIVEN.waits) / GIVEN.takes), come = 1 - (1 - t) ** 2.4, left = clamp((stays - age) / GIVEN.fades);
        if (g.sprite.material.map !== map) g.sprite.material.map = map;
        const size = (small ? GIVEN.small : GIVEN.big * Math.min(1.25, 0.9 + g.much / 50)) * (g.quiet ? 0.85 : 1) * (calm.matches ? 1 : GIVEN.pops + (1 - GIVEN.pops) * come) * (0.85 + 0.15 * left);
        // Straight up out of the chest first, then to its side of the head.
        g.sprite.position.set(g.x + g.side * GIVEN.side * come * come, GIVEN.from + (GIVEN.to + g.up - GIVEN.from) * come + (calm.matches ? 0 : GIVEN.rises * clamp(age / GIVEN.stays)), g.z);
        g.sprite.scale.set(wide * size, high * size, 1); g.sprite.material.opacity = left * (g.quiet ? GIVEN.quiet * Math.sqrt(others.strength) : 1);
      }
      for (const [who, g] of tended) if (!game.people.has(who) || now >= g.ends) tended.delete(who);
      for (const [who, g] of glows) if (!game.people.has(who) || now >= g.ends) glows.delete(who);
    },
  };
}

export const healing = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
