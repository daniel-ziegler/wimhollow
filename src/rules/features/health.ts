// How much health people have, and which hearts show it. Health can grow a lot, so better hearts take the place of plain ones.

/** How much of the greatest health each kind of heart adds. Each kind is worth five of the one before. */
export const HEART_KINDS = [
  { name: 'red', adds: 20 }, { name: 'honey gold', adds: 100 }, { name: 'moonlight', adds: 500 }, { name: 'starlight', adds: 2500 },
  { name: 'twilight', adds: 12_500 }, { name: 'rose gem', adds: 62_500 }, { name: 'midnight', adds: 312_500 }, { name: 'rainbow', adds: 1_562_500 },
] as const;
const FIRST = 5, MOST = 10;
/** Everyone starts with this much. */
export const FIRST_HEALTH = FIRST * HEART_KINDS[0].adds;

/** Every step of growing: first more red hearts, up to ten, and then a better one takes the place of one at a time. Best first. */
const STEPS: readonly { hearts: readonly number[]; health: number }[] = [
  ...Array.from({ length: MOST - FIRST + 1 }, (_, i) => Array<number>(FIRST + i).fill(0)),
  ...HEART_KINDS.slice(1).flatMap((_, kind) => Array.from({ length: MOST }, (_, i) => [...Array<number>(i + 1).fill(kind + 1), ...Array<number>(MOST - i - 1).fill(kind)])),
].map(hearts => ({ hearts, health: hearts.reduce((sum, kind) => sum + HEART_KINDS[kind]!.adds, 0) }));

/** The kinds of heart to show for a greatest health, by their place in HEART_KINDS. Each stands for an equal share of it, whatever its kind.
 * If better hearts held more, someone with 40% left would seem to have almost nothing. */
export const heartsFor = (most: number): readonly number[] => (STEPS.findLast(s => s.health <= most) ?? STEPS[0]!).hearts;
/** The greatest health with that many more hearts, or better ones. Fewer than 0 takes them away again. It stays between the first five and the very best. */
export const nextHealth = (most: number, hearts = 1): number =>
  STEPS[Math.max(0, Math.min(STEPS.length - 1, STEPS.findLastIndex(s => s.health <= most) + hearts))]!.health;
