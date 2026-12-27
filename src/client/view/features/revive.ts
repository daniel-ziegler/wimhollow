// Draws how Wim brings someone back beside the waterfall: its spark swirls up into the large Wim, its light runs down into them, and they float up in it and stand.
// It also lets whoever loses their last heart sink down softly. When each part comes is in rules/features/revive.ts.
import * as THREE from 'three';
import { REVIVE } from '../../../rules/features/revive';
import { between as smooth } from '../../../rules/numbers';
import { fightOf } from '../../fight';
import type { Game, Person } from '../../game';
import { revivedFor } from '../../revive';
import { RIGHT, UP } from '../ruin/picture';
import type { Lamp } from '../sky';
import { FASTER, SWIRL, WimBody } from '../wim-body';
import type { FeatureView, Scene } from './scene';
import { own, SIZES, WISPS } from './wim';

const { sin, cos, min, max, PI, atan2 } = Math;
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
    const V = REVIVE, time = now / 1000, up = smooth(V.rise, V.rise + 1.5, s), leaves = smooth(V.back + SWIRL / FASTER, V.gone, s);
    // Over them while they lie there, and then beside them. In the end the spark rises and is gone.
    const at = new THREE.Vector3(x, 1.6 - 0.55 * up + 0.07 * sin(time * 2.3) + 0.025 * sin(time * 5.1 + 1) + 1.5 * leaves, z).addScaledVector(RIGHT, -0.72 - 0.55 * up + 0.5 * leaves * sin(leaves * 4));
    // How far it has changed, in seconds. It goes backwards at the end.
    const a = s < V.back ? min(SWIRL, max(0, s - V.change)) : max(0, SWIRL - (s - V.back) * FASTER);
    this.show(at, a, time, 1 - leaves, smooth(V.land - 0.3, V.land + 1, s));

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

/** They sink back softly instead of dropping. ms: since their last heart. */
function sinks(person: Person, ms: number) {
  const t = ms / 1000, sag = smooth(0, 0.75, t), fall = smooth(0.3, 1.45, t);
  person.pose = { turn: person.pose?.turn ?? person.shown.facing, asleep: t > 0.75, lie: fall, lean: -0.35 * bump(t, 0.1, 0.13), drop: 5 * sag * (1 - 0.8 * fall), bend: 0.28 * sag * (1 - fall), lift: 0.2 * fall };
}
/** They lie there, float up in the light, stand and look at Wim. */
function rises(person: Person, s: number) {
  const V = REVIVE, up = smooth(V.rise + 0.25, V.rise + 1.4, s), lies = 1 - up, floats = smooth(V.rise, V.rise + 0.95, s) * (1 - smooth(V.rise + 1.15, V.land, s)), lands = bump(s, V.land + 0.08, 0.12), over = smooth(V.back - 0.4, V.back + 0.3, s);
  const nods = bump(s, V.says + 2.8, 0.2) + bump(s, V.says + 3.35, 0.2), arm = { up: 0.4 * floats, out: 0 }, turn = YAW + TO_WIM * smooth(V.land - 0.35, V.land + 0.45, s);
  person.pose = {
    turn: turn + wrap(person.shown.facing - turn) * over, asleep: s < V.rise + 1.35, lie: lies, lean: 0.12 * lands + 0.16 * nods + 0.02 * sin(s * 2) * lies, drop: lies + 2.2 * lands,
    bend: -0.22 * smooth(V.rise, V.rise + 0.7, s) * (1 - smooth(V.rise + 1, V.land, s)), arms: [arm, arm], lift: 0.55 * floats + 0.2 * lies, glow: 0.36 * smooth(V.flow + 0.4, V.flow + 1.2, s) * (1 - smooth(V.land - 0.5, V.land + 0.5, s)),
  };
}

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), spare: Light[] = [new Light()], lights = new Map<number, { light: Light; at: { x: number; z: number } }>(), lamps: Lamp[] = [];
  group.add(spare[0]!.group); spare[0]!.group.visible = false;
  const done = (id: number) => { const { light } = lights.get(id)!; light.group.visible = false; spare.push(light); lights.delete(id); WIM_AT.delete(id); };
  return {
    group, early: true, lamps,
    welcome() { for (const id of [...lights.keys()]) done(id); },
    frame(now) {
      lamps.length = 0;
      for (const id of [...lights.keys()]) if (!game.people.has(id) || fight.down.has(id) || revivedFor(fight, id, now) > REVIVE.gone) done(id);
      for (const [id, person] of game.people) {
        if (fight.down.has(id)) { sinks(person, now - (fight.fell.get(id) ?? -Infinity)); person.drawn = 0; continue; }
        const s = revivedFor(fight, id, now);
        if (s > REVIVE.gone) continue;
        let own = lights.get(id);
        if (!own) { const light = spare.pop() ?? new Light(); light.begin(); light.group.visible = true; group.add(light.group); lights.set(id, own = { light, at: { x: 0, z: 0 } }); }
        // Wim stays where they lay, also when they walk away.
        if (s < REVIVE.land) { own.at.x = person.shown.x; own.at.z = person.shown.z; person.drawn = 0; }
        if (s < REVIVE.land || (s < REVIVE.back + 0.3 && !person.walking && !fight.busy(id, now))) rises(person, s);
        WIM_AT.set(id, own.light.frame(own.at, s, now, s < REVIVE.land ? person.pose?.lift ?? 0 : 0));
        lamps.push(own.light.lamp);
      }
    },
  };
}

export const revive = { live } satisfies FeatureView;
