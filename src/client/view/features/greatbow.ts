// The Emberwood Greatbow, while its owner draws: a thin line on the ground shows the arrow's way, with a ring around every enemy on it, so that people see when a row is good. Only for oneself.
// Its arrows are in bow.ts, how it is drawn in bow-pose.ts, and its rules in rules/features/greatbow.ts.
import * as THREE from 'three';
import { BOW } from '../../../rules/features/bow';
import { WEAPONS } from '../../../rules/features/combat';
import { clamp } from '../../../rules/numbers';
import { fightOf, msOf } from '../../fight';
import type { Game } from '../../game';
import { css, NIGHT_LIGHT, NIGHTGLASS } from '../../makings/nightglass';
import { Ribbon } from '../../pack/vine';
import { looseAt } from './bow-pose';
import type { FeatureView, Scene } from './scene';

/** The line begins so far from its owner, fades out toward its end, and lies so high, in tiles. */
const STARTS = 0.9, LOW = 0.05, SHOWS = 20, MOST_RINGS = 8, WIDE = BOW.heavy.wide;
const COLORS = [css(NIGHTGLASS.GLASS), css(NIGHT_LIGHT[1]), css(NIGHT_LIGHT[2])], DOWN = new THREE.Vector3(0, -1, 0);

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), line = new Ribbon(COLORS, 1), rings = Array.from({ length: MOST_RINGS }, () => new Ribbon(COLORS, 1, 28)), all = [line, ...rings];
  for (const { mesh } of all) { mesh.visible = false; group.add(mesh); }
  let shown = 0, last = 0;
  return {
    group,
    frame(now) {
      const swing = fight.swings.get(game.you), ms = swing ? msOf(swing, now) : 0, draws = swing?.weapon === 'emberwood_greatbow' && fight.busy(game.you, now) && !fight.down.has(game.you) && ms < looseAt(swing.weapon, swing.move);
      shown = clamp(shown + (draws ? 1 : -1) * Math.min(100, now - last) / 110); last = now;
      if (!draws || shown <= 0) { if (shown <= 0) for (const { mesh } of all) mesh.visible = false; else for (const { mesh } of all) mesh.material.opacity = shown * 0.6; return; }
      const { x, z } = game.position, sin = Math.sin(swing.dir), cos = Math.cos(swing.dir), reach = Math.min(SHOWS, WEAPONS.emberwood_greatbow.reach * fight.bigOf(game.you));
      let far = STARTS; while (far < reach && !game.land.stopsShot(x + sin * (far + 0.2), z + cos * (far + 0.2), 0.06, true)) far += 0.2;
      line.show(q => new THREE.Vector3(x + sin * (STARTS + (far - STARTS) * q), LOW, z + cos * (STARTS + (far - STARTS) * q)), 0, 1, q => 0.075 * (1 - q * 0.6), DOWN);
      let n = 0;
      for (const imp of fight.imps.values()) {
        if (n >= MOST_RINGS || !fight.standing(imp)) continue;
        const dx = imp.x - x, dz = imp.z - z, on = dx * sin + dz * cos;
        if (on < 0 || on > far || Math.abs(dx * cos - dz * sin) > WIDE) continue;
        rings[n++]!.show(q => new THREE.Vector3(imp.x + Math.sin(q * Math.PI * 2) * 0.5, LOW, imp.z + Math.cos(q * Math.PI * 2) * 0.5), 0, 1, () => 0.055, DOWN);
      }
      all.forEach(({ mesh }, i) => { mesh.visible = i <= n; mesh.material.opacity = shown * 0.6; });
    },
  };
}
export const greatbow = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
