// Draws how Wim brings someone back beside the waterfall: its light runs down into them, and they float up in it and stand.
// It also decides who falls, lies there or gets up on the spot, which moves/knockout.ts shapes. When each part comes is in rules/features/revive.ts.
import * as THREE from 'three';
import { REVIVE } from '../../../rules/features/revive';
import { between as smooth } from '../../../rules/numbers';
import { fightOf } from '../../fight';
import type { Game, Person } from '../../game';
import { falls, getsUp, GETS_UP, LANDS, LETS_GO, type Fall } from '../moves/knockout';
import { drop, hasSlipped, slip, slips, takesBack } from '../moves/slips';
import { carriedOn, wielded } from '../people';
import { isLying, looksFrom, revivedFor } from '../../revive';
import { RIGHT, UP } from '../ruin/picture';
import type { Lamp } from '../sky';
import { WimBody } from '../wim-body';
import type { FeatureView, Scene } from './scene';
import { own, SIZES, WISPS } from './wim';

const { sin, cos, PI, atan2 } = Math;
/** Where Wim is while it brings someone back, for what it says. */
export const WIM_AT = new Map<number, { x: number; y: number; z: number }>();
/** They lie with their head to the left on the screen. */
const YAW = atan2(RIGHT.x, RIGHT.z), wrap = (a: number) => atan2(sin(a), cos(a));
/** The way they turn to look at Wim. */
const TO_WIM = -PI * 0.72;
const bump = (t: number, at: number, wide: number) => Math.exp(-(((t - at) / wide) ** 2));

class Light extends WimBody {
  private readonly flow = this.stuff(WISPS, '.6', 11); private readonly rise = this.stuff(WISPS, '-.35', 6);
  private readonly shine = { value: 0 }; private readonly aura = this.glow(this.group, this.shine); private readonly under = this.onGround();

  /** s: seconds since they lay down. lift: how high they float. */
  frame({ x, z }: { x: number; z: number }, s: number, now: number, lift: number) {
    const V = REVIVE, time = now / 1000, up = smooth(V.rise, V.rise + 1.5, s), leaves = smooth(V.back + 1.4, V.gone, s);
    // Over them while they lie there, and then beside them. In the end the spark rises and is gone.
    const at = new THREE.Vector3(x, 1.6 - 0.55 * up + 0.07 * sin(time * 2.3) + 0.025 * sin(time * 5.1 + 1) + 1.5 * leaves, z).addScaledVector(RIGHT, -0.72 - 0.55 * up + 0.5 * leaves * sin(leaves * 4));
    this.show(at, time, 1 - leaves, 1.7);

    // The middle of whoever lies there, and then stands.
    const stands = smooth(V.rise, V.land, s), heart = new THREE.Vector3(x, 0.28 + 0.3 * stands + lift, z).addScaledVector(RIGHT, -0.62 * (1 - stands)), shines = smooth(V.flow + 0.3, V.flow + 1.1, s) * (1 - smooth(V.land - 0.1, V.land + 1.1, s));
    this.aura.visible = this.under.visible = shines > 0.01;
    this.aura.position.copy(heart); this.aura.scale.setScalar(1.15 + 0.06 * sin(time * 3)); this.shine.value = 0.62 * shines;
    this.under.position.set(heart.x, 0.03, heart.z); this.under.scale.setScalar(0.01 + 1.7 * shines);
    // Its light runs down into them, bending to one side and the other.
    const way = heart.clone().sub(at), across = way.dot(RIGHT), down = way.dot(UP);
    this.pieces(this.flow, 26, i => (s - V.flow - i * 0.075) / 1.05, (i, k) => {
      const e = k * k * (3 - 2 * k);
      return { x: across * e + (own(i, 3) - 0.5) * 0.95 * sin(PI * k) + (own(i, 6) - 0.5) * 0.5 * e, y: down * k ** 1.25 + 0.12 * sin(PI * k) };
    }, (i, k) => ({ size: (0.7 + 0.5 * SIZES[i % SIZES.length]!) * smooth(0, 0.2, k) * (1 - 0.55 * smooth(0.75, 1, k)), clear: smooth(0, 0.12, k) * (1 - smooth(0.68, 0.95, k)), long: 0.1, thick: 0.062 }), time);
    this.flow.mesh.position.copy(at);
    // As they come up, wisps wind around them and drift off.
    this.pieces(this.rise, 24, i => (s - V.rise + 0.3 - i * 0.11) / 1.5, (i, k) => {
      const th = i * 2.4 + k * 4.2, r = 0.5 + 0.16 * own(i, 2);
      return { x: r * cos(th), y: r * 0.38 * sin(th) - 0.3 + 1.05 * k };
    }, (i, k) => ({ size: (0.55 + 0.45 * SIZES[(i + 4) % SIZES.length]!) * smooth(0, 0.2, k) * (1 - 0.6 * smooth(0.6, 1, k)), clear: smooth(0, 0.15, k) * (1 - smooth(0.7, 1, k)), long: 0.09, thick: 0.05 }), time);
    this.rise.mesh.position.copy(heart);
    return at;
  }
}

