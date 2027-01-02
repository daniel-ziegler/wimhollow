import { AtTip } from './at-tip';
import './old-link';
import './no-lab';
import { clearedFirst } from '../rules/features/bosses';
import { bossesFor } from '../rules/features/bosses/worlds';
import { BARE } from '../rules/features/chopping';
import { halt, isHalted } from './pace';
import { opensMenu } from './escapes';
import { drawCursors } from './cursor';
import './ui/unchanged';
import './ui/sideways';
import { keepStates } from './ui/states';
import { opensWindow } from './ui/opens-window';
import { REST, APART, AS_ALPHA, FRIENDS, FRONT, KEEPS, MAIN_MENU, OURS, WATCHES_DARK, query, SOLO, STAGE, START, TRIES_CHIP, TRY, WORLD } from './address';
import { JUMPS } from './played';
import { ADVENTURES, isLandName, WORLDS } from '../rules/lands';
import type { ClientMessage, ServerMessage } from '../rules/protocol';
import { whyNotPlace, type Refusal } from '../rules/world';
import { PLAYER_RADIUS, REACH } from '../rules/config';
import { wayAround } from '../rules/features/way';
import { middleOf, PHASES } from '../rules/daytime';
import { Alone, keepOwnLook, PLAIN } from './alone';
import { Solo } from './solo/solo';
import { forgetFirsts } from './firsts';
import { WAS_RESET } from '../rules/features/testing';
import { deleteWorld, listWorlds, makeWorld, NoSaving } from './solo/worlds';
import { MOST_FRIENDS } from '../rules/friends';
import { difficultyNote, type Difficulty } from '../rules/features/difficulty';
import { Front } from './ui/front';
import { askWho, mine, roomKey, TOGETHER } from './together';
import { Connection, status, type Ending } from './connection';
import { friends, remembers, type Friend } from './friends';
import { cover } from './solo/words';
import { FriendsMenu } from './ui/friends-menu';
import { Game } from './game';
import { withOneListOfGoals } from './goals';
import { fightOf } from './fight';
import { understood } from './newer';
import { Input } from './input';
import { Adventuring } from './adventuring';
import { ownHitOf } from './own-hit';
import { legibleOf } from './legible';
import { onFoesOf } from './on-foes';
import { clearingOf } from './view/clearing';
import { askedOf } from './others';
import { calledOf } from './name-tags';
import { Door } from './ui/door';
import { DEV } from './ui/features/screen';
import { Hud, staysFor } from './ui/hud';
import { Later } from './ui/later';
import { moments } from './ui/moments';
import { menu } from './ui/menu';
import { bossSong } from './boss-music';
import { music, regionAt } from './music';
import { Mouse } from './mouse';
import { askWimLines } from './wim-lines';
import { HOME } from './home';
import { isFor } from './keys';
import { hands } from './hands';
import { Hover } from './hover/hover';
import { Recorder } from './playtest/recorder';
import type { LookNews } from '../rules/features/look';
import { hasWim } from '../rules/features/wim';
import type { OutfitNews } from '../rules/features/outfits';
import { RIDE, steed } from './steed/ride';
import { solidRadius, type Thing } from '../rules/things';
import { Colors, type Kept as KeptLook } from './ui/colors';
import { isWaiting, standStill, whileWaiting } from './waiting';
import { madeAhead, playedOn, wasIn } from './land-ahead';
import { Lab } from './ui/lab';
import { Notes, type Around } from './ui/notes';
import { device, SpeedPanel } from './ui/speed';
import { CHECKS_SPEED, SPEED_PAGE, TEAMS_SPEED } from './address';
import { SpeedCheck } from './ui/speed-check';
import { SpeedTest } from './ui/speed-test';
import { useOf } from './ui/use';
import { chipName, Meter } from './speed';
import { Behind, drawsSimply, Quality } from './quality';
import { Freezes } from './freezes';
import { SpeedWatch } from './speed-watch';
import { PlayWatch } from './play-watch';
import { consent } from './consent';
import { before, lap, nextPicture, startLap } from './laps';
import { VERSION, fetchPage, leaveForUpdate, liftPicture, reloadAndReturn, reloadBehindPicture, wasUpdated, zoomBefore } from './still';
import { calm as untouched, isAsked, pieceMs } from './calm';
import { miningOf } from './mining/mining';
import { Land } from '../rules/land';
import { far } from '../rules/numbers';
import type { ItemId } from '../rules/items';
import { FENCINGS } from './fencing';
import { ITEM_SHAPES, shapeOfItem } from './view/items';
import { discEarly, isAncient } from './view/features/ancient';
import { risesOn } from '../rules/cave';
import { linedUp } from '../rules/features/grove';
import { hasWaystones } from '../rules/waystones';
import { cairnsEarly } from './view/features/cairns';
import { landingOn } from '../rules/waterfall';
import { asLeft, lastSpot, leftAt } from './left-at';
import { breath, Loading } from './ui/loading';
import { fetchFurniture } from './ui/furniture-pictures';
import { showUpdate } from './ui/updated';
import { world as opening } from './ui/start-button';
import { warmFace } from './ui/features/you';
import { Waking } from './ui/waking';
import { canDraw, Lost } from './ui/lost';
import { ChipTip, guideFor, isCharging } from './ui/chip-tip';
import { gently, hurry, meanwhile } from './view/ahead';
import { BOSSES } from './view/features/bosses';
import { CREATURES } from './view/features/figures';
import { stampsAhead } from './view/forest/stamp-maker';
import { awaitingPictures, fetchPictures } from './view/pictures';
import { beforeForest } from './view/forest/forest';
import type { ForestSettings } from './view/forest/style';
import { ringed } from './view/forest/plants';
import { keepTime, startTime } from './view/sky';
import { offerReport, takesReports } from './ui/report';
import { goToMenu } from './ui/go-to';
import { stagesMenu } from './ui/stages';
import { BEGINS, WAKES } from './intro';
import { isLone } from '../rules/lone-worlds';
import { growTrees } from './view/crop-maker';
import { View } from './view/view';
import { DarkWatch } from './view/dark';
import { finish } from './view/wear';
import { windowed } from './ui/pane';
import { SeeThrough, type Still } from './ui/walks';
import { isVictory } from './ui/victory';
import { pullsOf } from './pulls';

const REFUSALS: Record<Refusal, string> = {
  far: 'That’s too far away. Walk closer.', taken: 'Something is already there.', water: 'You can’t put that there.',
  someone: 'Someone is standing there.', full: 'The world is full of things. Remove some first.', gone: 'Nothing to remove there.',
};
const ENDINGS: Record<Exclude<Ending, 'fresh' | 'gone' | 'removed'>, string> = {
  elsewhere: 'You joined with this name somewhere else, so this one stopped.',
  idle: 'You were away for a while, so the world let you rest.',
  full: 'The world is full right now. Try again soon.',
  outside: 'The family code has changed. Enter the new one.',
};

