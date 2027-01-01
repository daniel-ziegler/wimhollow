// The bolts on the Rose Quartz Crossbow, wherever it is drawn: each quick shot takes one off its side, the big one lies in the groove, and all are there again once it is wound.
// Its moves are in crossbow-pose.ts, its shape in view/gear/emberwood-crossbow.ts, and what flies in bow.ts.
import * as THREE from 'three';
import { WEAPONS } from '../../../rules/features/combat';
import { clamp } from '../../../rules/numbers';
import { fightOf, msOf } from '../../fight';
import type { Game } from '../../game';
import { boltShape } from '../gear/emberwood-crossbow';
import { carriedOn, onWeapon } from '../people';
import { woundBy } from './crossbow-pose';
import type { FeatureView, Scene } from './scene';

/** How often the crank clicks until it is wound. */
const CLICKS = 7;
const LAST = WEAPONS.emberwood_crossbow.moves.length - 1;

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), worn = new Map<number, { on: THREE.Group; bolts: THREE.Mesh[]; /** How many clicks of the crank were heard. */ clicks: number }>(), paint = new THREE.MeshBasicMaterial({ vertexColors: true });
  let shapes: THREE.BufferGeometry[] | null = null;
  const wornBy = (who: number) => {
    const had = worn.get(who); if (had) return had;
    shapes ??= [...Array.from({ length: LAST }, (_, i) => i), -1].map(i => onWeapon(boltShape(i)));
    const on = new THREE.Group(), bolts = shapes.map(shape => new THREE.Mesh(shape, paint)); on.matrixAutoUpdate = false; on.add(...bolts);
    // Where it is stands only once everyone is posed.
    on.updateMatrixWorld = () => { const has = carriedOn.get(who); if (!has) return; has.joint.updateWorldMatrix(true, false); on.matrixWorld.copy(has.joint.matrixWorld); for (const c of on.children) c.matrixWorld.copy(on.matrixWorld); };
    group.add(on); const own = { on, bolts, clicks: 0 }; worn.set(who, own); return own;
  };
  return {
    group,
    welcome() { for (const { on } of worn.values()) group.remove(on); worn.clear(); },
    frame(now) {
      for (const [who, { on }] of [...worn]) if (!game.people.has(who)) { group.remove(on); worn.delete(who); }
      for (const person of game.people.values()) {
        const holds = person.holds === 'emberwood_crossbow' && carriedOn.has(person.id);
        if (!holds) { const had = worn.get(person.id); if (had) had.on.visible = false; continue; }
        const own = wornBy(person.id), { on, bolts } = own, swing = fight.swings.get(person.id), ms = swing ? msOf(swing, now) : 1e9;
        on.visible = true;
        // How many quick ones are off, and whether the big one is.
        let off = 0, big = false, back = 0;
        if (swing?.weapon === 'emberwood_crossbow' && fight.busy(person.id, now)) {
          const gone = ms >= WEAPONS.emberwood_crossbow.moves[Math.min(swing.move, LAST)]!.contact;
          if (swing.move < LAST) off = swing.move + Number(gone);
          else if (swing.move === LAST) { off = LAST; big = gone; back = gone ? woundBy(ms) : 0; }
        }
        const clicks = back > 0 ? Math.ceil(back * CLICKS) : 0;
        if (clicks > own.clicks) fight.note({ t: 'bow', does: 'winds', by: person.id, x: person.shown.x, z: person.shown.z, dir: 0, n: clicks });
        own.clicks = clicks;
        bolts.forEach((bolt, i) => { bolt.visible = i === LAST ? !big || back >= 1 : i >= off || clamp(back) * (LAST + 0.5) > i + 0.5; });
      }
    },
  };
}
export const emberwoodCrossbow = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
