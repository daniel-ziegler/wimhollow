// The health that floats over an enemy: a row of little marks that works for the weakest and the strongest.
// Its frame goes with the enemy's step on the ladder: plain ink for a Grunt, then a rim that gets richer, pointed ends from Elite on, and a glint that runs along a Champion's. The marks take on a little of that color too, but always stay red, because red is health.
import * as THREE from 'three';
import { WEAPONS } from '../../../rules/features/combat';
import { TIER_IDS, tierOf, type TierId } from '../../../rules/features/kinds/ranks';
import { COLORS, INK } from '../palette';

/** One mark is what a fist takes away, but there are never more than MOST. Beyond that each of them stands for more health. */
const EACH = WEAPONS.fists.moves[0].damage, MOST = 16;
/** In tiles: a mark with the gap after it, and that gap. */
const MARK = 0.095, GAP = 0.02;
/** From SNUG tiles on, which is a thistle imp's, the bar grows more slowly: with the root of the health, up to WIDEST. */
const SNUG = 1.05, SNUG_AT = 27, GROWS = 0.115, WIDEST = 1.9;
/** In tiles: the ink around everything, and between the rim and the marks. */
const EDGE = 0.034, INNER = 0.016;
/** Room around all of it, so that its soft edge runs out before the piece ends (scripts/cut-off.mjs). */
const ROOM = 0.06;
export const SILVER = { light: 0xf4efec, shade: 0x9d94a4 } as const;
/** A Champion's gold is burnt: reddish in the light, and nearly black at the roots of its horns. */
export const BURNT = { black: 0x3a1a26, red: 0xa83a28, gold: 0xf5a53c } as const;
/** high: how high the marks are, in tiles. rim: how wide its rim is, and that in the light and in the shade. ends: how far its ends come to a point. full: a mark that is there. empty: one that is gone. glint: whether light runs along the rim. */
interface Frame { high: number; rim: number; light: number; shade: number; ends: number; full: number; empty: number; glint?: true }
const { golds, teals, woods, corals } = COLORS;
const FRAMES: Readonly<Record<TierId, Frame>> = {
  grunt: { high: 0.115, rim: 0, light: INK, shade: INK, ends: 0, full: corals[2], empty: 0x55394f },
  scrapper: { high: 0.115, rim: 0.022, light: woods[3], shade: woods[2], ends: 0, full: corals[2], empty: 0x573a45 },
  veteran: { high: 0.12, rim: 0.027, light: teals[3], shade: teals[2], ends: 0, full: 0xee5a58, empty: 0x3f4058 },
  elite: { high: 0.13, rim: 0.034, light: SILVER.light, shade: SILVER.shade, ends: 0.09, full: 0xe8485a, empty: 0x43364a },
  master: { high: 0.138, rim: 0.038, light: golds[2], shade: golds[1], ends: 0.12, full: 0xf0523a, empty: 0x553426 },
  champion: { high: 0.15, rim: 0.046, light: BURNT.gold, shade: 0x7a2428, ends: 0.16, full: 0xe23a48, empty: 0x4a1c36, glint: true },
};
/** The colors of a bar on this step, for the card in `client/hover/`. */
export const colorsOf = (rank: number): Pick<Frame, 'light' | 'shade' | 'full' | 'empty'> => FRAMES[tierOf(rank)];
/** How far the frame of a bar on this step stands out over and under its middle, in tiles. */
export const frameOver = (rank: number) => { const { high, rim } = FRAMES[tierOf(rank)]; return high / 2 + rim + (rim ? INNER : 0) + EDGE; };
/** In milliseconds: what a blow took stays lit, then runs out. */
const HOLD = 320, RUNS = 220;
/** How much lighter the marks get as a blow lands, from 0 to 1, and how quickly that is over, in milliseconds. Nothing else about the bar moves. */
const LIT = { much: 0.4, goes: 80 };
/** A blow is news for this long. Whatever else takes health, such as fire, takes it in small bites and doesn't start over what is lit. */
const BLOW = 600;

const countFor = (most: number) => Math.min(MOST, Math.ceil(most / EACH));
/** So many times as long for each step of the ladder, on top of what its health makes of it. The strongest would all be equally long without this. */
const LONGER: Readonly<Record<TierId, number>> = { grunt: 1, scrapper: 1.07, veteran: 1.15, elite: 1.25, master: 1.38, champion: 1.55 };
/** How wide the bar of someone with this much health on this step is, in tiles. */
export const wideFor = (most: number, rank: number) => LONGER[tierOf(rank)] * Math.min(countFor(most) * MARK, WIDEST, SNUG + GROWS * Math.max(0, Math.sqrt(most) - Math.sqrt(SNUG_AT)));

const SHAPE = new THREE.PlaneGeometry(1, 1), color = (hex: number) => ({ value: new THREE.Color(hex) });
const COLOR = { uInk: color(INK), uLost: color(golds[3]) };
/** The same for everyone on a step. */
const LOOKS = Object.fromEntries(TIER_IDS.map(id => { const f = FRAMES[id]; return [id, { uFull: color(f.full), uEmpty: color(f.empty), uLight: color(f.light), uShade: color(f.shade), uHigh: { value: f.high }, uRim: { value: f.rim }, uInner: { value: f.rim ? INNER : 0 }, uEnds: { value: f.ends } }]; })) as unknown as Record<TierId, Record<string, THREE.IUniform>>;
/** Every so many milliseconds light runs along a Champion's rim, and it takes this part of that time. */
const GLINT = { every: 2600, takes: 0.4 };