// The world everyone plays in, unless the address asks for another: ?world=forest. Pages made for trying begin in the smaller one, which most of them were made for. With ?alone it needs no server or code.
askedOf(query); legibleOf(query); ownHitOf(query); onFoesOf(query); calledOf(query); clearingOf(query);
const world = WORLD, alone = world !== 'main' && query.has('alone');
/** A world of one's own that this browser keeps (solo/). It runs in this page too, but it is a real one: it begins as the game does, and everything in it is saved. */
let solo = KEEPS && FRIENDS === null;
/** Where to begin in a world that runs alone: &at=140,116. */
const [atX, atZ] = (query.get('at') ?? '').split(',').map(Number), startAt = atX && atZ ? { x: atX, z: atZ } : undefined;

// With ?dev or ?alone, &time=night keeps that time of day on this screen, and &time=130 the moment that many seconds after dawn begins.
const time = DEV || TRY || alone ? query.get('time') : null, phase = PHASES.find(p => p === time);
if (phase) keepTime(middleOf(phase)); else if (time && Number.isFinite(Number(time))) keepTime(Number(time) * 1000);
// Whoever tries something begins by day. The beginning of the game has its own dawn.
if (time === null && alone && !TRY && !BEGINS) startTime(middleOf('day'));
if ((TRY || DEV) && Number(query.get('from'))) startTime(Number(query.get('from')) * 1000);

const canvas = document.getElementById('view') as HTMLCanvasElement;
// Without its own pictures the browser shows its usual ones.
void drawCursors().catch(() => {});
/** N writes a note to Claude. It is here before anything else hears a key. What it may look at comes once the world is there. */
let noted: Around | null = null;
const notes = new Notes(() => noted);
// Inside another page, such as an artifact, keys only arrive while this one has the focus. The puzzles and the wand stop the presses that would
// bring it back by themselves, so every press asks for it. First of all listeners, before any of those stops the press.
window.addEventListener('pointerdown', () => window.focus(), true);
/** The line to a world on the server, which you go out of while the browser can't draw it. */
let resting: Connection | null = null;
let connection: { send(message: ClientMessage): boolean } | null = null, online = false;
const mouse = new Mouse();
/** Short breaks, as after an update, are only mentioned when they last longer than this. */
const PATIENCE_MS = 2500;
/** A world that isn't back after this has another problem than a restart. Meanwhile the page looks this often what is wrong. */
const STARTS_WITHIN_MS = 45_000, LOOKS_AGAIN_MS = 5000;
let complaint = 0;
/** The page is about to load itself again, right after the next picture. */
let reloading = false;
let pointed: { x: number; z: number } | null = null, pointedAt: { x: number; z: number } | null = null;

// The page opens in this order: the loading screen (with the first screen over it, unless you play alone, where you can walk in once the bar is
// full), then the screen for your look if you have none yet, then the world. Whatever takes long is made behind the loading screen, in steps, so that nothing stutters once it is gone.
const loading = new Loading();
fetchPictures();
const ahead = madeAhead(world, alone || KEEPS, !alone), stamps = world === 'main' || isLone(world) ? null : stampsAhead();
/** Worlds of the lab have hardly any trees. */
const trees = world === 'main' || isLone(world) ? null : growTrees();
if (OURS && !TRY) void askWimLines();
// Whoever comes back from the page /wim hears the new words right away.
if (OURS && !TRY) { window.addEventListener('focus', () => void askWimLines()); document.addEventListener('visibilitychange', () => { if (!document.hidden) void askWimLines(); }); }
try { sessionStorage.removeItem('loaded-anew'); } catch { /* private browsing */ }
/** Whether everything that doesn't depend on who comes in is made, whether the loading screen is gone, and who wants in meanwhile. */
let prepared = false, loaded = false, waiting: string | null = null;
/** If a step fails, the page says so. When it could go on after all, the next step's words take the place of these. */
const failed = () => { if (!prepared) opening.failed(); if (!prepared) loading.say('Something went wrong while loading. Try loading the page again.'); };
window.addEventListener('error', failed); window.addEventListener('unhandledrejection', failed);
const door = alone || KEEPS ? null : new Door(name => { loading.say('Walking in…'); if (prepared) connect(name); else waiting = name; }, OURS);
/** Whether play is recorded here for whoever ticked the box for it (docs/plays.md): in the alpha, and in the team's shared worlds. */
const RECORDS = AS_ALPHA || (door !== null && OURS);
void door?.open();
/** On the page for fighting the camps together: who somebody is there, asked while the rest loads. */
const comes = TOGETHER ? askWho() : null;
/** Which of their worlds somebody plays. At the front screen they choose while the rest is made. */
let front: Front | null = null;
const chosen = FRONT ? new Promise<string | Friend>(go => {
  front = new Front({
    list: listWorlds, remove: deleteWorld,
    // A browser that lets nothing be saved says so once the world opens, and they can play anyway.
    make: (title, difficulty) => makeWorld({ title, notes: Object.fromEntries([difficultyNote(difficulty)]) }).catch((error: unknown) => { if (error instanceof NoSaving && error.why === 'blocked') return null; throw error; }),
  }, save => { loading.say('Walking in…'); go(save?.id ?? ''); }, friend => { loading.say('Walking in…'); go(friend); });
  void front.open();
}) : FRIENDS !== null ? friends.find(FRIENDS) : SOLO;
// Its place in the list may be gone with the rest of what this browser kept.
if (FRIENDS !== null && chosen === null) location.replace(START);

/** On a tried-out page that a new version replaced: what the old one kept. Asked for at once, because whoever answers may not wait. */
const hot = window.claude?.hot, keptBefore = new Promise<unknown>(done => { if (alone && hot?.ready) hot.ready(done); else done(null); });

