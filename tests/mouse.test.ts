// When you look at the mouse, and when you look where you walk instead.
import { describe, expect, it } from 'vitest';
import { Mouse, RESTS_AFTER } from '../src/client/mouse';

describe('a mouse that rests', () => {
  it('is let go of after a while, until it really moves or is pressed', () => {
    const mouse = new Mouse();
    expect(mouse.follows(0)).toBe(false);
    mouse.move(100, 100, 0);
    expect([mouse.follows(RESTS_AFTER - 1), mouse.follows(RESTS_AFTER)]).toEqual([true, false]);
    mouse.move(103, 100, 5000); expect(mouse.follows(5000)).toBe(false);
    mouse.move(106, 100, 5100); mouse.move(109, 100, 5200); expect(mouse.follows(5200)).toBe(true);
    mouse.press(109, 100, 9000); expect(mouse.follows(9000)).toBe(true);
  });
  it('is followed while a button is held, and a while longer', () => {
    const mouse = new Mouse();
    mouse.press(100, 100, 0); expect(mouse.follows(9000)).toBe(true);
    mouse.release(9000); expect([mouse.follows(9000 + RESTS_AFTER - 1), mouse.follows(9000 + RESTS_AFTER)]).toEqual([true, false]);
  });
  it('is let go of at once after a puzzle, and when a finger takes over', () => {
    const mouse = new Mouse();
    mouse.move(100, 100, 0); mouse.rest(); expect(mouse.follows(1)).toBe(false);
    mouse.move(102, 100, 100); expect(mouse.follows(100)).toBe(false);
    mouse.move(140, 100, 200); expect(mouse.follows(200)).toBe(true);
    mouse.gone(); expect([mouse.at, mouse.follows(200)]).toEqual([null, false]);
  });
});
