import { ADVENTURES, HOME, isWorldName, WORLDS } from '../rules/lands';
import type { ClientMessage, ServerMessage } from '../rules/protocol';
import { whyNotPlace, type Refusal } from '../rules/world';
import { REACH } from '../rules/config';
import { WAS_RESET } from '../rules/features/testing';
import { middleOf, PHASES } from '../rules/daytime';
import { Alone } from './alone';
import { Connection, type Ending } from './connection';
import { Game } from './game';
import { Input } from './input';
import { Adventuring } from './adventuring';
import { Door } from './ui/door';
import { DEV } from './ui/features/screen';
import { Hud } from './ui/hud';
import { Mouse } from './mouse';
import { Recorder } from './playtest/recorder';
import type { LookNews } from '../rules/features/look';
import type { OutfitNews } from '../rules/features/outfits';
import { Colors, type Kept as KeptLook } from './ui/colors';
import { Lab } from './ui/lab';
import { SpeedPanel } from './ui/speed';
import { SpeedTest } from './ui/speed-test';
import { useOf } from './ui/use';
import { Meter } from './speed';
import { fetchPage, liftPicture, reloadBehindPicture, zoomBefore } from './still';
import type { ForestSettings } from './view/forest/style';
import { keepTime } from './view/sky';
import { View } from './view/view';
import { finish } from './view/wear';

const REFUSALS: Record<Refusal, string> = {
  far: 'That’s too far away. Walk closer.', taken: 'Something is already there.', water: 'You can’t put that there.',
  someone: 'Someone is standing there.', full: 'The world is full of things. Remove some first.', gone: 'Nothing to remove there.',
};
const ENDINGS: Record<Exclude<Ending, 'fresh'>, string> = {
  elsewhere: 'You joined with this name somewhere else, so this one stopped.',
  idle: 'You were away for a while, so the world let you rest.',
  full: 'The world is full right now. Try again soon.',
  outside: 'The family code has changed. Enter the new one.',
};

// The one world, unless the address asks for another: ?world=forest. With ?alone it needs no server or code.
const query = new URLSearchParams(__TRY__ || location.search), asked = query.get('world');
const world = isWorldName(asked) ? asked : HOME, alone = world !== 'main' && query.has('alone');
/** Where to begin in a world that runs alone: &at=140,116. */
const [atX, atZ] = (query.get('at') ?? '').split(',').map(Number), startAt = atX && atZ ? { x: atX, z: atZ } : undefined;

// With ?dev, &time=night keeps that time of day on this screen, and &time=130 the moment that many seconds after dawn begins.
const time = DEV || __TRY__ ? query.get('time') : null, phase = PHASES.find(p => p === time);
if (phase) keepTime(middleOf(phase)); else if (time && Number.isFinite(Number(time))) keepTime(Number(time) * 1000);

const canvas = document.getElementById('view') as HTMLCanvasElement;
// Inside another page, such as an artifact, keys only arrive while this one has the focus. The puzzles and the wand stop the presses that would
// bring it back by themselves, so every press asks for it. First of all listeners, before any of those stops the press.
window.addEventListener('pointerdown', () => window.focus(), true);
let connection: { send(message: ClientMessage): boolean } | null = null, online = false;
const mouse = new Mouse();
/** Short breaks, as after an update, are only mentioned when they last longer than this. */
const PATIENCE_MS = 2500;
let complaint = 0;
/** The page is about to load itself again, right after the next picture. */
let reloading = false;
/** How many pictures of the world this page has drawn since you came in, until the one it began with is taken away. */
let drawn = 0;
let pointed: { x: number; z: number } | null = null, pointedAt: { x: number; z: number } | null = null;