/** Somebody new gets only what their first picture shows before Start. The rest follows while they name their world, listen to Wim and pick a look. */
const isNewHere = !alone && !wasIn(world);
await loading.step('Growing the forest…', 0.3, 1);
const spare = ADVENTURES[world] ? [...CREATURES, ...(APART ? [] : BOSSES)] : [];
await meanwhile(ahead, spare);
const { name: landName, map: landMade, begins } = await ahead;
const game = new Game(landName, message => connection?.send(message) ?? false, ADVENTURES[world]?.gear, ADVENTURES[world]?.intro, landMade);
/** What a dash sets off waits for its tip. */
const atTip = new AtTip(game);
if (stamps) await meanwhile(stamps, spare);
await stamps;
if (game.intro) ringed.around = game.land.map.mantis ?? null;
await loading.step('Growing the forest…', 0.55, 1.5);
const lost = new Lost(canvas, alone);
for (let from = performance.now(), parts = beforeForest(game.land.map); !parts.next().done;) if (performance.now() - from > pieceMs()) { await breath(); from = performance.now(); }
const view = await (async () => {
  try { return new View(canvas, document.getElementById('labels')!, game.land); } catch (error) {
    if (canDraw()) throw error;
    // The browser gives no 3D right now. The page loads itself again once it does.
    lost.show();
    return new Promise<never>(() => {});
  }
})();
await loading.step('Waking the creatures…', 0.65, 0.8);
let hover: Hover | null = null;
/** While the health of a boss stands at the top, its fight goes on, also for a moment in which it is after nobody. */
const BOSS_BARS = '#toad-bar:not([hidden]), #boss-bar:not([hidden])';
const later = new Later(text => hud.notice(text), text => hud.unsay(text), staysFor);
const adventuring = ADVENTURES[world] ? new Adventuring(game, view, {
  send: message => { if (online) connection?.send(message); },
  say: text => hud.notice(text),
  unsay: text => hud.unsay(text),
  dropTool: () => hud.choose(null),
  pointer: () => (mouse.at ? view.ground(mouse.at.x, mouse.at.y) : null),
  pointedAt: () => hover?.person ?? null,
  pointing: () => hover?.pointing ?? null,
  under: finger => hover?.under(finger) ?? null,
  restMouse: () => mouse.rest(),
}) : null;
if (adventuring) for (let from = performance.now(), parts = adventuring.begin(isNewHere); !parts.next().done;) if (performance.now() - from > pieceMs()) { await breath(); from = performance.now(); }
hover = adventuring ? new Hover(game, view, adventuring, mouse, canvas) : null;
const hud = new Hud(view.forest !== null, view.forest !== null && !adventuring, adventuring !== null);
keepStates();
if (WATCHES_DARK) view.dark = new DarkWatch(view.renderer.getContext() as WebGL2RenderingContext);
const quality = new Quality(view.renderer.getContext() as WebGL2RenderingContext, () => ({ points: Math.max(1, innerWidth * innerHeight), ratio: devicePixelRatio }), level => view.fit(level), text => hud.notice(text), () => view.renderer.info.memory.textures + view.renderer.info.memory.geometries);
menu.ways.quality = quality;
menu.ways.pauses = (alone || solo) && !TOGETHER;
/** Saves the world that this page is in and goes out of it. Says why if that didn't work. */
let saveAndGo: () => Promise<string | null> = () => Promise.resolve(null), giveUp = () => {};
if (KEEPS) menu.ways.leaves = { label: 'Save and exit to main menu', save: () => saveAndGo(), go: saved => { if (!saved) giveUp(); location.assign(AS_ALPHA ? START : MAIN_MENU); } };
// The world that everyone shares isn't in the main menu. It has a first screen of its own, which asks for the name.
else if (!alone) menu.ways.leaves = { label: 'Save and exit', save: () => saveAndGo(), go: () => location.reload() };
else if (!__TRY__) menu.ways.leaves = { label: 'Exit to main menu', note: 'Nothing on this page is saved. It is only for trying things.', save: null, go: () => location.assign(MAIN_MENU) };
if (RECORDS) menu.ways.records = consent;
menu.begin(on => {
  hud.notice(`Dev mode is ${on ? 'on' : 'off'}. One moment…`, true);
  // Alone there is no door to walk back in through.
  if (alone || solo) location.reload(); else reloading = true;
});
/** Where the computer may have a better graphics chip than the one in use, the menu says how to change over, and a small card does so once. Not for a program. */
let chipTip: ChipTip | null = null;
if (TRIES_CHIP !== null || !navigator.webdriver) void isCharging().then(charging => {
  const guide = guideFor(TRIES_CHIP === null ? { chip: chipName(view.renderer.getContext() as WebGL2RenderingContext), agent: navigator.userAgent, charging }
    : { chip: TRIES_CHIP === 'software' ? 'SwiftShader' : 'Intel(R) UHD Graphics', agent: 'Windows NT 10.0 Chrome/140', charging: null });
  if (guide) chipTip = new ChipTip(guide, menu.addChip(guide));
});
if (takesReports()) offerReport(alone || solo, () => ({ x: game.position.x, z: game.position.z, world }), text => hud.notice(text));
const lab = view.forest && !adventuring ? new Lab(view, game.land.map.spawn) : null;
/** The screen for your own look. Pages made for trying and test links only have it with SHOW=colors, and the speed test never, because it starts by itself. */
const picksLook = adventuring !== null && (TRY ? ['colors', 'waking'].includes(query.get('show') ?? '') : !query.has('speed-test'));
let colors: Colors | null = null, waking: Waking | null = null;
/** Your look is still to be picked, once the loading screen is gone. */
let picksFirst = false;
const pickLook = (kept?: Partial<KeptLook>) => (colors ??= new Colors(game, view, {
  opened: () => { connection?.send({ t: 'ask', feature: 'look', ask: { open: true } }); },
  // Alone, the world has a clock of its own, and it begins at dawn too. Others share theirs.
  done: picks => { if ((alone || solo) && picksFirst && time === null && !query.has('from')) startTime(middleOf('dawn')); picksFirst = false; hud.begins(false); connection?.send({ t: 'ask', feature: 'look', ask: { picks } }); },
  steady: time !== null,
}, kept));
/** Only listens, and only while someone has turned a playtest's recording on. */
const recorder = new Recorder({
  game, alone: alone || solo, world, zoomed: () => view.zoomed, say: text => hud.notice(text),
  pointer: () => (mouse.at ? view.ground(mouse.at.x, mouse.at.y) : null),
  ground: (x, y) => view.ground(x, y),
  using: () => usingNow(),
});
const usingNow = () => { const target = adventuring?.using; if (!target) return null; const { word, name } = 'word' in target ? target : useOf(target); return `${word}: ${name}`; };
// Where the team looks things over, but not in a world that people play in, unless they ask for it, and not on a page for trying one thing.
if (REST === null && (STAGE !== null || (!TRY && JUMPS))) stagesMenu(STAGE === null ? null : game.land.map);
if (adventuring && JUMPS && REST === null && (STAGE !== null || !TRY)) goToMenu(game, go => connection?.send({ t: 'ask', feature: 'testing', ask: { go } }));
if (adventuring) {
  noted = { game, view, world, alone: alone || solo, using: usingNow, say: text => hud.notice(text), pointer: () => (mouse.at ? view.ground(mouse.at.x, mouse.at.y) : null), ready: () => loaded && !lost.shown && !colors?.isOpen && game.me !== undefined };
  if (!TOGETHER) notes.offer();
}
opensWindow();
/** Only for whoever ticked the box for it. */
const plays = RECORDS ? new PlayWatch(game, view.renderer.getContext() as WebGL2RenderingContext) : null;
/** Everything that goes to the rules passes the recorder. */
const heard = (to: { send(message: ClientMessage): boolean }) => ({ send(message: ClientMessage) { recorder.say(message); plays?.says(message); return to.send(message); } });

