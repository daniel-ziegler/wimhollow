// What can be pointed at, where it is, and what the panel says about it.
import type { Object3D } from 'three';
import * as THREE from 'three';
import { itemInfo, isItemId, ITEMS, type ItemId } from '../../rules/items';
import { fullHealth, kindOf, type ImpKind } from '../../rules/features/kinds';
import { DROPS } from '../../rules/features/drops';
import { wimIn } from '../../rules/features/wim';
import { thingInfo, useWord, type ThingKind } from '../../rules/things';
import { fightOf } from '../fight';
import type { Game } from '../game';
import { pettingIn } from '../petting';
import { TIPS } from '../ui/tips';
import type { Adventuring } from '../adventuring';
import { FIGURES } from '../view/features/figures';
import type { View } from '../view/view';
import type { Side } from './kinds';
import type { Shape } from './line';

export interface Chip { item?: ItemId; text: string }
export interface Told { name: string; /** One word for what it is. */ what: string; text: string; health: { now: number; most: number; /** A friend's own number isn't known here, only the part. */ part?: boolean } | null; chips: Chip[]; /** The picture beside it: an item's, or null for a portrait. */ item: ItemId | null }
export interface Target {
  key: string; side: Side; id: number; x: number; z: number;
  /** In tiles: how high it stands, how far it reaches to each side, and how high its lowest point floats. */
  tall: number; wide: number; low: number;
  boss?: boolean; shape: Shape | null; tell(): Told;
}