const game = new Game(WORLDS[world], message => connection?.send(message) ?? false, ADVENTURES[world]?.gear);
const view = new View(canvas, document.getElementById('labels')!, game.land);
const adventuring = ADVENTURES[world] ? new Adventuring(game, view, {
  send: message => { if (online) connection?.send(message); },
  say: text => hud.notice(text),
  dropTool: () => hud.choose(null),
  pointer: () => (mouse.at ? view.ground(mouse.at.x, mouse.at.y) : null),
  restMouse: () => mouse.rest(),
}) : null;
const hud = new Hud(view.forest !== null, view.forest !== null && !adventuring, adventuring !== null);
const lab = view.forest && !adventuring ? new Lab(view, game.land.map.spawn) : null;
/** The screen for your own look. Pages made for trying only have it with SHOW=colors, and the speed test never, because it starts by itself. */
const picksLook = adventuring !== null && (__TRY__ ? query.get('show') === 'colors' : !query.has('speed-test'));
let colors: Colors | null = null;
const pickLook = (kept?: Partial<KeptLook>) => (colors ??= new Colors(game, view, {
  opened: () => { connection?.send({ t: 'ask', feature: 'look', ask: { open: true } }); },
  done: picks => { connection?.send({ t: 'ask', feature: 'look', ask: { picks } }); },
  steady: time !== null,
}, kept));
/** Only listens, and only while someone has turned a playtest's recording on. */
const recorder = new Recorder({
  game, alone, world, zoomed: () => view.zoomed, say: text => hud.notice(text),
  pointer: () => (mouse.at ? view.ground(mouse.at.x, mouse.at.y) : null),
  ground: (x, y) => view.ground(x, y),
  using: () => {
    const target = adventuring?.using;
    if (!target) return null;
    const { word, name } = 'word' in target ? target : useOf(target);
    return `${word}: ${name}`;
  },
});
/** Everything that goes to the rules passes the recorder. */
const heard = (to: { send(message: ClientMessage): boolean }) => ({ send(message: ClientMessage) { recorder.say(message); return to.send(message); } });

if (alone) {
  document.getElementById('door')!.hidden = true;
  hud.show(true);
  // When a new version of a tried-out page replaces this one, you stay where you were and keep the sliders you moved.
  type Kept = { at?: { x: number; z: number }; moved?: Partial<ForestSettings>; colors?: Partial<KeptLook> };
  const hot = window.claude?.hot, start = (kept: unknown) => {
    const { at, moved, colors: picks } = (kept ?? {}) as Kept;
    if (picksLook) pickLook(picks);
    // A Bellstilt is tall, so trying one begins in a clearing.
    connection = heard(new Alone(world, receive, at ?? startAt ?? (query.get('show') === 'bellstilt' ? { x: 45, z: 106 } : undefined)));
    if (moved) lab?.move(moved);
    hot?.snapshot((): Kept => ({ at: { x: game.position.x, z: game.position.z }, moved: lab?.moved ?? {}, ...(colors && { colors: colors.picks }) }));
  };
  if (hot?.ready) hot.ready(start); else start(null);
} else {
  const zoom = zoomBefore();
  if (zoom) view.zoom(zoom / view.zoomed);
  const door = new Door(name => {
    hud.show(true);
    hud.notice('Walking in…', true);
    connection = heard(new Connection(world, name, {
      message: receive,
      waiting: () => { online = false; recorder.link('lost'); complaint ||= window.setTimeout(() => { liftPicture(); hud.notice('Lost the connection. Trying again…', true); }, PATIENCE_MS); },
      ended: why => {
        online = false; connection = null; colors?.shut(); recorder.link('ended'); calm(); liftPicture();
        // A new page, so that nothing of the old world is left on it.
        if (why === 'fresh') { sessionStorage.setItem('was-reset', 'yes'); sessionStorage.setItem('walk-back-in', 'yes'); location.reload(); return; }
        hud.show(false); void door.open(ENDINGS[why]);
      },
    }, () => (game.me ? game.position : null)));
  });
  void door.open();
}

