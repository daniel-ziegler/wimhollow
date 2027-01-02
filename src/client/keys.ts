// The keys that work anywhere while playing. Each opens or does one thing, and tests/keys.test.ts says so when two features want the same one: V once opened Cooking and called the Spirit Mount. Only R has two meanings: whatever turns a piece (building, something in hand, the patchwork) is asked first, and otherwise it calls the mount.
export const KEY = { inventory: 'I', patchwork: 'P', crafting: 'C', cooking: 'O', professions: 'K', build: 'B', furnish: 'G', map: 'M', home: 'H', mount: 'R' } as const;
/** Whether this key was pressed. code: KeyboardEvent.code. */
export const isFor = (code: string, what: keyof typeof KEY): boolean => code === `Key${KEY[what]}`;

/** The keys of the pages for trying things and of comments, as KeyboardEvent.code. The game uses none of them anywhere, not even in a window or with Control: B once built and dictated at once. The game has nearly every letter, so most of these are beside them. tests/keys.test.ts compares them with every key that the game listens to. */
export const LAB = { note: 'KeyN', dictate: 'KeyU', hide: 'KeyL', slow: 'BracketLeft', pause: 'Backslash', step: 'BracketRight' } as const;
/** Those of the page for sounds, which has neither slow motion nor these comments. */
export const SOUND_KEYS = { before: 'BracketLeft', next: 'BracketRight', hear: 'Backslash', compare: 'Quote', fight: 'Semicolon', alone: 'Backquote' } as const;
const SIGNS: Record<string, string> = { BracketLeft: '[', BracketRight: ']', Backslash: '\\', Quote: "'", Semicolon: ';', Backquote: '`' };
/** What stands on such a key, for its button. */
export const signOf = (code: string): string => SIGNS[code] ?? code.replace('Key', '');
