// How a sword gets from the hand into its sheath on the back, and out again: the hand goes up beside the head, the blade
// tips back over the shoulder, and then it slides down into the sheath. So it never goes through whoever wears it.
import * as THREE from 'three';
import { kinOf } from '../../../rules/features/combat';
import { tuned } from '../../tune';

/** Swords, also the big ones. Anything else on a back isn't put into anything. */
export const isSheathed = (item: string) => kinOf(item) === 'thorn_sword' || kinOf(item) === 'greatsword' && item !== 'storm_staff';

/** Everything in the figure's own units and in radians. */
export const SHEATHING = tuned('moonsliver', 'Putting it away', { takes: 700, high: 40, aside: 15, slides: 13, tips: 1.95 }, {
  takes: ['How long it takes', 250, 1400], high: ['Hand goes up to', 28, 50], aside: ['Hand goes out to the side', 8, 24], slides: ['Slides into the sheath from', 0, 24], tips: ['Blade over the shoulder tips back', 1.2, 2.8],
});
/** The hand stays on the grip until this little is left of the way, when the sword is nearly in. */
export const LETS_GO = 0.26;
const SIDE = -0.2, BEHIND = -3, /** Nearly upright. */ STANDS = 1.45;
export const smooth = (t: number) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };
const angles = new THREE.Euler(), along = new THREE.Quaternion(), tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), spun = new THREE.Quaternion();
const axis = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), way = new THREE.Quaternion();

/** A blade that points this way. elev goes on past straight up, so that more than a quarter turn is over the shoulder. */
const pointing = (to: THREE.Quaternion, yaw: number, elev: number, roll: number) => to.setFromEuler(angles.set(-elev, yaw, 0, 'YXZ')).multiply(tilt).multiply(spun.setFromAxisAngle(UP, roll));

interface Worn { at: THREE.Vector3; turn: THREE.Quaternion }
/** The sheath's own direction as such angles, reached over the shoulder, and how the blade is turned in it. */
function anglesOf({ turn }: Worn) {
  axis.copy(UP).applyQuaternion(turn);
  const elev = Math.PI - Math.asin(axis.y), yaw = Math.atan2(-axis.x, -axis.z);
  pointing(along, yaw, elev, 0).invert().multiply(turn);
  return { yaw, elev, roll: 2 * Math.atan2(along.y, along.w) };
}
const known = new WeakMap<Worn, ReturnType<typeof anglesOf>>();

/** `thing` is where the hand holds it, and is taken back toward the sheath. drawn: from 0, in the sheath, to 1, in the hand.
 * yaw: where the blade goes. If a blow is drawn back so far that the blade points behind them, it stands up beside the head first and comes down behind them from there. The short way is through the chest. */
export function overHead(thing: THREE.Object3D, worn: Worn, drawn: number, yaw: number, turnedOn: (to: THREE.Quaternion, from: THREE.Quaternion, much: number, who: object) => void) {
  let end = known.get(worn); if (!end) known.set(worn, end = anglesOf(worn));
  const { slides, high, aside, tips } = SHEATHING, out = smooth((drawn - LETS_GO * 0.6) / 0.3), rises = smooth((drawn - 0.24) / 0.46), held = smooth((drawn - 0.46) / 0.54);
  const back = smooth((Math.abs(yaw) - 1.2) / 0.8), then = held + (smooth((drawn - 0.66) / 0.34) - held) * back;
  const to = (a: number, b: number) => a + (b - a) * rises;
  pointing(way, to(end.yaw, SIDE), to(end.elev, tips + (STANDS - tips) * back), end.roll * (1 - rises));
  // Out along the sheath first, and only then up and around.
  at.copy(worn.at).addScaledVector(axis.copy(UP).applyQuaternion(worn.turn), -slides * out).lerp(axis.set(-aside, high, BEHIND), rises);
  thing.position.lerpVectors(at, axis.copy(thing.position), held); thing.position.x -= Math.sin(held * Math.PI) * 3;
  turnedOn(thing.quaternion, way, then, thing);
}
