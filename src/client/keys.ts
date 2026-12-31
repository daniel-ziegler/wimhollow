// The keys that work anywhere while playing. Each opens or does one thing, and tests/keys.test.ts says so when two features want the same one: V once opened Cooking and called the Spirit Mount.
export const KEY = { inventory: 'I', patchwork: 'P', crafting: 'C', cooking: 'O', professions: 'K', build: 'B', furnish: 'G', map: 'M', home: 'H', mount: 'V' } as const;
/** Whether this key was pressed. code: KeyboardEvent.code. */
export const isFor = (code: string, what: keyof typeof KEY): boolean => code === `Key${KEY[what]}`;