const wake = async () => { for (let done = 0; done < 1;) { done = hurry(pieceMs()); await loading.step('Waking the creatures…', 0.65 + 0.2 * done); } };
await wake();
await trees; view.forest?.standTrees();
// What a forest without a worker still has to do itself.
await wake();
await loading.step('Lighting the fireflies…', 0.9, 2);
// Browsers build that beside the page, which has time for the bosses then.
const lit = view.ready(10_000);
await meanwhile(lit, drawsSimply() ? [] : spare);
await lit;
const simply = drawsSimply();
if (!simply) await adventuring?.warm(done => loading.step('Lighting the fireflies…', 0.9 + 0.04 * done, 0.1), 15_000);
if (!simply) await hover?.warm(adventuring!.creatures, 5_000);
// They come in a few seconds from now.
if (FRIENDS !== null) friends.wake(FRIENDS);
if (!simply && adventuring) await warmFace().catch(reportError);
if (adventuring) adventuring.creatures.length = 0;
if (view.forest) view.forest.hurried = true;
view.blind = true;
/** Does all of it in short pieces, for as long as nobody is in the world yet. */
const inPieces = async (work: Generator<unknown>, share?: number) => {
  let from = performance.now();
  for (;;) {
    if (game.me) return;
    try { if (work.next().done) return; } catch (error) { reportError(error); return; }
    if (performance.now() - from < pieceMs()) continue;
    if (share) await loading.step('Setting out the world…', share); else { await breath(); await untouched(); }
    from = performance.now();
  }
};
/** The bosses for somebody new, who meets none for a long time. Each is one piece of work and stops the picture for a moment, so they wait for the pauses in which Wim says nothing. Until then they are made as somebody comes near. */
const unmet = isNewHere && !simply && ADVENTURES[world] && !APART ? [...BOSSES] : [];
function makeUnmet() { for (const from = performance.now(); unmet.length && performance.now() - from < 8;) try { unmet.shift()!(); } catch (error) { reportError(error); } }
/** What the world shows in its first moment, which used to be made after Start. */
await inPieces((function* () { for (const job of simply || isNewHere ? [] : spare) { job(); yield; } })(), 0.96);
let fartherOff: (() => Generator<void>) | null = null;
if (begins && adventuring) await inPieces((function* () { fartherOff = yield* view.things.readies(begins.things, isNewHere ? landingOn(game.land.map) : null); })(), 0.97);
/** The round stones of the old puzzles this far from there. */
function* discs(at: { x: number; z: number }, things: readonly Thing[], from: number, to: number): Generator<void> {
  const boards = new Set(things.filter(t => t.kind === 'garden').map(t => t.state.board));
  for (const { garden } of FENCINGS) { const away = far(garden, at); if (isAncient(garden) && boards.has(garden.id) && away >= from && away < to) yield* discEarly(garden); }
}
/** The land, the rocks and the first puzzle where new worlds begin. Somebody who was here before probably goes on elsewhere. */
function* startsHere(): Generator<unknown> {
  const { map } = game.land, last = (front as Front | null)?.lastOne, left = last && !isNewHere ? lastSpot(last, landName) : null, start = left ?? landingOn(map), things = begins?.things ?? [];
  if (left) view.goesTo(left);
  // As the new world will tell of it, or what grows here would have to make room once more.
  if (begins) {
    const land = new Land(map, [], begins), gone = begins.notes.find(([key]) => key === BARE)?.[1];
    for (const thing of things) land.putThing(thing);
    for (const { x, z } of clearedFirst(map)) land.clear(Math.floor(x), Math.floor(z));
    const bare = Array.isArray(gone) ? gone as number[] : [];
    adventuring?.foretell('chopping', { bare: left ? asLeft(land, left, bare) : bare });
    view.forest?.reset(land); yield;
  }
  while (!view.settles(true)) yield;
  if (!adventuring) return;
  yield* miningOf(game).readies(things, start, 40);
  // The world asks for these in its first step.
  yield* discs(start, things, 0, 40);
  yield* linedUp(map);
  if (hasWaystones(map)) for (const look of ['', 'powered']) { view.things.ready('waystone', look); yield; }
  for (const { state: { item } } of things) if (typeof item === 'string' && item in ITEM_SHAPES) { shapeOfItem(item as ItemId); yield; }
  yield* view.measures();
}
/** What lies around that place and in the puzzles farther on. Once somebody is in the world, the land around them grows as they go. */
function* startsAround(): Generator<unknown> {
  const { map } = game.land, things = begins?.things ?? [], last = (front as Front | null)?.lastOne, start = (last && !isNewHere ? lastSpot(last, landName) : null) ?? landingOn(map);
  while (!game.me && !view.settles()) yield;
  if (!adventuring) return;
  if (fartherOff) yield* fartherOff();
  if (risesOn(map)) yield* cairnsEarly(map);
  yield* discs(start, things, 40, 80);
  if (isNewHere) yield* adventuring.creaturesLater();
}
/** How long one piece of that may take while the first screen can be used, in milliseconds. */
const PIECE_MS = 8;
/** Does it while nobody waits for it: between the pictures of the first screen, not at all on the way into the world, and then a little with each picture. */
async function goesOn(work: Generator<unknown>) {
  for (;;) {
    for (const from = performance.now(); performance.now() - from < PIECE_MS;) {
      if (game.me) { gently((function* () { for (;;) { if (work.next().done) return; yield; } })(), () => {}, () => false); return; }
      if (!isAsked()) break;
      try { if (work.next().done) return; } catch (error) { reportError(error); return; }
    }
    await breath(); await untouched();
  }
}
if (isNewHere) await inPieces(startsHere(), 0.99);
prepared = true;
if (isNewHere) void goesOn(startsAround());

