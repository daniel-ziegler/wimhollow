// How much there is to see and hear of what other people do in a fight. With many people and enemies the screen gets so full that nobody finds themselves, so everything that isn't yours is much fainter.
// One number for all of it, and one place: whoever draws or plays something for a person says whose it is with `actor`, and what draws in the end (wind, sparks, paints, fire) asks here how much of it to show.
// Nobody said is always shown in full: enemies, their warnings, and help that is meant for you.
import { shaking } from './shaking';
import type { IUniform, Material, WebGLProgramParametersWithUniforms } from 'three';

/** What the game has: in a fight of yours, and outside, where people like to show each other what they can do. */
export const OTHERS = 0.3, AT_REST = 0.85;
/** How long it takes from one to the other, in milliseconds. */
const FADES = 500;
/** strength: how much of it shows right now. 1 shows what others do like your own, 0 hides it. fight and rest: how much in a fight of yours, and outside. In the address: `&others=0.5` and `&rest=1`. you: your own id, which adventuring.ts keeps up to date. */
export const others = { strength: OTHERS, fight: OTHERS, rest: AT_REST, you: -1 };

/** What a paint is multiplied by. Shared by all of them, so that the slider changes what is there already. */
const mine: IUniform<number> = { value: 1 }, theirs: IUniform<number> = { value: others.strength };
/** From 0 in a fight to 1 outside. */
let calm = 0;
/** Outside a fight it is never less than in one. */
function mix() { others.strength = theirs.value = others.fight + (Math.max(others.fight, others.rest) - others.fight) * calm; }
export function setOthers(strength: number) { others.fight = strength; mix(); }
export function setRest(strength: number) { others.rest = strength; mix(); }
/** Once in each picture. fights: whether you, who sees all this, are in a fight, which goes on for a few seconds after the last enemy (rules/features/in-combat.ts), so nothing gets brighter between two of them. */
export function settle(fights: boolean, passed: number) {
  if (calm === (fights ? 0 : 1)) return;
  calm = fights ? Math.max(0, calm - passed / FADES) : Math.min(1, calm + passed / FADES); mix();
}

/** Where Brightbeard fights, whose hair of light hides whoever stands behind him. */
export const brightbeardAt: { at: { readonly x: number; readonly z: number } | null } = { at: null };
/** Whether you are in a fight, and not a few seconds after one. */
export const inFight = (): boolean => calm < 0.5;

/** Whether what others hit jolts, leans and flinches as much as from your own hits. With several people around one enemy it never stood still. In the address: `&jolts=all`. */
export const jolts = { all: false };
/** Whether a blow by this person moves the body that it hits, on this screen. Where the enemy really is stays the same for everybody. */
export const moves = (by: number | null | undefined): boolean => jolts.all || !isOther(by);
/** How white a blow makes a boss. Several people hit it all the time, and it is so large that even a little white stays on it like a veil. So a blow of yours lights it up in full, and one of theirs by a quarter of what else shows of them. */
export const whitens = (by: number | null | undefined): number => (isOther(by) ? 0.25 * others.strength : 1);
/** What somebody else does that you should hear well: they are healed, hurt, fall or get up, and a shield of petals holds. */
const TELLS: ReadonlySet<string> = new Set(['healed', 'pulse', 'bit', 'fell', 'woke', 'flop', 'block']);
/** How loud it is, next to the same from you. */
export const loudness = (happened: { readonly t: string }): number => { const part = shareOf(doerOf(happened)); return TELLS.has(happened.t) ? Math.sqrt(part) : part; };
/** In a fight four friends make about thirty sounds a second, and however quiet each is, together they are a cacophony. So the game picks: what tells you something, now and then something big, and of the small regular blows almost none.
 *  small and big: from one to the next on the whole and not for each friend, in milliseconds. It varies, or it would tick like a clock. few: false plays all of them, as before. In the address: `&crowd=all`. */
