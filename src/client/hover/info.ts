// What people can point at with the mouse, where it is, and what the card at the top says about it.
// To add something new, give it a line in FOES or THINGS_SAY, or a target of its own in `targets`.
import type { GameIsle } from '../../rules/isles-land';
import { campOf, CAMPS } from '../../rules/features/camp-grounds';
import { REMADE } from '../../rules/features/kinds/remade';
import { trickOf } from '../leads';
import { trickNow } from '../patch-teacher';
import type { Object3D } from 'three';
import * as THREE from 'three';
import { itemInfo, isItemId, type ItemId } from '../../rules/items';
import { fullHealth, kindOf, type ImpKind } from '../../rules/features/kinds';
import { DROPS } from '../../rules/features/drops';
import { removeWord } from '../../rules/features/placing';
import { isRare, WOODS } from '../../rules/chopping';
import { isOre, ORES } from '../../rules/mining';
import { thingInfo, useWord, type Thing, type ThingKind } from '../../rules/things';
import { fightOf } from '../fight';
import type { Game } from '../game';
import { pettingIn } from '../petting';
import { shortOf } from '../ui/item-effects';
import { giftOn, giftWords } from '../ui/features/gift-signs';
import type { Adventuring } from '../adventuring';
import { FIGURES } from '../view/features/figures';
import type { View } from '../view/view';
import { companionOf } from '../companion';
import { ONDALO } from '../view/ondalo';
import { isTraderShut, traderIn } from '../trader';
import { cookIn } from '../cook';
import { figureOfMender, menderIn, menderOf } from '../mender';
import { MENDER_NAME } from '../../rules/mender';
import { MENDER } from '../view/mender';
import { spiritIn, stageName } from '../stump-spirit';
import { SPIRIT } from '../view/stump-spirit';
import { COOK } from '../view/mushroom-cook';
import { crows } from '../view/features/crow';
import { talkIn } from '../folk';
import type { BossKind } from '../../rules/features/bosses';
import { MOST_LEVEL } from '../../rules/features/levels';
import type { Shape } from './line';
import { hands } from '../hands';

export type Side = 'foe' | 'friend' | 'folk' | 'item';
export interface Told { name: string; /** One or two words beside the name, or nothing. */ what: string; text: string; /** From 0 to 1. */ health: number | null; /** Its own picture, or null for a portrait. */ item: ItemId | null; /** What it holds or drops. */ has: ItemId | null; /** Of an enemy: its step on the ladder, which the card shows as its bar does. */ rank?: number; /** How hard this camp is stands on the card. */ camp?: GameIsle }
export interface Target {
  key: string; side: Side; id: number; x: number; z: number;
  /** In tiles: how high it stands, how far it reaches to each side, and how high its lowest point floats. */
  tall: number; wide: number; low: number;
  boss?: boolean; shape: Shape | null; tell(): Told;
}

