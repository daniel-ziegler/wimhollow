// GLOOM='grows=0.05,fades=0.3' tries other numbers for the new Shadow, GLARE= for Radiance and BLAZE= for Fire. Import this first: elementals.ts reads some of them as it loads.
import { BLAZE, GLARE, giftOf, GLOOM } from '../../src/rules/element-tricks';

for (const [name, numbers] of Object.entries({ GLOOM, GLARE, BLAZE }) as [string, Record<string, number>][])
  for (const one of (process.env[name] ?? '').split(',').filter(Boolean)) { const [key, value] = one.split('=') as [string, string]; if (!(key in numbers)) throw new Error(`no ${key} in ${name}`); numbers[key] = Number(value); }
// GIFT=0.08 is how much stronger the buff of Radiance makes people, with every weapon that gives this one or quicker attacks.
if (process.env.GIFT) { Object.assign(giftOf('moonsliver'), { stronger: Number(process.env.GIFT) }); Object.assign(giftOf('harvest_sickle'), { quicker: Number(process.env.GIFT) }); }
