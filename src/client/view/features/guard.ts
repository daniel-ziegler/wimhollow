// What everyone has in their off-hand, and who has aggro (aggro-marks.ts).
import * as THREE from 'three';
import type { GuardNews } from '../../../rules/features/guard';
import { isQuiver, isShield } from '../../../rules/items';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { AggroMarks } from './aggro-marks';
import type { FeatureView, Scene } from './scene';

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), aggro = new AggroMarks(game); group.add(aggro.group);
  return {
    group, early: true, first: () => aggro.samples(),
    welcome() { aggro.clear(); },
    news(news) { const m = news as GuardNews; aggro.hear(m.aggro ?? []); fight.offhand = new Map(m.offhand); },
    frame(now) {
      for (const person of game.people.values()) {
        const item = fight.offhandOf(person.id);
        // A quiver hangs on the back and leaves the hand free.
        person.quiver = isQuiver(item) ? item : null;
        person.off = isShield(item) || person.quiver ? null : item;
        // As a weapon it is in the other hand, and combat.ts moves it.
        person.shield = isShield(item) ? { up: 0, hit: 0 } : null;
      }
      aggro.frame(now);
    },
  };
}

export const guard = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
