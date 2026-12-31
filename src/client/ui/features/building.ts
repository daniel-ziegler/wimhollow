// The builder's wand: take it in hand with B or its slot, choose a wall, floor or door, and press the ground. A stone wall in hand does the same with stone walls and gates. The only text comes when a press does nothing: whether materials are missing or the piece can't stand there, and why.
// Above them is how a wall stands: straight, slanting, or curved, small or large. Floors and doors stand straight or turned by 45 degrees. T turns it, and so does the button for it on a touch screen.
// A mouse draws a row of walls or floors while you hold it, and its right button takes one back. R goes on to the next piece, and Q leaves, as B and Escape do. On a touch screen each tap is one piece, and holding still walks.
import { costOf, formFor, inReach, isStone, isWall, lacksFor, PIECES, placeFor, planOrWhy, STONE_PIECES } from '../../../rules/features/building-plan';
import { holds } from '../../../rules/items';
import { edgeAt, floorAt, isTurned, pieceAt, placeOf, sideIn, SOMEONE_HERE } from '../../../rules/spots';
import { nearestOn, thingInfo, type Thing } from '../../../rules/things';
import { floorParts } from '../../../rules/floor-parts';
import { CURVE, DIAGONAL, endsOf, formOf, LARGE_CURVE, pathOf, STRAIGHT, TURNS, type Form } from '../../../rules/wall-forms';
import { TRAY, wand, type Aim, type WandTool } from '../../building';
import { soundFiles } from '../../sound-files';
import './building.css';
import { floorPicture, formPicture, PICTURES, STONES, TURN, TWIGS } from './building-pictures';
import type { StartScreen } from './screen';