function receive(message: ServerMessage) {
  recorder.hear(message);
  game.receive(message, performance.now());
  adventuring?.receive(message);
  switch (message.t) {
    case 'welcome': calm(); if (!alone) void reloadIfUpdated(); online = true; hud.notice(resetNotice()); view.showLand(game.land); view.objects.update(game.land.objects.values()); listPeople(); break;
    case 'joined': hud.notice(`${message.player.name} is here`); listPeople(); break;
    case 'left': listPeople(); break;
    case 'placed': case 'removed': view.objects.update(game.land.objects.values()); view.forest?.furnished(); break;
    case 'felled': view.forest?.felled(message.id); break;
    case 'cleared': view.forest?.cleared(message.chunks); break;
    case 'refused': hud.notice(REFUSALS[message.why]); break;
    case 'say': hud.notice(message.text); break;
    case 'thing': case 'thingGone': view.forest?.furnished(); break;
    // Those worn as you arrive are worked out before the first picture, when a pause doesn't show.
    case 'news': if (message.feature === 'outfits' && drawn < 3) for (const [, outfit] of (message.news as unknown as OutfitNews).wears) if (outfit) finish(outfit);
      if (message.feature === 'look' && picksLook) meetLook(message.news as unknown as LookNews); break;
    case 'tick': case 'bag': case 'learned': break;
  }
}
/** Your look is asked for once. With ?dev the button to change it is there from the start. */
function meetLook({ choose }: LookNews) { if (choose) pickLook().open(true); else if (DEV) pickLook(); }
function calm() { clearTimeout(complaint); complaint = 0; }
/** What to say to someone whose world was just reset, once. */
function resetNotice() {
  if (alone || sessionStorage.getItem('was-reset') === null) return '';
  sessionStorage.removeItem('was-reset');
  return WAS_RESET;
}
/** After an update everyone reconnects, still running the old page. Fetch the new one while they play on, then change to it, once. */
async function reloadIfUpdated() {
  try {
    const { build } = (await (await fetch('/version.json', { cache: 'no-store' })).json()) as { build: string };
    if (build === __BUILD__ || sessionStorage.getItem('reloaded-for') === build) return;
    for (let tries = 0; tries < 5 && !(await fetchPage(build)); tries++) await new Promise(done => setTimeout(done, 1500));
    sessionStorage.setItem('reloaded-for', build);
    reloading = true;
    // Nothing is drawn while the page is out of sight.
    if (document.hidden) reloadBehindPicture(canvas, view.zoomed);
  } catch { /* offline again: the next connection will check */ }
}
function listPeople() { hud.who([...game.people.values()].map(p => p.name)); }

const input = new Input({
  canvas,
  ground: (x, y) => view.ground(x, y),
  axes: () => view.axes,
  zoom: factor => view.zoom(factor),
  hover: (x, z) => { pointedAt = { x, z }; pointed = { x: Math.floor(x), z: Math.floor(z) }; },
  key: code => { if (online && !colors?.isOpen && !adventuring?.key(code)) hud.key(code); },
  press(x, z) {
    if (!adventuring) return 'walk';
    return online && !hud.tool ? adventuring.press(x, z) : 'tap';
  },
  second(x, z) { if (online) adventuring?.second(x, z); },
  tap(x, z) {
    if (!online) return false;
    if (!hud.tool) return adventuring?.tap(x, z) ?? false;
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
const speed = new SpeedPanel(view, game, meter, query.has('stats'));
const speedTest = DEV && adventuring ? new SpeedTest(view, adventuring, meter, speed, alone) : null;
let last = performance.now();

view.renderer.setAnimationLoop(() => {
  const now = performance.now(), elapsed = now - last;
  last = now;
  meter.begin(elapsed);
  // You look at the mouse, whichever way you walk. When it rests, and without one, as on a phone, you look where you walk.
  if (!online || !mouse.at || !mouse.follows(now)) game.face = null;
  else if (!adventuring?.still) {
    const to = view.ground(mouse.at.x, mouse.at.y), { shown } = game.me ?? { shown: game.position }, dx = to.x - shown.x, dz = to.z - shown.z;
    if (Math.hypot(dx, dz) > 0.3) game.face = Math.atan2(dx, dz);
  }
  colors?.frame(elapsed);
  if (game.me) game.me.picking = colors?.isOpen ?? false;
  game.advance(now, elapsed, () => {
    const move = online && !colors?.isOpen && !adventuring?.still ? input.direction(game.position) : null;
    return adventuring ? adventuring.pace(move) : move;
  });
  view.objects.preview(preview());
  adventuring?.frame(now, elapsed, online);
  if (view.forest) {
    const tree = online && hud.tool === 'chop' && pointedAt ? view.forest.pick(pointedAt) : null, from = game.position;
    view.forest.point(tree && Math.hypot(tree.x - from.x, tree.z - from.z) <= REACH ? tree : null);
  }
  view.draw(online || game.me ? game : null, now, elapsed, speedTest?.frame(now, online) ?? lab?.frame(now, elapsed));
  if (online && drawn < 3 && ++drawn === 3) liftPicture();
  if (reloading) { reloading = false; reloadBehindPicture(canvas, view.zoomed); }
  meter.end();
  speed.frame(now);
  recorder.frame(now, elapsed, online);
});