/** Two short sentences at most: what it does, and what helps. */
const FOES: Readonly<Record<ImpKind, string>> = {
  imp: 'Leaves you alone until you hit it. Then it pounces along the red strip.',
  cub: 'Hides and waits. It rushes at you once you look away.',
  hive: 'Throws honey that slows you down. Get up close.',
  totter: 'Three mushrooms in a stack. Hits knock them apart.',
  whirl: 'Comes at you spinning. Every hit makes it hop back.',
  bellstilt: 'Drops a poison cloud on whoever stands under it.',
  fleecer: 'Lives up on the mountain.', oompaw: 'Lives up on the mountain.', moletain: 'Lives up on the mountain.',
};
const ITEMS_SAY: Partial<Record<ItemId, string>> = {
  branch: 'Good dry wood, for a workbench and for walls.', stone: 'Smooth and heavy. You need some for a workbench.',
  glowcap: 'A small mushroom that shines at night.', gem_seed: 'Plant it in the grass, and a gem plant grows.',
};
const THINGS_SAY: Partial<Record<ThingKind, { tall: number; wide: number; text: string; what?: string; name?: string }>> = {
  workbench: { tall: 1.1, wide: 0.75, text: 'Where you craft weapons, tools and gear.' }, chest: { tall: 0.75, wide: 0.5, text: 'Something is waiting in it.' }, storage_chest: { tall: 0.75, wide: 0.5, text: 'Keeps your things. Raiders like full ones.' },
  gem_plant: { tall: 0.95, wide: 0.42, text: 'Grows gem fruit, and sometimes a new seed.', what: 'Plant' }, wim_lantern: { tall: 1.5, wide: 0.35, text: 'Wim lived in here until somebody lit it.', name: 'Wim’s lantern' },
  shrine: { tall: 1.6, wide: 0.6, text: 'You level up here.' }, wild_dewberry: { tall: 0.7, wide: 0.45, text: 'Sweet and full of dew. They grow back.', what: 'Plant' }, wild_bellsquash: { tall: 0.6, wide: 0.45, text: 'A fat squash. It grows back.', what: 'Plant' },
  wild_moonmorel: { tall: 0.5, wide: 0.4, text: 'Mushrooms that shine at night. They grow back.', what: 'Plant' }, wild_cloudberry: { tall: 0.5, wide: 0.4, text: 'Berries as soft as clouds. They grow back.', what: 'Plant' },
};
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export class Around {
  private flame: THREE.Mesh[] | null = null;
  constructor(private readonly game: Game, private readonly view: View, private readonly links: Adventuring) {}

  /** Everything near you that has a name. */
  targets(): Target[] {
    const { game, view, links } = this, fight = fightOf(game), out: Target[] = [], me = game.position, near = (at: { x: number; z: number }) => Math.hypot(at.x - me.x, at.z - me.z) < 22;
    const figured = (figure: Object3D | null | undefined): Shape | null => (figure ? { figure } : null);
    const combat = links.sceneOf('combat') as { figureOf(id: number): Object3D | null } | undefined;
    for (const imp of fight.imps.values()) {
      if (imp.state === 'dead' || imp.state === 'sprout' || imp.hp <= 0 || !near(imp)) continue;
      const f = FIGURES[imp.kind];
      out.push({ key: `foe ${imp.id}`, side: 'foe', id: imp.id, x: imp.x, z: imp.z, tall: (f.tallNow?.(imp) ?? f.tall) - 0.2, wide: Math.max(0.36, f.wide), low: 0, shape: figured(combat?.figureOf(imp.id)), tell: () => {
        const after = imp.after === game.you ? 'you' : game.people.get(imp.after)?.name, drops = DROPS[imp.kind] ?? 'thistle_tuft';
        return { name: upper(kindOf(imp).one), what: 'Enemy', text: FOES[imp.kind], health: { now: Math.ceil(imp.hp), most: fullHealth(kindOf(imp), imp, !!imp.gear) }, item: null,
          chips: [...(after && imp.state !== 'idle' ? [{ text: `After ${after}` }] : []), { item: drops, text: ITEMS[drops].name }] };
      } });
    }
    const { boss } = fight, toad = boss && links.sceneOf(boss.name === 'wartlock' ? 'toad' : 'bosses');
    if (boss && toad && near(boss)) out.push({ key: 'foe boss', side: 'foe', id: 0, boss: true, x: boss.x, z: boss.z, tall: 3, wide: 1.2, low: 0, shape: { figure: toad.group }, tell: () => ({ name: 'The Wartlock', what: 'Boss', text: '', health: null, item: null, chips: [] }) });
    for (const person of game.people.values()) {
      if (person.id === game.you || !near(person.shown)) continue;
      const { x, z } = person.shown;
      out.push({ key: `friend ${person.id}`, side: 'friend', id: person.id, x, z, tall: 1.35, wide: 0.36, low: 0, shape: figured(view.figureOf(person.id)), tell: () => {
        const holds = person.holds ?? person.hand, hurt = person.well < 0.999, down = fight.down.has(person.id);
        return { name: person.name, what: 'Friend', text: down ? 'Knocked out. They get up again soon.' : person.well < 0.4 ? 'Badly hurt, and could use some healing.' : hurt ? 'A little hurt.' : 'In good health.', health: { now: person.well * 100, most: 100, part: true }, item: null, chips: holds ? [{ item: holds, text: ITEMS[holds].name }] : [] };
      } });
    }
    const wim = wimIn(game.land.things.values());
    if (wim && near(wim)) out.push({ key: 'folk wim', side: 'folk', id: 0, ...wim, tall: 1.25, wide: 0.4, low: 0.3, shape: this.soft(), tell: () => ({ name: 'Wim', what: 'Spirit', text: 'Came out of the lantern. Knows what to do next.', health: null, item: null, chips: [{ text: 'Talk' }] }) });
    for (const hog of pettingIn(game).hogs.values()) if (near(hog)) out.push({ key: `folk hog ${hog.id}`, side: 'folk', id: hog.id, x: hog.x, z: hog.z, tall: 0.62, wide: 0.42, low: 0, shape: figured(hog.figure), tell: () => ({ name: 'Thistlehog', what: 'Animal', text: 'Friendly, and likes to be petted.', health: null, item: null, chips: [{ text: 'Pet' }] }) });
    for (const thing of game.land.things.values()) {
      const { kind, id, x, z, state } = thing;
      if (!near(thing) || state.gone) continue;
      if (kind === 'pickup' || kind === 'loot') {
        const item = state.item;
        if (!isItemId(item)) continue;
        out.push({ key: `thing ${id}`, side: 'item', id, x, z, tall: 0.35, wide: 0.3, low: 0, shape: { thing: id }, tell: () => ({ name: itemInfo(item).name, what: 'On the ground', text: ITEMS_SAY[item] ?? TIPS[item].does[0] ?? '', health: null, item, chips: [{ text: useWord(thing) ?? 'Take' }] }) });
        continue;
      }
      const say = THINGS_SAY[kind];
      if (say) out.push({ key: `thing ${id}`, side: 'item', id, x, z, tall: say.tall, wide: say.wide, low: 0, shape: { thing: id }, tell: () => { const word = useWord(thing); return { name: say.name ?? thingInfo(kind).name, what: say.what ?? 'Thing', text: say.text, health: null, item: null, chips: word ? [{ text: word }] : [] }; } });
    }
    return out;
  }
  /** Wim is light and has no ink line, so its outline follows its flame. */
  private soft(): Shape | null {
    if (!this.flame) { const all: THREE.Mesh[] = []; this.links.sceneOf('wim')?.group.traverse(o => { if (o instanceof THREE.Mesh && (o.renderOrder === 8 || o.renderOrder === 9)) all.push(o); }); this.flame = all.slice(0, 2); }
    return this.flame.length ? { soft: this.flame } : null;
  }
}
