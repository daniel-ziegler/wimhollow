// Sounds whose files may not lie in the repository, which is public: bought ones, and ones made with a tool whose terms forbid handing out the files. The team puts them on the server at /sounds, and the game plays on without any that isn't there.
export const SOUNDS_PATH = '/api/sounds';
/** Where the family code or Claude's key puts one: ?id=<one of these>, with the MP3 as the body. */
export const SOUND_FILES = {
  'gem-fruit': 'Picking a gem fruit',
  branch: 'Picking up a branch',
  craft: 'Crafting at the workbench',
  door: 'Opening a door',
  puzzle: 'Solving a puzzle',
  'sword-hit': 'Sword hit',
  hog: 'Petting a thistlehog',
  forest: 'Forest by day, in the background',
  hollow: 'Mushroom Hollow, in the background',
} as const;
export type SoundFile = keyof typeof SOUND_FILES;
export const isSoundFile = (id: unknown): id is SoundFile => typeof id === 'string' && Object.hasOwn(SOUND_FILES, id);
/** The largest file, in bytes. As text it has to fit into one row, which holds 2 MB. */
export const MOST_SOUND = 1_400_000;
/** Whether it begins like an MP3. */
export const isMp3 = (bytes: Uint8Array) => bytes.length > 100 && ((bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) || (bytes[0] === 0xff && (bytes[1]! & 0xe6) === 0xe2));
/** Which files the server has, each with its number. A changed file has a new one. */
export type SoundList = { readonly [F in SoundFile]?: number };
/** Reads the list out of whatever a server answered. One without these files may send its page instead, and then there are none. */
export const readSoundList = (text: string): SoundList => {
  let list: unknown;
  try { list = JSON.parse(text); } catch { return {}; }
  return typeof list === 'object' && list !== null ? Object.fromEntries(Object.entries(list).filter(([id, n]) => isSoundFile(id) && Number.isSafeInteger(n))) : {};
};
/** Many at once, in one file that is handed around: each as base64. */
export const PACK = 'wimhollow-sounds';
