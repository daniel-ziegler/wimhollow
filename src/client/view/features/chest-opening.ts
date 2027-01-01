// How a chest opens. One idea: the light in it is what is in it. It holds its breath, the lid flies open, light and things come out together, and each thing takes its share of the light along to you.
// With the last one it goes dark, and what stays is an open, empty chest. The puzzles' chests and those of the camps do the same. A storage chest doesn't, see storage.ts.
import * as THREE from 'three';
import type { ItemId } from '../../../rules/items';
import { clamp, ease, far, out3 } from '../../../rules/numbers';
import { arriving } from '../../arriving';
import { ChestSounds } from '../../chest-sounds';
import type { Game } from '../../game';
import { isLidless, openedOf, type Opening } from '../../opened';
import { LOCK_SHOWS, PULL, PULLS, RATTLES, rattleAt, refusedOf } from '../../refused';
import { held } from '../held';
import { rattleOf } from '../rattle';
import { Batch, custom } from '../ink';
import { shapeOfItem, soonShown } from '../items';
import { heightAt } from '../mountain/ground';
import { COLORS } from '../palette';
import { ROOM } from '../room';
import { LAMPLIGHT, type Lamp } from '../sky';
import { boxShape, HINGE, LEANS, lidShape, lockShape } from './chest';
import { LIES, SIZE } from './gathering';

/** In milliseconds: how long it holds its breath, how long the lid takes to fly open and to come to rest, how far apart things come out, how long one rises, how long all of them stay up, how far apart they go and how long one flies, how long the light of one without anything for you stays, how long it takes to go out, the nod of the lid at the end, and how long it takes to shut. */
const TIMES = { holds: 260, flings: 170, rests: 420, apart: 105, rises: 430, stays: 260, leaves: 95, flies: 340, shines: 420, dims: 260, nods: 320, shuts: 300 } as const;
/** In tiles: how high the things stay over the chest, how far apart, and how much higher the middle ones are. size: next to how large they lie on the ground. */
const FAN = { high: 1.5, apart: 0.56, bow: 0.42, size: 1.25 } as const;
/** How high it is heard and from how far, in tiles. */
const HEARD = 14;
const FACING_YOU = 0.733, RIGHT = { x: Math.cos(FACING_YOU), z: -Math.sin(FACING_YOU) };
/** How long the lock flies, in milliseconds, and where it hangs on the shut chest. */
const LOCK_GOES = 280, LOCK_AT = new THREE.Matrix4().makeTranslation(0, 0.44, -0.29);
const SHAFT = { wide: 2.9, tall: 2.5, low: 0.4 } as const, SPARE = 3;

/** Light that stands over the open box: wider and fainter toward its top, in rays that wander slowly. */
const shaftPaint = () => custom(/* glsl */`out vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix*viewMatrix*PLACE*vec4(position, 1.); }`, /* glsl */`in vec2 vAt; uniform float uShow, uTime; ${ROOM}
void main() { float y = vAt.y/max(.05, .45 + .55*uShow), x = (vAt.x - .5)*${SHAFT.wide.toFixed(2)}, u = x/(.4 + .62*y);
  float rays = .5 + .5*smoothstep(-.25, .25, sin(u*6.5 + uTime*.7) + .8*sin(u*11. - uTime*.5 + 1.)), side = 1. - smoothstep(.62, 1., abs(u)), up = pow(clamp(1. - y, 0., 1.), 1.3);
  o = vec4(screen(mix(vec3(1., .8, .36), vec3(1., .95, .72), up)), uShow*.95*rays*side*up*room(vAt*2. - 1.)); }`,
  { uShow: { value: 0 }, uTime: { value: 0 } }, { transparent: true, depthWrite: false });
const shaftShape = () => new THREE.PlaneGeometry(SHAFT.wide, SHAFT.tall).translate(0, SHAFT.tall / 2, 0);