/** One or two short sentences of flavor. How it fights and what helps is for people to find out, so never say that here. */
const FOES: Readonly<Record<ImpKind, string>> = {
  imp: 'Small, grumpy and full of thistles.',
  netter: 'It knits. Not scarves.',
  mender: 'It smells of camomile tea.',
  drizzlepot: 'It never goes anywhere without water.',
  cub: 'All prickles and big eyes. It wants to play. You don’t.',
  thistlurk: 'Was that flower there before?',
  huffball: 'It only wants a hug. With all of its arms.',
  prismhorn: 'Look closely. No, the other one.',
  barkguard: 'Knock on wood. It won’t mind. Try the back door.',
  hive: 'Something in there is humming. It smells sweet.',
  totter: 'Three mushrooms who go everywhere together.',
  whirl: 'It never sits still.',
  bellstilt: 'So tall, and so quiet. What a strange smell.',
  fleecer: 'A very fluffy sheep. Probably.', oompaw: 'You can hear it practicing from far away.', moletain: 'Half mole, half mountain.',
};
/** The same for the new versions that are being tried in the combat lab. */
const NEW_FOES: Partial<Record<ImpKind, string>> = {
  fleecer: 'A bit of wool that lost its sheep. Probably.', oompaw: 'A bulb with a very loud flower.', moletain: 'A small mountain. It got up on the wrong side.',
};
const ITEMS_SAY: Partial<Record<ItemId, string>> = {
  branch: 'Good dry wood, for a workbench and for walls.', stone: 'Smooth and heavy. You need some for a workbench.',
  glowcap: 'A small mushroom that shines at night.', brook_flax: 'Its stems make strong cloth, just right for bags.', gem_seed: 'Plant it in a planter, and a gem plant grows.', heirloom_seed: 'A very old seed, all gold.', starlit_fruit: 'Something fell into it one night.', grumble_honey: 'Sweet, and a little cross. It belongs in a dish.', pilfered_sausage: 'It was in somebody’s picnic basket.',
};
const THINGS_SAY: Partial<Record<ThingKind, { tall: number; wide: number; text: string; what?: string; name?: string }>> = {
  ore_rock: { tall: 1, wide: 0.7, text: 'Very hard. Who knows what’s inside?' },
  rare_tree: { tall: 3.4, wide: 0.8, text: 'There are only three of its kind. A spirit lives in it. Only perfect blows hold it back, and it never grows in the same place twice.', what: 'Rare tree' },
  workbench: { tall: 1.1, wide: 0.75, text: 'Where you craft weapons, tools and gear.' }, chest: { tall: 0.75, wide: 0.5, text: 'Something is waiting in it.' }, storage_chest: { tall: 0.75, wide: 0.5, text: 'Keeps your things.' },
  gem_plant: { tall: 0.95, wide: 0.42, text: 'Grows gem fruit.', what: 'Plant' },
  canoe: { tall: 0.5, wide: 0.8, text: 'Made for the river.' },
  rain_chain: { tall: 2.4, wide: 1, text: 'It sings softly when it rains.' },
  planter: { tall: 0.6, wide: 0.45, text: 'For growing things.' },
  mapmaker: { tall: 1.7, wide: 0.75, get text() { return `Maps to the puzzles that teach weapons. ${hands.touch ? 'Tap' : 'Click'} to look.`; } },
  patch_board: { tall: 1.7, wide: 0.75, get text() { return `Stands in for the spirit who teaches patches. ${hands.touch ? 'Tap' : 'Click'} to look.`; } },
  waystone: { tall: 1.7, wide: 0.6, text: 'If you fall nearby, you wake up here.' },
  shrine: { tall: 1.6, wide: 0.6, text: 'You level up here.' }, wild_dewberry: { tall: 1, wide: 0.5, text: 'Sweet and full of dew.', what: 'Plant' }, wild_bellsquash: { tall: 1.45, wide: 0.45, text: 'A fat squash.', what: 'Plant' },
  wild_moonmorel: { tall: 0.95, wide: 0.5, text: 'Each has a pale star where its flower was.', what: 'Plant' }, wild_cloudberry: { tall: 1.25, wide: 0.45, text: 'Berries as soft as clouds.', what: 'Plant' },
  wild_starberry: { tall: 0.45, wide: 0.5, text: 'Sweet, with stars for seeds.', what: 'Plant' },
  hideaway: { tall: 1.2, wide: 0.8, text: 'There could be something in it.' },
  lantern: { tall: 1.3, wide: 0.36, text: 'It glows all night.' },
  spirit_lamp: { tall: 2.3, wide: 0.42, text: 'Enemies do not spawn where its light falls.' },
  recipe_book: { tall: 0.5, wide: 0.5, text: 'Somebody wrote down what tastes good.' },
  cooking_fire: { tall: 1.35, wide: 0.8, text: 'Mix three things and see what comes out. It can be upgraded.' },
  wild_elderberry: { tall: 1.15, wide: 0.45, text: 'Wound up like a unicorn’s horn.', what: 'Plant' },
  wild_lantern_gourd: { tall: 0.8, wide: 0.45, text: 'Far too big for a squirrel.', what: 'Plant' },
  wild_acorn_squash: { tall: 0.8, wide: 0.45, text: 'Far too big for a squirrel.', what: 'Plant' },
  wild_unicorn_carrot: { tall: 1.15, wide: 0.45, text: 'Wound up like a unicorn’s horn.', what: 'Plant' },
  wild_bilberry: { tall: 0.95, wide: 0.5, text: 'Each has a pale star where its flower was.', what: 'Plant' },
  wild_buckwheat: { tall: 0.95, wide: 0.5, text: 'Each has a pale star where its flower was.', what: 'Plant' },
  wild_button_squash: { tall: 1.45, wide: 0.45, text: 'A fat squash.', what: 'Plant' },
  wild_heartbeet: { tall: 0.95, wide: 0.45, text: 'Striped hearts, half out of the ground.', what: 'Plant' },
  wild_moon_truffle: { tall: 0.95, wide: 0.5, text: 'Each has a pale star where its flower was.', what: 'Plant' },
};
/** How to take something back that E does something else with. The button for it only shows now and then (ui/features/placing.ts), so whoever wonders can point at it. Fingers have the button. */
const packs = (thing: Thing) => { const word = removeWord(thing); return word && useWord(thing) !== 'Pick up' && !hands.touch ? ` Hold Q to ${word.toLowerCase()}.` : ''; };
/** Somebody was quicker: it gets no line around it, which would promise that it can be opened. */
const emptied = ({ kind, state }: Thing) => (kind === 'hideaway' || kind === 'chest') && state.open === true;
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const BOSSES: Readonly<Record<'wartlock' | BossKind, string>> = { wartlock: 'The Wartlock', seamantis: 'The Seamantis', get bellwether() { return REMADE.on ? 'The Tollstorm' : 'The Bellwether'; }, knightshift: 'Brightbeard', snufferer: 'The Pandragon' };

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
      out.push({ key: `foe ${imp.id}`, side: 'foe', id: imp.id, x: imp.x, z: imp.z, tall: ((f.tallNow?.(imp) ?? f.tall) - 0.2) * (kindOf(imp).power?.size ?? 1), wide: Math.max(0.36, f.wide * (kindOf(imp).power?.size ?? 1)), low: 0, shape: figured(combat?.figureOf(imp.id)), tell: () => {
        const after = imp.state === 'idle' ? undefined : imp.after === game.you ? 'you' : game.people.get(imp.after)?.name;
        return { name: upper(kindOf(imp).one), what: trickOf(imp.kind, imp.rank) || trickNow(game, imp.kind, imp.rank) ? 'Teaches its trick' : after ? `After ${after}` : 'Enemy', text: imp.leavesAt && !after && imp.hp < fullHealth(kindOf(imp), imp, !!imp.gear) ? 'It can’t get to you, so it goes home and heals.' : ((REMADE.on && NEW_FOES[imp.kind]) || FOES[imp.kind]), health: imp.hp / fullHealth(kindOf(imp), imp, !!imp.gear), item: null, has: trickOf(imp.kind, imp.rank) ?? (imp.kind === 'imp' ? 'thistle_tuft' : (imp.gear && DROPS[imp.kind]) || null), rank: imp.rank };
      } });
    }
    const { boss } = fight, toad = boss && links.sceneOf(boss.name === 'wartlock' ? 'toad' : 'bosses');
    if (boss && toad && near(boss)) out.push({ key: 'foe boss', side: 'foe', id: 0, boss: true, x: boss.x, z: boss.z, tall: 2.6, wide: Math.max(1, boss.radius), low: 0, shape: { figure: toad.group }, tell: () => ({ name: BOSSES[boss.name], what: 'Boss', text: 'A big fight. Better bring friends.', health: null, item: null, has: null }) });
    const { roams } = fight, old = roams && links.sceneOf('bosses');
    if (roams && old && near(roams)) out.push({ key: 'folk brightbeard', side: 'folk', id: 0, x: roams.x, z: roams.z, tall: 2.6, wide: 0.8, low: 0, shape: { figure: old.group }, tell: () => ({ name: 'Brightbeard', what: 'Spirit', text: `Looks for somebody strong enough to fight: level ${MOST_LEVEL}, with the Tollstorm beaten.`, health: null, item: null, has: null }) });
    for (const person of game.people.values()) {
      if (person.id === game.you || !near(person.shown)) continue;
      const { x, z } = person.shown;
      out.push({ key: `friend ${person.id}`, side: 'friend', id: person.id, x, z, tall: 1.35, wide: 0.36, low: 0, shape: figured(view.figureOf(person.id)), tell: () => {
        const holds = person.holds ?? person.hand, hurt = person.well < 0.999, down = fight.down.has(person.id), gift = down ? null : giftOn(game, person.id);
        return { name: person.name, what: 'Friend', text: down ? 'Knocked out. They get up again soon.' : person.well < 0.4 && !gift ? 'Badly hurt, and could use some healing.' : hurt && !gift ? 'A little hurt.' : gift ? `${giftWords(gift).join(', ')}.` : 'In good health.', health: person.well, item: null, has: holds || null };
      } });
    }
    const mine = companionOf(game), wim = mine.here ? mine.at : null;
    if (wim && near(wim)) out.push({ key: 'folk wim', side: 'folk', id: 0, x: wim.x, z: wim.z, tall: 1.5, wide: 0.35, low: 0.8, shape: this.soft(), tell: () => ({ name: 'Wim', what: 'Spirit', text: `Goes where you go, mostly.${mine.keepsQuiet ? '' : ` ${hands.touch ? 'Tap' : 'Click'} to talk.`}`, health: null, item: null, has: null }) });
    for (const hog of pettingIn(game).hogs.values()) if (near(hog)) out.push({ key: `folk hog ${hog.id}`, side: 'folk', id: hog.id, x: hog.x, z: hog.z, tall: 0.62, wide: 0.42, low: 0, shape: figured(hog.figure), tell: () => ({ name: 'Thistlehog', what: 'Animal', text: game.gear ? 'Friendly. Likes to be petted, and loves unicorn carrots.' : 'Friendly, and likes to be petted.', health: null, item: null, has: null }) });
    const talk = talkIn(game);
    if (talk.figures) for (const [who, name, text] of [['moth', 'Moth', 'Lives by the pond. You can talk to her.'], ['heron', 'Heron', 'Lives by the pond. You can talk to him.']] as const) if (near(talk.at[who])) out.push({ key: `folk ${who}`, side: 'folk', id: 0, x: talk.at[who].x, z: talk.at[who].z, tall: who === 'moth' ? 1.25 : 1.35, wide: 0.4, low: who === 'moth' ? 0.5 : 0, shape: { figure: talk.figures[who] }, tell: () => ({ name, what: '', text, health: null, item: null, has: null }) });
    if (talk.sister && near(talk.sister)) { const { x, z, figure } = talk.sister; out.push({ key: 'folk sister', side: 'folk', id: 0, x, z, tall: 1.2, wide: 0.45, low: 0.45, shape: { figure }, tell: () => ({ name: 'The moth’s sister', what: 'Moth', text: talk.stage === 'home' ? 'Home again.' : 'Follows any light that is close.', health: null, item: null, has: null }) }); }
    const trades = traderIn(game), cooks = cookIn(game), sleeps = spiritIn(game);
    if (sleeps?.figure?.visible && near(sleeps)) out.push({ key: 'folk stump', side: 'folk', id: 0, x: sleeps.x, z: sleeps.z, tall: SPIRIT.tall, wide: SPIRIT.wide * 0.8, low: 0, shape: figured(sleeps.figure), tell: () => ({ name: stageName(game), what: 'Spirit', text: 'Older than its stump, and not a morning person.', health: null, item: null, has: null }) });
    const mends = menderIn(game);
    if (mends && near(mends)) out.push({ key: 'folk mender', side: 'folk', id: 0, x: mends.x, z: mends.z, tall: MENDER.tall, wide: MENDER.wide * 0.8, low: 0, shape: figured(figureOfMender(game)), tell: () => ({ name: menderOf(game).met ? MENDER_NAME : 'Old mender', what: 'Spirit', text: `Hums while she sews. ${hands.touch ? 'Tap' : 'Click'} to talk.`, health: null, item: null, has: null }) });
    if (cooks?.figure && near(cooks)) out.push({ key: 'folk cook', side: 'folk', id: 0, x: cooks.x, z: cooks.z, tall: COOK.tall, wide: COOK.wide, low: 0, shape: figured(cooks.figure), tell: () => ({ name: 'Mushroom cook', what: 'Cook', text: `Wears the lid of its own pot. ${hands.touch ? 'Tap' : 'Click'} to talk.`, health: null, item: null, has: null }) });
    if (trades?.figure && near(trades)) out.push({ key: 'folk trader', side: 'folk', id: 0, x: trades.x, z: trades.z, tall: ONDALO.tall, wide: ONDALO.wide, low: 0, shape: figured(trades.figure), tell: () => ({ name: 'Ondalo', what: 'Trader', text: isTraderShut(game) ? 'Too busy with that big bag to talk. Come back once you have a canoe.' : `Carries a little of everything. ${hands.touch ? 'Tap' : 'Click'} to trade.`, health: null, item: null, has: null }) });
    for (const [id, crow] of crows) if (near(crow)) out.push({ key: `folk crow ${id}`, side: 'folk', id: 0, x: crow.x, z: crow.z, tall: 1.3, wide: 0.35, low: 0.6, shape: { figure: crow.figure }, tell: () => ({ name: 'Crow', what: '', text: 'It has its eye on your bag.', health: null, item: null, has: null }) });
    for (const thing of game.land.things.values()) {
      const { kind, id, x, z, state } = thing;
      if (!near(thing) || state.gone) continue;
      if (kind === 'pickup' || kind === 'loot') {
        const item = state.item;
        if (!isItemId(item)) continue;
        out.push({ key: `thing ${id}`, side: 'item', id, x, z, tall: 0.35, wide: 0.3, low: 0, shape: { thing: id }, tell: () => ({ name: itemInfo(item).name, what: Number(state.count) > 1 ? `× ${state.count}` : '', text: ITEMS_SAY[item] ?? shortOf(item), health: null, item, has: null }) });
        continue;
      }
      const camp = kind === 'landmark' && state.look === 'callhorn' ? campOf(state.camp) : null;
      if (camp) {
        const { name, people } = CAMPS[camp];
        out.push({ key: `thing ${id}`, side: 'item', id, x, z, tall: 2.3, wide: 1, low: 0, shape: { thing: id }, tell: () => ({ name, what: '', text: `For ${people.charAt(0).toLowerCase()}${people.slice(1)}. Blow the horn to call your friends.`, health: null, item: null, has: null, camp }) });
        continue;
      }
      const say = THINGS_SAY[kind];
      if (say) out.push({ key: `thing ${id}`, side: 'item', id, x, z, tall: say.tall, wide: say.wide, low: 0, shape: emptied(thing) ? null : { thing: id }, tell: () => ({ name: kind === 'ore_rock' && isOre(state.ore) ? ORES[state.ore].name : kind === 'rare_tree' && isRare(state.wood) ? WOODS[state.wood].name : say.name ?? thingInfo(kind).name, what: say.what ?? '', text: kind === 'hideaway' && state.open ? 'Empty for now. Something new turns up in a day.' : kind === 'chest' && state.open ? 'Already opened.' : kind === 'chest' && state.lock === 'key' ? 'Locked. Some thief must have the key.' : say.text + packs(thing), health: null, item: null, has: null }) });
    }
    return out;
  }
  /** Wim is light and has no ink line, so its outline follows its flame. */
  private soft(): Shape | null {
    if (!this.flame) { const all: THREE.Mesh[] = []; this.links.sceneOf('wim')?.group.traverse(o => { if (o instanceof THREE.Mesh && o.renderOrder === 9) all.push(o); }); this.flame = all.slice(0, 1); }
    return this.flame.length ? { soft: this.flame } : null;
  }
}
