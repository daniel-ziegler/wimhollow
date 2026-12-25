import { ADVENTURES, HOME, isWorldName, WORLDS } from '../rules/lands';
import type { ClientMessage, ServerMessage } from '../rules/protocol';
import { whyNotPlace, type Refusal } from '../rules/world';
import { REACH } from '../rules/config';
import { middleOf, PHASES } from '../rules/daytime';
import { Alone } from './alone';
import { Connection, type Ending } from './connection';
import { Game } from './game';
import { Input } from './input';
import { Adventuring } from './adventuring';
import { Door } from './ui/door';
import { DEV } from './ui/features/screen';
import { Hud } from './ui/hud';
import { Lab } from './ui/lab';
import type { ForestSettings } from './view/forest/style';
import { keepTime } from './view/sky';
import { View } from './view/view';
import { design } from './thorns';
import { picker } from './picker';

const REFUSALS: Record<Refusal, string> = {
  far: 'That’s too far away. Walk closer.', taken: 'Something is already there.', water: 'You can’t put that there.',
  someone: 'Someone is standing there.', full: 'The world is full of things. Remove some first.', gone: 'Nothing to remove there.',
};
const ENDINGS: Record<Ending, string> = {
  elsewhere: 'You joined with this name somewhere else, so this one stopped.',
  idle: 'You were away for a while, so the world let you rest.',
  full: 'The world is full right now. Try again soon.',
  outside: 'The family code has changed. Enter the new one.',
};

// The one world, unless the address asks for another: ?world=forest. With ?alone it needs no server or code.
const query = new URLSearchParams(__TRY__ || location.search), asked = query.get('world');
const world = isWorldName(asked) ? asked : HOME, alone = world !== 'main' && query.has('alone');
/** Where to begin in a world that runs alone: &at=96,90. */
const [atX, atZ] = (query.get('at') ?? '').split(',').map(Number), startAt = atX && atZ ? { x: atX, z: atZ } : undefined;

// With ?dev, &time=night keeps that time of day on this screen, and &time=130 the moment that many seconds after dawn begins.
const time = DEV ? query.get('time') : null, phase = PHASES.find(p => p === time);
if (phase) keepTime(middleOf(phase)); else if (time && Number.isFinite(Number(time))) keepTime(Number(time) * 1000);

const canvas = document.getElementById('view') as HTMLCanvasElement;
let connection: { send(message: ClientMessage): boolean } | null = null, online = false;
/** Where the mouse is on the screen. */
let mouse: { x: number; y: number } | null = null;
let pointed: { x: number; z: number } | null = null, pointedAt: { x: number; z: number } | null = null;

const game = new Game(WORLDS[world], message => connection?.send(message) ?? false);
const view = new View(canvas, document.getElementById('labels')!, game.land);
const adventuring = ADVENTURES[world] ? new Adventuring(game, view, {
  send: message => { if (online) connection?.send(message); },
  say: text => hud.notice(text),
  dropTool: () => hud.choose(null),
  pointer: () => (mouse ? view.ground(mouse.x, mouse.y) : null),
}) : null;
const hud = new Hud(view.forest !== null, view.forest !== null && !adventuring, adventuring !== null);
const lab = view.forest && !adventuring ? new Lab(view, game.land.map.spawn) : null;

if (alone) {
  document.getElementById('door')!.hidden = true;
  hud.show(true);
  // When a new version of a tried-out page replaces this one, you stay where you were and keep the sliders you moved.
  type Kept = { at?: { x: number; z: number }; moved?: Partial<ForestSettings> };
  const hot = window.claude?.hot, start = (kept: unknown) => {
    const { at, moved } = (kept ?? {}) as Kept;
    connection = new Alone(world, receive, at ?? startAt);
    if (moved) lab?.move(moved);
    hot?.snapshot((): Kept => ({ at: { x: game.position.x, z: game.position.z }, moved: lab?.moved ?? {} }));
  };
  if (hot?.ready) hot.ready(start); else start(null);
} else {
  const door = new Door(name => {
    hud.show(true);
    hud.notice('Walking in…', true);
    connection = new Connection(world, name, {
      message: receive,
      waiting: () => { online = false; hud.notice('Lost the connection. Trying again…', true); },
      ended: why => { online = false; connection = null; hud.show(false); void door.open(ENDINGS[why]); },
    });
  });
  void door.open();
}

