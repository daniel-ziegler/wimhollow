import { Group } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Gait as Walk } from '../src/client/view/moves/gait';

// The page's address, which the sliders look at.
vi.stubGlobal('__TRY__', '?alone');
const { Gait } = await import('../src/client/view/moves/gait');

type Figure = Parameters<Walk['put']>[0];
const figure = () => ({ up: new Group(), parts: Object.fromEntries(['left', 'right', 'body', 'head', 'armL', 'armR'].map(name => [name, new Group()])) }) as unknown as Figure;
const EACH = { seconds: 1 / 60, ahead: 1, side: 0, calm: 1, arms: true };

describe('walking', () => {
  it('leaves an arm alone that punches', () => {
    const who = figure(); who.parts.armR.rotation.x = -1.7;
    new Gait().put(who, { ...EACH, walking: true, stride: 1, raised: [0, 1] });
    expect(who.parts.armR.rotation.x).toBeCloseTo(-1.7);
  });
  it('comes to rest without rocking back', () => {
    const gait = new Gait(); let least = 1;
    for (let i = 0; i < 180; i++) { const who = figure(); gait.put(who, { ...EACH, walking: i < 60, stride: 0 }); if (i >= 60) least = Math.min(least, who.up.rotation.x); }
    expect(least).toBeGreaterThan(-0.075); // the small lean that the usual pose has already, taken back
  });
});
