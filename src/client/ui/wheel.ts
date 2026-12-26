// The scroll wheel as single turns: one for each notch of a mouse wheel, and one for each swipe on a trackpad, which goes on sending for a while after the fingers are gone.

/** How long nothing may come before the next swipe begins, in milliseconds. */
const REST = 120;
/** How far a swipe goes before it counts, in pixels. */
const LEAST = 4;

/** Gives 1 for a turn down, -1 for one up, and 0 for what doesn't count. */
export function wheelTurns(): (e: WheelEvent) => -1 | 0 | 1 {
  let last = -Infinity, far = 0, turned = false;
  return e => {
    if (!e.deltaY || e.ctrlKey) return 0;
    const swipes = e.timeStamp - last < REST;
    // Browsers report a notch as a whole 120 here, or in lines instead of pixels.
    const { wheelDeltaY } = e as WheelEvent & { wheelDeltaY?: number };
    if (!swipes && (e.deltaMode !== 0 || (wheelDeltaY && wheelDeltaY % 120 === 0))) return e.deltaY > 0 ? 1 : -1;
    last = e.timeStamp;
    if (!swipes) { far = 0; turned = false; }
    far += e.deltaY;
    if (turned || Math.abs(far) < LEAST) return 0;
    turned = true;
    return far > 0 ? 1 : -1;
  };
}
