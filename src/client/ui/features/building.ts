// The builder's wand: take it out, choose a wall, floor or door, and press the ground. There is no text.
// A mouse draws a row of pieces while you hold it, and its right button takes one back. On a touch screen each tap is one piece, and holding still walks.
import { COST, inReach, PIECES, planFor } from '../../../rules/features/building-plan';
import { holds } from '../../../rules/items';
import { pieceAt } from '../../../rules/spots';
import type { Thing } from '../../../rules/things';
import { wand, type Aim, type WandTool } from '../../building';
import './building.css';
import { PICTURES, TWIGS } from './building-pictures';
import type { StartScreen } from './screen';

interface Spot { x: number; z: number }
const TOOLS: readonly WandTool[] = [...PIECES, 'take'];
const NAMES: Record<WandTool, string> = { wall: 'Wall', floor: 'Floor', door: 'Door', take: 'Take back' };
/** The view looks down at 40 degrees, so a point this high hides the ground this many tiles behind it. */
const LEAN = 1 / Math.tan((40 * Math.PI) / 180), WALL_TOP = 1.3;
const FORGET_MS = 900; // how long to wait for the server before asking for the same tile again

export const building: StartScreen = app => {
  const canvas = document.getElementById('view') as HTMLCanvasElement, hud = document.getElementById('hud')!;
  const button = (label: string, picture: string, act: () => void) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-label', label); b.innerHTML = picture;
    b.addEventListener('click', () => { act(); b.blur(); });
    return b;
  };
  const open = button('Builder’s wand', PICTURES.wand, () => hold(!wand.out)), bar = document.createElement('div'), row = document.createElement('div');
  open.id = 'wand'; open.dataset.key = 'Q'; bar.id = 'build'; row.setAttribute('role', 'toolbar'); row.setAttribute('aria-label', 'What to build');
  const buttons = TOOLS.map(tool => { const b = button(NAMES[tool], PICTURES[tool], () => choose(tool)); b.dataset.key = `${TOOLS.indexOf(tool) + 1}`; if (tool !== 'take') b.dataset.piece = tool; row.append(b); return b; });
  bar.innerHTML = TWIGS; bar.append(row);
  hud.append(open, bar);

  /** Where the mouse is on the screen. */
  let mouse: { x: number; y: number } | null = null;
  let drag: { id: number; at: Spot } | null = null;
  const asked = new Map<string, number>();

  const people = () => [...app.game.people.values()].map(p => (p.id === app.game.you ? app.game.position : p.shown));
  const show = () => {
    open.hidden = !app.game.bag.builders_wand; bar.hidden = !wand.out;
    open.setAttribute('aria-pressed', String(wand.out));
    document.body.classList.toggle('building', wand.out);
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(TOOLS[i] === wand.tool)));
    const { branch = 0 } = app.game.bag;
    bar.classList.toggle('bare', !holds(app.game.bag, COST));
    bar.querySelectorAll('#twigs g').forEach((twig, i) => twig.classList.toggle('none', i >= branch));
  };
  const hold = (out: boolean) => {
    wand.out = out && Boolean(app.game.bag.builders_wand);
    if (wand.out) { app.dropTool(); app.aim(null); } else { wand.aim = null; drag = null; }
    show();
  };
  const choose = (tool: WandTool) => { wand.tool = tool; show(); };
  const no = () => { bar.classList.remove('no'); void bar.offsetWidth; bar.classList.add('no'); };

  /** The piece that is drawn at a point of the screen, if `at` is the ground under that point. Walls stand in front of the ground behind them. */
  const pieceUnder = (at: Spot): Thing | undefined => {
    const a = app.ground(0, 0), b = app.ground(0, 10), long = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    for (let up = WALL_TOP; up >= 0; up -= 0.1) {
      const back = (up * LEAN) / long, wall = pieceAt(app.game.land, 'wall', at.x + (b.x - a.x) * back, at.z + (b.z - a.z) * back);
      if (wall) return wall;
    }
    return pieceAt(app.game.land, 'floor', at.x, at.z);
  };
  const aimAt = (at: Spot, tool = wand.tool): Aim | null => {
    const { land, position, bag } = app.game;
    if (tool === 'take') { const thing = pieceUnder(at); return thing && inReach(position, thing) ? { take: thing } : null; }
    const wall = tool === 'door' ? pieceUnder(at) : undefined, { x, z } = wall?.kind === 'wall' ? wall : at;
    if (!inReach(position, { x, z })) return null;
    const plan = planFor(land, people(), tool, x, z);
    return { build: tool, plan: plan ?? { x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5 }, allowed: plan !== null && (plan.instead !== undefined || holds(bag, COST)) };
  };
  /** Does it. Returns whether it could. */
  const act = (aim: Aim): boolean => {
    if ('build' in aim && !aim.allowed) return false;
    const { x, z } = 'take' in aim ? aim.take : aim.plan, key = `${'take' in aim ? 'take' : aim.build} ${x} ${z}`, now = performance.now();
    if (now - (asked.get(key) ?? -Infinity) < FORGET_MS) return true;
    asked.set(key, now);
    app.ask('building', 'take' in aim ? { take: aim.take.id } : { build: aim.build, x, z, turn: wand.turn });
    return true;
  };
  /** Goes on from the last tile to this one, one side at a time, so that a row of walls has no gaps. */
  const drawTo = (at: Spot) => {
    if (!drag || wand.tool === 'take') return;
    const { x, z } = drag.at, toX = Math.floor(at.x), toZ = Math.floor(at.z);
    let tx = Math.floor(x), tz = Math.floor(z);
    for (let i = 0; i < 30 && (tx !== toX || tz !== toZ); i++) {
      if (Math.abs(toX - tx) > Math.abs(toZ - tz)) tx += Math.sign(toX - tx); else tz += Math.sign(toZ - tz);
      const aim = aimAt({ x: tx + 0.5, z: tz + 0.5 });
      if (aim) act(aim);
    }
    drag.at = at;
  };

  // Before the game's own input hears of it, because with the wand out a press must not also mean "walk here".
  window.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || !wand.out || e.target !== canvas || (e.button !== 0 && e.button !== 2)) return;
    const at = app.ground(e.clientX, e.clientY), aim = aimAt(at, e.button === 2 ? 'take' : wand.tool);
    if (!aim && e.button === 0) return; // out of reach: walk there
    e.stopImmediatePropagation(); e.preventDefault();
    if (!aim) return;
    if (!act(aim)) no();
    if (e.button === 0) { drag = { id: e.pointerId, at }; canvas.setPointerCapture(e.pointerId); }
  }, true);
  window.addEventListener('pointermove', e => {
    mouse = e.pointerType === 'mouse' && (e.target === canvas || drag) ? { x: e.clientX, y: e.clientY } : null;
    if (drag?.id === e.pointerId) { e.stopImmediatePropagation(); drawTo(app.ground(e.clientX, e.clientY)); }
  }, true);
  for (const name of ['pointerup', 'pointercancel'] as const) window.addEventListener(name, e => { if (drag?.id === e.pointerId) { e.stopImmediatePropagation(); drag = null; } }, true);
  window.addEventListener('blur', () => { drag = null; });

  return {
    welcome() { asked.clear(); hold(false); },
    changed() { if (wand.out && !app.game.bag.builders_wand) hold(false); else show(); },
    key(code) {
      if (code === 'KeyQ' && app.game.bag.builders_wand) { hold(!wand.out); return true; }
      if (!wand.out) return false;
      const tool = TOOLS[Number(/^Digit([1-9])$/.exec(code)?.[1] ?? 0) - 1];
      if (code === 'Escape') hold(false);
      else if (code === 'KeyR') wand.turn = wand.turn ? 0 : 1;
      else if (tool) choose(tool);
      else return false;
      return true;
    },
    tap(x, z) {
      const aim = wand.out ? aimAt({ x, z }) : null;
      if (!aim) return false;
      // Alone, a piece stands across the way from you to it.
      if ('build' in aim) { const { position } = app.game; wand.turn = Math.abs(aim.plan.x - position.x) > Math.abs(aim.plan.z - position.z) ? 1 : 0; }
      if (!act(aim)) no();
      return true;
    },
    frame() { wand.aim = wand.out && mouse ? aimAt(app.ground(mouse.x, mouse.y)) : null; },
  };
};