interface Spot { x: number; z: number }
const TOOLS: Record<typeof wand.kit, readonly WandTool[]> = { wand: [...PIECES, 'take'], stone: [...STONE_PIECES, 'take'] };
/** Those that a mouse draws a row of. */
const isRow = (tool: WandTool) => tool === 'wall' || tool === 'stone_wall' || tool === 'floor';
const NAMES: Record<WandTool, string> = { wall: 'Wall', floor: 'Floor', door: 'Door', stone_wall: 'Stone wall', stone_gate: 'Gate', take: 'Take back' };
/** The view looks down at 40 degrees, so a point this high hides the ground this many tiles behind it. */
const LEAN = 1 / Math.tan((40 * Math.PI) / 180), WALL_TOP = 1.3;
const FORMS: readonly { form: Form; name: string }[] = [{ form: STRAIGHT, name: 'Straight' }, { form: DIAGONAL, name: 'Diagonal' }, { form: CURVE, name: 'Small curve' }, { form: LARGE_CURVE, name: 'Large curve' }];
/** Those that can stand turned by 45 degrees and in no other form. */
const isPlain = (tool: WandTool) => tool === 'floor' || tool === 'door';
const SNAPS = 2.6; // how far a new turned floor looks for others and for diagonal walls to lie in line with
const CORNER = 0.42; // how near the mouse must come to a corner for a wall to go there
const SAYS_MS = 2600; // how long it says why a press did nothing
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
  const how = document.createElement('div');
  how.className = 'how'; how.setAttribute('role', 'toolbar'); how.setAttribute('aria-label', 'How it stands');
  const forms = FORMS.map(({ form, name }) => { const b = button(name, '', () => { wand.form = form; wand.turn = 0; show(); }); how.append(b); return { form, b }; });
  const turner = button('Turn', TURN, () => turnOn()); turner.className = 'turn'; how.append(turner);
  bar.innerHTML = TWIGS + STONES; bar.append(how, row);
  const says = document.createElement('div');
  says.id = 'build-says'; says.hidden = true; says.setAttribute('role', 'status');
  hud.prepend(says); hud.append(bar);
  const next = () => { const tools = TOOLS[wand.kit]; return tools[(tools.indexOf(wand.tool) + 1) % tools.length]!; };

  /** The next way to stand. A straight wall goes on to both diagonals, and they back to it. */
  const turnOn = () => {
    if (wand.tool !== 'take' && formFor(wand.tool, wand.form) !== wand.form) { wand.form = STRAIGHT; wand.turn = 0; }
    if (wand.tool === 'floor') { wand.form = wand.form ? STRAIGHT : DIAGONAL; wand.turn = 0; } else if (wand.form >= CURVE) wand.turn = (wand.turn + 1) % TURNS[wand.form];
    else if (wand.form === STRAIGHT) { wand.form = DIAGONAL; wand.turn = 0; } else if (wand.turn === 0) wand.turn = 1; else { wand.form = STRAIGHT; wand.turn = 0; }
    show();
  };
  /** A wall as it lies on the screen, for its button. */
  const pictureOf = (form: Form) => {
    const o = app.ground(0, 0), a = app.ground(100, 0), b = app.ground(0, 100), ax = (a.x - o.x) / 100, az = (a.z - o.z) / 100, bx = (b.x - o.x) / 100, bz = (b.z - o.z) / 100, whole = ax * bz - az * bx || 1;
    const turn = form === wand.form ? wand.turn : 0, onScreen = ({ x, z }: Spot) => ({ x: (x * bz - z * bx) / whole, y: (z * ax - x * az) / whole });
    if (wand.tool === 'floor') return floorPicture((form ? [[0, -1], [1, 0], [0, 1], [-1, 0]] : [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]).map(([x, z]) => onScreen({ x: x!, z: z! })));
    return formPicture(pathOf({ x: 0, z: 0, state: { form, turn } }, form >= CURVE ? 8 : 1).map(onScreen), isStone(wand.tool), form === CURVE ? 19 : 32);
  };
  const drawn = new Map<Element, string>();

  /** Where the mouse is on the screen. */
  let mouse: { x: number; y: number } | null = null;
  /** at: how far the row has come: a tile for floors, a corner for walls. */
  let drag: { id: number; at: Spot; from: Spot; turn: number } | null = null;
  const asked = new Map<string, number>();

  const people = () => [...app.game.people.values()].map(p => (p.id === app.game.you ? app.game.position : p.shown));
  const show = () => {
    wand.shown();
    if (TRAY) { bar.hidden = true; document.body.classList.toggle('building', wand.out); return; }
    bar.hidden = !wand.out;
    document.body.classList.toggle('building', wand.out);
    bar.dataset.kit = wand.kit;
    const { branch = 0, stone_wall = 0 } = app.game.bag;
    how.hidden = !isWall(wand.tool) && !isPlain(wand.tool);
    if (wand.out && !how.hidden) for (const { form, b } of forms) {
      b.hidden = formFor(wand.tool, form) !== form;
      b.setAttribute('aria-pressed', String(form === formFor(wand.tool, wand.form)));
      b.classList.toggle('poor', wand.tool !== 'take' && !holds(app.game.bag, costOf(wand.tool, form)));
      const picture = pictureOf(form);
      if (drawn.get(b) !== picture) { drawn.set(b, picture); b.innerHTML = picture; }
    }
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
    if (out) app.dropTool(); else { wand.aim = null; drag = null; said = null; }
    show();
  };
  Object.assign(wand, { turnOn, pictureOf, draw: () => { said = null; show(); } });
  const choose = (tool: WandTool) => { wand.tool = tool; said = null; show(); };
  /** What the last press that did nothing says, over the piece that it was for. */
  let said: { at: Spot; high: number; until: number } | null = null;
  /** Two different signs: a pale one for what is missing in the bag, and a red one for a place where it can't stand. */
  const say = (aim: Aim) => {
    if (!('build' in aim) || aim.done || aim.allowed) return;
    const { why, lacks, plan, build } = aim, { x, z } = app.game.position, own = why === SOMEONE_HERE && Math.hypot(plan.x - x, plan.z - z) < 1;
    const head = why ? 'Can’t go here' : 'Not enough materials', lines = [...(why ? [own ? 'You’re standing in the way' : why] : []), ...(lacks ? [lacks] : [])];
    says.innerHTML = `<b>${head}</b>${lines.map(line => `<span>${line}</span>`).join('')}`;
    says.classList.toggle('bad', why !== null);
    said = { at: { x: plan.x, z: plan.z }, high: build === 'floor' ? 0.3 : 1.55, until: performance.now() + SAYS_MS };
  };
  const refuse = (aim: Aim) => { say(aim); no(); says.classList.remove('no'); void says.offsetWidth; says.classList.add('no'); };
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
    return wallNear(at, 0.25) ?? floorAt(app.game.land, at);
  };
  /**
   * The corner that a turned floor at this point would lie around. Two of them have it inside, and they never fit beside each other.
   * It takes the one in line with the nearest turned floor or diagonal wall, or with `like`, and without any the nearer one.
   */
  const cornerFor = (at: Spot, like?: Spot): Spot => {
    const odd = ({ x, z }: Spot) => Math.abs(Math.round(x + z)) % 2, near = placeOf('floor', at.x, at.z, DIAGONAL), dx = at.x - near.x, dz = at.z - near.z;
    let line = like ? odd(like) : null, least = SNAPS;
    if (line === null) for (let tz = Math.floor(at.z) - 3; tz <= at.z + 3; tz++) for (let tx = Math.floor(at.x) - 3; tx <= at.x + 3; tx++) for (const t of app.game.land.thingsOn(tx, tz)) {
      const { grid } = thingInfo(t.kind), far = Math.hypot(t.x - at.x, t.z - at.z);
      if (far >= least || formOf(t.state) !== DIAGONAL || !(grid === 'edge' || (grid === 'floor' && isTurned(t)))) continue;
      least = far; line = grid === 'floor' ? odd(t) : 1 - odd(endsOf(t)[0]);
    }
    if (line === null || line === odd(near)) return near;
    return Math.abs(dx) > Math.abs(dz) ? { x: near.x + (Math.sign(dx) || 1), z: near.z } : { x: near.x, z: near.z + (Math.sign(dz) || 1) };
  };
  /** Where a piece is meant to go: a door on the wall under the mouse, a turned floor in line with others, and a diagonal wall along the side of a turned floor. */
  const meant = (at: Spot, tool: Exclude<WandTool, 'take'>, like?: Spot) => {
    const { land } = app.game, form = formFor(tool, wand.form);
    if (tool === 'door' || tool === 'stone_gate') {
      const under = pieceUnder(at), own = under && thingInfo(under.kind).grid === 'edge' ? under : undefined, stands = own && formOf(own.state);
      if (own && stands !== undefined && formFor(tool, stands) === stands) return { x: own.x, z: own.z, form: stands, turn: Number(own.state.turn) || 0 };
    }
    if (tool === 'floor' && form) return { ...cornerFor(at, like), form, turn: 0 };
    return { x: at.x, z: at.z, form, turn: (form === DIAGONAL ? sideIn(land, Math.floor(at.x), Math.floor(at.z)) : null) ?? wand.turn };
  };
  const aimAt = (at: Spot, tool = wand.tool, like?: Spot): Aim | null => {
    const { land, position, bag } = app.game;
    if (tool === 'take') { const thing = pieceUnder(at); return thing && inReach(position, thing) && (wand.kit === 'wand' || isStone(thing.kind)) ? { take: thing } : null; }
    const { x, z, form, turn } = meant(at, tool, like), place = placeFor(tool, x, z, form, turn);
    if (!inReach(position, place)) return null;
    const found = planOrWhy(land, people(), tool, x, z, form, turn), plan = typeof found === 'function' ? null : found, there = pieceAt(land, tool === 'floor' ? 'floor' : 'edge', place), filled = tool === 'floor' && !form && !there && land.cutOn(Math.floor(place.x), Math.floor(place.z)) !== undefined && floorParts(land.things.values()).some(p => p.x === place.x - 0.5 && p.z === place.z - 0.5);
    // A floor beside a slanting or curved wall has filled the tile up to it already.
    const done = filled || there?.kind === tool && (!place.form || (formOf(there.state) === place.form && Number(there.state.turn) === place.turn));
    const lacks = plan?.instead ? null : lacksFor(bag, tool, place.form);
    return { build: tool, plan: plan ?? place, allowed: plan !== null && !lacks, why: typeof found === 'function' ? found() : null, lacks, done };
  };
  /** Does it. Returns whether it could. */
  const act = (aim: Aim): boolean => {
    if ('build' in aim && (aim.done || !aim.allowed)) return aim.done;
    const { x, z } = 'take' in aim ? aim.take : aim.plan, key = `${'take' in aim ? 'take' : `${aim.build}${aim.plan.form ?? 0}${aim.plan.turn ?? 0}`} ${x} ${z}`, now = performance.now();
    if (now - (asked.get(key) ?? -Infinity) < FORGET_MS) return true;
    asked.set(key, now);
    app.ask('building', 'take' in aim ? { take: aim.take.id } : { build: aim.build, x, z, ...(aim.plan.form && { form: aim.plan.form, turn: aim.plan.turn }) });
    return true;
  };
  /** A row goes on past what is in its way, but says when the materials ran out. */
  const buildAt = (at: Spot, like?: Spot) => { const aim = aimAt(at, wand.tool, like); if (aim && act(aim)) said = null; else if (aim && 'build' in aim && aim.lacks && !aim.why) say(aim); };
  /** One step nearer along x or z, the longer way first. */
  const stepTo = ({ x, z }: Spot, to: Spot): Spot => (Math.abs(to.x - x) > Math.abs(to.z - z) ? { x: x + Math.sign(to.x - x), z } : { x, z: z + Math.sign(to.z - z) });
  /** Goes on with the row as the mouse moves. Floors follow its tiles. Walls follow the corners it comes near, so a shaky hand still draws a straight wall. */
  const drawTo = (now: Spot) => {
    if (!drag || !isRow(wand.tool)) return;
    if (isWall(wand.tool) && wand.form) {
      // A diagonal goes on from corner to corner in its own direction. Curves are put one at a time.
      if (wand.form !== DIAGONAL) return;
      const way = drag.turn ? 1 : -1, { at } = drag, on = Math.round(((now.x - at.x) + (now.z - at.z) * way) / 2);
      for (let i = 0; i < Math.min(200, Math.abs(on)); i++) { const { x, z } = drag.at; buildAt(drag.at = { x: x + Math.sign(on), z: z + Math.sign(on) * way }); }
      return;
    }
    const { from } = drag, steps = Math.min(200, Math.ceil(Math.hypot(now.x - from.x, now.z - from.z) / 0.2));
    drag.from = now;
    for (let i = 1; i <= steps; i++) {
      const p = { x: from.x + (now.x - from.x) * i / steps, z: from.z + (now.z - from.z) * i / steps };
      if (wand.tool === 'floor' && formFor('floor', wand.form)) {
        const to = cornerFor(p, drag.at);
        if (drag.at.x !== to.x || drag.at.z !== to.z) buildAt(drag.at = to, to);
        continue;
      }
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
    if (wand.tool === 'floor' && formFor('floor', wand.form)) return cornerFor(at);
    if (wand.tool === 'floor' || wand.form) return placeOf('floor', at.x, at.z);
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
    if (act(aim)) said = null; else refuse(aim);
    if (e.button === 0) { drag = { id: e.pointerId, at: startAt(at), from: at, turn: ('build' in aim && aim.plan.turn) || 0 }; canvas.setPointerCapture(e.pointerId); }
  }, true);
  window.addEventListener('pointermove', e => {
    mouse = e.pointerType === 'mouse' && (e.target === canvas || drag) ? { x: e.clientX, y: e.clientY } : null;
    if (drag?.id === e.pointerId) { e.stopImmediatePropagation(); drawTo(app.ground(e.clientX, e.clientY)); }
  }, true);
  for (const name of ['pointerup', 'pointercancel'] as const) window.addEventListener(name, e => { if (drag?.id === e.pointerId) { e.stopImmediatePropagation(); drag = null; } }, true);
  window.addEventListener('blur', () => { drag = null; });

  /** The doors that were shut a moment ago, so that one is heard as it opens. */
  let shut: Set<number> | null = null;
  return {
    welcome() { asked.clear(); hold(false); shut = null; },
    changed() {
      show();
      const doors = [...app.game.land.things.values()].filter(t => t.kind === 'door' || t.kind === 'stone_gate');
      for (const door of doors) if (door.state.open && shut?.has(door.id)) soundFiles.at('door', app.game, door);
      shut = new Set(doors.filter(d => !d.state.open).map(d => d.id));
    },
    key(code) {
      if (!wand.out) return false;
      if (code === 'KeyR') { choose(next()); return true; }
      if (code === 'KeyT' && !how.hidden) { turnOn(); return true; }
      if (code === 'KeyQ') { wand.stop(); return true; }
      return false;
    },
    tap(x, z) {
      const aim = wand.out ? aimAt({ x, z }) : null;
      if (!aim) return false;
      if (act(aim)) said = null; else refuse(aim);
      return true;
    },
    frame() {
      const kit = app.held === 'stone_wall' ? 'stone' : 'wand', out = (kit === 'stone' || app.held === 'builders_wand') && !busy();
      if (out && kit !== wand.kit) { wand.kit = kit; choose(TOOLS[kit][0]!); }
      if (out !== wand.out) hold(out);
      if (said && performance.now() > said.until) said = null;
      app.pin(says, said ? { x: said.at.x, y: said.high, z: said.at.z } : null);
      wand.aim = wand.out && mouse ? aimAt(app.ground(mouse.x, mouse.y)) : null;
    },
  };
};