function receive(message: ServerMessage) {
  game.receive(message, performance.now());
  adventuring?.receive(message);
  switch (message.t) {
    case 'welcome': if (!alone) void reloadIfUpdated(); online = true; hud.notice(''); view.showLand(game.land); view.objects.update(game.land.objects.values()); listPeople(); break;
    case 'joined': hud.notice(`${message.player.name} is here`); listPeople(); break;
    case 'left': listPeople(); break;
    case 'placed': case 'removed': view.objects.update(game.land.objects.values()); view.forest?.furnished(); break;
    case 'felled': view.forest?.felled(message.id); break;
    case 'cleared': view.forest?.cleared(message.chunks); break;
    case 'refused': hud.notice(REFUSALS[message.why]); break;
    case 'say': hud.notice(message.text); break;
    case 'thing': case 'thingGone': view.forest?.furnished(); break;
    case 'tick': case 'bag': case 'learned': case 'news': break;
  }
}
/** After an update everyone reconnects, still running the old page. Fetch the new one, once. */
async function reloadIfUpdated() {
  try {
    const { build } = (await (await fetch('/version.json', { cache: 'no-store' })).json()) as { build: string };
    if (build === __BUILD__ || sessionStorage.getItem('reloaded-for') === build) return;
    sessionStorage.setItem('reloaded-for', build);
    sessionStorage.setItem('walk-back-in', 'yes');
    location.reload();
  } catch { /* offline again: the next connection will check */ }
}
function listPeople() { hud.who([...game.people.values()].map(p => p.name)); }

const input = new Input({
  canvas,
  ground: (x, y) => view.ground(x, y),
  axes: () => view.axes,
  zoom: factor => view.zoom(factor),
  hover: (x, z) => { pointedAt = { x, z }; pointed = { x: Math.floor(x), z: Math.floor(z) }; },
  key: code => { if (online && !adventuring?.key(code)) hud.key(code); },
  press(x, z) {
    if (!adventuring) return 'walk';
    return online && !hud.tool ? adventuring.press(x, z) : 'tap';
  },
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
for (const type of ['pointermove', 'pointerdown'] as const) canvas.addEventListener(type, e => { mouse = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null; });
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

// Add ?stats to the address to see speed on a real device.
const stats = query.has('stats') ? document.getElementById('stats')! : null;
if (stats) stats.hidden = false;
let last = performance.now(), frames = 0, counted = last, worst = 0;

let began: { x: number; z: number } | null = null, overview = true;
canvas.addEventListener('pointerdown', () => { if (innerWidth < innerHeight) overview = false; });
const picture = (when?: number, passed?: number) => {
  const now = when ?? performance.now(), elapsed = passed ?? now - last;
  last = now;
  game.advance(now, elapsed, () => {
    const move = online && !adventuring?.still ? input.direction(game.position) : null;
    return adventuring ? adventuring.pace(move) : move;
  });
  view.objects.preview(preview());
  adventuring?.frame(now, elapsed, online);
  // The concept page begins with the whole hedge in view, until you walk.
  began ??= online ? { ...game.position } : null;
  if (began && Math.hypot(game.position.x - began.x, game.position.z - began.z) > 0.3) overview = false;
  if (overview) view.look = innerWidth < innerHeight ? { x: 76.4, z: 44.7, wide: 12.5, deep: 10 } : { x: 78, z: 44.2, wide: 21, deep: 15 };
  if (view.forest) {
    const tree = online && hud.tool === 'chop' && pointedAt ? view.forest.pick(pointedAt) : null, from = game.position;
    view.forest.point(tree && Math.hypot(tree.x - from.x, tree.z - from.z) <= REACH ? tree : null);
  }
  view.draw(online || game.me ? game : null, now, elapsed, lab?.frame(now, elapsed));
  if (!stats) return;
  frames++; worst = Math.max(worst, elapsed);
  if (now - counted < 1000) return;
  const { render } = view.renderer.info, at = game.position;
  stats.textContent = `${Math.round(frames * 1000 / (now - counted))} frames/s, slowest ${Math.round(worst)} ms\n${render.calls} draws, ${render.triangles} triangles\nat ${at.x.toFixed(2)}, ${at.z.toFixed(2)}, ${game.corrections} corrections`;
  frames = worst = 0; counted = now;
};
// Pictures for the concept art are taken one frame at a time.
design.forest = view.forest; design.now = Number((window as unknown as { __thorn?: string }).__thorn ?? 1) || 0;
if (alone) picker(open => { if (connection instanceof Alone) connection.gate(open); }, () => [...game.land.things.values()].some(t => t.kind === 'bramble' && t.state.gate === 'first' && t.state.open === true));
const w = window as unknown as { __still?: boolean; __wim?: unknown };
if (w.__still) w.__wim = { game, view, hud, picture, send: (m: ClientMessage) => connection?.send(m), adventuring, alone: () => connection }; else view.renderer.setAnimationLoop(() => picture());