document.body.classList.toggle('testing-one', APART);
if (comes) { hud.show(true); void comes.then(who => { loading.say('Walking in…'); connectTogether(who.name); }); }
else if (alone) {
  hud.show(true);
  // When a new version of a tried-out page replaces this one, you stay where you were and keep the sliders you moved.
  type Kept = { at?: { x: number; z: number }; moved?: Partial<ForestSettings>; colors?: Partial<KeptLook> };
  const start = (kept: unknown) => {
    const { at, moved, colors: picks } = (kept ?? {}) as Kept;
    if (picksLook) pickLook(picks);
    // A Bellstilt is tall, so trying one begins in a clearing.
    const own = new Alone(world, game.land.map, receive, at ?? startAt ?? (query.get('show') === 'bellstilt' ? { x: 45, z: 106 } : undefined), begins);
    connection = heard(own);
    // The pages for trying one thing show it as it is tuned.
    if (adventuring && !TRY) menu.addCombat(own);
    if (moved) lab?.move(moved);
    hot?.snapshot((): Kept => ({ at: { x: game.position.x, z: game.position.z }, moved: lab?.moved ?? {}, ...(colors && { colors: colors.picks }) }));
  };
  void keptBefore.then(start);
} else if (KEEPS) {
  const zoom = zoomBefore();
  if (zoom) view.zoomTo(zoom);
  if (FRONT) { loading.rest(); (front as Front | null)?.ready(); if (!isNewHere) void inPieces(startsHere()).then(() => goesOn(startsAround())); }
  void Promise.resolve(chosen).then(world => { if (typeof world === 'object' && world) visit(world); else if (FRIENDS === null) openSolo(world ?? ''); });
} else {
  const zoom = zoomBefore();
  if (zoom) view.zoomTo(zoom);
  loading.fill(1);
  if (waiting !== null) connect(waiting); else loading.rest();
  door?.ready();
}

/** Opens a world that this browser keeps, by its id. '' is the one played last, or a first one. */
function openSolo(id: string) {
  hud.show(true); loading.fill(1); loading.say('Walking in…');
  const own = new Solo(id, game.land.map, landName, WORLDS[world], {
    message: receive, say: text => hud.notice(text),
    ended: () => { online = false; connection = null; colors?.shut(); recorder.link('ended'); liftPicture(); },
  }, begins);
  connection = heard(own); remembersSpot(id);
  saveAndGo = () => own.leave(); giveUp = () => own.giveUp();
  if (adventuring) menu.addCombat(own);
}

/** Remembers where somebody is as they go, for the front screen. */
function remembersSpot(id: string) { const keep = () => { if (loaded && game.me) leftAt(id, landName, game.land, game.position, view.forest?.bare ?? new Set()); }; document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); }); addEventListener('pagehide', keep); }

/** Goes into a world for friends, which is on the server. */
function visit(friend: Friend) {
  solo = false;
  // Loading the page again comes back to it.
  const address = new URL(location.href);
  address.searchParams.set('friends', friend.id); history.replaceState(null, '', address);
  friends.played(friend.id); remembersSpot(friend.id);
  menu.shares(new FriendsMenu(friend, () => location.assign(START)));
  if (friend.host) void friends.look(friend.id, 'state').then(({ difficulty }) => {
    let now = difficulty as Difficulty;
    menu.addCombat({ get difficulty() { return now; }, set difficulty(to) { const was = now; now = to; void friends.look(friend.id, 'difficulty', { difficulty: to }).catch(() => { now = was; hud.notice('That didn’t work. Try again.'); }); } });
  }).catch(() => { /* the menu goes without */ });
  if (!remembers()) hud.notice('Your browser doesn’t keep anything for this page, so you can’t come back to this character later.');
  connect(friend.name, friend);
}
/** Why someone isn't in a world for friends any more, and what they can do. */
function sentOut(friend: Friend, why: Exclude<Ending, 'fresh'>) {
  const again = { label: 'Come back in', go: () => location.reload() }, start = { label: 'Back to the start', go: () => location.assign(START) };
  if (why === 'gone') { friends.forget(friend.id); cover('This world is gone', [`“${friend.title}” was deleted by its host, or nobody had played in it for a long time.`], [start]); }
  else if (why === 'removed') cover('You can’t come in here', [`This browser has no character in “${friend.title}” any more. If that’s a mistake, ask its host for a new code.`], [start]);
  else if (why === 'full') cover('This world is full right now', [`Up to ${MOST_FRIENDS} people can play in it at the same time. Your character is safe.`], [{ ...again, label: 'Try again' }, start]);
  else if (why === 'elsewhere') cover('You’re playing in another tab', ['This world was opened in another tab or window, and it goes on there.'], [{ ...again, label: 'Play it here instead' }, start]);
  else cover('You were away for a while', ['So the world let you rest. Everything is saved.'], [again, start]);
}

function connect(name: string, friend?: Friend) {
  hud.show(true);
  if (loaded) hud.notice('Walking in…', true); else loading.say('Walking in…');
  // Also the first time: a world that is just starting takes as long.
  const complainSoon = () => { complaint ||= window.setTimeout(() => void complain(performance.now()), PATIENCE_MS); };
  complainSoon();
  // The server's worlds are for several people. In one's own, its Room says which fights the bosses have.
  bossesFor(false);
  const line = new Connection(world, name, {
    message: receive,
    waiting: () => { online = false; recorder.link('lost'); complainSoon(); },
    ended: (why, said) => {
      online = false; connection = null; colors?.shut(); recorder.link('ended'); calm(); liftPicture();
      // A new page, so that nothing of the old world is left on it.
      if (why === 'fresh') { if (said === WAS_RESET) forgetFirsts(); sessionStorage.setItem('was-reset', said); sessionStorage.setItem('walk-back-in', 'yes'); location.reload(); return; }
      if (friend) { sentOut(friend, why); return; }
      if (why === 'gone' || why === 'removed') return; // only friends' worlds say that
      hud.show(false); if (!loaded) loading.rest(); void door?.open(ENDINGS[why]);
    },
  }, () => (game.me ? game.position : null), friend && { id: friend.id, secret: friends.secret() });
  connection = heard(line); resting = line;
  saveAndGo = async () => (await line.leave() ? null : 'The world can’t be reached right now, so the game can’t save where you are standing. All that you found and built is safe.');
}

/** The room for fighting the camps together. The server is the only one that keeps it. */
function connectTogether(name: string) {
  bossesFor(false);
  connection = heard(resting = new Connection(world, name, {
    message: message => { receive(message); if (message.t === 'welcome' && mine.who) connection?.send({ t: 'ask', feature: 'testing', ask: { build: mine.who.build } }); },
    waiting: () => { online = false; hud.notice('Lost the connection. Trying again…', true); },
    ended: why => {
      online = false; connection = null;
      void askWho(why === 'elsewhere' ? 'Somebody else came in with this name. Choose another one.' : why === 'idle' ? 'You were away for a while. Come back in.' : 'The room is full or closed. Try again.').then(who => connectTogether(who.name));
    },
  }, () => null, null, roomKey()));
}

