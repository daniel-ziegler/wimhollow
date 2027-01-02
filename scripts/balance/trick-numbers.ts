// GLOOM='grows=0.05,fades=0.3' tries other numbers for the new Shadow. Import this first: elementals.ts reads some of them as it loads.
import { GLOOM } from '../../src/rules/element-tricks';

for (const one of (process.env.GLOOM ?? '').split(',').filter(Boolean)) { const [key, value] = one.split('=') as [keyof typeof GLOOM, string]; if (!(key in GLOOM)) throw new Error(`no ${key}`); GLOOM[key] = Number(value); }
