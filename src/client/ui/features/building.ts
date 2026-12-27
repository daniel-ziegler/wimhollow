// The builder's wand: take it in hand with B or its slot, choose a wall, floor or door, and press the ground. A stone wall in hand does the same with stone walls and gates. There is no text.
// A mouse draws a row of walls or floors while you hold it, and its right button takes one back. R goes on to the next piece, and Q leaves, as B and Escape do. On a touch screen each tap is one piece, and holding still walks.
import { costOf, inReach, isStone, PIECES, placeFor, planFor, STONE_PIECES } from '../../../rules/features/building-plan';
import { holds } from '../../../rules/items';
import { edgeAt, pieceAt, placeOf } from '../../../rules/spots';
import { nearestOn, thingInfo, type Thing } from '../../../rules/things';
import { wand, type Aim, type WandTool } from '../../building';
import './building.css';
import { PICTURES, STONES, TWIGS } from './building-pictures';
import type { StartScreen } from './screen';

interface Spot { x: number; z: number }
const TOOLS: Record<typeof wand.kit, readonly WandTool[]> = { wand: [...PIECES, 'take'], stone: [...STONE_PIECES, 'take'] };
/** Those that a mouse draws a row of. */
const isRow = (tool: WandTool) => tool === 'wall' || tool === 'stone_wall' || tool === 'floor';
const NAMES: Record<WandTool, string> = { wall: 'Wall', floor: 'Floor', door: 'Door', stone_wall: 'Stone wall', stone_gate: 'Gate', take: 'Take back' };
/** The view looks down at 40 degrees, so a point this high hides the ground this many tiles behind it. */
const LEAN = 1 / Math.tan((40 * Math.PI) / 180), WALL_TOP = 1.3;
const CORNER = 0.42; // how near the mouse must come to a corner for a wall to go there
const FORGET_MS = 900; // how long to wait for the server before asking for the same tile again