function receive(sent: ServerMessage) { if (!atTip.keeps(sent, performance.now())) hear(sent); }
function hear(sent: ServerMessage) { startLap(); take(sent); lap(`message ${sent.t === 'news' ? sent.feature : sent.t}`); }
function take(sent: ServerMessage) {
  const message = understood(sent);
  if (!message) return;
  const goes = message.t === 'left' && message.away ? game.people.get(message.id)?.name : undefined;
  // Before anything else, so that a page which fails at something newer still changes to the new version.
  if (message.t === 'welcome' && !alone && !solo) void reloadIfUpdated();
  // After an update the world can stand on land that this page is too old to know. Nothing works until the new page is here.
  if (message.t === 'welcome' && message.wild && !isLandName(message.wild.land)) void renew();
  if (renewing) return;
  if (message.t === 'welcome' && message.wild && !alone) playedOn(world, message.wild.land);
  recorder.hear(message);
  plays?.hear(message);
  game.receive(message, performance.now());
  adventuring?.receive(message);
  switch (message.t) {
    case 'welcome': if (complaint) loading.say('Walking in…'); calm(); online = true; hud.notice(loaded ? resetNotice() : ''); view.showLand(game.land); view.objects.update(game.land.objects.values()); break;
    case 'joined': hud.notice(`${message.player.name} is here`); break;
    case 'placed': case 'removed': view.objects.update(game.land.objects.values()); view.forest?.furnished(); break;
    case 'felled': view.forest?.felled(message.id); break;
    case 'grown': view.forest?.grown(message.ids); break;
    case 'cleared': view.forest?.cleared(message.chunks); break;
    case 'refused': hud.notice(REFUSALS[message.why]); break;
    case 'say': if (!later.keep(message.text)) hud.notice(message.text); break;
    case 'thing': case 'thingGone': view.forest?.furnished(); break;
    // Those worn as you arrive are worked out before the first picture, when a pause doesn't show.
    case 'news': if (message.feature === 'outfits' && !loaded) for (const [, outfit] of (message.news as unknown as OutfitNews).wears) if (outfit) finish(outfit);
      if (message.feature === 'look' && picksLook) meetLook(message.news as unknown as LookNews); break;
    case 'left': fightOf(game).left(message.id); if (goes) hud.notice(`${goes} is away for a moment`); break;
    case 'safe': case 'tick': case 'bag': case 'learned': break;
  }
}
/** Your look is asked for once. With ?dev the button to change it is there from the start. */
function meetLook({ looks, choose }: LookNews) {
  const own = looks.find(([id]) => id === game.me?.id)?.[1];
  if (own && !alone && !solo) keepOwnLook(own);
  if (!BEGINS) { if (choose) connection?.send({ t: 'ask', feature: 'look', ask: { picks: PLAIN } }); else if (DEV) pickLook(); return; }
  if (choose || (WAKES && !loaded)) { picksFirst = true; if (loaded) begin(); } else if (DEV) pickLook();
}
/** How the game begins for someone without a look: Wim calls them first, on land where it lives, and then they pick one. */
function begin() {
  if (colors?.isOpen) return; // it began before the connection was lost
  const calls = hasWim(game.land.things.values()) && !(TRY && !WAKES);
  waking?.stop(); // Wim may still be talking from the time before
  hud.begins(true);
  waking = calls ? new Waking(game, view, () => colors?.wait(), makeUnmet) : null;
  pickLook().open(true, waking);
}
/** Says what is wrong until the world is back. After each update it starts again, which takes some seconds. If the front door still answers, it is that and not the network. */
async function complain(since: number) {
  const mine = complaint, state = await status();
  if (complaint !== mine) return; // it came back meanwhile
  liftPicture();
  const text = state === 'unreachable' ? 'Lost the connection. Trying again…' : performance.now() - since < STARTS_WITHIN_MS ? 'The world is restarting. One moment…' : 'The world doesn’t answer. Still trying…';
  hud.notice(text, true); loading.say(text);
  complaint = window.setTimeout(() => void complain(since), LOOKS_AGAIN_MS);
}
function calm() { clearTimeout(complaint); complaint = 0; }
/** What the server said when it put another world in place of the last one, once. */
function resetNotice() {
  // A browser that keeps nothing at all refuses even the question.
  try {
    const said = alone ? null : sessionStorage.getItem('was-reset');
    if (said) sessionStorage.removeItem('was-reset');
    return said ?? '';
  } catch { return ''; }
}
/** After an update everyone reconnects, still running the old page. Fetch the new one while they play on, then change to it, once. */
async function reloadIfUpdated() {
  try {
    const { build } = (await (await fetch(VERSION, { cache: 'no-store' })).json()) as { build: string };
    if (build === __BUILD__ || sessionStorage.getItem('reloaded-for') === build) return;
    for (let tries = 0; tries < 5 && !(await fetchPage(build)); tries++) await new Promise(done => setTimeout(done, 1500));
    sessionStorage.setItem('reloaded-for', build);
    leaveForUpdate();
    reloading = true;
    // Nothing is drawn while the page is out of sight.
    if (document.hidden) reloadBehindPicture(canvas, view.zoomed);
  } catch { /* offline again: the next connection will check */ }
}
let renewing = false;
/** Changes to the new page as soon as it can be fetched. */
async function renew() {
  if (renewing) return;
  renewing = true; calm();
  const text = 'The game is just being updated. One moment…';
  hud.notice(text, true); loading.say(text);
  for (;;) {
    try {
      const { build } = (await (await fetch(VERSION, { cache: 'no-store' })).json()) as { build: string };
      if (build !== __BUILD__ && await fetchPage(build)) break;
    } catch { /* offline: try again */ }
    await new Promise(done => setTimeout(done, 1500));
  }
  leaveForUpdate();
  if (loaded && !document.hidden) reloading = true; else reloadAndReturn();
}