/** All of it is one flat piece, so that bars which overlap don't mix, and the gaps stay even however few pixels they get. */
export class HealthBar {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly size = { uWide: { value: 1 }, uPitch: { value: 1 }, uFill: { value: 1 }, uTrail: { value: 1 }, uLit: { value: 0 }, uQuiet: { value: 0 } };
  private most = 0; private hp = 0; private from = 0; private since = -1e9;
  private readonly glint = { value: -9 }; private readonly glints: boolean;
  constructor(readonly rank = 0) {
    const tier = tierOf(rank); this.glints = !!FRAMES[tier].glint;
    this.mesh = new THREE.Mesh(SHAPE, new THREE.ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...COLOR, ...LOOKS[tier], ...this.size, uGlint: this.glint },
      vertexShader: `varying vec2 vP; uniform float uWide, uHigh, uRim, uInner, uEnds;
void main() { vP = position.xy*(vec2(uWide + uEnds*2., uHigh) + (uRim + uInner + ${EDGE} + ${ROOM})*2.); gl_Position = projectionMatrix*modelViewMatrix*vec4(vP, 0., 1.); }`,
      // out1: how far outside the row of marks a place is. The ends of the frame come to a point, which is all rim, so that nobody takes it for lost health.
      fragmentShader: `varying vec2 vP; uniform float uWide, uPitch, uFill, uTrail, uHigh, uRim, uInner, uEnds, uGlint, uLit, uQuiet; uniform vec3 uInk, uFull, uLost, uEmpty, uLight, uShade;
void main() {
  float x = vP.x + uWide*.5, w = fwidth(vP.x)*.5, v = fwidth(vP.y)*.5, gap = min(${GAP}, uPitch*${(GAP / MARK).toFixed(3)})*.5;
  float side = abs(x - floor(x/uPitch + .5)*uPitch) - gap;
  float inside = smoothstep(-w, w, side)*(1. - smoothstep(-v, v, abs(vP.y) - uHigh*.5))*step(0., x)*step(x, uWide);
  vec3 full = mix(uFull, min(uFull*1.3 + .1, 1.), smoothstep(-v, v, vP.y - uHigh*.2)); full = mix(full, vec3(1., .93, .86), uLit);
  vec3 c = mix(full, mix(uLost, uEmpty, smoothstep(-w, w, x - uTrail)), smoothstep(-w, w, x - uFill));
  float edge = uRim + uInner + ${EDGE}, tall = uHigh*.5 + edge, past = abs(vP.x) - uWide*.5;
  float out1 = max(abs(vP.y) - uHigh*.5, uEnds > 0. ? (past - uEnds*(1. - abs(vP.y)/tall))*tall/length(vec2(tall, uEnds)) : past);
  float rim = smoothstep(-v, v, max(out1, uEnds > 0. ? past : out1) - uInner)*(1. - smoothstep(-v, v, out1 - uInner - uRim))*step(.0001, uRim);
  vec3 metal = mix(uShade, uLight, smoothstep(-v, v, vP.y));
  metal = mix(metal, vec3(1.), (1. - smoothstep(.05, .13, abs(vP.x - vP.y*.8 - uGlint)))*.9);
  c = mix(mix(uInk, metal, rim), c, inside); c = mix(c, mix(c, dot(c, vec3(.3, .55, .15))*vec3(1.15, 1.05, 1.1) + .06, .75), uQuiet);
  gl_FragColor = vec4(c, (1. - smoothstep(-v, v, out1 - edge))*(1. - .2*uQuiet));
  #include <colorspace_fragment>
}`,
    }));
    this.mesh.renderOrder = 5; this.mesh.frustumCulled = false;
  }
  show(hp: number, most: number, hitAt: number, now: number) {
    const count = countFor(most), pitch = wideFor(most, this.rank) / count;
    if (most !== this.most) {
      this.most = most; this.from = hp;
      this.size.uWide.value = wideFor(most, this.rank); this.size.uPitch.value = pitch;
    } else if (hp < this.hp && (now - hitAt < BLOW || now - this.since > HOLD + RUNS)) { this.from = this.hp; this.since = now; }
    this.hp = hp;
    const lit = now - hitAt; this.size.uLit.value = lit >= 0 && lit < 600 ? LIT.much * Math.exp(-lit / LIT.goes) : 0;
    if (this.glints) { const far = (now % GLINT.every) / GLINT.every / GLINT.takes, long = wideFor(most, this.rank) + 0.8; this.glint.value = far < 1 ? (far - 0.5) * long : -9; }
    // A mark for a fist's blow is there or gone. One that stands for more can be partly gone, so that every hit shows.
    const whole = count * EACH >= most, at = (health: number) => pitch * (whole ? Math.ceil(health / EACH) : health / most * count);
    const left = 1 - Math.max(0, Math.min(1, (now - this.since - HOLD) / RUNS));
    // Whoever still stands has something left to see.
    this.size.uFill.value = hp > 0 ? Math.max(0.04, at(hp)) : 0;
    this.size.uTrail.value = at(hp + Math.max(0, this.from - hp) * left);
  }
  /** From 0 to 1: how small and pale it is, for an enemy that isn't this person's to deal with (aggro-marks.ts). */
  quiet(much: number) { this.size.uQuiet.value = much; this.mesh.scale.set(1 - 0.3 * much, 1 - 0.45 * much, 1); }
  dispose() { this.mesh.material.dispose(); }
}