export const building: StartScreen = app => {
  const canvas = document.getElementById('view') as HTMLCanvasElement, hud = document.getElementById('hud')!;
  const button = (label: string, picture: string, act: () => void) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-label', label); b.innerHTML = picture;
    b.addEventListener('click', () => { act(); b.blur(); });
    return b;
  };
  const bar = document.createElement('div'), row = document.createElement('div');
  bar.id = 'build'; row.setAttribute('role', 'toolbar'); row.setAttribute('aria-label', 'What to build');
  const buttons = (Object.keys(NAMES) as WandTool[]).map(tool => { const b = button(NAMES[tool], PICTURES[tool], () => choose(tool)); row.append(b); return { tool, b }; });
  const stop = button('Stop building', '×', () => wand.stop());
  stop.className = 'stop'; row.append(stop);
  bar.innerHTML = TWIGS + STONES; bar.append(row);
  hud.append(bar);
  const next = () => { const tools = TOOLS[wand.kit]; return tools[(tools.indexOf(wand.tool) + 1) % tools.length]!; };

  /** Where the mouse is on the screen. */
  let mouse: { x: number; y: number } | null = null;
  /** at: how far the row has come: a tile for floors, a corner for walls. */
  let drag: { id: number; at: Spot; from: Spot } | null = null;
  const asked = new Map<string, number>();

  const people = () => [...app.game.people.values()].map(p => (p.id === app.game.you ? app.game.position : p.shown));
  const show = () => {
    bar.hidden = !wand.out;
    document.body.classList.toggle('building', wand.out);
    bar.dataset.kit = wand.kit;
    const { branch = 0, stone_wall = 0 } = app.game.bag;
    for (const { tool, b } of buttons) {
      b.hidden = !TOOLS[wand.kit].includes(tool);
      b.setAttribute('aria-pressed', String(tool === wand.tool)); b.classList.toggle('next', tool === next());
      b.classList.toggle('poor', tool !== 'take' && !holds(app.game.bag, costOf(tool)));
    }
    bar.querySelectorAll('#twigs g').forEach((twig, i) => twig.classList.toggle('none', i >= branch));
    bar.querySelectorAll('#stones g').forEach((stone, i) => stone.classList.toggle('none', i >= stone_wall));
  };
  /** At a fence puzzle the hand draws the fence, so the wand stays away. */
  const busy = () => document.body.classList.contains('at-garden');
  const hold = (out: boolean) => {
    wand.out = out;
    if (out) app.dropTool(); else { wand.aim = null; drag = null; }
    show();
  };
  const choose = (tool: WandTool) => { wand.tool = tool; show(); };
  const no = () => { bar.classList.remove('no'); void bar.offsetWidth; bar.classList.add('no'); };

  /** The wall or door this close to a point on the ground. */
  const wallNear = (at: Spot, close: number): Thing | undefined => {
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const t of app.game.land.thingsOn(Math.floor(at.x) + dx, Math.floor(at.z) + dz)) {
      const on = nearestOn(t, at);
      if (thingInfo(t.kind).grid === 'edge' && Math.hypot(on.x - at.x, on.z - at.z) < close) return t;
    }
    return undefined;
  };
  /** The piece that is drawn at a point of the screen, if `at` is the ground under that point. Walls stand in front of the ground behind them. */
  const pieceUnder = (at: Spot): Thing | undefined => {
    const a = app.ground(0, 0), b = app.ground(0, 10), long = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    for (let up = WALL_TOP; up >= 0; up -= 0.08) {
      const back = (up * LEAN) / long, wall = wallNear({ x: at.x + (b.x - a.x) * back, z: at.z + (b.z - a.z) * back }, 0.13);
      if (wall) return wall;
    }
    return wallNear(at, 0.25) ?? pieceAt(app.game.land, 'floor', placeOf('floor', at.x, at.z));
  };
  const aimAt = (at: Spot, tool = wand.tool): Aim | null => {
    const { land, position, bag } = app.game;
    if (tool === 'take') { const thing = pieceUnder(at); return thing && inReach(position, thing) && (wand.kit === 'wand' || isStone(thing.kind)) ? { take: thing } : null; }
    const under = tool === 'door' || tool === 'stone_gate' ? pieceUnder(at) : undefined, { x, z } = under && under.kind !== 'floor' ? under : at, place = placeFor(tool, x, z);
    if (!inReach(position, place)) return null;
    const plan = planFor(land, people(), tool, x, z), done = pieceAt(land, tool === 'floor' ? 'floor' : 'edge', place)?.kind === tool;
    return { build: tool, plan: plan ?? place, allowed: plan !== null && (plan.instead !== undefined || holds(bag, costOf(tool))), done };
  };
  /** Does it. Returns whether it could. */
  const act = (aim: Aim): boolean => {
    if ('build' in aim && (aim.done || !aim.allowed)) return aim.done;
    const { x, z } = 'take' in aim ? aim.take : aim.plan, key = `${'take' in aim ? 'take' : aim.build} ${x} ${z}`, now = performance.now();
    if (now - (asked.get(key) ?? -Infinity) < FORGET_MS) return true;
    asked.set(key, now);
    app.ask('building', 'take' in aim ? { take: aim.take.id } : { build: aim.build, x, z });
    return true;
  };
  const buildAt = (at: Spot) => { const aim = aimAt(at); if (aim) act(aim); };
  /** One step nearer along x or z, the longer way first. */
  const stepTo = ({ x, z }: Spot, to: Spot): Spot => (Math.abs(to.x - x) > Math.abs(to.z - z) ? { x: x + Math.sign(to.x - x), z } : { x, z: z + Math.sign(to.z - z) });
  /** Goes on with the row as the mouse moves. Floors follow its tiles. Walls follow the corners it comes near, so a shaky hand still draws a straight wall. */
  const drawTo = (now: Spot) => {
    if (!drag || !isRow(wand.tool)) return;
    const { from } = drag, steps = Math.min(200, Math.ceil(Math.hypot(now.x - from.x, now.z - from.z) / 0.2));
    drag.from = now;
    for (let i = 1; i <= steps; i++) {
      const p = { x: from.x + (now.x - from.x) * i / steps, z: from.z + (now.z - from.z) * i / steps };
      if (wand.tool === 'floor') {
        const to = placeOf('floor', p.x, p.z);
        while (drag.at.x !== to.x || drag.at.z !== to.z) buildAt(drag.at = stepTo(drag.at, to));
        continue;
      }
      const to = { x: Math.round(p.x), z: Math.round(p.z) };
      if (Math.hypot(to.x - p.x, to.z - p.z) > CORNER) continue;
      while (drag.at.x !== to.x || drag.at.z !== to.z) {
        const next = stepTo(drag.at, to);
        buildAt({ x: (drag.at.x + next.x) / 2, z: (drag.at.z + next.z) / 2 });
        drag.at = next;
      }
    }
  };
  const startAt = (at: Spot): Spot => {
    if (wand.tool === 'floor') return placeOf('floor', at.x, at.z);
    // The end of the first wall that is nearer to the hand.
    const { x, z, turn } = edgeAt(at.x, at.z);
    return turn ? { x, z: Math.round(at.z) } : { x: Math.round(at.x), z };
  };

  // Before the game's own input hears of it, because with the wand out a press must not also mean "walk here".
  window.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || !wand.out || e.target !== canvas || (e.button !== 0 && e.button !== 2)) return;
    const at = app.ground(e.clientX, e.clientY), aim = aimAt(at, e.button === 2 ? 'take' : wand.tool);
    if (!aim && e.button === 0) return; // out of reach: walk there
    e.stopImmediatePropagation(); e.preventDefault();
    if (!aim) return;
    if (!act(aim)) no();
    if (e.button === 0) { drag = { id: e.pointerId, at: startAt(at), from: at }; canvas.setPointerCapture(e.pointerId); }
  }, true);
  window.addEventListener('pointermove', e => {
    mouse = e.pointerType === 'mouse' && (e.target === canvas || drag) ? { x: e.clientX, y: e.clientY } : null;
    if (drag?.id === e.pointerId) { e.stopImmediatePropagation(); drawTo(app.ground(e.clientX, e.clientY)); }
  }, true);
  for (const name of ['pointerup', 'pointercancel'] as const) window.addEventListener(name, e => { if (drag?.id === e.pointerId) { e.stopImmediatePropagation(); drag = null; } }, true);
  window.addEventListener('blur', () => { drag = null; });

  return {
    welcome() { asked.clear(); hold(false); },
    changed() { show(); },
    key(code) {
      if (!wand.out) return false;
      if (code === 'KeyR') { choose(next()); return true; }
      if (code === 'KeyQ') { wand.stop(); return true; }
      return false;
    },
    tap(x, z) {
      const aim = wand.out ? aimAt({ x, z }) : null;
      if (!aim) return false;
      if (!act(aim)) no();
      return true;
    },
    frame() {
      const kit = app.held === 'stone_wall' ? 'stone' : 'wand', out = (kit === 'stone' || app.held === 'builders_wand') && !busy();
      if (out && kit !== wand.kit) { wand.kit = kit; choose(TOOLS[kit][0]!); }
      if (out !== wand.out) hold(out);
      wand.aim = wand.out && mouse ? aimAt(app.ground(mouse.x, mouse.y)) : null;
    },
  };
};
