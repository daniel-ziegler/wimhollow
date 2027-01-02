// The playground for how fighting feels (?test=feel): swap weapon, off-hand, pendant and the patches between them while you fight, and see which patch fires on which hit.
// The boards come from rules/features/feel-try.ts. "Copy this setup" makes a link that opens the same again.
import { pretendNames } from '../../name-tags';
import { ON_PHONE } from '../../phone-list';
import { hands } from '../../hands';
import { PRETEND } from '../../levels';
import { IN_SHORT, query, REST } from '../../address';
import { fightOf, PIVOT, SLOWDOWN, slowdown } from '../../fight';
import { dashOf } from '../../dash';
import { LOOK, type Element } from '../../pack/look';
import { askAbout } from '../answered';
import { ELEMENTS } from '../../../rules/features/build';
import { FINALE } from '../../../rules/features/finale';
import type { BetweenNews } from '../../../rules/features/between';
import { FROM_DASH, WEAPONS } from '../../../rules/features/combat';
import { GROUPS } from '../../../rules/features/group-try';
import { attacksOf, GIANT_IDS, GIANT_NAMES, isGiant, type FoeId } from '../../../rules/features/one-attack';
import { BASE_BOARDS, HEAVY_BOARDS, BOLT_BOARDS, BOLT_CLONE_BOARDS, BOLT_RING_BOARDS, CLONE_BOARDS, RING_BOARDS, VERB_BOARDS, AREA_BOARDS, boardOfFeel, comerText, crowdOf, crowdText, DAISY_BOARDS, feelOf, HEARD, JOINT_IDS, JOINTS, MOST_FOES, MOST_FRIENDS, patchesNow, jointsNow, sewnBoard, sewnFor, sewnNow, isThrows, sewnFeel, sewnName, SUNS, ELEMENT_BOARDS, PANEL_BOARDS, POT_BOARDS, NEAR_BOARDS, PLACE_BOARDS, RUN_BOARDS, TAG_BOARDS, TURNS, unsewn, WAYS_TO, type Way, type Crowd, type Feel, type JointId } from '../../../rules/features/feel-try';
import { IMP_KIND_IDS, plainOf } from '../../../rules/features/kinds';
import type { ImpKind } from '../../../rules/features/kinds';
import { MOST_RANK, rankName, rankOf, TIER_IDS, tierOf, TIERS } from '../../../rules/features/kinds/ranks';
import { REMADE_KINDS, readRemade, remadeKnobs, remadeMoved, remadeText, remadeWords } from './remade-knobs';
import { LAND } from '../../view/features/land-marks';
import { FROM, isPart, lastsIn, type Part } from '../../../rules/features/kinds/lasting';
import { REMADE, useRemade } from '../../../rules/features/kinds/remade';
import { LARGE } from '../../../rules/features/bosses/seamantis';
import { CROWD } from '../../../rules/features/toad';
import { HARDER } from '../../../rules/features/kinds/harder';
import { setHarder } from '../../../rules/features/kinds/ranks';
import { PACE, TELLS, useTells } from '../../../rules/features/kinds/tells';
import { readTells, SPEEDS, tellsFor, tellsText, tellsWords, WAYS } from './tells-knobs';
import { harderFor, harderKnob, harderMoved, harderText, harderWords, readHarder } from './harder-knobs';
import { FIERCE, useFierce } from '../../../rules/features/bosses/bellwether';
import { FIERCE_STARTS, guardKnobs, fierceFor, fierceKnobs, fierceMoved, fierceText, fierceWords, readFierce } from './fierce-knobs';
import { crowdFor as groupFor, crowdKnobs, crowdMoved, crowdTextOf, crowdWords, readCrowd, STARTS } from './crowd-knobs';
import { DREAD, useDread } from '../../../rules/features/kinds/dread';
import { CHARM, CHARMS } from '../../view/features/charm';
import { ELITES, dreadFor, dreadKnobs, dreadMoved, dreadText, dreadWords, readDread } from './dread-knobs';
import { CLONES, LAST } from '../../../rules/features/bosses/last';
import { MOVES, SHIFT } from '../../../rules/features/bosses/knightshift';
import { NAP } from '../../../rules/features/bosses/pandragon';
import { LAST_STARTS, LARGE_STARTS, largeFor, largeKnobs, largeMoved, largeText, largeWords, readLarge } from './large-knobs';
import { readThread, threadKnobs, threadMoved, threadMoves, threadWords } from './thread-knobs';
import { readSpread, spreadKnobs, spreadMoved, spreadMoves, spreadWords } from './spread-knobs';
import { rankKnobs, rankKnobsMoved, rankMoves, rankMoved, readRankMoves } from './rank-knobs';
import { CHOICES, choicesNow, withQuiver } from '../../../rules/features/offhands-try';
import { wearOf, ITEMS, takesBoth, WEAR_SLOTS, type ItemId, type WearSlot } from '../../../rules/items';
import type { ChainNews } from '../../../rules/features/chains';
import { CHAIN, work, type Working, THORN } from '../../../rules/patchwork';
import { percent } from '../stats';
import { ELEMENT_IDS, type Element as GearElement } from '../../../rules/patchwork';
import { whole } from '../../../rules/numbers';
import { attachedOn } from '../board-text';
import { gainsOf } from '../gains';
import { TAG_COLORS } from '../tags';
import { picture } from '../pictures';
import './feel-try.css';
import { FRESH, onTryFresh, type Fresh } from '../../fresh';
import { HOW } from './weapons-try';
import { watchFight } from './fight-watch';
import { hitNumbers } from './hit-numbers';
import { lowHealthTry } from './low-health-try';
import { feelKnobs, inWords, isMoved, movedKnobs, movedText, movedWords, readMoved, sliderLine, type Slider } from './feel-knobs';
import { handOver } from './hand-over';
import { slowButtons } from './slow';
import { slow as pace } from '../../pace';
import { menu } from '../menu';
import { patchTry } from './patchwork-sum-try';
import { chosen as byItself, waiting } from '../to-try';
import { alliesTry, groupOf, groupText } from './allies-try';
import { BEST_DAMAGE, feelAs, FIRST_GROUP, FULL_GROUP, type Group } from '../../allies/roles';
import { afterFreeze, button, inside, marking, none, pick, row } from './try-parts';
import { knobsOf } from '../../tune';
import { OWN } from '../../../rules/lab';
import { HELPING } from '../../../rules/helping';
import { pieceOf } from '../../../rules/patchwork';
import { SPIRIT } from '../../../rules/spirit';
import { middleOf } from '../../../rules/daytime';
import { nextDay } from '../../../rules/rain';
import { jumpTo, keepTime, moment, startTime } from '../../view/sky';
import { ELEMENTALS } from '../../../rules/elementals';
import { sourceText, sourceTry } from './source-try';
import { aggroTry } from './aggro-try';
import { others } from '../../others';
import { legibleText } from '../../legible';
import { othersText, othersTry } from './others-try';
import { FLASH, VERBS } from '../../../rules/element-verbs';
import { basesTry, verbsTry } from './verbs-try';
import { boldWays, keptWays, useBases, usualWays } from '../../../rules/base-elements';
import { bodiesTry } from './bodies-try';
import { TANK } from '../../../rules/tank-trial';
import { BODIES } from '../../view/features/element-bodies';
import { placesText, placesTry, placesWords } from './places-try';
import { isPlacesOn, PLACES } from '../../../rules/patch-places';
import { joinsFrom, spotsText, spotsTry, spotsWords } from './spots-try';
import { isSpotsOn, SPOTS, type SpotsOn } from '../../../rules/patch-spots';
import { hitStopText, hitStopTry, hitStopWords } from './hit-stop-try';
import { hitStop, isStrength } from '../../hit-stop';
import { SHOWN } from './stack-marks';
import { readStacks, stackKnobs, stackMoved, stackText, stackWords } from './stack-knobs';
import { reactKnobs, reactMoved, reactText, reactWords, readReacts } from './react-knobs';
import type { App } from './screen';
import { hideSection, clearView, foot, section, unfoldNamed } from '../sides';
import { rankWays, TIER_WAYS, USUAL, waysText } from '../../view/features/rank-ways';
import { endlessWaves } from './endless';
import { foodTry } from './food-try';
import { readiness } from './feel-ready';
import { onQuickGear } from '../quick-gear';
import { HIT_LOOKS, hitKnobs, hitLook, type HitLook } from '../../view/features/hit-looks';
import { HANGS } from '../../view/features/combat';
import { readWind, wind, windKnobs, windText } from '../../view/wind/looks';
import { describeSetup } from '../setup';
import { elementsOf } from '../../elements';
import { mixer, mixMoved, mixText, mixWords, readMix } from './mixer';
import { HEAD } from '../../view/moves/head';
import { WHIP } from '../../view/moves/whip';
import { retime, RHYTHM } from '../../view/features/swing-knobs';
import { GAITS } from '../../view/moves/gait';
import { CHARGE_LOOKS, chargeLook, type ChargeLook } from '../../view/features/charge-marks';
import { boardWords, soundBoard } from './sound-board';
import { newSounds } from '../../makings/new-sounds';
import { weaving } from './woven';
import { TURNED } from '../../../rules/features/turned';
import { MEETS } from '../../blow-sync';
import { OWN_HIT } from '../../own-hit';
import { canBeRose } from '../../../rules/features/rose';
import { isRose, roseName } from '../../rose';
import { PARTS_SEEN } from '../../view/people';

/** How the game is by itself, read before any address or button changes it. Written down twice, a switch once stayed on after the game had turned it off. */
const GAME = { land: LAND.on, some: LAND.some, pivot: PIVOT.on, gaits: GAITS.on, whip: WHIP.on, bare: HELPING.bare, hit: hitLook.now, tier: rankWays.tier, turned: TURNED.on, met: MEETS.on };


const BETWEEN: Record<JointId, string> = { finish: 'Combo → off-hand', answer: 'Off-hand → combo', dash: 'Dash → combo', away: 'Combo → dash', cast: 'Shift → combo', feed: 'Combo → energy' };
/** Worth trying first. */
const READY: readonly { name: string; feel: Feel }[] = [
  { name: 'Yellow, quick and often', feel: { weapon: 'greatsword', offhand: null, pendant: 'yellow_pendant', boots: 'leather_boots', turns: ['fire.weapon'], joints: { cast: 'firefly' } } },
  { name: 'Blue, one after another', feel: { weapon: 'frostfang', offhand: null, pendant: 'blue_pendant', boots: 'leather_boots', turns: ['fire.weapon', 'lightning.weapon'], joints: { feed: 'queen_bee' } } },
  { name: 'Spear that heals', feel: { weapon: 'edelweiss_spear', offhand: null, pendant: 'yellow_pendant', boots: 'clover_boots', turns: ['life.weapon', 'lightning.boots'], joints: { dash: 'firefly' } } },
];
/** A patch sets something off again after this long (MOMENT and BORROW in the rules), in milliseconds. */
const RESTS = { buckle: 3000, other: 4000 };

