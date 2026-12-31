// How far a blow at a tree is good, beside where it is perfect. On rocks the closing ring shows both by itself.
export type Mark = 'perfect' | 'good' | 'bad';
export const MARKS = { good: 0x7fe8d2 } as const;
/** What it is this far beside the middle, in milliseconds, or in any other measure that all three share. */
export const markAt = (off: number, perfect: number, right: number): Mark => (Math.abs(off) <= perfect ? 'perfect' : Math.abs(off) <= right ? 'good' : 'bad');
/** good: the track shows in teal how far a blow is good. Without it, it is as it was before. Only the page for crafting changes it, to compare the two. */
export const treeSign = { good: true };
