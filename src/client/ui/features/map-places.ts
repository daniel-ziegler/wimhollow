// The places that the map marks from the start, each with an icon and a short name: bosses, puzzles and big landmarks.
// To put your own there, add a function to PLACES. The map draws the icon, and shows the name when someone points at it or taps it.
import { placeOf } from '../../../rules/features/cairns';
import { folkPlaces } from '../../../rules/features/folk';
import { puzzlesAt } from '../../../rules/features/puzzle-places';
import type { ImpKind } from '../../../rules/features/kinds';
import { ruinOf } from '../../../rules/features/ruin';
import { fromMountain } from '../../../rules/mountain';
import { fallsAt } from '../../../rules/waterfall';
import { FENCINGS } from '../../fencing';
import type { Game } from '../../game';
import { hasUsed, shrineFor } from '../../levels';
import type { IconName } from './map-icons';

export interface MapPlace {
  x: number; z: number;
  /** One from map-icons.ts. */
  icon: IconName;
  name: string;
  /** One short sentence under the name, such as what wakes a boss. Leave it out when the name says enough, and never give away a puzzle. */
  line?: string;
  /** A bigger icon. */
  boss?: true;
  /** Shows only once you have been there, for what people should come across. */
  found?: true;
  /** You are told to go there now. So it shows even where you haven't been, and at the edge of the small map while it is further away. */
  wanted?: boolean;
  /** Paler, for what is finished or used up. */
  faded?: boolean;
}

const REGION_ICONS: { readonly [K in ImpKind]?: IconName } = { imp: 'camp', cub: 'thistle', hive: 'honey', totter: 'caps', whirl: 'spin', bellstilt: 'bell' };
/** Each gives the places of one kind, as they are now. It is asked 10 times a second, so keep it quick. Where two icons would lie on top of each other, only the one that comes first here shows. */
export const PLACES: readonly ((game: Game) => readonly MapPlace[])[] = [
  ({ gear, land: { map: { mantis } } }) => (gear && mantis ? [{ x: mantis.x, z: mantis.z, icon: 'seamantis', name: 'The Seamantis', line: 'A Golden Thimble wakes her.', boss: true }] : []),
  ({ gear, land: { map: { ram } } }) => (gear && ram ? [{ x: ram.x, z: ram.z, icon: 'bellwether', name: 'The Bellwether', line: 'A Sky Bell wakes it.', boss: true }] : []),
  ({ gear, land: { map: { boss } } }) => (boss ? [{ x: boss.x, z: boss.z, icon: 'wartlock', name: 'The Wartlock', line: gear ? 'A Waking Coal wakes it.' : 'A sword wakes it.', boss: true }] : []),
  // The gardens in the forest stay a surprise until the way there opens.
  ({ land: { things } }) => {
    const boards = new Set<unknown>();
    for (const thing of things.values()) if (thing.kind === 'garden') boards.add(thing.state.board);
    return FENCINGS.filter(f => f.open && boards.has(f.garden.id)).map(({ garden: { x, z }, solved }) => ({ x, z, icon: 'garden' as const, name: 'Fence puzzle', faded: solved, ...(solved && { line: 'Solved.' }) }));
  },
  // Worlds with gear have several.
  ({ land: { things } }) => [...things.values()].filter(t => t.kind === 'cairns').map(thing => {
    const { x, z, state: { solved, step } } = thing, place = placeOf(thing), all = puzzlesAt(place), done = all.filter(puzzle => Number(puzzle.split(':')[1] ?? Infinity) < Number(step)).length;
    return { x, z, icon: 'cairns' as const, name: 'Stone puzzle', faded: solved === true, ...(solved === true ? { line: 'Solved.' } : all.length > 1 && { line: `${done} of ${all.length} solved. Each teaches a recipe.` }) };
  }),
  // Bright while you can still use them, and pale after that.
  game => { const next = shrineFor(game); return [...game.land.things.values()].filter(t => t.kind === 'shrine').map(shrine => { const used = hasUsed(game, shrine); return { x: shrine.x, z: shrine.z, icon: 'shrine', name: 'Shrine', line: used ? 'You have used it.' : 'Level up here once.', found: true, wanted: shrine === next, faded: used }; }); },
  // The areas of the wide land, once you have come across them.
  ({ gear, land: { map: { places } } }) => (gear && places ? places.regions.map(({ kind, x, z, name, line }) => ({ x, z, icon: REGION_ICONS[kind] ?? 'camp', name, line, found: true as const })) : []),
  ({ land: { map: { wild } } }) => (wild?.hollowAt ? [{ x: wild.hollowAt.x, z: wild.hollowAt.z, icon: 'mushroom', name: 'Mushroom Hollow' }] : []),
  ({ gear, land: { map } }) => (gear && map.wild?.falls ? [{ ...folkPlaces(map).homes.moth, icon: 'moth', name: 'Moth', line: 'You can talk to her.' }, { ...folkPlaces(map).homes.heron, icon: 'heron', name: 'Heron', line: 'You can talk to him.' }] : []),
  ({ land: { map, things } }) => { const ruin = ruinOf(things.values()); return ruin ? [{ x: ruin.x, z: ruin.z, icon: 'ruin', name: 'Old ruin', ...(map.places && { found: true as const }) }] : []; },
  ({ land: { map } }) => { const { wild } = map; if (!wild?.falls) return []; const { x, z } = fallsAt(0, -3); return [{ x: x + wild.falls.x, z: z + wild.falls.z, icon: 'waterfall', name: 'Waterfall', ...(!map.places && { line: 'You wake up here after a defeat.' }) }]; },
  ({ land: { map: { mountain } } }) => (mountain ? [{ ...fromMountain(-2, -14), icon: 'mountain', name: 'Snowy mountain', found: true }] : []),
];
export const placesOn = (game: Game): MapPlace[] => PLACES.flatMap(of => of(game));