/** The light of one chest: what fills the box and shines through the gap of the lid, its shine on the inside of the lid, and the rays over it. */
class Light {
  readonly group = new THREE.Group();
  private readonly fill = this.glows(new THREE.BoxGeometry(0.72, 0.05, 0.46), COLORS.golds[2]);
  private readonly shine = this.glows(new THREE.PlaneGeometry(0.7, 0.44).rotateX(Math.PI / 2).translate(0, -0.012, 0.29), COLORS.golds[1]);
  private readonly shaft = new THREE.Mesh(shaftShape(), shaftPaint());
  constructor() { this.shaft.renderOrder = 2; this.group.add(this.fill, this.shine, this.shaft); this.group.visible = false; }
  private glows(shape: THREE.BufferGeometry, color: number) { const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false })); mesh.matrixAutoUpdate = false; mesh.renderOrder = 1; return mesh; }
  show(box: THREE.Matrix4, lid: THREE.Matrix4, much: number, open: number, now: number) {
    this.group.visible = much > 0.004;
    this.fill.matrix.makeTranslation(0, 0.3 + 0.13 * much, 0).premultiply(box); this.fill.material.opacity = Math.min(1, much * 1.4);
    this.shine.matrix.copy(lid); this.shine.material.opacity = 0.75 * much * open;
    const at = box.elements;
    this.shaft.visible = open > 0;
    this.shaft.position.set(at[12]!, at[13]! + SHAFT.low, at[14]!); this.shaft.rotation.y = FACING_YOU;
    this.shaft.material.uniforms.uShow!.value = much * open; this.shaft.material.uniforms.uTime!.value = now / 1000;
  }
  hide() { this.group.visible = false; }
}

/** What lies open in something is a small find, so it comes to you sooner than out of a chest. */
const QUICK = { holds: 150, apart: 60, stays: 120, leaves: 60 } as const;
/** Where everything is so long after it began. pieces: how many things come out. */
function plan(pieces: number, lidless: boolean) {
  const { holds, apart, rises, stays, leaves, flies, shines, dims, nods } = { ...TIMES, ...(lidless && QUICK) }, out = holds + 60, away = pieces ? out + (pieces - 1) * apart + rises + stays : holds + shines, dark = pieces ? away + (pieces - 1) * leaves + flies * 0.5 : away;
  return { rise: (i: number) => out + i * apart, leave: (i: number) => away + i * leaves, land: (i: number) => away + i * leaves + flies, dark, ends: Math.max(dark + dims + nods, pieces ? away + (pieces - 1) * leaves + flies : 0) };
}
/** A little past 1 and back. */
const past = (t: number) => { const k = clamp(t) - 1; return 1 + 2.4 * k ** 3 + 1.4 * k ** 2; };

