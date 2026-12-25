// Tools for trying things out, and a lamp that shows how a feature is made: it is added once, has a state, and changes with time.
import { isItemId, isRecipeId } from '../items';
import type { Feature } from './feature';

const LAMP_MS = 60_000;

export const testing: Feature = {
  testing: true,

  open(adventure) {
    const { spawn } = adventure.land.map;
    if (!adventure.thingsOf('test_lamp').length) adventure.add('test_lamp', spawn.x + 2.5, spawn.z - 1.5);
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
  ask(adventure, player, { give, learn, empty }) {
    if (isItemId(give)) adventure.give(player, { [give]: 1 });
    if (isRecipeId(learn)) adventure.learn(learn);
    if (empty === true) adventure.take(player, adventure.bag(player));
  },
};