export const crowd = { few: true, small: 4000, big: 1000 };
/** Always heard: somebody goes down, or gets up. */
const DOWN: ReadonlySet<string> = new Set(['fell', 'woke', 'flop']);
/** Worth hearing by themselves. */
const BIG: ReadonlySet<string> = new Set(['beaten', 'release', 'blast', 'boom', 'toll', 'drum', 'reaps', 'crashed', 'lets-out', 'block', 'chorus', 'power']);
const BLOWS: ReadonlySet<string> = new Set(['hit', 'thud']);
/** A blow on a friend that takes this much is a big thing. */
const HARD = 25;
/** How long after the last swing of a combo what it hits counts as its end. */
const ENDS = 700;
/** Who is in the last swing of their combo, since when. */
const ending = new Map<number, number>(), next = { small: 0, big: 0 };
interface Heard { readonly t: string; readonly to?: number | null; readonly did?: number; readonly does?: string }
/** Whether to play what happened. Yours, the enemies' and a heal on you always are. ends: this swing is the last of a combo. The more shows of others, the more of them sound, so outside a fight nearly all do. */
export function isHeard(happened: Heard, now: number, ends = false): boolean {
  const { t } = happened, who = doerOf(happened);
  if (!crowd.few || who === null || !isOther(who) || DOWN.has(t) || (t === 'pulse' && happened.to === others.you)) return true;
  if (t === 'swing') { if (ends) ending.set(who, now); else ending.delete(who); }
  let big = BIG.has(t) || (t === 'bit' && (happened.did ?? 0) >= HARD) || happened.does === 'huge' || happened.does === 'bursts';
  // One big blow may meet many, and sounds once.
  if (BLOWS.has(t) && now - (ending.get(who) ?? -1e9) < ENDS) { big = true; ending.delete(who); }
  // In a fight a swing or a shot that nobody hears land says nothing.
  const calm = (1 - others.strength) / (1 - OTHERS), size = big ? 'big' : 'small';
  if (!big && calm > 0.5 && !BLOWS.has(t)) return false;
  if (now < next[size]) return false;
  next[size] = now + crowd[size] * Math.min(1, calm) ** 2 * (0.6 + Math.random() * 0.9);
  return true;
}
/** For so long after your last hit, what is on an enemy, such as a burn, shows in full: it is partly yours. Nobody keeps whose each stack is. */
const YOURS = 3000;
/** How much shows of what is on an enemy that you hit last at this moment. */
export const onEnemy = (yoursAt: number | undefined, now: number): number => (now - (yoursAt ?? -1e9) > YOURS ? others.strength : 1);

/** A small heart over a friend who has little health left, in place of the name and bar that were there. below: from how little on, as a part of all their health. It goes a little above that. In the address: `&hurt=0.5`, and 0 leaves it out. */
export const hurtSign = { on: true, /** Their whole health in a small bar instead (ally-bars.ts). */ bar: true, below: 0.35, gone: 0.07 };

/** What the address asks for. main.ts hands it over, because the tests have none. */
export function askedOf(query: URLSearchParams) {
  const part = (name: string) => { const n = Number.parseFloat(query.get(name) ?? ''); return n >= 0 && n <= 1 ? n : null; }, much = part('others'), rest = part('rest'), hurt = part('hurt');
  if (much !== null) setOthers(much);
  if (rest !== null) setRest(rest);
  if (query.has('crowd')) crowd.few = query.get('crowd') !== 'all';
  if (query.has('shake')) shaking.calm = query.get('shake') !== 'before';
  if (query.has('jolts')) jolts.all = query.get('jolts') === 'all';
  if (hurt !== null) { hurtSign.on = hurt > 0; if (hurt) hurtSign.below = hurt; }
}

let quiet = false;
export const isOther = (who: number | null | undefined): boolean => typeof who === 'number' && who !== others.you;
/** Until the next call, everything is what this person does. null: nobody's, or an enemy's. */
export function actor(who: number | null | undefined) { quiet = isOther(who); }
export const isQuiet = () => quiet;
/** Goes back to what `isQuiet` said, for things that are drawn over several pictures. */
export function hush(on: boolean) { quiet = on; }
/** How strong to draw it: 1, or the strength of what others do. */
export const share = (): number => (quiet ? others.strength : 1);
/** The same for one person, whoever it is about right now. */
export const shareOf = (who: number | null | undefined): number => (isOther(who) ? others.strength : 1);
/** For lengths, which look much smaller already when they are a little smaller. */
export const small = (): number => Math.sqrt(share());
/** So many of them, by chance, so that also one alone is there now and then. */
export function fewer(count: number): number { if (!quiet) return count; const n = count * others.strength; return Math.floor(n) + Number(Math.random() < n % 1); }
/** The same function, which knows whose it was when it runs later. */
export function carry<A extends unknown[], R>(run: (...a: A) => R): (...a: A) => R {
  if (!quiet) return run;
  return (...a) => { const was = quiet; quiet = true; try { return run(...a); } finally { quiet = was; } };
}

