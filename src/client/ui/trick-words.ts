// What an element does in its base on trial (rules/element-tricks.ts), in words of its own. Fire is as ever, with other numbers, so its text comes from those.
import { GLARE, GLOOM } from '../../rules/element-tricks';
import type { Element } from '../../rules/patchwork';

export const BASE_SAYS: { readonly [E in Element]?: () => string[] } = {
  shadow: () => ['each hit puts 1 Shadow on your target, without a maximum', `a shadow copies your hits on it for ${Math.round(GLOOM.copies * 100)}% of the damage`, `the copies are ${Math.round(GLOOM.grows * 100)}% stronger for each Shadow`, 'Shadow climbs while you keep hitting the same enemy, and fades fast once you stop'],
  radiance: () => ['each hit puts 1 Glow on every enemy it meets, without a maximum', 'hitting an enemy that glows lets light burst around it, stronger with all your Glow in it', `you and friends in the light get a buff from your weapon for ${GLARE.lasts / 1000} s`, 'friends also get a part of what touches your Radiance patch'],
};
