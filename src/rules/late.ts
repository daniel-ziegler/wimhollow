// Blows that arrive late together, because the connection or the server stood still, still count as the ones people made.

/** How late a blow may arrive, in milliseconds. */
const LATE = 500;
/** From when the wait for the next blow counts. waits: how long this one had to wait after the one before, whose moment is `from`. Whoever strikes too fast all the time gets no more blows than before. */
export const countsFrom = (from: number, waits: number, now: number) => Math.max(from + waits, now - LATE);
