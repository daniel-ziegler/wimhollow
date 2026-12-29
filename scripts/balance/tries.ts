// Other numbers for what elements do, only for the simulation: TRY='shadow.marks.part=0.005,shadow.marks.copies=0.3' in front of the command. Import this first.
import '../../src/rules/features/combat';
import { LASTING } from '../../src/rules/features/kinds/lasting';
import { ELEMENTALS } from '../../src/rules/elementals';
import type { Element } from '../../src/rules/patchwork';

for (const line of (process.env.TRY ?? '').split(',').filter(Boolean)) {
  const [path, value] = line.split('=') as [string, string], [element, ...keys] = path.split('.'), last = keys.pop()!;
  (keys.reduce((o, k) => (o as Record<string, object>)[k]!, ELEMENTALS[element as Element].hold as object) as Record<string, number>)[last] = Number(value);
}
// LASTS=1 gives enemies the health of kinds/lasting.ts, and LASTS=1.2,1.4,1.6,1.8 other numbers for its four steps.
export const lasting = !!process.env.LASTS;
const steps = (process.env.LASTS ?? '').split(',').map(Number);
if (steps.length === 4) LASTING.by = LASTING.by.map(([from, times], i) => [from, i ? steps[i - 1]! : times] as const);
