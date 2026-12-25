// Which worlds exist, and the land each one is made of.
import { forest } from './forest';
import { withHollow } from './hollow';
import { valley, type WorldMap } from './map';

/** A saved world remembers its land by name, so never change what a name makes once people have been there. Add a new name. */
export const LANDS = {
  'valley-1': valley,
  'forest-1': () => forest(20261225),
  /** The same forest with the Mushroom Hollow south-east of the start. */
  'forest-2': () => withHollow(forest(20261225)),
} as const satisfies Record<string, () => WorldMap>;
export type LandName = keyof typeof LANDS;
export const isLandName = (value: unknown): value is LandName => typeof value === 'string' && Object.hasOwn(LANDS, value);

/** The land a new world starts with. `main` is the family's world. The others are for trying things, and each has a save of its own. */
export const WORLDS = { main: 'valley-1', forest: 'forest-1', prototype: 'forest-1', hollow: 'forest-2' } as const satisfies Record<string, LandName>;
export type WorldName = keyof typeof WORLDS;
/** Worlds with the prototype's features: bags, Use, crafting and so on. `testing` adds the tools that hand out any item. */
export const ADVENTURES: { readonly [W in WorldName]?: { testing: boolean } } = { prototype: { testing: true }, hollow: { testing: true } };
export const isWorldName = (value: unknown): value is WorldName => typeof value === 'string' && Object.hasOwn(WORLDS, value);
