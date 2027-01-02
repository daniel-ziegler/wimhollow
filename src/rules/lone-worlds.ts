// Worlds that only run in one page and never on a server, for trying things. Nobody's save is in them, and the page leaves out what can't come up there.
export const LONE_WORLDS = ['meadow', 'grove', 'yard', 'rising', 'isles', 'camped', 'country', 'wakeroom'] as const;
export const isLone = (world: unknown): boolean => (LONE_WORLDS as readonly unknown[]).includes(world);