/** How long the world has been drawn behind the loading screen, how many smooth pictures came in a row, and how many since your look's screen opened. */
let drawnFor = 0, smooth = 0, after = -1;
/** The longest that the last pictures of the world and a smooth start are waited for, in milliseconds. */
const LONGEST = { pictures: 12_000, smooth: APART ? 0 : 1500 };
/** Call after each picture that is drawn behind the loading screen. It goes when the ground around you is there and the game runs smoothly. */
function settle(elapsed: number) {
  // The screen for your look needs two pictures, which show it up close, before anyone may see it.
  if (after >= 0) { if (++after === 2) { if (isWaiting()) standStill(reveal); else reveal(); } return; }
  const done = hurry(30);
  const growing = done < 1 || !!view.forest?.missing;
  view.blind = growing;
  if (growing || (awaitingPictures() && drawnFor < LONGEST.pictures)) { drawnFor += elapsed; smooth = 0; return; }
  if (!smooth) drawnFor = 0;
  drawnFor += elapsed; smooth = elapsed < 40 ? smooth + 1 : 1;
  loading.fill(1);
  if (smooth < 6 && drawnFor < LONGEST.smooth) return;
  after = 0;
  if (picksFirst) begin();
}
function reveal() {
  loaded = true;
  if (view.forest) view.forest.hurried = false;
  loading.lift(document.getElementById('still') !== null || APART);
  liftPicture();
  // A page made for trying is one file, without the songs.
  if (!TRY) { music.where = now => (game.me ? bossSong(game.position) ?? regionAt(game.land, game.position.x, game.position.z, now) : now ?? 'start'); music.begin(); }
  if (!APART) setTimeout(fetchFurniture, 20_000);
  const reset = resetNotice();
  if (reset) hud.notice(reset);
  if (TRY ? query.get('show') === 'updated' : wasUpdated()) showUpdate();
}

/** Minus and plus show more or less of the world. With the map open they are for that (ui/features/map.ts). */
const ZOOMS: Record<string, number> = { Minus: 1.15, NumpadSubtract: 1.15, Equal: 1 / 1.15, NumpadAdd: 1 / 1.15 };
/** Whoever stays in one place and talks. A tap on the head of Ondalo meant the ground behind, so people walked past and stood hidden there. */
const SITS: ReadonlySet<string> = new Set(['folk trader', 'folk cook', 'folk stump', 'folk mender', 'folk moth', 'folk heron']);
/** The ground under the finger lies behind anything tall, such as a shrine or Ondalo. So a tap on one walks up to it, on the side where you are. */
function toTapped(): boolean {
  const on = hands.touch ? hover?.under(true) : null, folk = on && SITS.has(on.key) ? on : undefined, thing = folk ?? (on?.key.startsWith('thing ') ? game.land.things.get(on.id) : undefined);
  const wide = folk ? folk.wide + 0.5 : thing && 'kind' in thing ? solidRadius(thing) : 0;
  if (!thing || !adventuring || wide <= 0) return false;
  const { x, z } = game.position, far = Math.hypot(x - thing.x, z - thing.z) || 1, out = Math.max(0.8, wide + PLAYER_RADIUS + 0.05);
  if (far > out + 0.2) adventuring.walkTo({ x: thing.x + (x - thing.x) / far * out, z: thing.z + (z - thing.z) / far * out });
  return true;
}

const input = new Input({
  canvas,
  ground: (x, y) => view.ground(x, y),
  axes: () => view.axes,
  waits: () => pullsOf(game).mine !== null,
  // Into the middle of a pond or a rock there is none, and then people stop at its edge.
  around(from, to) { const at = wayAround(game.land, from, to, 14); return at.short && at.left! > 1.2 ? null : at; },
  rides: () => steed.rides ? { x: steed.x, z: steed.z, stops: steed.speed ** 2 / (2 * RIDE.slows) } : null,
  zoom: factor => view.zoom(factor),
  turn(way) {
    // A world without a bar has nothing else for the wheel.
    if (!adventuring) view.zoom(1.15 ** way);
    else if (online && loaded && !lost.shown && !colors?.isOpen && !menu.open) adventuring.turn(way);
  },
  hover: (x, z) => { pointedAt = { x, z }; pointed = { x: Math.floor(x), z: Math.floor(z) }; },
  key(code) {
    if (code === 'Escape' && menu.open) { menu.show(false); return; }
    // While you choose your home nothing but the map shows, so no key opens anything else.
    if (HOME.picking && !isFor(code, 'map') && !['Escape', 'Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract'].includes(code)) return;
    if (!online || !loaded || lost.shown || colors?.isOpen || adventuring?.key(code)) return;
    if (ZOOMS[code] && !menu.open) { view.zoom(ZOOMS[code]); return; }
    // Escape closes whatever is open first, and only then opens the menu.
    if (code === 'Escape' && !hud.tool) { if (!notes.escape() && opensMenu()) menu.show(true); } else hud.key(code);
  },
  press(x, z) {
    if (!adventuring) return 'walk';
    return online && !hud.tool ? adventuring.press(x, z) : 'tap';
  },
  second(x, z) { if (online) adventuring?.second(x, z); },
  tap(x, z) {
    if (!online) return false;
    if (!hud.tool) return (adventuring?.tap(x, z) ?? false) || toTapped();
    const tx = Math.floor(x), tz = Math.floor(z), there = game.land.objectAt(tx, tz);
    if (hud.tool === 'chop') {
      const from = game.position, tree = view.forest?.pick({ x, z });
      if (tree) { if (Math.hypot(tree.x - from.x, tree.z - from.z) > REACH) return false; connection?.send({ t: 'fell', id: tree.id }); return true; }
      if (game.land.isCleared(tx, tz) || Math.hypot(tx + 0.5 - from.x, tz + 0.5 - from.z) > REACH) return false;
      connection?.send({ t: 'clear', x: tx, z: tz });
      return true;
    }
    if (hud.tool !== 'remove') connection?.send({ t: 'place', kind: hud.tool, x: tx, z: tz });
    else if (there) connection?.send({ t: 'remove', id: there.id });
    else hud.notice(REFUSALS.gone);
    return true;
  },
});
canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') mouse.move(e.clientX, e.clientY, performance.now()); else mouse.gone(); });
canvas.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') mouse.press(e.clientX, e.clientY, performance.now()); else mouse.gone(); });
for (const type of ['pointerup', 'pointercancel', 'blur'] as const) window.addEventListener(type, () => mouse.release(performance.now()));
canvas.addEventListener('pointerleave', () => { pointed = pointedAt = null; });
canvas.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') pointed = pointedAt = null; });

function preview() {
  if (!online || !hud.tool || hud.tool === 'chop' || !pointed) return null;
  const from = game.position, { x, z } = pointed;
  const allowed = hud.tool === 'remove'
    ? game.land.objectAt(x, z) !== undefined && Math.hypot(from.x - x - 0.5, from.z - z - 0.5) <= REACH
    : whyNotPlace(game.land, from, hud.tool, x, z, [...game.people.values()].map(p => p.shown)) === null;
  return { kind: hud.tool === 'remove' ? null : hud.tool, x, z, allowed };
}

