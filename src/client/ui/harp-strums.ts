// The strums of the Moonwood Harp, one for each song: four strings of a real harp, one shortly after the other. features/harp-strums/SOURCES.md says where they are from.
import dance from './features/harp-strums/dance.mp3?url';
import guard from './features/harp-strums/guard.mp3?url';
import heal from './features/harp-strums/heal.mp3?url';
import run from './features/harp-strums/run.mp3?url';

/** In the order of SONGS in rules/songs.ts. */
const strums: (AudioBuffer | undefined)[] = [];
let begun: Promise<unknown> | null = null;
/** Fetches them, once. Nobody waits for them: until they are there the harp is silent. */
export const fetchStrums = (audio: BaseAudioContext): Promise<unknown> => (begun ??= Promise.all([run, dance, guard, heal].map(async (url, song) => {
  const answer = await fetch(url); if (answer.ok) strums[song] = await audio.decodeAudioData(await answer.arrayBuffer());
})).catch(() => { begun = null; }));
export const strumOf = (song: number): AudioBuffer | undefined => strums[song];
