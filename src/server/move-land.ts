// Moves a saved world to newer land. This happens once, when a world starts whose land in lands.ts has changed.
// Going back to older code doesn't undo it. The server keeps a copy from before (`keep`), which "Bring back the last world" returns to. docs/guide/live-game.md says in which order.
import { GRANDS } from '../rules/areas-map';
import { isBloom } from '../rules/blooms';
import { beside, cairnsSpot } from '../rules/features/cairns';
import { CAMPS_FIRST } from '../rules/camps-land';
import { HOLLOW_FIRST } from '../rules/hollow';
import { partsOf } from '../rules/hollow-wide';
import { Land } from '../rules/land';
import { LANDS, STAYED, type LandName } from '../rules/lands';
import type { WorldMap } from '../rules/map';
import { isGrownAnew } from '../rules/solid-areas';
import { GREATS } from '../rules/solid-rocks';
import { thingInfo, type Thing } from '../rules/things';
import { ashore } from './ashore';
import { goAlong } from './go-along';
import type { AdventureSave } from './adventure-save';
import type { Database, Save } from './save';
import type { Kept } from './room';
import type { WildSave } from './wild-save';

/**
 * Whether a save may go from one land to another: forward among those with the same name before the number, over as many as there are,
 * and from the forest to the land with gear only where BRANCHES says so. So a new land has to keep the numbers of every tree, bush
 * and rock that it shares with those before it. One that can't needs another name.
 */
export function mayFollow(from: LandName, to: LandName) {
  const [family, number] = from.split('-'), [next, later] = to.split('-');
  return family === next ? Number(later) > Number(number) : BRANCHES[from]?.includes(to) ?? false;
}
/** Where worlds stay whose land has a newer one that they may not go to: at the last of their own. */
const STAYS: { readonly [From: string]: LandName } = { 'divided camped': STAYED };
const NOW: LandName = 'camped-35';
/** The land that a save on this one stands on from now on, if new worlds begin on `newest`. Those with camps stay on just their own, because the camps stand elsewhere on each, where people may have built, unless a newer one has them in the same places, or `moveCamps` takes those along that stand elsewhere. */
const SAME_CAMPS: { readonly [From in LandName]?: LandName } = { 'camped-10': NOW, 'camped-11': NOW, 'camped-12': NOW, 'camped-20': NOW, 'camped-21': NOW, 'camped-22': NOW, 'camped-23': NOW, 'camped-32': NOW, 'camped-34': NOW };
export const goesOn = (from: LandName, newest: LandName): LandName => (from.startsWith('camped-') ? SAME_CAMPS[from] ?? from : STAYS[`${from.split('-')[0]} ${newest.split('-')[0]}`] ?? newest);
const BRANCHES: { readonly [From in LandName]?: readonly LandName[] } = { 'forest-13': ['gear-1', 'gear-2'], 'wide-8': ['intro-1', 'intro-2', 'intro-3', 'intro-4'], 'wide-9': ['intro-2', 'intro-3', 'intro-4'], 'wide-10': ['intro-3', 'intro-4'] };
const AROUND = 1.2; // tiles kept free of trees, bushes and rocks around what people built

/** What belongs to the Hollow itself: the cairn puzzle, the chest that needs the key, and glowcaps that grow there. */
const ofHollow = ({ kind, state }: Thing) => kind === 'cairns' || kind === 'cairn_slab' || (kind === 'chest' && state.recipe === 'thorn_sword');
/** Takes that along when the Hollow is somewhere else now, just as far as the Hollow went. Returns whether it is. */
function moveHollow({ wild: was }: WorldMap, map: WorldMap, shared: ReadonlySet<number>, wild: Kept<WildSave>, adventure?: Kept<AdventureSave>) {
  const from = was?.hollowAt, to = map.wild?.hollowAt;
  if (!from || !to || (from.x === to.x && from.z === to.z)) return false;
  // Trees and plants there grow again. Their numbers may mean others now.
  for (const id of wild.changes().felled) if (id >= HOLLOW_FIRST && !shared.has(id)) wild.regrow(id);
  if (!adventure) return true;
  const land = new Land(map, [], wild.changes()), clear = (x: number, z: number) => wild.clear(land.clear(Math.floor(x), Math.floor(z)));
  for (const thing of adventure.load().things) {
    if (ofHollow(thing)) { const x = thing.x - from.x + to.x, z = thing.z - from.z + to.z; adventure.thing({ ...thing, x, z }); clear(x, z); }
    // These grow at their new spots when the world starts. One that somebody dropped elsewhere stays.
    else if (thing.kind === 'pickup' && ['glowcap', 'golden_acorn', 'rose_truffle'].includes(String(thing.state.item)) && was.hollow!(thing.x, thing.z) > 0) adventure.thingGone(thing.id);
  }
  adventure.note('gathering:glowcap', false); adventure.note('gathering:rose_truffle', false);
  const cairns = cairnsSpot(map)!;
  for (let across = -4; across <= 4; across++) for (let down = -4; down <= 2; down++) { const { x, z } = beside(cairns, across, down); clear(x, z); }
  return true;
}