// The new name must not be one that the shaders know already, such as `all`: then nothing is drawn.
/** How a paint gets fainter: by its last channel, or all four for one that is laid over with its light already in it. */
type Fades = 'clear' | 'whole';
function fader(how: Fades, much: IUniform<number>) {
  return (shader: WebGLProgramParametersWithUniforms) => {
    const { fragmentShader: code } = shader, out = /out\s+(?:highp\s+|mediump\s+)?vec4\s+(\w+)\s*;/.exec(code)?.[1] ?? 'gl_FragColor';
    shader.uniforms.uShare = much;
    shader.fragmentShader = `${code.replace(/void\s+main\s*\(\s*(?:void)?\s*\)/, 'uniform float uShare;\nvoid ofItAll()')}\nvoid main() { ofItAll(); ${out}${how === 'clear' ? '.a' : ''} *= uShare; }`;
  };
}
/** Four functions and never more, because three.js makes a shader anew for every other one. */
const FADERS = { clear: [fader('clear', mine), fader('clear', theirs)], whole: [fader('whole', mine), fader('whole', theirs)] } as const;
/** Makes a paint of whoever acts right now fainter if that isn't you. Only for paints that belong to one person, and before they are first drawn. */
export function fades<M extends Material>(paint: M, how: Fades = 'clear'): M {
  paint.onBeforeCompile = FADERS[how][quiet ? 1 : 0] as M['onBeforeCompile'];
  paint.customProgramCacheKey = () => `others ${how}`;
  return paint;
}

/** Whose doing a piece of news is, by the names that the features give it. */
const OWNERS = ['by', 'who', 'owner', 'block', 'taunt', 'heal', 'beam', 'glow', 'garden', 'flowers', 'caster'] as const;
/** The features whose news are about what people do. All others are the world's or the enemies'. */
const PEOPLES: ReadonlySet<string> = new Set(['elements', 'stacks', 'tiers', 'bow', 'fireball', 'offhands', 'greatsword', 'rightClicks', 'moreRightClicks', 'release', 'spirit', 'energy', 'stars', 'bee', 'larder', 'shell', 'shieldThrow', 'healing', 'guard', 'echoes', 'between', 'chains', 'finale', 'buckle', 'food', 'harp', 'powers']);
/** In these, `to` says who gets it, and what you get is never fainter. */
const GIVES: ReadonlySet<string> = new Set(['elements', 'healing', 'stacks', 'food', 'larder', 'guard', 'bee']);
/** By feature and id: who let go of something that has news of its own later, such as a fireball that bursts. */
const flying = new Map<string, number>();
/** Whom a piece of news is about, for `actor`. */
export function ownerOf(feature: string, news: unknown): number | null {
  if (!PEOPLES.has(feature) || typeof news !== 'object' || news === null) return null;
  const m = news as Record<string, unknown>, own = OWNERS.map(name => m[name]).find(who => typeof who === 'number') as number | undefined, key = typeof m.id === 'number' ? `${feature} ${m.id}` : null;
  if (GIVES.has(feature) && (m.to === others.you || (Array.isArray(m.to) && m.to.includes(others.you)))) return null;
  if (own === undefined) return key === null ? null : flying.get(key) ?? null;
  if (key) { if (flying.size > 400) flying.clear(); flying.set(key, own); }
  return own;
}
/** Whose doing something is that happened in a fight. An enemy's has neither. */
export function doerOf(happened: object): number | null { const { by, who } = happened as { by?: unknown; who?: unknown }; return typeof by === 'number' ? by : typeof who === 'number' ? who : null; }
/** Somebody else, when nobody says who. */
const SOMEBODY = -2;
/** For what happens while somebody acts (`actor`) and doesn't say whose it is. */
export const owned = <H extends object>(happening: H): H => (quiet && doerOf(happening) === null ? { ...happening, by: SOMEBODY } : happening);
/** A list of things to draw soon, each of which knows whose it is. */
export function keeps<T>(own: (one: T) => T): T[] { const list: T[] = []; list.push = (...more) => Array.prototype.push.apply(list, more.map(own)); return list; }
