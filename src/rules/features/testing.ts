// Tools for trying things out, and a lamp that shows how a feature is made: it is added once, has a state, and changes with time.
import { hasPacks } from '../packs-trial';
import { isItemId, isRecipeId, itemsOf, recipesOf } from '../items';
import type { Adventure } from '../adventure';
import { isThingKind } from '../things';
import { BOSS_KINDS, bossesOf, hurryBoss } from './bosses';
import { topple } from './cairns';
import { isRiding } from './canoe';
import { bring } from './riding';
import { drainPlayer, growHealth, healthOf, hurtPlayer, isDown, spawnFoe } from './combat';
import { forgetEnding } from './ending';
import { giveNeedle } from './patchwork';
import { layEarly } from './finds';
import type { Feature } from './feature';
import { plainOf, IMP_KIND_IDS } from './kinds';
import { startOver } from './puzzle';
import { hitToad, hurryToad, TOAD, toadOf, wakeToad } from './toad';
import { countAs } from './waves';

/** What someone types to reset the whole world, and what the browser then sends as `world`. The rules can't do that from inside: room.ts and alone.ts do. */
export const RESET_WORD = 'RESET';
export const WAS_RESET = 'The world was reset. Everything is new again.';
/** Whether an `ask` for this feature is that one. */
export const asksReset = (feature: string, ask: Record<string, unknown>) => feature === 'testing' && ask.world === RESET_WORD;
/** The same for bringing back the world from before the last reset. */
export const RETURN_WORD = 'BACK';
export const WAS_RETURNED = 'The world from before the last reset is back.';
export const asksReturn = (feature: string, ask: Record<string, unknown>) => feature === 'testing' && ask.world === RETURN_WORD;

const LAMP_MS = 60_000, MOST_THINGS = 600;

/** Where the lamp stands in a new world. */
export const lampSpot = ({ land: { map: { spawn } } }: Adventure) => ({ x: spawn.x - 1, z: spawn.z - 2.5 });

export const testing: Feature = {
  testing: true,

  open(adventure) {
    const { x, z } = lampSpot(adventure);
    // Not where a ruin is, because people would take it for something that belongs there.
    if (!adventure.thingsOf('test_lamp').length && !adventure.thingsOf('ruin').length) adventure.add('test_lamp', x, z);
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
  ask(adventure, player, { give, take, kit, learn, empty, all, put, remove, players, grow, boss, foe, gardens, cairns, go, weak, hurts }) {
    // To the middle of a subbiome, which the browser looks for (client/subbiomes.ts). Only onto open ground.
    if (typeof go === 'object' && go !== null && !isDown(adventure, player) && !isRiding(adventure, player)) {
      const { x, z } = go as Record<string, unknown>;
      if (typeof x === 'number' && typeof z === 'number' && Number.isFinite(x) && Number.isFinite(z) && adventure.land.isFree(x, z)) { bring(adventure, player, { x, z }); layEarly(adventure); }
    }
    if (typeof players === 'number' && Number.isInteger(players) && players >= 1 && players <= 8) countAs(adventure, players);
    if (isItemId(give) && itemsOf(adventure.gear, hasPacks(adventure)).includes(give)) { if (give === 'needle') giveNeedle(adventure, player); else adventure.give(player, { [give]: 1 }); }
    if (isItemId(take)) adventure.take(player, { [take]: 1 });
    if (kit === true) adventure.give(player, adventure.bag(player).builders_wand ? { branch: 40 } : { builders_wand: 1, branch: 40 });
    if (isRecipeId(learn) && recipesOf(adventure.gear, hasPacks(adventure)).includes(learn)) adventure.learnAll(learn);
    if (all === true) {
      adventure.give(player, Object.fromEntries(itemsOf(adventure.gear, hasPacks(adventure)).map((id, i) => [id, 1 + (i % 3)])));
      for (const id of recipesOf(adventure.gear, hasPacks(adventure))) adventure.learnAll(id);
    }
    if (empty === true) adventure.take(player, adventure.bag(player));
    if (grow === 1 || grow === 10 || grow === -1 || grow === -10) growHealth(adventure, player, grow);
    if ((boss === true || boss === 'weak') && !wakeToad(adventure, player) && boss === true) adventure.say(player, 'The Wartlock is already in a fight.');
    if (boss === 'weak') {
      // Two hits with the sword are left, and then it counts as their first win.
      forgetEnding(adventure, player);
      hitToad(adventure, player, (toadOf(adventure)?.health ?? 0) - 10 + TOAD.armor, 0);
    }
    // A blow that takes this share of your health, or the same without a blow, to see how that shows (/?test=own-hit).
    if (typeof hurts === 'object' && hurts !== null) {
      const { share, dir, drips } = hurts as Record<string, unknown>, { most, health } = healthOf(adventure, player);
      if (typeof share === 'number' && share > 0 && share <= 1 && typeof dir === 'number' && Number.isFinite(dir) && health > 1) { const takes = Math.min(health - 1, most * share); if (drips === true) drainPlayer(adventure, player, takes); else hurtPlayer(adventure, player, takes, dir); }
    }
    // The next blow beats them, to see what comes then.
    if (weak === true) for (const one of bossesOf(adventure)) one.health = Math.min(one.health, 1);
    if (boss === 'home') hurryToad(adventure);
    if (adventure.gear) for (const kind of BOSS_KINDS) if (boss === kind) hurryBoss(adventure, kind);
    const kind = IMP_KIND_IDS.find(id => id === foe);
    if (kind) {
      // First from the top of the screen, where trees don't hide it.
      const angles = Array.from({ length: 12 }, (_, i) => Math.PI * 1.25 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 6);
      if (!angles.some(a => spawnFoe(adventure, kind, player.x + Math.sin(a) * 4, player.z + Math.cos(a) * 4))) adventure.say(player, `There’s no room for ${plainOf(kind).some.toLowerCase()} here.`);
    }
    if (gardens === true) startOver(adventure);
    if (cairns === true) topple(adventure);
    if (isThingKind(put)) {
      const x = player.x + Math.sin(player.facing) * 1.3, z = player.z + Math.cos(player.facing) * 1.3, spot = adventure.spotFor(put, x, z);
      if (spot && adventure.things.size < MOST_THINGS) {
        adventure.clearGround(spot.x, spot.z);
        adventure.add(put, spot.x, spot.z, spot.turn === undefined ? {} : { turn: spot.turn });
      } else adventure.say(player, 'There’s no room in front of you.');
    }
    if (remove === true) {
      const far = (t: { x: number; z: number }) => Math.hypot(t.x - player.x, t.z - player.z);
      const nearest = [...adventure.things.values()].filter(t => far(t) < 2.5).sort((a, b) => far(a) - far(b))[0];
      if (nearest) adventure.remove(nearest); else adventure.say(player, 'There’s nothing next to you.');
    }
  },
};