/** They lie there, float up in the light, stand and look at Wim: the way of the whole body. */
function floats(person: Person, s: number) {
  const V = REVIVE, up = smooth(V.rise + 0.25, V.rise + 1.4, s), lies = 1 - up, floats = smooth(V.rise, V.rise + 0.95, s) * (1 - smooth(V.rise + 1.15, V.land, s)), lands = bump(s, V.land + 0.08, 0.12), over = smooth(V.back - 0.4, V.back + 0.3, s);
  const nods = bump(s, V.says + 2.8, 0.2) + bump(s, V.says + 3.35, 0.2), arm = { up: 0.4 * floats, out: 0 }, turn = YAW + TO_WIM * smooth(V.land - 0.35, V.land + 0.45, s);
  person.pose = {
    turn: turn + wrap(person.shown.facing - turn) * over, asleep: s < V.rise + 1.35, lie: lies, lean: 0.12 * lands + 0.16 * nods + 0.02 * sin(s * 2) * lies, drop: lies + 2.2 * lands,
    bend: -0.22 * smooth(V.rise, V.rise + 0.7, s) * (1 - smooth(V.rise + 1, V.land, s)), arms: [arm, arm], lift: 0.55 * floats + 0.2 * lies, glow: 0.36 * smooth(V.flow + 0.4, V.flow + 1.2, s) * (1 - smooth(V.land - 0.5, V.land + 0.5, s)),
  };
}

/** What is alive in it: they breathe, their hands answer the light, they hang in it with loose arms and legs, and land in a crouch and shake their head. */
function rises(person: Person, s: number) {
  floats(person, s);
  const V = REVIVE, p = person.pose!, hangs = smooth(V.rise, V.rise + 0.7, s) * (1 - smooth(V.land - 0.45, V.land - 0.1, s)), lies = p.lie ?? 0, breath = sin(s * 2.4) * lies * (1 - hangs);
  const lands = bump(s, V.land - 0.02, 0.13), shakes = smooth(V.land + 0.12, V.land + 0.2, s) * (1 - smooth(V.land + 0.42, V.land + 0.6, s)), twitch = bump(s, V.flow + 0.75, 0.13) + bump(s, V.flow + 1.05, 0.12);
  const arm = (late: number) => ({ up: 0.5 * lies * (1 - hangs) + (late ? 0.55 * twitch : 0) + hangs * (0.32 + 0.12 * sin(s * 3 + late)), out: 0 }), dangles = (late: number) => [0, 0, hangs * (3 + 1.6 * sin(s * 3.2 + late)), 0] as const;
  person.pose = {
    ...p, bend: (p.bend ?? 0) + 0.03 * breath, lift: (p.lift ?? 0) + 0.01 * breath, drop: (p.drop ?? 0) * (1 - lands) + 6.5 * lands, twist: 0.32 * shakes * sin(s * 38), arms: [arm(0), arm(1.6)],
    more: { side: 0.07 * hangs * sin(s * 2.1), x: 0, z: 0, give: 0.07 * lands, head: [0, 0, 0], free: { yaw: 0, elev: 0, far: 1, much: 0 }, feet: [dangles(0), dangles(1.7)] },
  };
}

/** Someone who was knocked out. */
interface Out { fall: Fall; /** How they stood when they were hit. */ at: number; armed: boolean; landed: boolean; loose: boolean; pose: NonNullable<Person['pose']> | null }

