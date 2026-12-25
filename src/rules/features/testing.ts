// Tools for trying things out, and a lamp that shows how a feature is made: it is added once, has a state, and changes with time.
import { isItemId, isRecipeId, ITEM_IDS, RECIPE_IDS } from '../items';
import { isThingKind, thingInfo } from '../things';
import type { Feature } from './feature';

const LAMP_MS = 60_000, MOST_THINGS = 300;

export const testing: Feature = {
  testing: true,

  open(adventure) {
    const { spawn } = adventure.land.map;
    if (!adventure.thingsOf('test_lamp').length) adventure.add('test_lamp', spawn.x - 1, spawn.z - 2.5);
  },
  step(adventure) {
    for (const lamp of adventure.thingsOf('test_lamp'))
      if (lamp.state.lit && adventure.now >= Number(lamp.state.until)) adventure.change(lamp, { lit: false });
  },
  use: {
    test_lamp(adventure, player, lamp) {
      adventure.change(lamp, { lit: !lamp.state.lit, until: adventure.now + LAMP_MS });
      if (lamp.state.lit) adventure.say(player, 'The lamp will burn for a minute.');
    },
  },
  ask(adventure, player, { give, learn, empty, all, put, remove }) {
    if (isItemId(give)) adventure.give(player, { [give]: 1 });
    if (isRecipeId(learn)) adventure.learn(learn);
    if (all === true) {
      adventure.give(player, Object.fromEntries(ITEM_IDS.map((id, i) => [id, 1 + (i % 3)])));
      for (const id of RECIPE_IDS) adventure.learn(id);
    }
    if (empty === true) adventure.take(player, adventure.bag(player));
    if (isThingKind(put)) {
      const x = player.x + Math.sin(player.facing) * 1.3, z = player.z + Math.cos(player.facing) * 1.3, spot = adventure.spotFor(put, x, z);
      if (spot && adventure.things.size < MOST_THINGS) {
        adventure.clearGround(spot.x, spot.z);
        // Walls and doors go across the way you face.
        adventure.add(put, spot.x, spot.z, 'turn' in thingInfo(put).state ? { turn: Math.abs(Math.round(player.facing / (Math.PI / 2))) % 2 } : {});
      } else adventure.say(player, 'There’s no room in front of you.');
    }
    if (remove === true) {
      const far = (t: { x: number; z: number }) => Math.hypot(t.x - player.x, t.z - player.z);
      const nearest = [...adventure.things.values()].filter(t => far(t) < 2.5).sort((a, b) => far(a) - far(b))[0];
      if (nearest) adventure.remove(nearest); else adventure.say(player, 'There’s nothing next to you.');
    }
  },
};