// F2, or ?stats in the address, shows how fast the game runs here. With ?dev there is also a preset speed test.
const meter = new Meter(view.renderer.getContext() as WebGL2RenderingContext);
canvas.addEventListener('webglcontextrestored', () => meter.renew());
const chip = device(view);
lost.tell = () => {
  const { info } = view.renderer, { x, z } = game.position;
  return [`World ${world}, at ${x.toFixed(0)}, ${z.toFixed(0)}, ${loaded ? 'playing' : 'loading'}, ${game.people.size} people`,
    `Longest parts of the last picture: ${before.map(([part, ms]) => `${part} ${ms} ms`).join(', ') || 'none over 2 ms'}`,
    `New paints lately: ${view.shaders.lately.map(({ at, paint }) => `${paint} ${((performance.now() - at) / 1000).toFixed(1)} s before`).join(', ') || 'none'}`,
    `Drawn: ${info.render.calls} calls, ${info.render.triangles} triangles, ${info.memory.geometries} shapes, ${info.memory.textures} pictures, ${info.programs?.length ?? 0} shaders`, ...chip];
};
let stood = false;
lost.went = () => {
  quality.again();
  // A server's world goes on, so you go out of it. One's own stands still.
  if (resting) { online = false; calm(); resting.rest(); }
  else if (loaded && !isHalted()) { stood = true; halt(true, document.body); }
};
lost.back = () => { if (stood) { stood = false; halt(false, document.body); } resting?.again(); };
const speed = new SpeedPanel(view, game, meter, query.has('stats'));
const speedTest = DEV && adventuring ? new SpeedTest(view, adventuring, meter, speed, alone || solo) : null;
const speedCheck = CHECKS_SPEED && adventuring ? new SpeedCheck(view, adventuring, meter, quality) : null;
/** Tells the server how smoothly the shared worlds run here, and the team's own pages. */
const watch = alone || KEEPS || __TRY__ ? (TEAMS_SPEED ? new SpeedWatch(view, game, meter, SPEED_PAGE, 'team') : null) : new SpeedWatch(view, game, meter, world);
const freezes = new Freezes(world);
let last = performance.now();
/** What lies over the world while it is open. On a phone it fills the screen, so the world isn't drawn. Behind windows every picture is, also while something is dragged: drawn less often, the world jerked. Where that is too slow, it gets less sharp instead (`Behind`). */
const behind = new Behind(share => view.soften(share));
let overBefore = false, keptKeys = false, footing: Still = false, walks = false;
const seeThrough = new SeeThrough(document.getElementById('hud')!);
const covers = ['bag', 'bench'].map(id => document.getElementById(id));

view.renderer.setAnimationLoop(() => {
  try { withOneListOfGoals(picture); } catch (error) {
    // An old page can fail at what a newer server sends. It must still get to the new version.
    if (reloading) { reloading = false; reloadAndReturn(); }
    throw error;
  }
});
void whileWaiting(picture);
function picture() {
  const now = performance.now(), elapsed = now - last;
  last = now; nextPicture();
  // Before you are in, the loading screen covers everything.
  if (!loaded && !game.me) return;
  for (const message of atTip.due(now)) hear(message);
  if (!lost.shown) lost.drew(elapsed);
  meter.begin(elapsed);
  // You look at the mouse, whichever way you walk. When it rests, and without one, as on a phone, you look where you walk.
  // With a window open the mouse is for that.
  if (!online || !mouse.at || !mouse.follows(now) || (walks && adventuring?.still)) game.face = null;
  else if (!adventuring?.still) {
    const to = view.ground(mouse.at.x, mouse.at.y), { shown } = game.me ?? { shown: game.position }, dx = to.x - shown.x, dz = to.z - shown.z;
    if (Math.hypot(dx, dz) > 0.3) game.face = Math.atan2(dx, dz);
  }
  if (loaded) waking?.frame(elapsed);
  colors?.frame(elapsed);
  if (game.me) game.me.picking = colors?.isOpen ?? false;
  const stands = adventuring?.footing ?? false;
  if (stands !== footing) { if (stands === 'near') input.rest(); else if (footing === 'near') input.again(); footing = stands; }
  let steps = 0, moves = 0;
  game.advance(now, elapsed, () => {
    const move = online && loaded && !lost.shown && !colors?.isOpen && adventuring?.footing !== true ? adventuring?.errand.active ? pullsOf(game).mine ? null : adventuring.errand.step() : speedCheck?.walks ?? input.direction(game.position) : null;
    steps++; if (move) moves++;
    return adventuring ? adventuring.pace(move) : move;
  });
  // Not every picture has a step.
  if (steps) walks = moves > 0;
  seeThrough.frame(now, walks && !!footing && !!game.me, () => adventuring?.strays ?? null, () => { const { x, z } = game.me!.shown; return view.onScreen({ x, y: 0.7, z }); });
  speedCheck?.frame(now, online && loaded);
  view.objects.preview(preview());
  if (loaded) hover?.point(now);
  adventuring?.frame(now, elapsed, online);
  if (loaded) later.frame(now, () => moments.inFight(game, now) || document.querySelector(BOSS_BARS) !== null, () => document.getElementById('notice')!.hidden !== false && !isVictory());
  if (loaded) hover?.frame(now, elapsed);
  lap('hover');
  if (view.forest) {
    const tree = online && hud.tool === 'chop' && pointedAt ? view.forest.pick(pointedAt) : null, from = game.position;
    view.forest.point(tree && Math.hypot(tree.x - from.x, tree.z - from.z) <= REACH ? tree : null);
  }
  const over = covers.some(c => c && !c.hidden), keeps = over || isHalted();
  if (keptKeys && !keeps) input.again();
  keptKeys = keeps;
  // A picture for a reload needs the world, even then.
  if (over !== overBefore) { overBefore = over; menu.covered(over); }
  view.covered = !reloading && !notes.wants && over && !windowed();
  // Pictures that a program takes are always sharp, as in `Quality`.
  behind.frame(elapsed, over && windowed() && !document.hidden && !navigator.webdriver);
  const tour = speedTest?.frame(now, online && loaded) ?? lab?.frame(now, elapsed);
  view.draw(online || game.me ? game : null, now, elapsed, tour);
  notes.take(canvas, view.zoomed);
  if (!loaded && online) settle(elapsed);
  if (reloading) { reloading = false; reloadBehindPicture(canvas, view.zoomed); }
  meter.end();
  speed.frame(now);
  recorder.frame(now, elapsed, online);
  freezes.frame(now, elapsed, loaded && !lost.shown, game.position);
  const counts = online && loaded && !lost.shown && !over && !colors?.isOpen && !isHalted();
  watch?.frame(elapsed, performance.now() - now, counts);
  plays?.frame(elapsed, online && loaded && !isHalted(), counts);
  quality.frame(elapsed, counts && !tour, performance.now() - now);
  chipTip?.frame(elapsed, counts && !tour && (adventuring?.peaceful ?? true), quality.lowered || TRIES_CHIP !== null);
}
