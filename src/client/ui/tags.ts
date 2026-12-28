// The tags of the patchwork in words: what they are called, and what 2, 4 and 8 of one bring. The numbers are BONUS in rules/patchwork.ts.
import { LIGHTNING } from '../../rules/features/elements';
import { BONUS, TAG_STEPS, type Tag } from '../../rules/patchwork';
import { SPIRIT } from '../../rules/spirit';
import { percent, seconds } from './stats';

export const TAG_NAMES: Record<Tag, string> = { fire: 'Fire', lightning: 'Lightning', life: 'Life', wind: 'Wind', shadow: 'Shadow', radiance: 'Radiance' };
export const TAG_COLORS: Record<Tag, string> = { fire: '#f2803d', lightning: '#a79be0', life: '#6fbb5a', wind: '#6cc7bd', shadow: '#a65fe0', radiance: '#e8b52e' };
const tenth = (n: number) => Math.round(n * 10) / 10;
/** much: how many times as strong, with the Efficacy of the patches that count. */
export const bonusText = (tag: Tag, step: (typeof TAG_STEPS)[number], much = 1): string => {
  const { fire, lightning, life, wind, shadow, radiance } = BONUS, n = (value: number) => tenth(value * much), part = (value: number) => percent(value * much);
  switch (`${tag} ${step}` as const) {
    case 'fire 2': return SPIRIT.on ? `Burn does ${part(fire.hotter)} more damage.` : `Hits of your main hand Burn for ${part(fire.burns)} more damage.`;
    case 'fire 4': return `Burning enemies burst when they are defeated: ${n(fire.bursts.damage)} damage within ${fire.bursts.reach} tiles, and it ${SPIRIT.on ? 'puts Burn on them' : 'sets others on fire'}.`;
    case 'fire 8': return `Every swing that hits erupts in flames: ${part(fire.erupts.part)} of its damage to all enemies within ${fire.erupts.reach} tiles.`;
    case 'lightning 2': return `+${part(lightning.quicker)} Speed for all your gear.`;
    case 'lightning 4': return `Every ${lightning.bolt.hits}th hit of your main hand calls down a bolt: ${n(lightning.bolt.damage)} damage, and ${n(lightning.bolt.damage * LIGHTNING.part)} to ${LIGHTNING.jumps} more enemies.`;
    case 'lightning 8': return `In a fight, a storm follows you. Every ${seconds(lightning.storm.every)}, a bolt hits an enemy within ${lightning.storm.reach} tiles for ${n(lightning.storm.damage)} damage.`;
    case 'life 2': return `+${part(life.steals)} Life Steal for your main hand.`;
    case 'life 4': return `Each time you have healed ${life.blooms.health} health, yours or a friend’s, flowers burst around you: ${n(life.blooms.damage)} damage within ${life.blooms.reach} tiles.`;
    case 'life 8': return `In a fight, a garden blooms around you. Every ${seconds(life.garden.every)}, it heals you and friends within ${life.garden.reach} tiles for ${n(life.garden.heals)}, and deals ${n(life.garden.damage)} damage to enemies there.`;
    case 'wind 2': return `Wind strengthens other elements ${part(wind.mixes)} more.`;
    case 'wind 4': return `Up to ${wind.stacks} more stacks of Wind.`;
    case 'wind 8': return `Wind strengthens other elements ${part(wind.more)} more on top.`;
    case 'shadow 2': return `Shadow does ${part(shadow.stronger)} more.`;
    case 'shadow 4': return `Up to ${shadow.stacks} more stacks of Shadow.`;
    case 'shadow 8': return `Shadow does ${part(shadow.more)} more on top.`;
    case 'radiance 2': return `Radiance shines ${part(radiance.further)} further.`;
    case 'radiance 4': return `Up to ${radiance.stacks} more stacks of Radiance.`;
    case 'radiance 8': return `Radiance does ${part(radiance.more)} more damage.`;
  }
};
