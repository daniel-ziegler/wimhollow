// A thrown shield in the air: it lies flat, spins, and draws a ribbon of its own air behind it. Around the Silver Shield is a larger one of light, as wide as it hits. Where it is comes from client/shield-flight.ts.
import * as THREE from 'three';
import { SHIELDS, THROWS, type Thrown } from '../../../rules/features/shield';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import type { ShieldFlight } from '../../shield-flight';
import { knobsFor, tuned } from '../../tune';
import { SHIELD_MIDDLE, silverShield } from '../gear/second-tier';
import { acornShield } from '../gear/worn';
import { Batch } from '../ink';
import { tintOf } from '../wind/looks';
import { airOf } from '../wind/wind';
import { clamp } from '../../../rules/numbers';
import type { FeatureView, Scene } from './scene';
import { shoves } from './shoves';
import { actor, share } from '../../others';

/** turns: how often it spins in a second. tilt: how far it leans toward the camera, in radians, so that its face shows. wide: half of its trail, in tiles. */
const SLIDERS = { size: ['Size', 0.5, 2.5], turns: ['Turns a second', 0, 12], tilt: ['Leans toward you', 0, 1.2], high: ['How high it flies', 0.3, 1.2], wide: ['How wide its trail is', 0, 0.9], strong: ['How strong its trail is', 0, 1] } as const;
const LOOKS = {
  silver_shield: tuned('silver_shield', 'The flying shield', { size: 1.35, turns: 4.5, tilt: 0.42, high: 0.62, wide: 0.42, strong: 0.8 }, { ...SLIDERS }),
  acorn_shield: tuned('acorn_shield', 'The flying shield', { size: 1.1, turns: 3.5, tilt: 0.42, high: 0.58, wide: 0.2, strong: 0.7 }, { ...SLIDERS }),
};
/** The shield of light. size: next to how wide the throw hits. grows: until it is that large, in milliseconds. */
const LIGHT = tuned('silver_shield', 'The shield of light around it', { size: 1.05, strong: 0.9, grows: 170 }, { size: ['Size, next to how wide it hits', 0.4, 2], strong: ['How strong it is', 0, 1], grows: ['How long it takes to grow, ms', 0, 600] });
for (const item of ['acorn_shield', 'silver_shield'] as const) {
  knobsFor(item, 'The throw (right click)', THROWS[item], { far: ['How far it flies, tiles', 2, 12], fast: ['Speed as it leaves the hand', 10, 60], hangs: ['How long it hangs at its far end, ms', 0, 1500], drifts: ['How far it still creeps there, tiles', 0, 2], gathers: ['How soon it is fast on the way back', 20, 300], home: ['Highest speed on the way back', 5, 60], back: ['Damage on the way back', 0, 1.5], wide: ['How wide it hits, tiles', 0.2, 2], grudge: ['Grudge, times its damage', 1, 12], pulls: ['Pulls enemies this close to you, tiles (0: not at all)', 0, 4] });
  knobsFor(item, 'What it gives', SHIELDS[item], { health: ['Health', 0, 300], armor: ['Armor', 0, 100], grudge: ['Grudge', 0, 2] });
}
/** So far from whoever throws it the hand lets go and catches, in tiles. */
const HAND = 0.55;
/** From the ground, toward the camera. */
const ACROSS = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.733), UP = new THREE.Vector3(0, 1, 0);
/** They lie on their back, and spin around their own middle. */
const SHAPES: { readonly [I in Thrown]: () => THREE.BufferGeometry } = { silver_shield: () => silverShield().solid!, acorn_shield: () => acornShield().solid! };
const lying = (item: Thrown) => SHAPES[item]().translate(0, -SHIELD_MIDDLE, 0).rotateX(-Math.PI / 2);
/** A shallow dome of light, 1 wide from its middle, with the rim, the ring and the star of the Silver Shield drawn in it. Clear enough to see enemies through it. */
const dome = () => new THREE.SphereGeometry(1, 48, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.24, 1);
const light = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uStrong: { value: 1 } },
  vertexShader: 'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform float uStrong; varying vec2 vAt;
    void main() {
      float r = length(vAt), a = atan(vAt.x, vAt.y), soft = fwidth(r) * 1.2 + .004;
      float rim = smoothstep(.84 - soft, .84, r), ring = smoothstep(.035 + soft, .035, abs(r - .62)), point = .52 * pow(abs(cos(a * 4.)), 3.) + .1, star = smoothstep(point + soft * 3., point, r) * step(.2, r);
      float bright = max(rim * smoothstep(.84, .95, r), max(ring * .75, star * .55));
      vec3 color = mix(vec3(.25, .62, .86), vec3(.62, .93, 1.), smoothstep(.1, .8, r)); color = mix(color, vec3(.95, 1., 1.), bright);
      gl_FragColor = vec4(color, uStrong * (.2 + .22 * smoothstep(.3, .9, r) + .5 * bright + .28 * rim));
      #include <colorspace_fragment>
    }`,
});

/** The last places of one flight, by its age, so that its trail has a place for every moment. */
interface Way { places: { ms: number; x: number; z: number }[]; from: number }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), batches = { silver_shield: new Batch(lying('silver_shield')), acorn_shield: new Batch(lying('acorn_shield')) }, air = airOf(game), ways = new Map<ShieldFlight, Way>(), domes: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [], shape = dome(), shove = shoves(game);
  group.add(batches.silver_shield.group, batches.acorn_shield.group);
  const domeAt = (i: number) => { let one = domes[i]; if (!one) { one = domes[i] = new THREE.Mesh(shape, light()); one.renderOrder = 3; one.frustumCulled = false; group.add(one); } return one; };
  domeAt(0).visible = false;
  return {
    group, early: true, first: () => [new THREE.Mesh(shape, domes[0]!.material)],
    welcome() { ways.clear(); },
    frame() {
      const now = performance.now(); shove(now);
      const flying = new Set(fight.flights.values());
      for (const flight of ways.keys()) if (!flying.has(flight)) ways.delete(flight);
      const places: Record<Thrown, THREE.Matrix4[]> = { silver_shield: [], acorn_shield: [] };
      let shown = 0;
      for (const [who, flight] of fight.flights) {
        const look = LOOKS[flight.item]; actor(who);
        let way = ways.get(flight);
        if (!way) ways.set(flight, way = { places: [], from: 0 });
        // It leaves the hand and not the middle of the body.
        const early = HAND * Math.max(0, 1 - flight.age / 120), x = flight.at.x + Math.sin(flight.dir) * early, z = flight.at.z + Math.cos(flight.dir) * early, { places: were } = way;
        if (were.at(-1)?.ms !== flight.age) were.push({ ms: flight.age, x, z });
        if (were.length > 90) were.shift();
        const side = new THREE.Vector3(Math.cos(flight.dir), 0, -Math.sin(flight.dir)).applyAxisAngle(ACROSS, look.tilt), weapon = fight.weaponOf(who);
        if (were.length > 1) air.blade(-1000 - who, { key: flight, from: were[0]!.ms, to: 9000, ms: flight.age, x: 0, z: 0, turn: 0, hard: 1.2, strong: look.strong, tint: tintOf(weapon, elementsOf(game).edges.get(who)), at(ms, tip, inner) {
          let i = were.length - 1; while (i > 1 && were[i - 1]!.ms > ms) i--;
          const a = were[i - 1]!, b = were[i]!, q = Math.max(0, Math.min(1, (ms - a.ms) / Math.max(0.01, b.ms - a.ms)));
          tip.set(a.x + (b.x - a.x) * q, look.high, a.z + (b.z - a.z) * q); inner.copy(tip).addScaledVector(side, -look.wide); tip.addScaledVector(side, look.wide);
        } }, now);
        const lean = new THREE.Quaternion().setFromAxisAngle(ACROSS, look.tilt), turn = lean.multiply(new THREE.Quaternion().setFromAxisAngle(UP, -flight.age / 1000 * look.turns * Math.PI * 2)), at = new THREE.Vector3(x, look.high, z);
        places[flight.item].push(new THREE.Matrix4().compose(at, turn, new THREE.Vector3(1, 1, 1).multiplyScalar(look.size)));
        if (flight.item !== 'silver_shield') continue;
        // It unfolds as the shield leaves the hand, and folds together again on its last piece home.
        const home = game.people.get(who)?.shown, near = flight.back && home ? clamp((Math.hypot(home.x - x, home.z - z) - 0.4) / 1.6) : 1, open = Math.min(1 - (1 - clamp(flight.age / Math.max(1, LIGHT.grows))) ** 3, near), one = domeAt(shown++);
        one.visible = open > 0.02; one.position.copy(at); one.quaternion.copy(turn); one.scale.setScalar(THROWS.silver_shield.wide * fight.bigOf(who) * LIGHT.size * (0.35 + 0.65 * open)); one.material.uniforms.uStrong!.value = LIGHT.strong * open * share();
      }
      actor(null);
      for (const item of ['silver_shield', 'acorn_shield'] as const) batches[item].place(places[item]);
      for (let i = shown; i < domes.length; i++) domes[i]!.visible = false;
    },
  };
}
export const shieldThrow = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