function live(game: Game): Scene {
  const outs = new Map<number, Out>();
  const forget = (id: number) => { outs.delete(id); drop(id); };
  /** They fall and lie there. */
  const goesDown = (person: Person, now: number) => {
    const { id, shown } = person;
    let out = outs.get(id);
    // Whoever was down before you came lies there already.
    const at = fight.fell.get(id) ?? out?.at ?? now - 5000;
    if (out && out.at !== at) { forget(id); out = undefined; }
    if (!out) {
      const facing = person.pose?.turn ?? shown.facing, hurt = fight.hurts.get(id);
      outs.set(id, out = { fall: { facing, push: hurt && Math.abs(hurt.at - at) < 60 ? hurt.dir : facing + PI }, at, armed: (wielded.get(id)?.drawn ?? 0) > 0.5, landed: false, loose: false, pose: null });
    }
    const { fall } = out, ms = now - at, { push } = fall, pose = falls(ms, fall), open = (far: number) => game.land.canWalk(shown.x + sin(push) * far, shown.z + cos(push) * far);
    // Nobody is thrown into a wall or a tree.
    if (pose.step) { let far = 0; while (far < -pose.step && open(far + 0.1)) far += 0.1; pose.step = -Math.min(-pose.step, far); }
    // What is in the hand slips out of it, and what hangs on the back comes off as they hit the ground, or they would lie on it.
    if (!out.loose) {
      const held = carriedOn.get(id);
      if (ms >= (out.armed ? LETS_GO : LANDS - 60)) {
        out.loose = true;
        if (held) { const over = 0.75, aside = 0.95, side = id % 2 ? 1 : -1; slip(id, held.joint, held.shape, shown.x + sin(push) * over + cos(push) * aside * side, shown.z + cos(push) * over - sin(push) * aside * side, push + side * 0.5, now); }
      }
    }
    person.drawn = out.armed && !out.loose ? 1 : 0;
    if (!out.landed && ms >= LANDS) { out.landed = true; if (ms < LANDS + 400) { const far = 1.3; fight.note({ t: 'flop', who: id, x: shown.x + sin(push) * far, z: shown.z + cos(push) * far }); } }
    slips(id, shown, now);
    person.pose = out.pose = pose;
  };
  /** Up again on the spot. Whoever walks already is on their feet at once. */
  const standsUp = (person: Person, now: number) => {
    const { id, shown } = person, out = outs.get(id), at = fight.stood.get(id);
    if (!out) return;
    if (at === undefined || at < out.at || !out.pose) { forget(id); return; }
    let ms = now - at;
    if (person.walking && ms < 420) { fight.stood.set(id, now - 420); ms = 420; }
    if (ms > GETS_UP && !hasSlipped(id) || ms > 2000) { forget(id); return; }
    takesBack(id, at); slips(id, shown, now);
    // Whatever they do next goes first.
    if (ms <= GETS_UP && !fight.busy(id, now) && !(person.walking && ms > 560)) { person.pose = getsUp(ms, out.pose, shown.facing); person.drawn = 0; looksFrom.set(id, person.pose.turn ?? shown.facing); }
  };
  const group = new THREE.Group(), fight = fightOf(game), spare: Light[] = [new Light()], lights = new Map<number, { light: Light; at: { x: number; z: number }; left: boolean }>(), lamps: Lamp[] = [];
  group.add(spare[0]!.group); spare[0]!.group.visible = false;
  const done = (id: number) => { const { light } = lights.get(id)!; light.group.visible = false; spare.push(light); lights.delete(id); WIM_AT.delete(id); };
  return {
    group, early: true, lamps,
    welcome() { for (const id of [...lights.keys()]) done(id); for (const id of [...outs.keys()]) forget(id); },
    frame(now) {
      lamps.length = 0;
      for (const id of [...lights.keys()]) if (!game.people.has(id) || fight.down.has(id) || revivedFor(fight, id, now) > REVIVE.gone) done(id);
      for (const id of [...outs.keys()]) if (!game.people.has(id)) forget(id);
      for (const [id, person] of game.people) {
        if (fight.down.has(id)) { goesDown(person, now); continue; }
        const s = revivedFor(fight, id, now);
        if (s > REVIVE.gone) standsUp(person, now); else if (outs.has(id)) forget(id);
        if (s > REVIVE.gone) continue;
        let own = lights.get(id);
        if (!own) { const light = spare.pop() ?? new Light(); light.begin(); light.group.visible = true; group.add(light.group); lights.set(id, own = { light, at: { x: 0, z: 0 }, left: false }); }
        // Wim stays where they lay, also when they walk away.
        const lies = isLying(fight, person, now, id === game.you);
        if (lies) { own.at.x = person.shown.x; own.at.z = person.shown.z; person.drawn = 0; }
        // Whoever has walked or struck since is done with looking at Wim, or they would turn back to it in one picture as the blow ends.
        if (lies) own.left = false; else if (person.walking || fight.busy(id, now)) own.left = true;
        if (lies || (s >= REVIVE.land && s < REVIVE.back + 0.3 && !own.left)) { rises(person, s); looksFrom.set(id, person.pose?.turn ?? person.shown.facing); }
        WIM_AT.set(id, own.light.frame(own.at, s, now, lies ? person.pose?.lift ?? 0 : 0));
        lamps.push(own.light.lamp);
      }
    },
  };
}

export const revive = { live } satisfies FeatureView;
