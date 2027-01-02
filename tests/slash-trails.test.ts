// What trails behind a weapon, be it air, an element or fire, shows only while it really slashes: never while it is drawn back, brought home or carried over into the next slash. Tobias asked for this twice, and it came back once.
import * as THREE from 'three';
import { expect, it, vi } from 'vitest';
import { cutOf, isSlashing, soloOf } from '../src/client/view/features/combat';
import { BEGINS } from '../src/rules/features/turned';
import { moveIn, WEAPONS, type WeaponName } from '../src/rules/features/combat';

// The drawing asks for a page as it loads, but nothing here is drawn on one.
vi.hoisted(() => {
  const nothing: unknown = new Proxy(function () {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => 0 : key === 'length' ? 0 : key === Symbol.iterator ? [][Symbol.iterator] : nothing), apply: () => nothing, construct: () => nothing as object, set: () => true });
  for (const name of ['document', 'window', 'localStorage', 'sessionStorage', 'addEventListener', 'history', 'Image', 'AudioContext', 'HTMLElement']) if (!(name in globalThis)) Object.assign(globalThis, { [name]: nothing });
  Object.assign(globalThis, { __TRY__: '?alone', __ALPHA__: false, __LINK__: '', __BUILD__: '', __MADE__: 0, __PULL__: null, __MERGED__: [], matchMedia: () => ({ matches: false, addEventListener() {} }), location: { search: '', hash: '', href: 'http://localhost/', origin: 'http://localhost', host: 'localhost', hostname: 'localhost', pathname: '/' } });
});

/** A weapon that is slower than this part of its fastest moment is no longer slashing, or not yet. */
const SLOW = 0.15;
/** A heavy blow from above only gathers speed in its first moments, and its air is thin there. In milliseconds. */
const GATHERS = 32;
const tip = [new THREE.Vector3(), new THREE.Vector3()] as const, inner = new THREE.Vector3();

for (const weapon of Object.keys(WEAPONS) as WeaponName[]) it(weapon, () => {
  for (let move = 0; move < WEAPONS[weapon].moves.length; move++) for (const turned of BEGINS[weapon] ? [false, true] : [false]) {
    const wind = soloOf(weapon, move, turned).wind({}, { x: 0, z: 0 }, 0, 0, 1, null), { contact } = moveIn(weapon, move); if (!wind) continue;
    const fast = (ms: number) => { wind.at(ms - 2, tip[0], inner); wind.at(ms + 2, tip[1], inner); return tip[0].distanceTo(tip[1]); }, times: number[] = [];
    for (let ms = Math.ceil(wind.from) + GATHERS; ms <= wind.to - 12; ms += 4) times.push(ms);
    const speeds = times.map(fast), most = Math.max(...speeds), slow = times.filter((_, i) => speeds[i]! < most * SLOW);
    expect(slow, `${weapon}, move ${move + 1}: moments with a trail although it hardly moves`).toEqual([]);
    // It belongs to the blow, and not to the one before or after.
    expect(wind.from, `${weapon}, move ${move + 1}: begins before the blow lands`).toBeLessThan(contact); expect(wind.to, `${weapon}, move ${move + 1}: lasts until the blow lands`).toBeGreaterThan(contact - 40);
    expect(wind.from, `${weapon}, move ${move + 1}: none of the swing before`).toBeGreaterThanOrEqual(0);
    // An element and its fire keep to the same moments.
    const swing = { weapon, move, turned, dir: 0, at: 0, quick: 1 } as unknown as Parameters<typeof isSlashing>[0];
    if (!turned) { const cut = cutOf(weapon, move); expect([cut.from, cut.from + cut.for]).toEqual([wind.from, wind.to]); }
    expect(isSlashing(swing, wind.from - 5) || isSlashing(swing, wind.to + 60)).toBe(false); expect(isSlashing(swing, (wind.from + wind.to) / 2)).toBe(true);
  }
});