export function openingChests(game: Game) {
  const group = new THREE.Group(), lamps: Lamp[] = [], opened = openedOf(game), sounds = new ChestSounds(), lights: Light[] = [];
  const made = new Map<string, Batch[]>(), places = new Map<string, THREE.Matrix4[]>();
  soonShown(['golden_acorn', 'blue_silk', 'pale_silk', 'violet_silk', 'amber']);
  const batchesOf = (what: string, make: () => Batch[]) => { let it = made.get(what); if (!it) { made.set(what, it = make()); group.add(...it.map(b => b.group)); } return it; };
  const puts = (what: string, at: THREE.Matrix4, make: () => Batch[]) => { batchesOf(what, make); const there = places.get(what); if (there) there.push(at); else places.set(what, [at]); };
  const itemBatches = (item: ItemId) => () => { const { solid, glow } = shapeOfItem(item); return [...(solid ? [new Batch(solid)] : []), ...(glow ? [new Batch(glow, true)] : [])]; };
  /** By chest: how far along its sounds and landings are, by the time since it began. */
  const heard = new Map<Opening, number>();
  const spot = new THREE.Vector3(), size = new THREE.Vector3(), turn = new THREE.Euler();
  const placed = (x: number, y: number, z: number, yaw: number, wide: number, tall = wide, back = 0, roll = 0) => new THREE.Matrix4().makeRotationFromEuler(turn.set(back, yaw, roll, 'YXZ')).scale(size.set(wide, tall, wide)).setPosition(x, y, z);

  /** The chest itself, `t` milliseconds after it began to open or shut. Returns its places, for the light. */
  function drawChest({ thing, shuts, lock }: Opening, t: number, dark: number) {
    const { x, z, state } = thing, { holds, flings, rests, nods } = TIMES, floor = heightAt(x, z), after = t - holds;
    let lean: number, tall = 1, high = 0, shiver = 0;
    if (shuts) {
      const down = clamp(t / (TIMES.shuts * 0.6)), left = clamp((t / TIMES.shuts - 0.6) / 0.4);
      lean = LEANS * (1 - down * down); tall = down < 1 ? 1 : 1 - 0.09 * Math.sin(left * Math.PI);
    } else if (after < 0) {
      // Pressed together more and more, with a shiver, and the lid begins to give.
      const k = t / holds;
      tall = 1 - 0.24 * ease(k * 1.3); shiver = Math.sin(t / 13) * 0.016 * k; lean = -0.16 * k * k;
    } else {
      // Up it jumps, a little too long, and comes to rest.
      const k = after / 1000;
      tall = 1 + 0.2 * Math.exp(-k * 9) * Math.cos(k * 24) * (after < 900 ? 1 : 0); high = 0.16 * Math.sin(clamp(after / 240) * Math.PI);
      const wide = after < flings ? out3(after / flings) * 1.16 : 1 + 0.16 * Math.exp(-(after - flings) / 110) * Math.cos((after - flings) / rests * 11);
      // Once it is empty the lid nods.
      lean = LEANS * wide + 0.13 * Math.sin(clamp((t - dark - TIMES.dims * 0.5) / nods) * Math.PI);
    }
    const box = placed(x + shiver * RIGHT.x, floor + high, z + shiver * RIGHT.z, Number(state.turn ?? 0) * Math.PI / 2, 1 / Math.sqrt(tall), tall), lid = new THREE.Matrix4().makeRotationX(lean).setPosition(0, HINGE.y, HINGE.z).premultiply(box);
    const camp = thing.kind === 'camp_chest';
    puts(camp ? 'camp' : 'box', box, () => [new Batch(boxShape(camp))]); puts('lid', lid, () => [new Batch(lidShape())]);
    // The lock jumps off as the lid flies open.
    const look = lock === 'key' ? 'key' : 'shut', off = shuts ? 1 - clamp(t / TIMES.shuts * 2 - 1) : clamp(after / LOCK_GOES);
    if (off < 1) puts(`lock ${look}`, shuts || off <= 0 ? lid : new THREE.Matrix4().makeTranslation(0.25 * off, 1.1 * off - 0.5 * off * off, 0.5 * off).multiply(new THREE.Matrix4().makeRotationZ(off * 2)).multiply(LOCK_AT).scale(size.setScalar(1 - off ** 3)).premultiply(box), () => [new Batch(lockShape(look), true)]);
    return { box, lid };
  }

  /** One thing on its way: out of the box, up into a fan with the others, and to you. */
  function drawPiece({ thing: { x, z }, items }: Opening, i: number, t: number, when: ReturnType<typeof plan>) {
    const item = items[i]!, up = (t - when.rise(i)) / TIMES.rises, gone = (t - when.leave(i)) / TIMES.flies;
    if (up <= 0 || gone >= 1) return;
    // The last one is the most special, and it comes to the middle.
    const many = items.length, order = many - 1 - i, side = Math.ceil(order / 2) * (order % 2 ? 1 : -1) + (many % 2 ? 0 : -0.5) * 1, reach = many / 2, k = out3(clamp(up)), floor = heightAt(x, z);
    const across = side * FAN.apart * k, high = 0.35 + (FAN.high - 0.35 + FAN.bow * (1 - (side / Math.max(1, reach)) ** 2)) * past(up) + 0.03 * Math.sin(t / 170 + i * 1.7) * clamp(up);
    spot.set(x + RIGHT.x * across, floor + high, z + RIGHT.z * across);
    const large = (SIZE[item] ?? 1) * FAN.size * (order === 0 && many > 1 ? 1.15 : 1) * clamp(up * 3), [back, roll] = LIES[item] ?? [-0.3, 0];
    let share = 1;
    if (gone > 0) {
      // First back a little, then faster and faster.
      const to = game.me?.shown ?? game.position, s = gone * gone * (1.6 * gone - 0.6), end = heightAt(to.x, to.z) + 0.75;
      spot.set(spot.x + (to.x - spot.x) * s, spot.y + (end - spot.y) * s, spot.z + (to.z - spot.z) * s);
      share = 1 - 0.65 * Math.max(0, s);
    }
    puts(item, placed(spot.x, spot.y - 0.2 * large, spot.z, FACING_YOU + (1 - k) * 5 + Math.sin(t / 420 + i) * 0.16, large * share, large * share, back, roll), itemBatches(item));
  }

  /** What is heard and what lands between the last picture and this one. */
  function tell(one: Opening, before: number, t: number, when: ReturnType<typeof plan>) {
    const { items, thing, shuts } = one, now = (at: number) => before < at && t >= at;
    if (before < 0) sounds.wake();
    sounds.near(clamp((HEARD - far(thing, game.position)) / (HEARD - 3)));
    if (shuts) { if (now(TIMES.shuts * 0.6)) sounds.shuts(); return; }
    if (!isLidless(thing)) { if (now(1)) sounds.strains(); if (now(TIMES.holds)) sounds.opens(); if (now(when.dark)) sounds.empties(); }
    items.forEach((item, i) => {
      if (now(when.rise(i))) sounds.rises(i, i === items.length - 1);
      if (!now(when.land(i))) return;
      sounds.lands(i);
      if (items.lastIndexOf(item) === i) arriving.delete(item);
    });
  }

  /** The chests that rattle now because they stay shut, and since when. */
  const rattling = new Map<number, number>(), refused = refusedOf(game);
  /** A chest that somebody pulls at in vain: it jerks to the sides, and its lid bangs against the lock. */
  function drawRattles(now: number) {
    for (const [id, since] of refused) {
      const thing = game.land.things.get(id), t = now - since, over = t >= RATTLES || !thing || thing.state.open === true || opened.now.has(id);
      if (rattling.get(id) !== since && !over) {
        rattling.set(id, since);
        sounds.wake(); sounds.near(clamp((HEARD - far(thing, game.position)) / (HEARD - 3))); sounds.refuses(PULL / 1000, PULLS);
        // What animals gather has no lid, so it only wobbles.
        if (thing.state.wild === true) rattleOf(game).strike(id, FACING_YOU, 1.4);
      }
      if (over) { if (t >= LOCK_SHOWS) refused.delete(id); if (rattling.delete(id) && !opened.now.has(id)) held.free(id); continue; }
      if (thing.state.wild === true) continue;
      held.hold(id);
      const { shake, lid: up } = rattleAt(t), camp = thing.kind === 'camp_chest', look = thing.state.lock === 'key' ? 'key' : 'shut';
      const box = placed(thing.x + RIGHT.x * shake * 0.08, heightAt(thing.x, thing.z) + Math.abs(shake) * 0.05, thing.z + RIGHT.z * shake * 0.08, Number(thing.state.turn ?? 0) * Math.PI / 2, 1, 1 + 0.08 * up, 0, shake * 0.1);
      const lid = new THREE.Matrix4().makeRotationX(-0.3 * up).setPosition(0, HINGE.y, HINGE.z).premultiply(box);
      puts(camp ? 'camp' : 'box', box, () => [new Batch(boxShape(camp))]); puts('lid', lid, () => [new Batch(lidShape())]); puts(`lock ${look}`, lid, () => [new Batch(lockShape(look), true)]);
    }
  }

  function ends(one: Opening) { held.free(one.thing.id); heard.delete(one); for (const item of one.items) arriving.delete(item); if (opened.now.get(one.thing.id) === one) opened.now.delete(one.thing.id); }
  return {
    group, lamps,
    first: () => [new THREE.Mesh(shaftShape(), shaftPaint()), new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), new THREE.MeshBasicMaterial({ color: COLORS.golds[2], transparent: true, depthWrite: false }))],
    welcome() { for (const id of rattling.keys()) held.free(id); rattling.clear(); refused.clear(); for (const one of [...heard.keys()]) ends(one); opened.welcome(); },
    frame(now: number) {
      opened.look();
      lamps.length = 0;
      if (!opened.now.size && !heard.size && !refused.size) return;
      // One that shuts while its things still fly, or that is gone.
      for (const one of [...heard.keys()]) if (opened.now.get(one.thing.id) !== one || !game.land.things.has(one.thing.id)) ends(one);
      for (const list of places.values()) list.length = 0;
      drawRattles(now);
      let lit = 0;
      for (const one of [...opened.now.values()]) {
        const { thing, shuts, items } = one, lidless = isLidless(thing), when = plan(items.length, lidless), t = Math.max(0, now - one.at), over = shuts ? TIMES.shuts : when.ends;
        tell(one, heard.get(one) ?? -1, t, when);
        heard.set(one, t);
        if (t >= over || !game.land.things.has(thing.id)) { ends(one); continue; }
        items.forEach((_, i) => drawPiece(one, i, t, when));
        // Only the things come out.
        if (lidless) continue;
        held.hold(thing.id);
        const { box, lid } = drawChest(one, t, when.dark);
        if (shuts || lit >= SPARE) continue;
        // As much light as there is still in it.
        const left = items.length ? items.reduce((sum, _, i) => sum + 1 - ease((t - when.leave(i)) / (TIMES.flies * 0.8)), 0) / items.length : 1 - ease((t - when.dark) / TIMES.dims);
        const open = clamp((t - TIMES.holds) / 130), much = left * (open ? 0.45 + 0.55 * open : 0.45 * ease(t / TIMES.holds));
        let light = lights[lit];
        if (!light) { lights.push(light = new Light()); group.add(light.group); }
        light.show(box, lid, much, open, now); lit++;
        if (much > 0.02) lamps.push({ x: thing.x, y: 0.9 + heightAt(thing.x, thing.z), z: thing.z, wide: 0.6 + 2.6 * much, color: LAMPLIGHT.gold });
      }
      for (const light of lights.slice(lit)) light.hide();
      for (const [what, batches] of made) for (const b of batches) b.place(places.get(what) ?? []);
    },
  };
}