/** A camp that stands elsewhere now is built anew when the world starts (features/camp-grounds/), so what stood in it goes, and the boulders around it mean others. Returns whether any does. */
function moveCamps(before: WorldMap, map: WorldMap, shared: ReadonlySet<number>, wild: Kept<WildSave>, adventure?: Kept<AdventureSave>) {
  const gone = new Set((before.camps ?? []).filter(was => map.camps?.some(now => now.id === was.id && (now.x !== was.x || now.z !== was.z))).map(was => was.id as string));
  if (!gone.size) return false;
  for (const id of wild.changes().felled) if (id >= CAMPS_FIRST && !shared.has(id)) wild.regrow(id);
  if (!adventure) return true;
  for (const thing of adventure.load().things) if ((thing.kind === 'landmark' || thing.kind === 'camp_chest') && gone.has(String(thing.state.camp))) adventure.thingGone(thing.id);
  for (const id of gone) adventure.note(`camp-built:${id}`, false);
  return true;
}

/**
 * Nothing that people made is lost. What they built stays where it is, or goes ashore in one piece where the land now ends before it, and new trees, bushes and rocks in its way are taken away.
 * Loose things that would end up in water or inside something solid go to the nearest free spot.
 * Returns the new land if it had to be made, because making it a second time takes seconds in which nobody gets an answer.
 */
export function moveLand(db: Database, to: LandName, wild: Kept<WildSave>, save: Kept<Save>, adventure?: Kept<AdventureSave>, make = (name: LandName): WorldMap => LANDS[name](), keep?: () => void): WorldMap | undefined {
  const from = wild.land;
  if (from === to) return;
  if (!mayFollow(from, to)) { console.error(`This world stays on ${from}: nothing says that ${to} may follow it (mayFollow in move-land.ts)`); return; }
  try {
    const map = make(to);
    db.together(() => {
      keep?.();
      const before = make(from);
      // First of all, so that everything below finds it where it belongs.
      const went = goAlong(before, map, save, adventure);
      // The places where glowcaps grow in groups are other ones on other land, so they are laid anew (features/sprouts.ts).
      adventure?.note('sprouts:glowcaps', false);
      const objects = save.objects(), were = new Map(before.scenery.map(s => [s.id, s]));
      // Numbers that still mean the same tree, bush or rock.
      const shared = new Set(map.scenery.filter(({ id, x, z }) => { const was = were.get(id); return was?.x === x && was.z === z; }).map(s => s.id)), hollowMoved = moveHollow(before, map, shared, wild, adventure), campsMoved = moveCamps(before, map, shared, wild, adventure);
      // Glowcaps grow again in all of it, also in a part that is new.
      if (adventure && !hollowMoved && before.wild?.hollow && partsOf(map.wild).length > partsOf(before.wild).length) {
        for (const { id, kind, state, x, z } of adventure.load().things) if (kind === 'pickup' && state.item === 'glowcap' && before.wild.hollow(x, z) > 0) adventure.thingGone(id);
        adventure.note('gathering:glowcap', false);
      }
      const stood = adventure?.load().things ?? [], things = ashore(stood, map, before);
      things.forEach((thing, i) => { if (thing !== stood[i]) adventure!.thing(thing); });
      const old = new Land(before, objects, wild.changes());
      const built = [...objects.map(o => ({ x: o.x + 0.5, z: o.z + 0.5 })), ...things.filter(t => t.kind !== 'pickup' && t.kind !== 'loot' && !ofHollow(t))];
      for (const s of map.scenery)
        if (!shared.has(s.id) && (s.kind === 'oak' || s.kind === 'hollowtree' || s.kind === 'bush' || s.kind === 'rock') && built.some(b => Math.hypot(b.x - s.x, b.z - s.z) < (s.shape === undefined ? s.radius : GREATS[s.shape]!.wide * s.size) + AROUND)) wild.fell(s.id);
      // A wide flower, or something else large that grew anew, only makes room for what people made. What lies in the wild goes beside it, below.
      const made = built.filter(b => !('kind' in b) || !/^(wild_|ore_rock|hideaway|waystone)/.test(String(b.kind)));
      for (const s of map.scenery) if ((isBloom(s) || (s.kind === 'grand' && isGrownAnew(s))) && !shared.has(s.id) && made.some(b => Math.hypot(b.x - s.x, b.z - s.z) < GRANDS[s.look!]!.room * s.size + AROUND)) wild.fell(s.id);
      const land = new Land(map, objects, wild.changes());
      const stoodAt = ({ id, x, z }: Thing): [number, number] => { const at = went.get(id); return at ? [at.x, at.z] : [x, z]; };
      for (const { id, kind, x, z } of things) if (went.has(id) && !/^(wild_|ore_rock|pickup|loot)/.test(kind)) wild.clear(land.clear(Math.floor(x), Math.floor(z)));
      for (const thing of things)
        // What stood close to a tree already stays there. Only what the new land gets in the way of has to go.
        if (!thingInfo(thing.kind).grid && old.isFree(...stoodAt(thing)) && !land.isFree(thing.x, thing.z)) adventure!.thing({ ...thing, ...land.nearestFree(thing.x, thing.z) });
      // Whoever comes back stands on dry, open ground.
      if ((map.moved && !before.moved) || campsMoved) for (const key of save.playerKeys()) { const p = save.player(key)!; if (!land.isFree(p.x, p.z)) save.putPlayer(key, { ...p, ...land.nearestFree(p.x, p.z) }, Date.now()); }
      wild.moveTo(to);
    });
    return map;
  } catch (error) {
    // Better the old land than no world at all.
    wild.land = from;
    console.error(`Couldn't move this world from ${from} to ${to}`, error);
    return;
  }
}