const isTurn = (text: string) => (TURNS as readonly string[]).includes(text);
/** What the main hand is made of first: from its patch. */
const elementOf = (f: Feel): GearElement | null => { const first = f.turns?.find(t => t.endsWith('.weapon')); return ELEMENT_IDS.find(e => first === `${e}.weapon`) ?? null; };
/** "moonsliver,silver_knives,-,leather_boots,finish.buckle" and back. An element patch is fire.weapon. */
const textOf = (f: Feel) => [f.weapon, f.offhand ?? '-', f.pendant ?? '-', f.boots, ...JOINT_IDS.flatMap(j => (f.joints[j] ? [`${j}.${f.joints[j]}`] : [])), ...(f.suns ?? []), ...(f.turns ?? []), ...(f.tops ? [`tops.${f.tops}`] : []), ...(f.ways ?? []).map(w => `way.${w}`), ...(f.board ? [`board.${f.board}`] : [])].join(',');
function readFeel(text: string | null): Feel | null {
  const [weapon, offhand, pendant, boots, ...joints] = (text ?? '').split(','), item = (s?: string) => (s === '-' ? null : s);
  const feel = feelOf({ weapon, offhand: item(offhand), pendant: item(pendant), boots, turns: joints.filter(isTurn), joints: Object.fromEntries(joints.filter(j => j.includes('.') && !/^(board|tops|way)\./.test(j) && !isTurn(j)).map(j => j.split('.'))), suns: joints.filter(j => !j.includes('.')), board: joints.find(j => j.startsWith('board.'))?.slice(6), tops: Number(joints.find(j => j.startsWith('tops.'))?.slice(5) ?? 0), ways: joints.filter(j => j.startsWith('way.')).map(j => j.slice(4)).filter(w => (WAYS_TO as readonly string[]).includes(w)) });
  return feel && boardOfFeel(feel) ? feel : null;
}
/** Links from before the sliders of each item say "lightning.size.0.6". */
function readLooks(text: string | null) {
  for (const part of (text ?? '').split(',')) {
    const [e, key, ...rest] = part.split('.'), value = Number(rest.join('.'));
    if (rest.length && (e === 'fire' || e === 'lightning' || e === 'life') && (key === 'size' || key === 'jump' || key === 'thick' || key === 'light' || key === 'last' || key === 'slivers') && value >= 0 && value <= 30) LOOK[e][key] = value;
  }
}

/** "edge,size.1.2": which look hits have, and what was moved in it. The page begins with the one that Claude would take. */
const hitText = () => [hitLook.now, ...hitKnobs().filter(k => Math.abs(k.get() - k.was) > 1e-6).map(k => `${k.key}.${Number(k.get().toFixed(3))}`)].join(',');
function readHit(text: string | null) {
  const [look, ...moved] = (text ?? '').split(',');
  hitLook.now = look && Object.hasOwn(HIT_LOOKS, look) ? look as HitLook : 'splinters';
  for (const one of moved) { const [key, ...rest] = one.split('.'), value = Number(rest.join('.')), knob = hitKnobs().find(k => k.key === key); if (knob && rest.length && Number.isFinite(value)) knob.set(Math.min(knob.max, Math.max(knob.min, value))); }
}

const THORN_PRICKS = THORN.pricks;
/** The look of the wind that this page begins with: the game's own. */
const WIND = wind.trail;

/** The most stacks of each element in the game. */
const MOST_STACKS = Object.fromEntries(ELEMENT_IDS.map(e => [e, ELEMENTALS[e].most])) as Record<GearElement, number>;

export function feelPage(app: App) {
  const fight = fightOf(app.game);
  /** What is being tried of what is new. */
  let about: Fresh | null = FRESH.find(f => f.id === query.get('about')) ?? null;
  // The plain link is one that people keep open for weeks, so it begins right in the first thing that waits for them, as if they had pressed "Try it". A link that says more is left as it is.
  if (!about && !__TRY__ && [...new URLSearchParams(location.search).keys()].every(key => key === 'test' || key === OWN)) { const first = waiting().find(w => FRESH.some(f => f.id === w.id))?.id ?? ''; about = FRESH.find(f => f.id === first) ?? null; byItself.id = first; }
  let lastOpened = about;
  /** The entry that was opened last. Whoever picks other gear leaves it for the address and its comments (`about`), but its buttons at the left stay. */
  const opened = () => (lastOpened = about ?? lastOpened);
  let feel: Feel = readFeel(query.get('feel')) ?? readFeel(about?.feel ?? null) ?? READY[0]!.feel, joint: JointId = 'dash', started = false;
  /** Within a sentence it begins with a small letter. */
  const plain = (text: string) => {
    const { touch } = hands, press = touch ? 'Press the round button with your weapon' : 'Right click';
    return text.replace(/(, |: |then )?PRESS/g, (_, before = '') => before + (before ? press.replace(/^./, c => c.toLowerCase()) : press)).replace(/old left click/g, touch ? 'old Swing' : 'old left click').replace(/ress Shift/g, touch ? 'ress the round button with your pendant' : 'ress Shift');
  };
  readLooks(query.get('look')); readHit(query.get('hit')); readWind(query.get('wind'), WIND); readMix(query.get('mix') ?? about?.mix ?? null);
  const { froze, back, says: frozeSays } = afterFreeze(['tune', 'foe', 'rank', 'spread', 'thread', 'large', 'crowd', 'elites', 'harder', 'tells', 'fierce', 'versions', 'new', 'slow', 'stacks']);
  // Which stage of Brightbeard or the Pandragon the fight begins with.
  SHIFT.from = NAP.from = Number(query.get('stage')) || 1;
  // Brightbeard with only this weapon, such as `&his=bow`.
  const his = query.get('his') as keyof typeof MOVES; if (his in MOVES) SHIFT.weapon = his;
  largeFor(about); groupFor(about); dreadFor(about); harderFor(about); tellsFor(about); fierceFor(about);
  if (!froze) { readLarge(query.get('large')); readCrowd(query.get('crowd')); readDread(query.get('elites')); readHarder(query.get('harder')); readTells(query.get('tells')); readFierce(query.get('fierce')); readMoved(query.get('tune')); readReacts(query.get('foe')); readStacks(query.get('stacks')); readRankMoves(query.get('rank')); readSpread(query.get('spread')); readThread(query.get('thread')); }
  const from = query.get('from') ?? about?.from; FROM.part = isPart(from) ? from : 'early';
  readRemade(froze ? null : (query.get('versions') ?? query.get('new')), true);
  if (query.has('slow') && !froze) slowdown.now = Math.min(2, Math.max(0, Number(query.get('slow')) || 0));
  const loopsIn = (f: Fresh | null): SpotsOn => (f?.id === 'spots' ? 'weapon' : 'off'), loops = query.get('loops'); SPOTS.on = isSpotsOn(loops) ? loops : loopsIn(about); joinsFrom(query);
  const places = query.get('places'), basicsIn = (f: Fresh | null) => { PLACES.basics = f?.id === 'likes'; const bases = f?.id === 'element-bases'; useBases(bases || TANK.builds); usualWays(); if (bases) boldWays(); if (TANK.builds) keptWays(); BODIES.on = f?.id === 'element-bodies' || bases || query.get('bodies') === 'on'; VERBS.on = TANK.builds || f?.id === 'element-verbs' || !!f?.id.startsWith('element-bolts') || f?.id === 'element-clones' || f?.id === 'element-rings' || BODIES.on || TANK.areas; FLASH.on = TANK.builds || BODIES.on || TANK.radiant || TANK.areas || f?.id === 'element-rings' || f?.id === 'element-bolts-light'; }; if (isPlacesOn(places)) PLACES.on = places; basicsIn(about);
  { const stops = query.get('stops'); if (isStrength(stops)) hitStop.strength = stops; }
  // How it was before, only by its link.
  WHIP.on = query.get('whip') !== 'off'; GAITS.on = query.get('walk') !== 'today'; PIVOT.on = query.get('pivot') !== 'today';
  if (query.has('whip') && query.get('whip') !== 'off') WHIP.much = Math.min(2, Math.max(0, Number(query.get('whip')) || 0));
  if (query.has('lag')) WHIP.lag = Math.min(2, Math.max(0, Number(query.get('lag')) || 0));
  for (const key of ['wind', 'wait'] as const) if (query.has(`${key}s`)) RHYTHM[key] = Math.min(3, Math.max(0.3, Number(query.get(`${key}s`)) || 1));
  retime();
  if (query.has('hangs')) HANGS.back = Math.min(4.2, Math.max(2, Number(query.get('hangs')) || HANGS.back));
  if (query.has('pricks')) THORN.pricks = Math.min(1, Math.max(0, Number(query.get('pricks')) || 0));
  if (query.has('leap')) FROM_DASH.quick = Math.min(3, Math.max(1, Number(query.get('leap')) || FROM_DASH.quick));
  if (query.has('head')) HEAD.turns = Math.min(1.5, Math.max(0, Number(query.get('head'))));
  document.body.classList.add('trying-feel');
  PRETEND.on = true;

  const { marks, mark, pressed, more } = marking();
  const fights = inside(), gear = inside(), patched = inside();

  /** What was asked for last, also what doesn't fit just now: whoever tries a weapon for both hands gets the off-hand and its patches back with the next one. */
  let wish = feel;
  /** A main hand and boots that someone took off. They stay in the wish, and off until one is picked again. */
  const bare = new Set<WearSlot>();
  /** What the quiver took the place of. */
  const shelved = { offhand: null as Feel['offhand'] };
  /** Puts on as much of a wish as fits. keep: the place whose patch goes last. */
  const wear = (next: Feel, keep: JointId | null = null) => {
    next = unsewn(sewnFor(withQuiver(next, wish, shelved)));
    if (next.board) {
      feel = wish = next; bare.clear();
      const theirs = about && readFeel(about.feel)?.board, few = (id: string | null | undefined) => (PANEL_BOARDS as readonly unknown[]).includes(id);
      // The buttons for few and many patches stay with their entry, and so does another weapon with the same patches.
      if (about && about.id !== 'patch-tips' && theirs !== feel.board && !(few(theirs) && few(feel.board)) && !(isThrows(theirs) && isThrows(feel.board))) about = null;
      app.ask('testing', { feel, bare: [] }); mark(); lay();
      return;
    }
    // Somebody who picks an off-hand wants it more than the weapon for both hands.
    wish = takesBoth(next.weapon) && next.offhand && next.offhand !== wish.offhand ? { ...next, weapon: 'thorn_sword' } : next;
    let to: Feel = { ...wish, suns: [], turns: [], tops: 0, ways: [], ...(takesBoth(wish.weapon) && { offhand: null }) };
    const lost: JointId[] = [], drop = (j: JointId) => { const { [j]: _, ...joints } = to.joints; to = { ...to, joints }; lost.push(j); };
    // Those that can do nothing there go first, and then, where all of them together find no room, one after another.
    for (const j of JOINT_IDS) if (to.joints[j] && !boardOfFeel({ ...to, joints: { [j]: to.joints[j] } })) drop(j);
    for (const j of [...JOINT_IDS.filter(id => id !== keep).reverse(), ...(keep ? [keep] : [])]) if (to.joints[j] && !boardOfFeel(to)) drop(j);
    if (!boardOfFeel(to)) return;
    for (const turn of wish.turns ?? []) { const more = { ...to, turns: [...(to.turns ?? []), turn] }; if (boardOfFeel(more)) to = more; else { const [, on] = turn.split('.'); app.say((to.turns ?? []).filter(t => t.endsWith(`.${on}`)).length > 1 ? `Your ${on} can't have more elements.` : `No room for ${turn.replace('.', ' on your ')} with this.`); } }
    for (let tops = 1; tops <= (wish.tops ?? 0); tops++) if (boardOfFeel({ ...to, tops })) to = { ...to, tops };
    for (const way of wish.ways ?? []) { const more = { ...to, ways: WAYS_TO.filter(w => w === way || to.ways?.includes(w)) }; if (boardOfFeel(more)) to = more; else app.say(`No room for the ${ITEMS[way].name} with this.`); }
    for (const sun of wish.suns ?? []) { const more = { ...to, suns: SUNS.filter(s => s === sun || to.suns?.includes(s)) }; if (boardOfFeel(more)) to = more; }
    const dark = (feel.suns ?? []).concat(next.suns ?? []).find(s => wish.suns?.includes(s) && !to.suns?.includes(s));
    const had = lost.filter(j => feel.joints[j]);
    feel = to;
    if (about && readFeel(about.feel)?.weapon !== feel.weapon) about = null;
    app.ask('testing', { feel, bare: [...bare] });
    if (had.length) app.say(`Not with this: ${had.map(j => BETWEEN[j].toLowerCase()).join(', ')}`);
    else if (dark) app.say(`No room for the ${ITEMS[dark].name} with this.`);
    mark(); lay();
  };
  if (query.get('woven') === 'off') weaving.on = false;
  TURNED.on = query.has('over') ? query.get('over') === 'new' : GAME.turned;
  MEETS.on = query.has('blows') ? query.get('blows') === 'met' : GAME.met;
  newSounds.offered = true; newSounds.on = query.has('sounds') ? query.get('sounds') === 'new' : !!about?.sounds; pretendNames(!!about?.called || query.has('called'));
  const hears = (f: Fresh | null) => { newSounds.only = f?.hears ? new RegExp(`^(?:${f.hears})$`) : null; }; hears(about);
  const crowdFor = (f: Fresh | null) => crowdOf(f?.fight ?? 'still')!, friendsFor = (f: Fresh | null) => (f?.ally ? 2 : 0), partyFor = (f: Fresh | null) => groupOf(f?.party);
  let crowd: Crowd = crowdOf(query.get('fight')) ?? crowdFor(about);
  let friends = query.has('ally') ? query.get('ally') === 'none' ? 0 : Math.min(MOST_FRIENDS, Math.max(0, Math.floor(Number(query.get('ally'))) || 2)) : friendsFor(about);
  /** The bosses after the Tollstorm are only met with a full group in the best gear, because anything else says nothing about them. Tobias wants it so. */
  const isLate = () => crowd.boss === 'knightshift' || crowd.boss === 'snufferer' || (crowd.boss === 'seamantis' && LAST.on);
  /** A tank, a healer and people who deal damage, in place of the friends. */
  const group = alliesTry(query.has('party') ? groupOf(query.get('party')) : partyFor(about), (party, dresses) => {
    friends = 0;
    // The entry goes on being the one that is tried, whatever its role wears.
    if (party && dresses) { const was = about; wear(feelAs(party)); about = was; }
    gather(party); if (!party) befriend(friendsFor(about));
    if (waves.on) mark(); else meet(crowd);
    // The first two bosses are met with the first weapons.
  }, () => (crowd.boss === 'wartlock' || crowd.boss === 'seamantis' ? 'first' : 'later'), () => isLate()), gather = (party: Group | null) => app.ask('testing', { party: party && groupText(party) });
  /** Brings that group, unless it is there. */
  const fill = () => {
    if (!isLate()) return;
    const party = { ...FULL_GROUP, mine: group.now?.mine ?? FULL_GROUP.mine }, was = about;
    if (group.now && groupText(group.now) === groupText(party)) return;
    friends = 0; group.show(party); wear(feelAs(party)); about = was; gather(party);
  };
  const aggro = aggroTry(app, { mark, pressed }, { role: () => group.now?.mine ?? null, plays: mine => {
    const party = { ...FIRST_GROUP, gear: 'first' as const, ...group.now, mine }, was = about; friends = 0; group.show(party); wear(feelAs(party)); about = was; gather(party); mark(); remember();
  }, stands: on => {
    // A giant stays as it is.
    if (crowd.boss) return;
    if (on) fought = crowd;
    meet(on ? { ...crowdOf('imp.elite,cub.veteran,imp.veteran,imp')!, still: true, apart: true } : fought ?? crowdFor(about));
  } });
  /** Whom you fought before they only stood there. */
  let fought: Crowd | null = null;
  const befriend = (count: number) => { group.show(null); friends = count; app.ask('testing', { friends, runs: about?.ally === 'runs', fights: about?.ally === 'fights' }); };
  const sendCrowd = () => app.ask('testing', { meet: crowdText(crowd) });
  const meet = (whom: Crowd) => { if (waves.on) waves.quit(); crowd = whom; fill(); numbers.clear(); sendCrowd(); mark(); };
  // The patchwork doesn't open by itself, because it would cover the bar at the top and stop whoever goes from one entry to the next.
  /** On the shorter lists the bar says it in one line. */
  const tell = (f: Fresh) => IN_SHORT || (hands.touch && ON_PHONE[f.id]) ? undefined : app.say(plain(f.line) + (f.sews && !f.line.includes('Press P') ? ` ${hands.touch ? 'Open the bag' : 'Press P'} to see the patchwork.` : ''));
  /** The light, the weather and what stands beside you, as an entry wants them. */
  const around = (f: Fresh | null, arrives = false) => {
    const when = f?.when ?? (arrives && query.get('when') === 'rain' ? 'rain' : undefined);
    if (when === 'night') keepTime(middleOf('night')); else if (when === 'rain') jumpTo(nextDay(moment(), true, middleOf('day'))); else if (set.when) startTime(middleOf('day'));
    if (f?.props || set.props) app.ask('testing', { props: f?.props ?? false });
    // The page itself begins there. “Next” takes you along.
    if (!arrives && (f?.at || set.at)) { const [x, z] = (f?.at ?? '32,32').split(',').map(Number); app.ask('testing', { go: { x: x!, z: z! } }); }
    set.at = f?.at !== undefined; set.when = when !== undefined; set.props = !!f?.props;
  }, set = { at: false, when: false, props: false };
  /** Back to how the game is now, with every choice between now and before. They were made for another entry, and would hide what the next one is about. Sliders stay as they were moved. */
  const asNow = () => {
    LAND.on = GAME.land; LAND.some = GAME.some; PIVOT.on = GAME.pivot; GAITS.on = GAME.gaits; WHIP.on = GAME.whip; HELPING.bare = GAME.bare; weaving.on = true; chargeLook.now = 'bar';
    hitLook.now = GAME.hit; wind.trail = wind.ring = WIND; rankWays.tier = GAME.tier;
    for (const e of ELEMENT_IDS) ELEMENTALS[e].most = MOST_STACKS[e];
  };
  onTryFresh(f => {
    const to = readFeel(f.feel); if (!to) return;
    // "Next" can be pressed over the open menu and in a pause. In a world that stands still, nobody new would come.
    if (menu.open) menu.show(false); pace.goOn();
    asNow(); SPOTS.on = loopsIn(f); PLACES.on = 'likes'; basicsIn(f); newSounds.on = !!f.sounds; pretendNames(!!f.called || query.has('called')); TURNED.on = GAME.turned; MEETS.on = !!f.met || GAME.met; hears(f); aggro.ends(); SHOWN.on = true; OWN_HIT.on = true;
    const mixed = about?.mix; about = null; bare.clear(); app.ask('rose', { item: to.weapon, on: !!f.rose }); wear(to); about = f; around(f);
    if (f.mix || mixed) { readMix(f.mix ?? null); mixes.again(); }
    const party = partyFor(f);
    if (party) { friends = 0; group.show(party); gather(party); } else if (group.now || friends !== friendsFor(f)) befriend(friendsFor(f));
    useRemade(true); SHIFT.from = NAP.from = 1; largeFor(f); groupFor(f); dreadFor(f); harderFor(f); harder.draw(); tellsFor(f); fierceFor(f); FROM.part = f.from ?? 'early';
    // The bag from before would lie over the fight. Whoever sews on goes on in it.
    if (!f.sews) app.ask('testing', { sees: false });
    meet(crowdFor(f)); tell(f); clearView(); unfoldNamed(f.line); unfoldNew(f); if (f.waves) waves.start(); if (f.food) foods.pack();
  });
  marks.push(() => askAbout(about && { id: about.id, says: about.name }));

  const waves = endlessWaves(app, {
    gear: () => ({ key: [textOf(feel), ...bare, mixText()].join(' '), items: [bare.has('weapon') ? null : feel.weapon, feel.offhand, feel.pendant, bare.has('boots') ? null : feel.boots, ...JOINT_IDS.map(j => feel.joints[j]), ...(feel.suns ?? []), ...(feel.tops ? ['spinning_top' as const] : []), ...(feel.ways ?? [])].filter(item => item != null) }),
    back: () => { if (group.now) gather(group.now); else befriend(friends); meet(crowd); },
  });
  const foods = foodTry({ app, parts: { marks, mark, pressed }, waves });
  const upper = (text: string) => text.replace(/^./, c => c.toUpperCase());
  /** One more with each press. It says how many there are. */
  const spawns = (name: () => string, count: () => number, act: () => void) => {
    const b = button('', act), many = document.createElement('b'), said = document.createTextNode('');
    b.className = 'spawn'; b.append(said, many); marks.push(() => { said.data = name(); const n = count(); many.textContent = n ? `${n}` : ''; many.hidden = !n; });
    return b;
  };
  // The step on the ladder that the next one has.
  let rank = 0;
  fights.append(row('',
    pressed(button('Fight back', () => meet({ ...crowd, still: false })), () => !crowd.still), pressed(button('Stand still', () => meet({ ...crowd, still: true })), () => crowd.still),
    button('Clear all', () => { befriend(0); meet({ foes: [], still: crowd.still, apart: false, boss: null }); })).part);
  // Everyone who is here goes up or down together, and whoever comes next is as high as the highest of them.
  const climb = (by: number) => {
    const foes = crowd.foes.map(foe => ({ ...foe, rank: Math.min(MOST_RANK, Math.max(0, foe.rank + by)) }));
    rank = foes.length ? Math.max(...foes.map(foe => foe.rank)) : Math.min(MOST_RANK, Math.max(0, rank + by));
    if (foes.length) meet({ ...crowd, foes }); else mark();
  };
  const step = document.createElement('p');
  marks.push(() => { const here = [...new Set(crowd.foes.map(foe => foe.rank))].sort((a, b) => a - b).map(rankName); step.textContent = here.length ? `Here now: ${here.join(', ')}` : `The next one: ${rankName(rank)}`; });
  fights.append(row('Ladder: everyone here', button('– One step down', () => climb(-1)), button('+ One step up', () => climb(1)), button('+ 5', () => climb(5))).part, step,
    row('', ...TIER_IDS.map((id, i) => pressed(button(id === 'champion' ? 'Champion 1' : TIERS[id].name, () => { rank = i; if (crowd.foes.length) meet({ ...crowd, foes: crowd.foes.map(foe => ({ ...foe, rank })) }); else mark(); }), () => (crowd.foes.length ? crowd.foes.every(foe => foe.rank === i) : rank === i)))).part);
  const steps = [...TIER_IDS.map(id => rankOf(id)), rankOf('champion', 5)];
  const allSteps = more('All steps of one side by side', row('', ...IMP_KIND_IDS.map(kind => { const fight: Crowd = { foes: steps.map(r => ({ kind, rank: r })), still: true, apart: true, boss: null }; return pressed(button(upper(plainOf(kind).one), () => meet(fight)), () => crowdText(crowd) === crowdText(fight)); })).part);
  fights.append(allSteps);
  // How enemies show their step, and the way before it to compare.
  fights.append(row('Rank shows', ...(['body', 'both'] as const).map(way => pressed(button(TIER_WAYS[way], () => { rankWays.tier = way; mark(); remember(); }), () => rankWays.tier === way))).part);
  fights.prepend(row('Click to add one',
    ...IMP_KIND_IDS.map(kind => spawns(() => upper(plainOf(kind).one), () => crowd.foes.filter(f => f.kind === kind).length, () => {
      if (crowd.foes.length >= MOST_FOES) { app.say(`No more than ${MOST_FOES} enemies fit here.`); return; }
      const comer = { kind, rank }, more = { ...crowd, foes: [...crowd.foes, comer] };
      if (waves.on) { meet(more); return; }
      crowd = more; app.ask('testing', { spawn: comerText(comer) }); mark();
    })),
    // They stand beside you, and are hurt again a moment after they are well.
    spawns(() => 'Hurt friend', () => friends, () => { if (friends < MOST_FRIENDS) befriend(friends + 1); mark(); })).part);
  const giants = GIANT_IDS.map(id => pressed(button(GIANT_NAMES[id], () => meet({ ...crowd, boss: crowd.boss === id ? null : id, only: null })), () => crowd.boss === id));
  fights.children[0]!.after(row('Giants, one at a time', ...giants).part);
  const inGroup = () => GROUPS.find(g => crowdText(crowdOf(g.fight)!) === crowdText(crowd)), why = document.createElement('p');
  marks.push(() => { const g = inGroup(); why.textContent = g?.says ?? ''; why.hidden = !g; });
  fights.prepend(row('Ready-made groups', ...GROUPS.map(g => pressed(button(g.name, () => meet(crowdOf(g.fight)!)), () => inGroup() === g))).part, why);
  // The enemies of the game, and the versions before them to compare. Whoever is there comes back as the other version.
  const versions = row('Which enemies', ...([true, false] as const).map(on => pressed(button(on ? 'As in the game' : 'Old versions', () => { useRemade(on); meet(crowd); }), () => REMADE.on === on))).part;
  // More health for later in the game, to try (rules/features/kinds/lasting.ts). Whoever is there comes back with it.
  const HEALTHS: readonly [part: Part, name: string][] = [['early', 'As today'], ['middle', 'Middle of the game'], ['late', 'Late game'], ['most', 'Even more']];
  const healths = row('Enemy health', ...HEALTHS.map(([part, name]) => pressed(button(part === 'early' ? name : `${name}, +${Math.round((lastsIn(part, 'imp') - 1) * 100)} to ${Math.round((lastsIn(part, 'imp', rankOf('champion')) - 1) * 100)}%`, () => { FROM.part = part; meet(crowd); remember(); }), () => FROM.part === part))).part;
  // Each folds open by itself, and the one that is being tried is open: whom to fight it with, and its sliders.
  const fresh = document.createElement('div'), folds = new Map<ImpKind | 'bellwether' | 'wartlock', HTMLDetailsElement>();
  const newOne = (kind: ImpKind | 'bellwether' | 'wartlock', name: () => string, fightsWith: readonly (readonly [string, string])[]) => {
    const fold = document.createElement('details'), title = document.createElement('summary');
    marks.push(() => { title.textContent = name(); });
    fold.append(title, row('', ...fightsWith.map(([says, fight]) => pressed(button(says, () => meet(crowdOf(fight)!)), () => crowdText(crowd) === crowdText(crowdOf(fight)!)))).part, remadeKnobs(kind, () => remember()));
    folds.set(kind, fold);
    return fold;
  };
  fresh.append(...REMADE_KINDS.map(kind => newOne(kind, () => upper(plainOf(kind).one), [['One', kind], ['Three', `${kind}*3`], ['With others', kind === 'cub' ? 'cub*2,hive,imp*2' : `${kind},imp*3`]])),
    newOne('bellwether', () => (REMADE.on ? 'Tollstorm, a giant' : 'Bellwether, a giant'), [['Fight it', 'bellwether']]),
    newOne('wartlock', () => 'Wartlock, a giant', [['Fight it', 'wartlock'], ['From half its health', 'wartlock,half'], ['Only its fireballs', 'wartlock,only.wartlock.fire,half']]));
  const unfoldNew = (f: Fresh | null) => { for (const [kind, fold] of folds) if (f?.remade) fold.open = f.remade === kind; };
  const lands = row('Where an attack lands', ...([['Red, a few with a shape', false, true], ['All plain red', false, false], ['With drawings, as before', true, true]] as const).map(([says, on, some]) => pressed(button(says, () => { LAND.on = on; LAND.some = some; mark(); remember(); }), () => LAND.on === on && (on || LAND.some === some)))).part;
  fights.prepend(healths, versions, lands, fresh);
  // One attack by itself, from any of them, on the step picked above. Once more on the same one ends it.
  const shown = document.createElement('p');
  marks.push(() => { const { only } = crowd; shown.textContent = only ? `${attacksOf(only.of).find(([id]) => id === only.attack)![1].tip ?? ''} You can’t fall, and neither can it. Slow it down with the speeds at the bottom.`.trim() : ''; shown.hidden = !only; });
  const shows = (of: FoeId, name: string) => row(name, ...attacksOf(of).map(([attack, { name: does }]) => {
    const isOn = () => crowd.only?.of === of && crowd.only.attack === attack;
    return pressed(button(does, () => meet(isOn() ? { ...crowd, only: null } : { foes: isGiant(of) ? [] : [{ kind: of, rank }], still: false, apart: false, boss: isGiant(of) ? of : null, only: { of, attack } })), isOn);
  })).part;
  fights.append(more('One attack at a time', shown, ...IMP_KIND_IDS.map(kind => shows(kind, upper(plainOf(kind).one))), ...GIANT_IDS.map(id => shows(id, GIANT_NAMES[id]))));
  const picks = <K extends 'weapon' | 'offhand' | 'pendant' | 'boots'>(key: K, title: string, all: readonly Feel[K][]) => {
    const { part, head } = row(title, ...all.map(item => {
      // Its sliders too, also when it was already worn.
      const act = () => { bare.delete(key); wear({ ...wish, [key]: item }); if (item) knobs.show(item); };
      return pressed(item ? pick(item, act) : none(act), () => feel[key] === item && !bare.has(key));
    }));
    marks.push(() => { const item = bare.has(key) ? null : feel[key]; head.textContent = `${title}: ${item ? ITEMS[item].name : 'None'}`; });
    gear.append(part);
  };

  // The bag does the same as these buttons. Whoever takes off a weapon for both hands has empty hands, without the off-hand from before.
  onQuickGear(what => {
    // Around a whole board, other gear goes on as in the game, and the patchwork stays.
    if (wish.board) return false;
    if ('off' in what) { const { off } = what; if (off === 'weapon' || off === 'boots') { bare.add(off); wear(off === 'weapon' && takesBoth(wish.weapon) ? { ...wish, offhand: null } : wish); } else wear({ ...wish, [off]: null }); return true; }
    const to = feelOf({ ...wish, [wearOf(what.item)!]: what.item });
    if (to) { bare.delete(wearOf(what.item)!); wear(to); }
    return to !== null;
  });

  const chips = jointsNow().map(j => { const b = button('', () => { joint = j; mark(); }); b.className = 'joint'; marks.push(() => { const patch = feel.joints[j]; b.innerHTML = `<span>${BETWEEN[j]}</span>${patch ? picture(patch, false, true) : '<i>–</i>'}`; }); return pressed(b, () => joint === j); });
  patched.append(row('What sets off what', ...chips).part);
  const patches = row('', ...[null, ...patchesNow()].map(patch => {
    const act = () => {
      // There is only one Buckle, so it moves over.
      const joints = Object.fromEntries(Object.entries(wish.joints).filter(([j, p]) => j !== joint && !(patch === 'buckle' && p === 'buckle')));
      wear({ ...wish, joints: patch ? { ...joints, [joint]: patch } : joints }, joint);
    }, b = patch ? pick(patch, act) : none(act);
    // By itself in this place, so that it says whether it can do anything there at all.
    marks.push(() => { b.disabled = patch !== null && !boardOfFeel({ ...feel, joints: { [joint]: patch } }); });
    return pressed(b, () => (feel.joints[joint] ?? null) === patch);
  }));
  marks.push(() => { const patch = feel.joints[joint]; patches.head.textContent = `${BETWEEN[joint]}: ${patch ? ITEMS[patch].name : 'no patch'}`; });
  const does = document.createElement('p'); does.className = 'does';
  marks.push(() => {
    const patch = feel.joints[joint], { from, to } = JOINTS[joint], said = patch ? attachedOn(boardOfFeel(feel)!).filter(a => a.patch === patch && [feel[from], feel[to]].includes(a.item as never)) : [];
    does.innerHTML = [...new Set(said.map(a => a.text))].join('<br>'); does.hidden = !said.length;
  });
  patched.append(patches.part, does);
  const suns = row('Efficacy', ...SUNS.map(sun => pressed(pick(sun, () => wear({ ...wish, suns: SUNS.filter(s => (s === sun) !== !!feel.suns?.includes(s)) })), () => !!feel.suns?.includes(sun))));
  const shines = document.createElement('p'); shines.className = 'does';
  marks.push(() => {
    const board = boardOfFeel(feel)!, { cores, much } = work(board), on = WEAR_SLOTS.flatMap(slot => { const core = cores[slot]; return core && core.efficacy !== 1 ? [`${ITEMS[core.item].name} +${percent(core.efficacy - 1)}`] : []; });
    shines.textContent = [...on, ...[...much].map(([id, n]) => `${ITEMS[board.pieces[id]!.item].name} +${percent(n - 1)}`)].join(', '); shines.hidden = !shines.textContent;
  });
  const tops = row('Finisher, a bigger last blow', ...([0, 1, 2] as const).map(n => pressed(button(n ? `${n} Spinning Top${n > 1 ? 's' : ''}` : 'None', () => wear({ ...wish, tops: n })), () => (feel.tops ?? 0) === n)));
  const WAY: Record<Way, string> = { grasshopper: 'Finisher right after a dash', hand_mirror: 'A ghost strikes with you', prize_pumpkin: 'Giant weapon' };
  const ways = row('How you fight', ...([...WAYS_TO].reverse()).map(w => pressed(button(WAY[w], () => wear({ ...wish, ways: WAYS_TO.filter(o => (o === w) !== !!wish.ways?.includes(o)) })), () => !!feel.ways?.includes(w))));
  const pivots = row('Attacking the other way out of a dash', ...([true, false] as const).map(on => pressed(button(on ? 'New turn' : 'As before', () => { PIVOT.on = on; mark(); }), () => PIVOT.on === on)));
  const heals = row('Staffs and the sickle heal friends', ...([1, 0] as const).map(on => pressed(button(on ? 'By themselves' : 'Only with a Life Patch', () => { HELPING.bare = on; wear({ ...wish }); }), () => HELPING.bare === on)), pressed(button('Send friends away', () => { befriend(friends ? 0 : 2); mark(); }), () => !friends));
  patched.prepend(ways.part, heals.part, tops.part, pivots.part); patched.append(suns.part, shines);
  const bonuses = document.createElement('div'); bonuses.className = 'does';
  marks.push(() => { bonuses.innerHTML = gainsOf(boardOfFeel(feel)!).tags.map(t => `<p><b>${t.name} ${t.count}</b>${t.next ? `, next at ${t.next}` : ''}${t.steps.filter(s => s.on).map(s => `<br>${s.at}: ${s.lines.join('<br>')}`).join('')}</p>`).join(''); });
  const boards = (name: string, ids: readonly Parameters<typeof sewnFeel>[0][]) => row(name, ...ids.map(id => pressed(button(sewnName(id), () => wear(sewnFeel(id))), () => feel.board === id))).part, elsewhere: readonly string[] = [...TAG_BOARDS, ...PANEL_BOARDS, ...AREA_BOARDS, ...POT_BOARDS, ...DAISY_BOARDS, ...PLACE_BOARDS, ...VERB_BOARDS, ...BASE_BOARDS, ...HEAVY_BOARDS, ...BOLT_BOARDS, ...CLONE_BOARDS, ...RING_BOARDS, ...RUN_BOARDS, ...NEAR_BOARDS, ...ELEMENT_BOARDS.flat()];
  const panel = patchTry({ put: id => wear(sewnFeel(id)), now: () => feel.board });
  marks.push(panel.again);
  const open = button('Open the patchwork', () => app.ask('testing', { sees: true }));

  picks('weapon', 'Weapon', choicesNow('weapon'));
  // The same weapon of rose quartz, on which one more patch works.
  const isPink = () => isRose(app.game.you, feel.weapon), pink = (on: boolean) => { app.ask('rose', { item: feel.weapon, on }); };
  const rosy = row('What it is made of', pressed(button('As it is', () => pink(false)), () => !isPink()), pressed(button('Rose quartz, one more patch', () => pink(true)), isPink)); gear.append(rosy.part);
  marks.push(() => { rosy.part.hidden = bare.has('weapon') || !canBeRose(feel.weapon); rosy.part.querySelectorAll('button')[1]!.textContent = `${canBeRose(feel.weapon) ? roseName(feel.weapon) : ''}, one more patch`; });
  // It is pink only once the server said so.
  let wasPink = ''; setInterval(() => { const now = `${feel.weapon} ${isPink()}`; if (now !== wasPink) { wasPink = now; mark(); } }, 200);
  const how = document.createElement('p'); marks.push(() => { const text = bare.has('weapon') ? null : HOW[feel.weapon]; how.textContent = text ? plain(text) : ''; how.hidden = !text; }); gear.append(how);
  const board = soundBoard({ hear: (parts, after, first) => weaving.hear(parts, after, first), weaponName: w => (w === 'fists' ? 'Bare hands' : ITEMS[w].name), foeName: f => (f in GIANT_NAMES ? GIANT_NAMES[f as keyof typeof GIANT_NAMES] : upper(plainOf(f as ImpKind).one)), changed: () => remember() });
  const heard = inside(row('The fight sounds', ...[true, false].map(on => pressed(button(on ? 'Put together from parts' : 'As before', () => { weaving.on = on; mark(); remember(); }), () => weaving.on === on))).part, lowHealthTry(), board.element);
  marks.push(() => board.wears(bare.has('weapon') ? 'fists' : feel.weapon, bare.has('weapon') ? null : elementOf(feel), crowd.foes[0]?.kind ?? null));
  const charges = row('Showing the charge', ...(Object.keys(CHARGE_LOOKS) as ChargeLook[]).map(look => pressed(button(CHARGE_LOOKS[look], () => { chargeLook.now = look; mark(); remember(); }), () => chargeLook.now === look))).part;
  marks.push(() => { charges.hidden = bare.has('weapon') || feel.weapon !== 'storm_staff'; }); gear.append(charges);
  picks('pendant', 'Pendant, your spirit energy', choicesNow('pendant')); picks('boots', 'Boots', ['leather_boots', 'clover_boots', 'ember_clogs']);
  // As many elements as there is room for.
  const toggles = (['weapon', 'boots'] as const).map(to => row(`Elements on your ${to}`, ...ELEMENT_IDS.map(e => {
    const turn = `${e}.${to}` as const, b = pick(`${e}_patch`, () => wear({ ...wish, turns: wish.turns?.includes(turn) ? wish.turns.filter(t => t !== turn) : [...(wish.turns ?? []), turn] }));
    return pressed(b, () => !!feel.turns?.includes(turn));
  })).part);
  if (!SPIRIT.on) gear.append(...toggles);
  const pricks: Slider = { part: 'Bramble Thorn', key: 'pricks', name: 'Enemies hit you harder by, each Thorn', min: 0, max: 1, step: 0.01, was: THORN_PRICKS, get: () => THORN.pricks, set: value => { THORN.pricks = value; if (started) wear({ ...wish }); } };
  /** The link that opens all of this again. It also stands in the address, so that nothing is lost when the page changes to a newer version, and a note with N has it too. */
  const itself = REST ? `test=${IN_SHORT ?? 'rest'}&item=${REST}` : 'test=feel';
  const linkOf = () => { const moved = movedText(); return `/?${itself}&feel=${textOf(feel)}${about?.at ? `&at=${about.at}` : ''}${SHIFT.from > 1 && crowd.boss === 'knightshift' ? `&stage=${SHIFT.from}` : NAP.from > 1 && crowd.boss === 'snufferer' ? `&stage=${NAP.from}` : ''}${crowdText(crowd) === crowdText(crowdFor(about)) ? '' : `&fight=${crowdText(crowd)}`}${friends === friendsFor(about) ? '' : `&ally=${friends || 'none'}`}${(group.now ? groupText(group.now) : '') === (about?.party ?? '') ? '' : `&party=${group.now ? groupText(group.now) : 'none'}`}${about ? `&about=${about.id}` : ''}${canBeRose(feel.weapon) && isRose(app.game.you, feel.weapon) !== !!about?.rose ? `&rose=${about?.rose ? 'off' : 'on'}` : ''}${hitText() === 'splinters' ? '' : `&hit=${hitText()}`}${windText() === `${WIND},${WIND}` ? '' : `&wind=${windText()}`}${slowdown.now === SLOWDOWN ? '' : `&slow=${slowdown.now}`}${weaving.on ? '' : '&woven=off'}${newSounds.on === !!about?.sounds ? '' : `&sounds=${newSounds.on ? 'new' : 'today'}`}${TURNED.on === GAME.turned ? '' : `&over=${TURNED.on ? 'new' : 'today'}`}${MEETS.on === (!!about?.met || GAME.met) ? '' : `&blows=${MEETS.on ? 'met' : 'today'}`}${!OWN_HIT.on ? '&hurts=before' : OWN_HIT.tint ? '' : '&hurts=edge'}${chargeLook.now === 'bar' ? '' : `&charge=${chargeLook.now}`}${WHIP.on ? WHIP.much === 1 ? '' : `&whip=${WHIP.much}` : '&whip=off'}${GAITS.on ? '' : '&walk=today'}${PIVOT.on ? '' : '&pivot=today'}${isMoved(pricks) ? `&pricks=${pricks.get()}` : ''}${lag.get() === lag.was ? '' : `&lag=${lag.get()}`}${rhythm.map(k => (isMoved(k) ? `&${k.key}=${k.get()}` : '')).join('')}${hangs.get() === hangs.was ? '' : `&hangs=${hangs.get()}`}${leap.get() === leap.was ? '' : `&leap=${leap.get()}`}${head.get() === head.was ? '' : `&head=${head.get()}`}${reactText() ? `&foe=${reactText()}` : ''}${rankMoves() ? `&rank=${rankMoves()}` : ''}${spreadMoves() ? `&spread=${spreadMoves()}` : ''}${threadMoves() ? `&thread=${threadMoves()}` : ''}${largeText() === (about?.large ? 'new,first' : 'before') ? '' : `&large=${largeText()}`}${dreadText() === (about?.dread ? 'new' : 'before') ? '' : `&elites=${dreadText()}`}${harderText() ? `&harder=${harderText()}` : ''}${crowdTextOf() === (about?.crowd ? 'new' : 'before') ? '' : `&crowd=${crowdTextOf()}`}${fierceText() === (about?.fierce ? 'new' : 'before') ? '' : `&fierce=${fierceText()}`}${remadeText() === 'on' ? '' : `&versions=${remadeText()}`}${FROM.part === (about?.from ?? 'early') ? '' : `&from=${FROM.part}`}${waysText() === USUAL ? '' : `&shows=${waysText()}`}${sourceText() ? `&source=${sourceText()}` : ''}${tellsText() ? `&tells=${tellsText()}` : ''}${othersText()}${spotsText(loopsIn(about))}${placesText()}${hitStopText()}${legibleText()}${mixText() === (about?.mix ?? '') ? '' : `&mix=${encodeURIComponent(mixText() || '-,-')}`}${stackText() ? `&stacks=${encodeURIComponent(stackText())}` : ''}${moved ? `&tune=${encodeURIComponent(moved)}` : ''}`; };
  let later = 0, told: (() => void) | null = null;
  describeSetup(() => ({ link: linkOf(), entry: about?.id ?? null, ...feel, enemies: crowdText(crowd), friends, group: group.now ? groupText(group.now) : 'none', sliders: movedText() || 'as in the game', hits: hitText(), wind: windText(), slowdown: slowdown.now, hitStop: hitStop.strength, whip: WHIP.much, charge: chargeLook.now, reacts: reactText() || 'as in the game', elements: stackText() || 'as in the game', numbers: sourceText() || 'as in the game', others: others.strength, sounds: newSounds.on ? 'new' : 'today', counts: SHOWN.on ? 'symbols' : 'none', tiers: rankMoves() || 'as in the game', newEnemies: remadeText(), seamantis: largeText(), wartlock: crowdTextOf(), elites: dreadText(), harder: HARDER.much, tells: `${TELLS.shows}.${PACE.now ?? 'game'}`, tollstorm: fierceText(), shows: waysText(), mix: mixText() || 'as in the game' }));
  const remember = () => { told?.(); clearTimeout(later); later = window.setTimeout(() => history.replaceState(null, '', linkOf()), 300); };
  // How many stacks an enemy has, over its head, as in the game. Whoever opens the page always finds them on.
  const countRow = row('Stacks over their heads', ...[true, false].map(on => pressed(button(on ? 'Symbols that fill up' : 'None', () => { SHOWN.on = on; mark(); remember(); }), () => SHOWN.on === on))).part;
  // As patches would raise it, but for all elements at once.
  const stages = row('Most stacks, for all elements', ...[5, 8, 11].map(n => pressed(button(String(n), () => { for (const e of ELEMENT_IDS) ELEMENTALS[e].most = n; mark(); remember(); }), () => ELEMENT_IDS.every(e => ELEMENTALS[e].most === n)))).part;
  const knobs = feelKnobs(remember), reacts = reactKnobs(remember), stacked = stackKnobs(remember);
  const ranks = rankKnobs(remember); fights.append(ranks.element);
  const kinds: readonly ImpKind[] = ['imp', 'cub', 'hive', 'whirl'];
  fights.append(spreadKnobs(remember, tiers => { const kind = kinds[Math.floor(Math.random() * kinds.length)]!; meet({ ...crowd, foes: tiers.map(rank => ({ kind, rank })), boss: null }); }).element);
  fresh.after(remadeKnobs('all', remember));
  const elites = row('Meet the Elite of', ...ELITES.map(kind => pressed(button(plainOf(kind).one, () => { useDread(true); meet(crowdOf(`${kind}.elite,imp.veteran*2`)!); }), () => crowd.foes[0]?.kind === kind))).part;
  const scarier = dreadKnobs(remember, elites, row('Elites and above', ...([['Scarier', true], ['As in the game now', false]] as const).map(([says, on]) => pressed(button(says, () => { useDread(on); meet(crowd); }), () => DREAD.on === on))).part, row('Light around the Bellstilt’s petals', ...CHARMS.map((says, i) => pressed(button(says, () => { CHARM.look = i; remember(); }), () => CHARM.look === i))).part); scarier.open = true;
  const howCrowd = () => row('In which world', ...([['Multiplayer: harder', true], ['Solo: as in the game now', false]] as const).map(([says, on]) => pressed(button(says, () => { CROWD.on = on; meet({ ...crowdOf('wartlock')! }); }), () => CROWD.on === on && crowd.boss === 'wartlock'))).part;
  // In a section of its own as well, because two of the three only come after a while.
  const starts = row('Start one now', ...STARTS.map(([says, act]) => button(says, () => { if (!CROWD.on || crowd.boss !== 'wartlock') { CROWD.on = true; meet({ ...crowdOf('wartlock')! }); } CROWD.next = act; }))).part;
  fights.append(crowdKnobs(remember, howCrowd()));
  // The slider moves while its section stands open, and new enemies come once it is let go, because their health is set when they come.
  const harder = harderKnob(() => { mark(); remember(); }), howHard = row('How hard all ordinary enemies are', ...([['Harder', 1], ['As in the game now', 0]] as const).map(([says, much]) => pressed(button(says, () => { setHarder(much); harder.draw(); mark(); remember(); meet({ ...crowd }); }), () => HARDER.much === much))).part;
  const howTold = row('How ordinary attacks show', ...WAYS.map(([says, shows]) => pressed(button(says, () => { useTells(shows); mark(); remember(); meet({ ...crowd }); }), () => TELLS.shows === shows))).part;
  const howFast = row('How fast they fight', ...SPEEDS.map(([says, pace]) => pressed(button(says, () => { PACE.now = pace; mark(); remember(); meet({ ...crowd }); }), () => PACE.now === pace))).part;
  harder.element.addEventListener('change', () => meet({ ...crowd }));
  const howLarge = () => row('How she fights', ...([['With large attacks', true, false], ['And she chases you', true, true], ['Solo: as in the game now', false, false]] as const).map(([says, on, chases]) => pressed(button(says, () => { LARGE.on = on; LARGE.chases = LARGE.darts = chases; LAST.on = false; meet({ ...crowdOf('seamantis')! }); }), () => !LAST.on && LARGE.on === on && LARGE.chases === chases && crowd.boss === 'seamantis'))).part;
  const largeStarts = row('Start one now', ...LARGE_STARTS.map(([says, act]) => button(says, () => { if (!LARGE.on || crowd.boss !== 'seamantis') { LARGE.on = true; meet({ ...crowdOf('seamantis')! }); } if (act === 'chase') LARGE.chases = true; LARGE.next = act; mark(); }))).part;
  const lastFrom = row('The last fight', ...[1, 2, 3].map(stage => pressed(button(stage === 1 ? 'From the start' : `From stage ${stage}`, () => { LARGE.on = LARGE.chases = LARGE.darts = LAST.on = true; LAST.from = stage; meet({ ...crowdOf('seamantis')! }); }), () => LAST.on && LAST.from === stage && crowd.boss === 'seamantis'))).part;
  const lastStarts = row('Only in the last fight', ...LAST_STARTS.map(([says, act]) => button(says, () => { if (!LAST.on || crowd.boss !== 'seamantis') { LARGE.on = LARGE.chases = LARGE.darts = LAST.on = true; meet({ ...crowdOf('seamantis')! }); } LARGE.next = act; mark(); }))).part;
  const lastShadows = row('Shadows of you', ...([['Fight like clones', true], ['As in round 4', false]] as const).map(([says, on]) => pressed(button(says, () => { CLONES.on = on; LARGE.on = LARGE.chases = LARGE.darts = LAST.on = true; mark(); remember(); meet({ ...crowdOf('seamantis')! }); }), () => CLONES.on === on))).part;
  fights.append(largeKnobs(remember, howLarge()), guardKnobs(remember));
  const howFierce = () => row('In which world', ...([['Multiplayer: harder', true], ['Solo: as in the game now', false]] as const).map(([says, on]) => pressed(button(says, () => { useFierce(on); meet({ ...crowdOf('bellwether')! }); }), () => FIERCE.on === on && crowd.boss === 'bellwether'))).part;
  const fierceStarts = row('Start one now', ...FIERCE_STARTS.map(([says, act]) => button(says, () => { if (!FIERCE.on || crowd.boss !== 'bellwether') { useFierce(true); meet({ ...crowdOf('bellwether')! }); } FIERCE.next = act; }))).part;
  fights.append(fierceKnobs(remember, howFierce()));
  fights.append(threadKnobs(remember).element);
  marks.push(() => ranks.shows([tierOf(crowd.foes.length ? Math.max(...crowd.foes.map(foe => foe.rank)) : rank)]));
  /** The elements that patches turn things into now. */
  const sewnElements = () => (feel.board ? sewnBoard(feel.board).pieces.flatMap(p => pieceOf(p.item)?.turns ?? []) : ELEMENT_IDS.filter(e => feel.turns?.includes(`${e}.weapon`)));
  marks.push(() => { const on = [...new Set(sewnElements())]; if (on.length) stacked.show(on); stacked.element.classList.toggle('single', on.length === 1); });
  marks.push(() => reacts.meets(crowd.foes.map(f => f.kind)));
  const pendantOf = (e: Element | null) => CHOICES.pendant.find(p => p && ELEMENTS[p] === e) ?? null, any = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;
  const mixes = mixer({
    elements: elementsOf(app.game), you: () => app.game.you, changed: remember,
    wear: e => { if (elementOf(feel) !== e) wear(SPIRIT.on ? { ...wish, turns: TURNS.filter(t => (t.endsWith('.weapon') ? t === `${e}.weapon` : wish.turns?.includes(t))) } : { ...wish, pendant: pendantOf(e) }); },
    surprise: () => { bare.delete('weapon'); wear({ ...wish, weapon: any(choicesNow('weapon') as readonly Feel['weapon'][]) }); meet({ ...crowd, foes: Array(3).fill({ kind: any(IMP_KIND_IDS), rank: 0 }), still: true, boss: null }); },
  });
  marks.push(() => mixes.wears(feel.weapon, elementOf(feel), crowd.foes[0]?.kind ?? null));
  /** Whether what there is to try stands beside the open bag. */
  const besideBag = () => about?.sliders === 'ladybird';
  // Only its own link compares the looks. Everywhere else it is the game's.
  marks.push(() => { document.body.classList.toggle('tunes-patchwork', besideBag()); });
  /** Patches on a whole board, if they have sliders. */
  const sewn = (): ItemId[] => (feel.board ? [...new Set(sewnBoard(feel.board).pieces.map(p => p.item))].filter(item => !wearOf(item) && knobsOf(item).length) : []);
  let slid: Fresh | null = null;
  marks.push(() => { knobs.wears([feel.weapon, feel.offhand, feel.pendant, feel.boots, ...new Set([...(feel.tops ? ['spinning_top' as const] : []), ...(feel.ways ?? []), ...JOINT_IDS.map(j => feel.joints[j] ?? null), ...sewn(), ...(about?.sliders ? [about.sliders] : [])])].filter(item => item !== null)); if (about?.sliders && about !== slid) knobs.show(about.sliders); knobs.puts(about?.id === 'sword-sounds' ? 'Sounds, how loud' : about?.id === 'stoked' ? 'Symbols over their heads' : about?.id === 'patch-marks' ? 'Patchwork: where it fits' : null); slid = about; remember(); });
  /** For every weapon at once. Each hit has its own below. */
  const slow: Slider = { part: '', key: 'slow', name: 'Slowdown on hits, all weapons', min: 0, max: 2, step: 0.05, was: SLOWDOWN, get: () => slowdown.now, set: value => { slowdown.now = value; } };
  const leap: Slider = { part: '', key: 'leap', name: 'Attack out of a dash, times as fast', min: 1, max: 3, step: 0.05, was: FROM_DASH.quick, get: () => FROM_DASH.quick, set: value => { FROM_DASH.quick = value; } };
  const head: Slider = { part: '', key: 'head', name: 'How much the head turns', min: 0, max: 1.5, step: 0.05, was: HEAD.turns, get: () => HEAD.turns, set: value => { HEAD.turns = value; } };
  const whip: Slider = { part: '', key: 'whip', name: 'Whip of the new swings', min: 0, max: 2, step: 0.05, was: 1, get: () => WHIP.much, set: value => { WHIP.much = value; } };
  const lag: Slider = { part: '', key: 'lag', name: 'How long the weapon lags behind', min: 0, max: 2, step: 0.05, was: 1, get: () => WHIP.lag, set: value => { WHIP.lag = value; } };
  const rhythm = ([['wind', 'Windup, all swinging weapons'], ['wait', 'Wait after a hit, all swinging weapons']] as const).map(([key, name]): Slider => ({ part: '', key: `${key}s`, name, min: 0.3, max: 3, step: 0.05, was: 1, get: () => RHYTHM[key], set: value => { RHYTHM[key] = value; retime(); } }));
  const hangs: Slider = { part: '', key: 'hangs', name: 'How far back the greatsword goes', min: 2, max: 4.2, step: 0.05, was: HANGS.back, get: () => HANGS.back, set: value => { HANGS.back = value; } };
  const sends = handOver({
    linkOf, changed: () => remember(),
    moved: () => [...[slow, ...rhythm, whip, lag, hangs, leap, head, ...hitKnobs(), ...windKnobs(), pricks].filter(isMoved), ...movedKnobs(), ...reactMoved(), ...stackMoved(), ...rankKnobsMoved(), ...spreadMoved(), ...threadMoved(), ...largeMoved(), ...crowdMoved(), ...dreadMoved(), ...harderMoved(), ...fierceMoved(), ...remadeMoved(), ...mixMoved()],
    words: () => [...(MEETS.on === GAME.met ? [] : ['Being hit: the flash comes with the blow']), ...(TURNED.on === GAME.turned ? [] : [TURNED.on ? 'Combos: begin where the weapon is' : 'Combos: begin as before']), ...(weaving.on ? [] : ['Fight sounds: as before']), ...(newSounds.on === !!about?.sounds ? [] : [newSounds.on ? 'Fight sounds: the new ones' : 'Fight sounds: today’s']), ...boardWords(), ...spotsWords(), ...placesWords(), ...hitStopWords(), ...inWords('', [slow, ...rhythm, whip, lag, hangs, leap, head, pricks]), ...movedWords(), ...reactWords(), ...stackWords(), ...rankMoved(), ...spreadWords(), ...threadWords(), ...largeWords(), ...crowdWords(), ...dreadWords(), ...harderWords(), ...tellsWords(), ...fierceWords(), ...remadeWords(), ...inWords('', hitKnobs()), ...inWords('', windKnobs()), ...mixWords()],
  });
  patched.prepend(boards('Patches that look around them', NEAR_BOARDS), boards('Elements that run along', RUN_BOARDS), boards('Daisy Chain', DAISY_BOARDS), boards('Simmering Pot', POT_BOARDS));
  patched.append(more('Ready-made patchworks', boards('Chains and more', sewnNow().filter(id => !elsewhere.includes(id) && !isThrows(id))), boards('Areas of different shapes', AREA_BOARDS), boards('Tags: 2, 4 and 8 of one', TAG_BOARDS), boards('Few and many patches', PANEL_BOARDS)));
  // Another way needs the page to begin again, because boards, tooltips and pictures were made for the first one.
  const priced = document.createElement('div'); priced.className = 'feel-knobs'; priced.append(sliderLine(pricks, remember));
  const order = button('Patch order, step by step', () => { location.href = '/?test=patches'; });
  patched.prepend(open, order, priced, bonuses);
  const slows = document.createElement('div'); slows.className = 'feel-knobs';
  // How long the combo takes with what is worn, patches included.
  const lasts = document.createElement('p'); lasts.className = 'hint';
  const lastsNow = () => {
    const weapon = fight.weaponOf(app.game.you), { moves } = WEAPONS[weapon], quick = fight.quickOf(app.game.you), all = moves.reduce((sum, m) => sum + m.time, 0) / quick / 1000, damage = moves.reduce((sum, m) => sum + m.damage, 0), text = `Combo: ${all.toFixed(2)} s, ${whole(damage / all)} damage a second${quick === 1 ? '' : `. The patches make it ${Math.round((quick - 1) * 100)}% quicker`}.`;
    if (lasts.textContent !== text) lasts.textContent = text;
  };
  setInterval(lastsNow, 300);
  slows.append(sliderLine(slow, remember), ...rhythm.map(k => sliderLine(k, remember)), lasts, more('How every weapon swings', ...[whip, lag, hangs, leap, head].map(k => sliderLine(k, remember))));
  section({ id: 'starts', name: 'The Wartlock', side: 'left', after: 'todo', element: inside(howCrowd(), starts) }); marks.push(() => hideSection('starts', !opened()?.crowd));
  section({ id: 'large-starts', name: 'The Seamantis', side: 'left', after: 'todo', element: inside(lastFrom, lastShadows, lastStarts, howLarge(), largeStarts) }); marks.push(() => { hideSection('large-starts', !opened()?.large); lastFrom.hidden = lastShadows.hidden = lastStarts.hidden = opened()?.large !== 'last'; });
  section({ id: 'fierce-starts', name: 'The Tollstorm', side: 'left', after: 'todo', element: inside(howFierce(), fierceStarts) }); marks.push(() => hideSection('fierce-starts', !opened()?.fierce));
  const shifts = row('Where the fight begins', ...[1, 2, 3].map(stage => pressed(button(stage === 1 ? 'From the start' : `From stage ${stage}`, () => { SHIFT.from = stage; meet({ ...crowdOf('knightshift')! }); remember(); }), () => SHIFT.from === stage && crowd.boss === 'knightshift'))).part, arms = row('His weapon', ...([null, 'sword', 'spear', 'bow', 'hammer', 'shield'] as const).map(weapon => pressed(button(weapon ? `Only the ${weapon}` : 'All, at random', () => { SHIFT.weapon = weapon; meet({ ...crowdOf('knightshift')! }); remember(); }), () => SHIFT.weapon === weapon && crowd.boss === 'knightshift'))).part;
  section({ id: 'shift-starts', name: 'Brightbeard', side: 'left', after: 'todo', element: inside(shifts, arms) }); marks.push(() => hideSection('shift-starts', opened()?.id !== 'knightshift'));
  const naps = row('Where the fight begins', ...[1, 2, 3].map(stage => pressed(button(stage === 1 ? 'From the start' : `From stage ${stage}`, () => { NAP.from = stage; meet({ ...crowdOf('snufferer')! }); remember(); }), () => NAP.from === stage && crowd.boss === 'snufferer'))).part;
  section({ id: 'nap-starts', name: 'The Pandragon', side: 'left', after: 'todo', element: inside(naps) }); marks.push(() => hideSection('nap-starts', opened()?.id !== 'pandragon'));
  const stuns = row('Who is stunned', ...([['The Midnight Seamantis', 'seamantis', 'last'], ['The Seamantis', 'seamantis', 'chases'], ['The Tollstorm', 'bellwether', undefined], ['Brightbeard', 'knightshift', undefined], ['The Pandragon', 'snufferer', undefined], ['The Wartlock', 'wartlock', undefined]] as const).map(([says, of, large]) => pressed(button(says, () => {
    LARGE.on = LARGE.chases = LARGE.darts = !!large; LAST.on = large === 'last'; LAST.from = 1; useFierce(of === 'bellwether'); CROWD.on = of === 'wartlock'; meet({ ...crowdOf(`${of},only.${of}.${of === 'wartlock' ? 'dizzy' : 'stunned'}`)! }); remember();
  }), () => crowd.boss === of && ['stunned', 'dizzy'].includes(crowd.only?.attack ?? '') && (of !== 'seamantis' || LAST.on === (large === 'last'))))).part;
  section({ id: 'stuns', name: 'Stunned bosses', side: 'left', after: 'todo', element: inside(stuns) }); marks.push(() => hideSection('stuns', opened()?.id !== 'boss-stunned'));
  section({ id: 'dread', name: 'Scarier Elites', side: 'left', after: 'todo', element: inside(scarier) }); marks.push(() => hideSection('dread', !opened()?.dread || opened()?.id === 'stronghold'));
  section({ id: 'harder', name: 'Harder enemies', side: 'left', after: 'todo', element: inside(howHard, harder.element) }); marks.push(() => hideSection('harder', !opened()?.harder));
  section({ id: 'tells', name: 'Swings and speed', side: 'left', after: 'todo', element: inside(howFast, howTold) }); marks.push(() => hideSection('tells', !opened()?.tells));
  section({ id: 'sources', name: 'Damage numbers', side: 'left', after: 'todo', element: sourceTry(app, { marks, mark, pressed }, () => remember()) }); marks.push(() => hideSection('sources', opened()?.id !== 'damage-sources' && !sourceText()));
  const oneOrAll = row('How much of it', ...([[true, 'Only this sound'], [false, 'The whole fight']] as const).map(([one, name]) => pressed(button(name, () => { hears(one ? opened() : null); mark(); }), () => (newSounds.only !== null) === one))).part;
  section({ id: 'blows', name: 'When a blow hits you', side: 'left', after: 'todo', element: inside(row('The flash comes', ...([[true, 'With the blow'], [false, 'As before']] as const).map(([on, name]) => pressed(button(name, () => { MEETS.on = on; mark(); remember(); }), () => MEETS.on === on))).part) }); marks.push(() => hideSection('blows', !opened()?.met && MEETS.on === GAME.met));
  const hitMe = (share: number, drips = false) => { const turns = Math.random() * Math.PI * 2; app.ask('testing', { hurts: { share, dir: turns, drips } }); };
  section({ id: 'own-hit', name: 'When you are hit', side: 'left', after: 'todo', element: inside(
    row('How it shows', ...([[true, 'New'], [false, 'As before']] as const).map(([on, name]) => pressed(button(name, () => { OWN_HIT.on = on; mark(); remember(); }), () => OWN_HIT.on === on))).part,
    row('The whole screen', ...([[true, 'Turns red'], [false, 'Only the edge']] as const).map(([tint, name]) => pressed(button(name, () => { OWN_HIT.tint = tint; mark(); remember(); }), () => OWN_HIT.tint === tint))).part,
    row('Take this much of my health', button('5%', () => hitMe(0.05)), button('20%', () => hitMe(0.2)), button('45%', () => hitMe(0.45)), button('Poison', () => { for (let i = 0; i < 5; i++) setTimeout(() => hitMe(0.03, true), i * 700); })).part) }); marks.push(() => hideSection('own-hit', opened()?.id !== 'own-hit' && OWN_HIT.on && OWN_HIT.tint));
  section({ id: 'turned', name: 'Where a combo begins', side: 'left', after: 'todo', element: inside(row('When you repeat it', ...([[true, 'Where the weapon is'], [false, 'As before']] as const).map(([on, name]) => pressed(button(name, () => { TURNED.on = on; mark(); remember(); }), () => TURNED.on === on))).part) }); marks.push(() => hideSection('turned', !opened()?.over && TURNED.on === GAME.turned));
  section({ id: 'new-sounds', name: 'New fight sounds', side: 'left', after: 'todo', element: inside(row('What you hear', ...([[true, 'The new sounds'], [false, 'Today’s sounds']] as const).map(([on, name]) => pressed(button(name, () => { newSounds.on = on; mark(); remember(); }), () => newSounds.on === on))).part, oneOrAll) }); marks.push(() => { oneOrAll.hidden = !opened()?.hears; hideSection('new-sounds', !opened()?.sounds && !newSounds.on); });
  section({ id: 'busy', name: 'Busy fights', side: 'left', after: 'todo', element: othersTry({ mark, pressed }, () => remember()) }); marks.push(() => hideSection('busy', opened()?.id !== 'busy-fight' && opened()?.id !== 'your-group' && opened()?.id !== 'quiet-enemies' && !othersText() && !legibleText()));
  section({ id: 'spots', name: 'Where patches connect', side: 'left', after: 'todo', element: spotsTry(app, { mark, pressed }, () => remember()) }); marks.push(() => hideSection('spots', opened()?.id !== 'spots' && SPOTS.on === 'off'));
  section({ id: 'element-verbs', name: 'Fire and Wind', side: 'left', after: 'todo', element: verbsTry({ mark, pressed }, { foes: () => crowdText(crowd), meets: foes => { meet(crowdOf(foes)!); remember(); }, again: () => { const was = about; wear(feel); about = was; } }, boards('You wear', VERB_BOARDS)) }); marks.push(() => hideSection('element-verbs', opened()?.id !== 'element-verbs'));
  section({ id: 'element-bolts', name: 'Fire and Lightning', side: 'left', after: 'todo', element: verbsTry({ mark, pressed }, { foes: () => crowdText(crowd), meets: foes => { meet(crowdOf(foes)!); remember(); }, again: () => { const was = about; wear(feel); about = was; } }, boards('You wear', BOLT_BOARDS), true) }); marks.push(() => hideSection('element-bolts', opened()?.id !== 'element-bolts'));
  section({ id: 'element-bolts-light', name: 'Radiance and Lightning', side: 'left', after: 'todo', element: verbsTry({ mark, pressed }, { foes: () => crowdText(crowd), meets: foes => { meet(crowdOf(foes)!); remember(); }, again: () => { const was = about; wear(feel); about = was; } }, boards('You wear', BOLT_RING_BOARDS), true) }); marks.push(() => hideSection('element-bolts-light', opened()?.id !== 'element-bolts-light'));
  section({ id: 'element-bolts-dark', name: 'Shadow and Lightning', side: 'left', after: 'todo', element: verbsTry({ mark, pressed }, { foes: () => crowdText(crowd), meets: foes => { meet(crowdOf(foes)!); remember(); }, again: () => { const was = about; wear(feel); about = was; } }, boards('You wear', BOLT_CLONE_BOARDS), true) }); marks.push(() => hideSection('element-bolts-dark', opened()?.id !== 'element-bolts-dark'));
  section({ id: 'element-clones', name: 'Shadow and Wind', side: 'left', after: 'todo', element: verbsTry({ mark, pressed }, { foes: () => crowdText(crowd), meets: foes => { meet(crowdOf(foes)!); remember(); }, again: () => { const was = about; wear(feel); about = was; } }, boards('You wear', CLONE_BOARDS)) }); marks.push(() => hideSection('element-clones', opened()?.id !== 'element-clones'));
  section({ id: 'element-bases', name: 'Fire, Shadow, Radiance', side: 'left', after: 'todo', element: basesTry({ mark, pressed }, { foes: () => crowdText(crowd), meets: foes => { meet(crowdOf(foes)!); remember(); }, again: () => { const was = about; wear(feel); about = was; } }, boards('With the Silver Sword', BASE_BOARDS), boards('With the Silver Hammer', HEAVY_BOARDS)) }); marks.push(() => hideSection('element-bases', opened()?.id !== 'element-bases'));
  section({ id: 'element-rings', name: 'Radiance and Wind', side: 'left', after: 'todo', element: verbsTry({ mark, pressed }, { foes: () => crowdText(crowd), meets: foes => { meet(crowdOf(foes)!); remember(); }, again: () => { const was = about; wear(feel); about = was; } }, boards('You wear', RING_BOARDS), true, row('The ring without Wind', ...([[3, 'As it is'], [4.5, 'Half as far again']] as const).map(([reach, name]) => pressed(button(name, () => { FLASH.reach = reach; mark(); }), () => FLASH.reach === reach))).part) }); marks.push(() => hideSection('element-rings', opened()?.id !== 'element-rings'));
  section({ id: 'element-bodies', name: 'Elements on enemies', side: 'left', after: 'todo', element: bodiesTry({ mark, pressed }, { wears: gear => textOf(readFeel(gear)!) === textOf(feel), wear: gear => { const was = about; wear(readFeel(gear)!); about = was; mark(); } }) }); marks.push(() => hideSection('element-bodies', opened()?.id !== 'element-bodies'));
  section({ id: 'places', name: 'Where patches lie', side: 'left', after: 'todo', element: placesTry(app, { marks, mark, pressed }, () => remember(), boards('Patchworks', PLACE_BOARDS)) }); marks.push(() => hideSection('places', opened()?.id !== 'likes' && PLACES.on === 'likes'));
  section({ id: 'hit-stop', name: 'Hit stop', side: 'left', after: 'todo', element: hitStopTry({ mark, pressed }, { weapon: () => (bare.has('weapon') ? 'fists' : feel.weapon) as ItemId, wears: weapon => { bare.delete('weapon'); wear({ ...wish, weapon }); }, foes: () => crowdText(crowd), meets: foes => { meet(crowdOf(foes)!); remember(); }, changed: remember }) }); marks.push(() => hideSection('hit-stop', opened()?.id !== 'hit-stop' && !hitStopText()));
  section({ id: 'aggro', name: 'Who has aggro', side: 'left', after: 'todo', element: aggro.element }); marks.push(() => hideSection('aggro', opened()?.id !== 'aggro'));
  const builds = row('You wear', ...BEST_DAMAGE.map(([says, id]) => pressed(button(says, () => { const was = about; wear(sewnFeel(id)); about = was; mark(); }), () => feel.board === id))).part;
  marks.push(() => { builds.hidden = !isLate() || group.now?.mine !== 'damage'; for (const id of ['gear', 'patches', 'elements']) hideSection(id, isLate()); });
  section({ id: 'group', name: 'Your group', side: 'left', after: 'fierce-starts', element: inside(group.element, builds) });
  section({ id: 'sliders', name: 'Sliders', side: 'left', element: inside(...back, slows, knobs.element) });
  foot(sends.element); told = sends.again;
  // One element goes on whatever weapon you hold. The others are whole boards with gear of their own.
  const only = (e: GearElement) => { const { board: _, ...rest } = wish; wear({ ...rest, turns: [`${e}.weapon`] }); };
  const singles = row('One element, on your weapon', ...ELEMENT_IDS.map(e => pressed(button(sewnName(`only_${e}`), () => only(e)), () => feel.board === `only_${e}` || !feel.board && feel.turns?.length === 1 && feel.turns[0] === `${e}.weapon`))).part;
  const [several, changed, booted] = ELEMENT_BOARDS.slice(1).map((ids, i) => boards(['Wind and others', 'Patches that change them', 'One element, on your boots'][i]!, ids));
  // Elements put stacks on enemies only with the newer kind of gear.
  if (SPIRIT.on) section({ id: 'elements', name: 'Elements', side: 'right', element: inside(singles, booted!, countRow, stages, more('Several at once', ...toggles, several!, changed!), stacked.element) });
  section({ id: 'sounds', name: 'Sounds', side: 'right', element: heard });
  section({ id: 'mix', name: 'Mix anything', side: 'right', element: mixes.element });
  fights.append(more('Endless waves', waves.element));
  section({ id: 'fight', name: 'Enemies', side: 'right', element: fights });
  section({ id: 'reacts', name: 'Enemy settings', side: 'right', element: reacts.element });
  section({ id: 'gear', name: 'Gear', side: 'right', element: gear });
  section({ id: 'food', name: 'Food', side: 'right', element: foods.element });
  section({ id: 'patches', name: 'Patches', side: 'right', element: patched });
  unfoldNew(about);
  if (about && !query.has('feel')) unfoldNamed(about.line);

  // ---- which patch fires on which hit ----
  const speeds = slowButtons(), strip = document.createElement('div'); strip.className = 'feel-strip'; document.getElementById('hud')!.append(strip);
  let pips: HTMLElement[] = [], total: HTMLElement | null = null, move = -1, sum = 0, last = 0, latest: unknown = null;
  /** The chips of the patches, by where they lie, and when each may fire again. */
  const fired = new Map<JointId, { chip: HTMLElement; until: number }>(), links = new Map<string, HTMLElement[]>();
  const inTurn = ({ chains, moments, daisies }: Working): number[] => {
    if (!chains.length && !daisies.length) return [];
    const out = [...chains.filter(l => l.starts), ...chains.filter(l => l.back === 'boots')].map(l => l.from), rest = [...chains.map(l => l.from), ...moments.map(m => m.from), ...daisies.map(d => d.from)];
    for (const id of out) { const link = chains.find(l => l.from === id); if (link) for (const next of [...link.next, ...[...chains, ...moments].filter(o => o.back && link.fronts.includes(o.back)).map(o => o.from)]) if (!out.includes(next)) out.push(next); }
    return [...new Set([...out, ...rest])];
  };
  const lay = () => {
    const fists = bare.has('weapon'), { moves } = WEAPONS[fists ? 'fists' : feel.weapon], e = fists ? null : elementOf(feel);
    strip.replaceChildren(); fired.clear(); links.clear(); pips = []; sum = 0;
    const finales = fists ? 0 : Math.min(FINALE.most, work(boardOfFeel(feel)!).cores.weapon?.finales ?? 0);
    const chipOf = (j: JointId) => {
      const patch = feel.joints[j], chip = document.createElement('span'), to = feel[JOINTS[j].to];
      if (!patch || bare.has(JOINTS[j].from) || bare.has(JOINTS[j].to)) return null;
      chip.className = 'chip'; chip.title = `${BETWEEN[j]}: ${ITEMS[patch].name}`; chip.innerHTML = `${picture(patch, false, true)}<b>→</b>${to ? picture(to as ItemId, false, true) : ''}`;
      fired.set(j, { chip, until: 0 });
      return chip;
    };
    const before = document.createElement('div'); before.className = 'before';
    for (const j of ['dash', 'answer', 'cast'] as const) { const chip = chipOf(j); if (chip) { const from = feel[JOINTS[j].from]; if (from) chip.insertAdjacentHTML('afterbegin', `${picture(from, false, true)}<b>→</b>`); before.append(chip); } }
    const combo = document.createElement('div'); combo.className = 'combo';
    for (let i = 0; i < moves.length + finales; i++) { const pip = document.createElement('div'); pip.className = i >= moves.length - 1 ? 'pip last' : 'pip'; if (e) pip.dataset.element = e; pip.textContent = i < moves.length ? `${i + 1}` : '★'; combo.append(pip); pips.push(pip); }
    const after = document.createElement('div'); after.className = 'after';
    for (const j of ['finish', 'away', 'feed'] as const) { const chip = chipOf(j); if (chip) after.append(chip); }
    total = document.createElement('div'); total.className = 'total'; total.textContent = 'Damage of a whole combo: –';
    // The patches of a chain on a whole board, in the order in which they go off.
    const board = feel.board && !bare.size ? boardOfFeel(feel) : null, chain = document.createElement('div'); chain.className = 'before';
    if (board) for (const id of inTurn(work(board))) { const { item } = board.pieces[id]!, { chains, moments, daisies } = work(board), key = `${item}:${chains.find(l => l.from === id)?.fronts[0] ?? moments.find(m => m.from === id)?.front ?? daisies.find(d => d.from === id)?.slot ?? null}`, chip = document.createElement('span'); chip.className = 'chip'; chip.title = ITEMS[item].name; chip.innerHTML = picture(item, false, true); links.set(key, [...(links.get(key) ?? []), chip]); chain.append(chip); }
    const tags = document.createElement('div'); tags.className = 'tags';
    if (!bare.size) tags.innerHTML = gainsOf(boardOfFeel(feel)!).tags.filter(t => t.count > 1).map(t => `<span style="color:${TAG_COLORS[t.tag]}">${t.name} ${t.count}</span>`).join('');
    strip.append(before, combo, after, ...(tags.childElementCount ? [tags] : []), ...(chain.childElementCount ? [chain] : []), total, speeds);
  };
  const again = (el: HTMLElement, name: string) => { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); };
  const fire = (j: JointId) => { const at = fired.get(j); if (at) { at.until = performance.now() + (feel.joints[j] === 'buckle' ? RESTS.buckle : RESTS.other); again(at.chip, 'fires'); } };
  addEventListener(HEARD, event => {
    const { feature, news } = (event as CustomEvent<{ feature: string; news: unknown }>).detail;
    if (feature === 'between') {
      const m = news as BetweenNews | ChainNews;
      if ('lit' in m) strip.classList.toggle('charged', m.lit.includes('weapon'));
      else if ('chain' in m) { const { item, front, full } = m.chain; for (const chip of links.get(`${item}:${front}`) ?? []) { again(chip, 'fires'); chip.dataset.full = full && full < CHAIN.jar ? `${full}` : ''; } }
      else if ('moment' in m) {
        const { back, front, item } = m.moment;
        // A Buckle works both ways.
        for (const j of JOINT_IDS) { const { from, to } = JOINTS[j]; if (feel.joints[j] === item && ((from === back && to === front) || (item === 'buckle' && from === front && to === back))) fire(j); }
      }
    }
  });
  watchFight(app);
  const numbers = hitNumbers(app, much => { sum += much; last = performance.now(); const pip = pips[move]; if (pip) again(pip, 'hits'); if (total) total.textContent = `Damage of ${move === pips.length - 1 ? 'a whole combo' : 'this combo'}: ${whole(sum)}`; });

  /** For scripts/mixes.mjs, which waits for hits and points at the nearest enemy. */
  const watched = { hits: 0, /** Which way the weapon of yours points as it is drawn, in radians, and how high. */ blade: () => { const you = app.game.people.get(app.game.you), pose = you?.pose; return pose?.blade ? [(pose.turn ?? you!.shown.facing) + pose.blade.yaw, pose.blade.elev + pose.blade.wrist, fight.swings.get(app.game.you)?.move ?? -1] : null; }, me: () => app.onScreen({ x: app.game.position.x, y: 0.5, z: app.game.position.z }), foe: () => { const me = app.game.position, near = [...fight.imps.values()].filter(i => i.state !== 'dead').sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]; return near ? app.onScreen({ x: near.x, y: 0.5, z: near.z }) : null; } };
  const missing = readiness(app, { read: readFeel, entry: () => about, waves: () => waves.on });
  Object.assign(window, { feelWatch: Object.assign(watched, { missing: (id: string) => { const f = FRESH.find(e => e.id === id); return f ? missing(f) : ['there is no such entry']; }, entry: () => about?.id ?? null, limbs: PARTS_SEEN, fight: fightOf(app.game), dash: dashOf(app.game) }) });

  mark(); lay();
  return {
    welcome() { if (!started) { started = true; setTimeout(() => { fill(); if (group.now && query.has('party') && !query.has('feel')) { const was = about; wear(feelAs(group.now)); about = was; mark(); } else app.ask('testing', { feel }); if (canBeRose(feel.weapon)) app.ask('rose', { item: feel.weapon, on: query.has('rose') ? query.get('rose') !== 'off' : !!about?.rose }); around(about, true); if (waves.asked || about?.waves && !query.has('fight')) waves.start(); else sendCrowd(); if (about?.food) foods.pack(); if (group.now) { friends = 0; gather(group.now); } else if (friends) befriend(friends); if (froze) app.say(frozeSays); else if (about) tell(about); }, 300); } },
    frame(now: number) {
      const inBag = !!document.querySelector('#bag:not([hidden])'); document.body.classList.toggle('in-bag', inBag);
      // The bag lets nothing behind it be used, and these sliders stand beside it.
      if (inBag && besideBag()) { const side = document.querySelector<HTMLElement>('#side')!; if (side.inert) side.inert = false; }
      panel.show(inBag ? about?.id ?? null : null);
      numbers.frame(now); mixes.frame(); waves.frame(); foods.frame(); watched.hits += fight.happened.filter(h => h.t === 'hit').length;
      const swing = fight.swings.get(app.game.you), at = swing ? swing.move + (swing.finale ?? 0) : -1;
      if (swing && swing !== latest) { latest = swing; if (at === 0) sum = 0; }
      if (at !== move && (at >= 0 || now - last > 900)) { move = at; knobs.hit(at); pips.forEach((pip, i) => { pip.classList.toggle('now', i === at); pip.classList.toggle('done', i < at); }); }
      for (const { chip, until } of fired.values()) chip.classList.toggle('rests', performance.now() < until);
    },
  };
}
