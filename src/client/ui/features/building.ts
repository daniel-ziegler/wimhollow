// The builder's wand: take it in hand with B or its slot, choose a wall, floor or door, and press the ground. A stone wall in hand does the same with stone walls and gates. The only text comes when a press does nothing: whether materials are missing or the piece can't stand there, and why.
// Above them is how a wall stands: straight, slanting, or curved, small or large. Floors and doors stand straight or turned by 45 degrees. T turns it, and so does the button for it on a touch screen.
// A mouse draws a row of walls or floors while you hold it, and its right button takes one back. R goes on to the next piece, and Q leaves, as B and Escape do. On a touch screen each tap is one piece, and holding still walks.
import { costOf, costOver, formFor, isPiece, inReach, isStone, isWall, lacksFor, NEAR_PUZZLE, onOthers, PIECES, placeFor, planOrWhy, puzzleRoom, STONE_PIECES } from '../../../rules/features/building-plan';
import { DECK, finishFor, finishOf, isSame, styleOf, type Finish } from '../../../rules/house';
import { awayAt, facingOf, fallOf, isGap, Roofs } from '../../../rules/roofs';
import { furnishing } from '../../furnishing';
import { roofsAway, roofsPast, storiesAway } from '../../view/things';
import { LOW, roofHigh, TALL } from '../../view/house';
import { low } from '../../view/low';
import { builtAt, floorHigh } from '../../view/decks';
import { exitsOf, isOn, riseAt, STORY, storyOf, TOP_STORY } from '../../../rules/flights';
import { holds, listItems, type Items } from '../../../rules/items';
import { edgeAt, flightAt, floorAt, isTurned, pieceAt, placeOf, sideIn, SOMEONE_HERE, whyStay } from '../../../rules/spots';
import { nearestOn, thingInfo, type Thing } from '../../../rules/things';
import { floorParts, withBelow } from '../../../rules/floor-parts';
import { angleOf, CURVE, DIAGONAL, endsOf, formOf, isAslant, LARGE_CURVE, meets, pathOf, plainOf, STRAIGHT, TURNS, type Form } from '../../../rules/wall-forms';
import { TRAY, wand, type Aim, type Built, type WandTool } from '../../building';
import { halvesOf, isSlantedHere, middleFor, otherHalf } from '../../long-walls';
import { firstRoom, roomNow } from '../../first-room';
import { soundFiles } from '../../sound-files';
import { whyHere } from '../../old-puzzles';
import { closedGround, ROOF_TURNED, WALL_TURNED, whyRed } from '../why-red';
import './building.css';
import { floorPicture, formPicture, PICTURES, STONES, TURN, TWIGS } from './building-pictures';
import type { StartScreen } from './screen';

interface Spot { x: number; z: number }
const TOOLS: Record<typeof wand.kit, readonly WandTool[]> = { wand: [...PIECES, 'take'], stone: [...STONE_PIECES, 'take'] };
/** Those that a mouse draws a row of. */
const isRow = (tool: WandTool) => tool === 'wall' || tool === 'stone_wall' || isFlat(tool);
/** Those that can slant over a whole square, see long-walls.ts. */
const isLongKind = (tool: WandTool) => tool === 'wall' || tool === 'stone_wall' || tool === 'door';
const isFlat = (tool: WandTool) => tool === 'floor' || tool === 'roof';
const NAMES: Record<WandTool, string> = { wall: 'Wall', floor: 'Floor', door: 'Door', stone_wall: 'Stone wall', stone_gate: 'Gate', stairs: 'Stairs', roof: 'Roof', take: 'Take back' };
/** The view looks down at 40 degrees, so a point this high hides the ground this many tiles behind it. */
const LEAN = 1 / Math.tan((40 * Math.PI) / 180), WALL_TOP = TALL - 0.05;
const FORMS: readonly { form: Form; name: string }[] = [{ form: STRAIGHT, name: 'Straight' }, { form: DIAGONAL, name: 'Diagonal' }, { form: CURVE, name: 'Small curve' }, { form: LARGE_CURVE, name: 'Large curve' }];
/** Those that can stand turned by 45 degrees and in no other form. */
const isPlain = (tool: WandTool) => tool === 'floor' || tool === 'door';
/** After how many eighths of a turn what goes on a roof looks the same. A stovepipe is round. */
export const TOP_WAYS: { readonly [C in NonNullable<Finish['cut']>]?: number } = { dormer: 8, chimney: 2, brick: 4, pipe: 1 };
const SNAPS = 2.6; // how far a new turned floor looks for others and for diagonal walls to lie in line with
const BEGINS = 2.1; // how far from the mouse the first floor of a story may go to begin at the stairs
const NEARBY = [0.15, 0.3, 0.45, 0.6]; // how far from the mouse open ground still counts as meant, for a floor
const CORNER = 0.42; // how near the mouse must come to a corner for a wall to go there
const SAYS_MS = 5000; // how long it says why a press did nothing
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
  const buttons = (Object.keys(NAMES) as WandTool[]).map(tool => { const b = button(NAMES[tool], tool in PICTURES ? PICTURES[tool as keyof typeof PICTURES] : '', () => choose(tool)); row.append(b); return { tool, b }; });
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

  /** With the tray everything keeps the way it stands until it is rotated, by 45 degrees each time. */
  const rotate = () => {
    if (wand.tool === 'take') return;
    if (isWall(wand.tool) && wand.form >= CURVE) {
      const plain = plainOf(wand.form), to = (wand.turn * 2 + (isAslant(wand.form) ? 0 : 1)) % 8;
      wand.form = to % 2 ? plain + 2 as Form : plain; wand.turn = Math.ceil(to / 2) % 4;
    } else {
      const top = wand.tool === 'roof' && wand.finish.cut ? TOP_WAYS[wand.finish.cut] : undefined, ways = top ?? (wand.tool === 'stairs' ? 8 : wand.tool === 'floor' || (wand.tool === 'roof' && !wand.finish.gable) ? 2 : 4), gate = wand.tool === 'stone_gate', now = (wand.form === DIAGONAL && !gate ? 1 : 0) + wand.turn * 2, to = (now + (gate ? 2 : 1)) % ways;
      wand.form = to % 2 ? DIAGONAL : STRAIGHT; wand.turn = to >> 1;
    }
    show();
  };
  /** The next way to stand. A straight wall goes on to both diagonals, and they back to it. */
  const turnOn = () => {
    if (TRAY) { rotate(); return; }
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
    return formPicture(pathOf({ x: 0, z: 0, state: { form, turn } }, form >= CURVE ? 8 : 1).map(onScreen), isStone(wand.tool), plainOf(form) === CURVE ? 19 : 32);
  };
  const drawn = new Map<Element, string>();

  /** Where the mouse is on the screen. */
  let mouse: { x: number; y: number } | null = null;
  /** at: how far the row has come: a tile for floors, a corner for walls. */
  let drag: { id: number; at: Spot; from: Spot; turn: number } | null = null;
  const asked = new Map<string, number>();

  /** The story that you are on, where everything goes that you build, and how high you are over its floor on stairs. */
  const story = () => app.game.position.story ?? 0, here = () => app.game.land.on(story());
  const rise = () => { const { x, z } = app.game.position; return builtAt(x, z, story()) - story() * STORY; };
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
  Object.assign(wand, { turnOn, pictureOf, roofAt: (x: number, y: number) => shownUnder(app.ground(x, y))?.kind === 'roof', draw: () => { said = null; show(); } });
  const choose = (tool: WandTool) => { wand.takesRoofs = wand.tool === 'roof'; wand.takesWalls = wand.walling; wand.tool = tool; said = null; show(); };
  /** The ground of the puzzle that is too close. */
  let ring: typeof closedGround.at = null;
  const puzzleAt = ({ x, z }: Spot) => {
    let found: typeof ring = null, least = Infinity;
    for (const kind of ['garden', 'cairns'] as const) for (const t of app.game.land.ofKind(kind)) { const radius = puzzleRoom(app.game.land, t), far = Math.hypot(t.x - x, t.z - z) - radius; if (radius && far < least) { least = far; found = { x: t.x, z: t.z, radius }; } }
    return found;
  };
  const middleOf = ({ plan, also }: Built): Spot => (also ? { x: (plan.x + also.plan.x) / 2, z: (plan.z + also.plan.z) / 2 } : { x: plan.x, z: plan.z });
  /** What the last press that did nothing says, over the piece that it was for. */
  let said: { at: Spot; high: number; until: number } | null = null;
  /** Two different signs: a pale one for what is missing in the bag, and a red one for a place where it can't stand. */
  const say = (aim: Aim) => {
    if ('take' in aim) { if (!aim.why) return; const { x, z, kind } = aim.take; says.innerHTML = `<b>Can’t take it back</b>${whyRed(aim.why)}`; says.classList.add('bad'); said = { at: { x, z }, high: (kind === 'floor' ? 0.3 : TALL - 0.25) + (storyOf(aim.take) - story()) * STORY, until: performance.now() + SAYS_MS }; return; }
    if (aim.done || aim.allowed) return;
    const { why, lacks, plan, build } = aim, { x, z } = app.game.position, own = why === SOMEONE_HERE && Math.hypot(plan.x - x, plan.z - z) < 1;
    const head = why ? 'Can’t go here' : 'Not enough materials', lines = [...(why ? [whyRed(own ? 'You’re standing in the way' : whyHere(app.game, why, plan))] : []), ...(lacks ? [`<span>${lacks}</span>`] : [])];
    says.innerHTML = `<b>${head}</b>${lines.join('')}`;
    says.classList.toggle('bad', why !== null);
    ring = why === NEAR_PUZZLE ? puzzleAt(plan) : null;
    said = { at: middleOf(aim), high: aim.loose ? 3.2 : build === 'floor' || build === 'stairs' ? 0.3 : TALL + 0.2, until: performance.now() + SAYS_MS };
  };
  let wide = 0, told = '';
  /** Where only a rotation is missing, it says so without a press, because nothing turns by itself. */
  const tellMisfit = () => {
    const { aim } = wand;
    if (!aim || !('build' in aim) || !aim.misfit) { told = ''; return; }
    const until = performance.now() + 150;
    if (told !== aim.why || !said) { say(aim); says.hidden = false; wide = says.offsetWidth; told = aim.why!; }
    if (said) { said.at = middleOf(aim); said.until = until; }
  };
  const refuse = (aim: Aim) => { say(aim); says.hidden = false; wide = says.offsetWidth; no(); says.classList.remove('no'); void says.offsetWidth; says.classList.add('no'); };
  const no = () => { bar.classList.remove('no'); void bar.offsetWidth; bar.classList.add('no'); };

  /** The wall or door this close to a point on the ground. */
  const wallNear = (at: Spot, close: number, fits: (wall: Thing) => boolean = () => true, land = here()): Thing | undefined => {
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const t of land.thingsOn(Math.floor(at.x) + dx, Math.floor(at.z) + dz)) {
      const on = nearestOn(t, at);
      if (thingInfo(t.kind).grid === 'edge' && Math.hypot(on.x - at.x, on.z - at.z) < close && fits(t)) return t;
    }
    return undefined;
  };
  /** The place this much higher or lower that shows at the same point of the screen. */
  const shifted = (at: Spot, up: number): Spot => {
    const a = app.ground(0, 0), b = app.ground(0, 10), back = (up * LEAN) / (Math.hypot(b.x - a.x, b.z - a.z) || 1);
    return { x: at.x + (b.x - a.x) * back, z: at.z + (b.z - a.z) * back };
  };
  /** The roof that shows at a point of the screen, or the tile that would show there if it were laid: where that is on it, seen from above. Roofs are higher in their middle, so it looks down along the line of sight. */
  const roofUnder = (at: Spot, laying: boolean, level = story()): { at: Spot; roof?: Thing } | null => {
    const land = here(), own = rise() - (level - story()) * STORY, there = [...land.ofKind('roof')].filter(t => storyOf(t) === level && !roofsPast.has(t) && (laying || !roofsAway.includes(t))), roofs = new Roofs(there), form = laying ? formFor('roof', wand.form) : STRAIGHT, would = new Map<string, { tile: Thing; roofs: Roofs }>();
    if (!laying && !there.length) return null;
    for (let up = roofHigh('thatch', there.length ? 7 : 1); up > WALL_TOP; up -= 0.05) {
      const p = shifted(at, up - own), roof = roofs.over(p.x, p.z, level), raised = land.raises > 0 && floorHigh(p.x, p.z, 0) > 0 ? DECK : 0;
      if (roof) { if (up - raised <= roofHigh(styleOf(roof.state), awayAt(roofs, roof, p))) return { at: p, roof }; continue; }
      if (!laying) continue;
      const to = form ? cornerFor(p) : placeOf('roof', p.x, p.z), key = `${to.x},${to.z}`;
      let one = would.get(key);
      if (!one) { const tile: Thing = { id: -1, kind: 'roof', x: to.x, z: to.z, state: { turn: wand.turn, form, story: story(), ...wand.finish } }; would.set(key, one = { tile, roofs: new Roofs([...there, tile]) }); }
      if (up - raised <= roofHigh(wand.finish.style, awayAt(one.roofs, one.tile, p))) return { at: p };
    }
    return null;
  };
  /** The roof of any story at a point of the screen. What goes on roofs can go on all of them, wherever you stand, and the highest is in front. */
  const anyRoof = (at: Spot): { at: Spot; roof: Thing } | null => {
    for (let level = TOP_STORY; level >= 0; level--) { const seen = roofUnder(at, false, level); if (seen?.roof) return { at: seen.at, roof: seen.roof }; }
    return null;
  };
  /** Which way a roof window or a chimney in hand looks, in eighths of a turn, and whether a tile of roof fits that. */
  const topWay = () => wand.turn * 2 + (wand.form === DIAGONAL ? 1 : 0);
  const fitsRoof = (roofs: Roofs, roof: Thing) => { const { cut } = wand.finish; return !(cut === 'dormer' && fallOf(roofs, roof) === null) && (facingOf(roofs, roof) - topWay() + 8) % (cut && TOP_WAYS[cut] || 8) === 0; };
  /** The tile of roof that a window or a chimney is meant for. A window takes the nearest slope, because it can't be on the ridge or a corner. */
  const roofFor = (at: Spot, cut: Finish['cut']): Thing | null => {
    const seen = anyRoof(at);
    if (TRAY && seen) {
      // It keeps its angle, so it goes to a slope close by that fits it, if there is one.
      const level = storyOf(seen.roof), roofs = new Roofs([...app.game.land.ofKind('roof')].filter(t => storyOf(t) === level)), fits = (roof: Thing) => fitsRoof(roofs, roof);
      if (fits(seen.roof) || cut !== 'dormer') return seen.roof;
      for (const far of fallOf(roofs, seen.roof) === null ? [0.3, 0.6, 0.9, 1.2] : [0.3, 0.6]) for (let i = 0; i < 12; i++) { const roof = roofs.over(seen.at.x + Math.cos(i * Math.PI / 6) * far, seen.at.z + Math.sin(i * Math.PI / 6) * far, level); if (roof && fits(roof)) return roof; }
      return seen.roof;
    }
    if (!seen || cut !== 'dormer') return seen?.roof ?? null;
    const level = storyOf(seen.roof), roofs = new Roofs([...app.game.land.ofKind('roof')].filter(t => storyOf(t) === level && !roofsPast.has(t)));
    if (fallOf(roofs, seen.roof) !== null) return seen.roof;
    for (const far of [0.3, 0.6, 0.9, 1.2]) for (let i = 0; i < 12; i++) { const roof = roofs.over(seen.at.x + Math.cos(i * Math.PI / 6) * far, seen.at.z + Math.sin(i * Math.PI / 6) * far, level); if (roof && fallOf(roofs, roof) !== null) return roof; }
    return seen.roof;
  };
  /** What the mouse is over, from the ground at your own height there: the top of a raised floor or the ground, and for a roof the height of the walls. */
  const under = (at: Spot, tool: WandTool): Spot => {
    const own = rise(), land = here(), decked = (p: Spot) => land.raises > 0 && floorHigh(p.x, p.z, 0) > 0;
    if (tool === 'roof') { const seen = roofUnder(at, true); if (seen) return seen.at; const up = shifted(at, WALL_TOP - own), raised = shifted(at, WALL_TOP + DECK - own); return decked(raised) ? raised : up; }
    if (!land.raises) return own ? shifted(at, -own) : at;
    const up = shifted(at, DECK - own);
    return decked(up) ? up : own ? shifted(at, -own) : at;
  };
  /** The piece that is drawn at a point of the screen, if `at` is the ground under that point. Walls stand in front of the ground behind them. */
  const pieceUnder = (at: Spot): Thing | undefined => {
    const land = here(), own = rise(), top = roofUnder(at, false)?.roof;
    // Not the roof that is away because you are under it.
    if (top) return top;
    for (let up = WALL_TOP + (land.raises ? DECK : 0) - own; up >= 0; up -= 0.08) {
      const wall = wallNear(shifted(at, up), 0.13);
      if (wall && !(up > LOW && low.ids.has(wall.id))) return wall;
      // The steps of stairs, at the height of the one under the mouse.
      const on = shifted(at, up), stairs = [...land.flights].find(t => storyOf(t) === story() && isOn(t, on) && riseAt(t, on) * STORY >= up + own - 0.12);
      if (stairs && up + own > 0.1) return stairs;
    }
    return wallNear(at, 0.25) ?? floorAt(land, under(at, 'floor'));
  };
  /** What to take back at a point of the screen: whatever shows there, on any story. It looks down along the line of sight, so the first thing that it meets is in front. */
  const shownUnder = (at: Spot): Thing | undefined => {
    const { land } = app.game, eye = story() * STORY + rise(), away = new Set([...roofsAway, ...roofsPast]), roofs: Thing[][] = Array.from({ length: TOP_STORY + 1 }, () => []), raised = land.raises > 0 ? DECK : 0, decked = (p: Spot) => raised > 0 && floorHigh(p.x, p.z, 0) > 0;
    let highest = 0;
    for (const t of land.things.values()) if (isPiece(t.kind) && !storiesAway.has(t.id)) { const on = storyOf(t); highest = Math.max(highest, on); if (t.kind === 'roof' && !away.has(t)) roofs[on]?.push(t); }
    const laid = roofs.map(all => (all.length ? new Roofs(all) : null)), shows = (t: Thing | undefined) => (t && !storiesAway.has(t.id) ? t : undefined), tops = laid.map((all, on) => (all ? on * STORY + roofHigh('thatch', 7) + raised : 0));
    for (let high = Math.max(highest * STORY + WALL_TOP + raised, ...tops), step = 0.06; high >= 0; high -= step) {
      const p = shifted(at, high - eye);
      for (let on = highest; on >= 0; on--) {
        const up = high - on * STORY, lift = on ? 0 : raised, roof = up > WALL_TOP ? laid[on]?.over(p.x, p.z, on) : undefined;
        if (roof && up - (lift && decked(p) ? lift : 0) <= roofHigh(styleOf(roof.state), awayAt(laid[on]!, roof, p))) return roof;
        if (up < 0 || up > WALL_TOP + lift) continue;
        const level = land.on(on), wall = shows(wallNear(p, 0.13, undefined, level));
        if (wall && !(up > LOW && low.ids.has(wall.id))) return wall;
        const stairs = up > 0.1 ? [...land.flights].find(t => storyOf(t) === on && isOn(t, p) && riseAt(t, p) * STORY >= up - 0.12) : undefined;
        if (shows(stairs)) return stairs;
        if (!on || up >= step) continue;
        const flat = shifted(at, on * STORY - eye), found = shows(wallNear(flat, 0.25, undefined, level)) ?? shows(floorAt(level, flat));
        if (found) return found;
      }
    }
    const ground = land.on(0), flat = shifted(at, -eye), deck = shifted(at, DECK - eye);
    return wallNear(flat, 0.25, undefined, ground) ?? floorAt(ground, decked(deck) ? deck : flat);
  };
  /** With the tray a door or a window keeps its angle, and only walls that go the same way fit it. */
  const isPane = (tool: WandTool) => tool === 'wall' && wand.finish.pane;
  const ownAngle = (tool: WandTool) => angleOf(isPane(tool) ? (wand.form === DIAGONAL ? DIAGONAL : STRAIGHT) : formFor(tool, wand.form), wand.turn);
  const fitsWall = (tool: WandTool, wall: Thing) => angleOf(formOf(wall.state), Number(wall.state.turn) || 0) === ownAngle(tool) && (isPane(tool) ? wall.kind === 'wall' : formFor(tool, formOf(wall.state)) === formOf(wall.state));
  /** The wall at a point of the screen that fits what is in hand, also behind one that doesn't. */
  const wallFor = (at: Spot, tool: WandTool): Thing | undefined => {
    const own = rise(), fits = (wall: Thing) => fitsWall(tool, wall);
    for (let up = WALL_TOP + (here().raises ? DECK : 0) - own; up >= 0; up -= 0.08) { const wall = wallNear(shifted(at, up), 0.13, t => fits(t) && !(up > LOW && low.ids.has(t.id))); if (wall) return wall; }
    return wallNear(at, 0.25, fits);
  };
  /** Whether the wall at a point of the screen would fit it after a rotation. */
  const isMisfit = (at: Spot, tool: WandTool) => { const wall = pieceUnder(at); return wall !== undefined && (isPane(tool) ? wall.kind === 'wall' : wall.kind === (tool === 'door' ? 'wall' : tool === 'stone_gate' ? 'stone_wall' : '') && formFor(tool, formOf(wall.state)) === formOf(wall.state)) && !fitsWall(tool, wall); };
  /**
   * The corner that a turned floor at this point would lie around. Two of them have it inside, and they never fit beside each other.
   * It takes the one in line with the nearest turned floor or diagonal wall, for a floor the floor first, or with `like`, and without any the nearer one.
   */
  const cornerFor = (at: Spot, like?: Spot, floor = false): Spot => {
    const odd = ({ x, z }: Spot) => Math.abs(Math.round(x + z)) % 2, near = placeOf('floor', at.x, at.z, DIAGONAL), dx = at.x - near.x, dz = at.z - near.z;
    if (floor && !like) {
      // A floor that is there, or else the one in line with the nearest floor that no wall parts from here, so that they become one (rules/floor-lines.ts).
      const there = floorAt(here(), at);
      if (there && isTurned(there)) return { x: there.x, z: there.z };
      let close: Spot | null = null, nearest = SNAPS;
      for (let tz = Math.floor(at.z) - 3; tz <= at.z + 3; tz++) for (let tx = Math.floor(at.x) - 3; tx <= at.x + 3; tx++) for (const t of here().thingsOn(tx, tz)) if (t.kind === 'floor' && isTurned(t)) {
        const far = Math.hypot(t.x - at.x, t.z - at.z);
        if (far < nearest && far > 0.05 && !crosses(at, (t.x - at.x) / far, (t.z - at.z) / far, far - 0.05)) { nearest = far; close = { x: t.x, z: t.z }; }
      }
      if (close) like = close;
    }
    let line = like ? odd(like) : null, least = SNAPS;
    // Upstairs, before anything stands there, the story below says it.
    for (const land of story() ? [here(), app.game.land.on(story() - 1)] : [here()]) if (line === null) for (let tz = Math.floor(at.z) - 3; tz <= at.z + 3; tz++) for (let tx = Math.floor(at.x) - 3; tx <= at.x + 3; tx++) for (const t of land.thingsOn(tx, tz)) {
      const { grid } = thingInfo(t.kind), far = Math.hypot(t.x - at.x, t.z - at.z);
      if (far >= least || t.kind === 'stairs' || formOf(t.state) !== DIAGONAL || !(grid === 'edge' || ((grid === 'floor' || grid === 'roof') && isTurned(t)))) continue;
      least = far; line = grid !== 'edge' ? odd(t) : 1 - odd(endsOf(t)[0]);
    }
    if (line === null || line === odd(near)) return near;
    return Math.abs(dx) > Math.abs(dz) ? { x: near.x + (Math.sign(dx) || 1), z: near.z } : { x: near.x, z: near.z + (Math.sign(dz) || 1) };
  };
  /** Where a piece is meant to go: a door on the wall under the mouse, a turned floor in line with others, and a diagonal wall along the side of a turned floor. */
  const meant = (at: Spot, tool: Exclude<WandTool, 'take'>, like?: Spot, seen = at) => {
    const land = here(), form = isPane(tool) && TRAY ? (wand.form === DIAGONAL ? DIAGONAL : STRAIGHT) : formFor(tool, wand.form);
    if (TRAY && (tool === 'door' || tool === 'stone_gate' || isPane(tool))) {
      const wall = wallFor(seen, tool);
      if (wall) return { x: wall.x, z: wall.z, form: formOf(wall.state), turn: Number(wall.state.turn) || 0 };
    }
    else if (tool === 'door' || tool === 'stone_gate') {
      const found = pieceUnder(seen), own = found && thingInfo(found.kind).grid === 'edge' ? found : undefined, stands = own && formOf(own.state);
      if (own && stands !== undefined && formFor(tool, stands) === stands) return { x: own.x, z: own.z, form: stands, turn: Number(own.state.turn) || 0 };
    }
    // A window on the wall under the mouse, however that stands.
    if (!TRAY && isPane(tool)) {
      const found = pieceUnder(seen), { x, z, state } = found?.kind === 'wall' ? found : { ...at, state: {} as Thing['state'] };
      return { x, z, form: formOf(state), turn: Number(state.turn) || 0 };
    }
    if (isFlat(tool) && form) return { ...cornerFor(at, like, tool === 'floor'), form, turn: tool === 'roof' ? wand.turn : 0 };
    if (TRAY && thingInfo(tool).grid === 'edge') return form ? { ...at, form, turn: wand.turn } : { ...(wand.turn % 2 ? { x: Math.round(at.x), z: Math.floor(at.z) + 0.5 } : { x: Math.floor(at.x) + 0.5, z: Math.round(at.z) }), form, turn: wand.turn % 2 };
    // Without the tray a diagonal wall turns along the side of a turned floor. With it only stairs get here, and they keep their way until R rotates them.
    return { x: at.x, z: at.z, form, turn: (!TRAY && form === DIAGONAL ? sideIn(land, Math.floor(at.x), Math.floor(at.z)) : null) ?? wand.turn };
  };
  /** Whether a wall stands between a spot and the one this far from it. */
  const crosses = (from: Spot, dx: number, dz: number, far: number) => {
    for (let ox = -2; ox <= 2; ox++) for (let oz = -2; oz <= 2; oz++) for (const t of here().thingsOn(Math.floor(from.x) + ox, Math.floor(from.z) + oz)) if (thingInfo(t.kind).grid === 'edge') { const at = meets(t, from, dx, dz); if (at !== null && at <= far) return true; }
    return false;
  };
  /** exact: a place in a row, and not one that the mouse is over. */
  const aimAt = (at: Spot, tool = wand.tool, like?: Spot, exact = false): Aim | null => {
    const aim = aimFor(at, tool, like, exact);
    // Over a floor that is there already, a bit of open ground close by is meant. A narrow one would be hard to hit otherwise.
    if (tool === 'floor' && !exact && !like && aim && 'build' in aim && aim.done) {
      const from = under(at, tool);
      for (const far of NEARBY) for (let i = 0; i < 12; i++) {
        const dx = Math.cos(i * Math.PI / 6), dz = Math.sin(i * Math.PI / 6), to = { x: from.x + dx * far, z: from.z + dz * far };
        if (floorAt(here(), to) || crosses(from, dx, dz, far)) continue;
        const next = aimFor(to, tool, undefined, true);
        if (next && 'build' in next && !next.done && !next.why) return next;
      }
    }
    // Over a roof that is there already, a gap right beside the mouse is meant.
    if (tool === 'roof' && !exact && !like && !wand.finish.cut && aim && 'build' in aim && aim.done) {
      const from = under(at, tool), roofs = new Roofs([...here().ofKind('roof')].filter(t => storyOf(t) === story() && !roofsPast.has(t)));
      for (const far of [...NEARBY, 0.8, 1]) for (let i = 0; i < 12; i++) {
        const to = { x: from.x + Math.cos(i * Math.PI / 6) * far, z: from.z + Math.sin(i * Math.PI / 6) * far };
        if (roofs.over(to.x, to.z, story())) continue;
        const form = formFor(tool, wand.form), { x, z } = form ? cornerFor(to) : placeOf('roof', to.x, to.z);
        if (!isGap(roofs, { x, z, state: { turn: wand.turn, form, story: story() } })) continue;
        const next = aimFor(to, tool, undefined, true);
        if (next && 'build' in next && !next.done && !next.why) return next;
      }
    }
    // The first floor of a story begins at the stairs, so near them it goes there by itself.
    if (tool !== 'floor' || exact || !aim || !('build' in aim) || !aim.why || !story()) return aim;
    const { plan } = aim, far = (p: Spot) => Math.hypot(p.x - plan.x, p.z - plan.z);
    for (const t of app.game.land.flights) if (storyOf(t) === story() - 1) {
      const exits = exitsOf(t, formOf(t.state) ? Math.SQRT1_2 : 0.5);
      if (exits.some(at => floorAt(here(), at))) continue;
      for (const at of exits.filter(p => far(p) < BEGINS).sort((a, b) => far(a) - far(b))) { const first = aimFor(at, tool, undefined, true); if (first && 'build' in first && !first.why) return first; }
    }
    return aim;
  };
  /**
   * With the tray, one that slants in a turned house is two walls or doors in line (long-walls.ts), and both go up, change and come off together.
   * In a row `at` is the middle of such a piece, which is a corner of the grid. Single walls are never there.
   */
  const aimFor = (at: Spot, tool: WandTool, like?: Spot, exact = false): Aim | null => {
    const first = aimOne(at, tool, like, exact);
    if (!TRAY || !first) return first;
    if ('take' in first) {
      const other = otherHalf(app.game.land.on(storyOf(first.take)), first.take);
      // What differs in the two comes off by itself.
      return other && other.kind === first.take.kind && isSame(finishOf(other.state), finishOf(first.take.state)) && inReach(app.game.position, other) ? { ...first, also: other } : first;
    }
    if (!isLongKind(tool)) return first;
    const stands = (tool === 'door' || wand.finish.pane) && !exact ? wallFor(at, tool) : undefined, one = stands && thingInfo(stands.kind).grid === 'edge' ? stands : undefined;
    let places: readonly Spot[];
    if (one) { const other = otherHalf(here(), one); if (!other) return first; places = [one, other]; } else {
      const middle = wand.finish.pane && tool === 'wall' ? null : longAt(exact ? at : under(at, tool), exact);
      if (!middle) return first;
      places = halvesOf(middle, wand.turn);
    }
    const turn = one ? Number(one.state.turn) || 0 : wand.turn % 2, both = places.map(p => aimOne(p, tool, undefined, true, { x: p.x, z: p.z, form: STRAIGHT, turn })) as (Built | null)[];
    if (!both[0] || !both[1]) return null;
    const open = (both as Built[]).filter(half => !half.done), [a, b] = open;
    if (!a || !b) return a ?? both[0];
    const cost: Items = { ...a.cost };
    for (const [item, many] of listItems(b.cost)) cost[item] = (cost[item] ?? 0) + many;
    const why = a.why ?? b.why, lacks = lacksFor(app.game.bag, cost);
    // With a wall there that goes another way, it says to rotate it.
    const misfit = why !== null && !exact && isMisfit(at, tool);
    return { ...a, misfit, why: misfit ? WALL_TURNED : why, lacks, cost, allowed: !why && !lacks, also: b };
  };
  /** The middle of the long piece that goes here, or null where a single one does. The outline of the first room is made of single ones. */
  const longAt = (at: Spot, exact = false): Spot | null => {
    if (!TRAY || !isLongKind(wand.tool) || wand.form) return null;
    if (exact) return at.x % 1 === 0 && at.z % 1 === 0 ? at : null;
    return firstRoom.outline || !isSlantedHere(here(), at) ? null : middleFor(here(), at, wand.turn, cornerFor(at));
  };
  const aimOne = (at: Spot, tool: WandTool, like?: Spot, exact = false, fixed?: ReturnType<typeof meant>): Aim | null => {
    const { position, bag } = app.game, over = tool === 'roof' && wand.finish.cut ? roofFor(at, wand.finish.cut) : null, level = over ? storyOf(over) : story(), land = app.game.land.on(level);
    if (tool === 'take') { const thing = shownUnder(at); return thing && inReach(position, thing) && (wand.kit === 'wand' || isStone(thing.kind)) ? { take: thing, why: whyStay(app.game.land, people(), thing)?.() ?? null } : null; }
    // What goes on a wall or a roof and doesn't fit the one there keeps its angle, and says so.
    const refused = ((): { why: string; misfit: boolean; away?: number } | null => {
      if (!TRAY) return null;
      if (tool === 'roof' && wand.finish.cut) {
        if (!over) return { why: 'This goes on a roof', misfit: false, away: 0.5 };
        const roofs = new Roofs([...land.ofKind('roof')].filter(t => storyOf(t) === level)), slopes = wand.finish.cut !== 'dormer' || fallOf(roofs, over) !== null;
        return fitsRoof(roofs, over) ? null : { why: slopes ? ROOF_TURNED : 'A window needs a slope, not the ridge or a corner', misfit: slopes, away: Math.round(awayAt(roofs, over, over) * 2) / 2 };
      }
      if (!isPane(tool)) return null;
      const spot = fixed ?? meant(exact ? at : under(at, tool), 'wall', like, at), wall = pieceAt(land, 'edge', placeFor('wall', spot.x, spot.z, spot.form, spot.turn));
      if (wall && fitsWall(tool, wall)) return null;
      const misfit = isMisfit(at, tool);
      return { why: misfit ? WALL_TURNED : 'This goes on a wall', misfit };
    })();
    const to = over ? { x: over.x, z: over.z, form: formOf(over.state), turn: Number(over.state.turn) || 0 } : fixed ?? meant(exact ? at : under(at, tool), tool, like, at), wished = finishFor(tool, wand.finish), set = refused ? () => refused.why : onOthers(land, tool, to.x, to.z, to.form, to.turn, wished), { x, z, form, turn, finish } = typeof set === 'function' ? { ...to, finish: wished } : set, { grid } = thingInfo(tool), place = placeFor(tool, x, z, form, turn);
    if (!inReach(position, place)) return null;
    const found = typeof set === 'function' ? set : planOrWhy(land, people(), tool, x, z, form, turn, finish), plan = typeof found === 'function' ? null : found, there = tool === 'stairs' ? flightAt(land, place) : pieceAt(land, grid!, place), filled = tool === 'floor' && !form && !finish.up && !there && land.cutFor(Math.floor(place.x), Math.floor(place.z)) !== undefined && floorParts(withBelow(land.things.values())).some(p => storyOf(p.wall) === land.level && p.x === place.x - 0.5 && p.z === place.z - 0.5 && (p.across || !isAslant(formOf(p.wall.state))));
    // A floor beside a slanting or curved wall has filled the tile up to it already.
    const done = !refused && (filled || !plan?.instead && there?.kind === tool && isSame(finishOf(there.state), finish) && (!place.form || (formOf(there.state) === place.form && (Number(there.state.turn) || 0) === (place.turn ?? 0))));
    const was = plan?.instead, cost = costOver(costOf(tool, place.form, finish), was && isPiece(was.kind) && !was.state.spare ? costOf(was.kind, formOf(was.state), finishOf(was.state)) : {}).takes, lacks = lacksFor(bag, cost);
    const why = typeof found === 'function' ? found() : null, misfit = refused?.misfit || (TRAY && !fixed && why !== null && !isPane(tool) && isMisfit(at, tool));
    return { misfit, ...(refused?.away !== undefined && { loose: { way: topWay(), away: refused.away } }), build: tool, plan: plan ?? place, finish, asked: wished, story: level, allowed: plan !== null && !lacks, why: misfit && !refused ? WALL_TURNED : why, lacks, done, cost };
  };
  /** Does it. Returns whether it could. */
  const act = (aim: Aim): boolean => {
    if ('build' in aim && (aim.done || !aim.allowed)) return aim.done;
    if ('take' in aim && aim.why) return false;
    send(aim);
    if (aim.also) send('take' in aim ? { take: aim.also as Thing, why: null } : aim.also as Built);
    return true;
  };
  const send = (aim: Aim) => {
    const { x, z } = 'take' in aim ? aim.take : aim.plan, key = `${'take' in aim ? 'take' : `${aim.build}${aim.plan.form ?? 0}${aim.plan.turn ?? 0}${JSON.stringify(aim.finish)}${aim.story}`} ${x} ${z}`, now = performance.now();
    if (now - (asked.get(key) ?? -Infinity) < FORGET_MS) return;
    asked.set(key, now);
    app.ask('building', 'take' in aim ? { take: aim.take.id } : { build: aim.build, x, z, ...(aim.plan.form && { form: aim.plan.form }), ...(aim.plan.turn && { turn: aim.plan.turn }), ...(aim.asked.style && { style: aim.asked.style }), ...(aim.asked.cut && { cut: aim.asked.cut }), ...(aim.build === 'roof' && aim.asked.cut && { on: aim.story }), ...(aim.asked.pane && { pane: true }), ...(aim.asked.up && { up: true }), ...(aim.asked.gable && { gable: true }) });
  };
  /** A row goes on past what is in its way, but says when the materials ran out. */
  const buildAt = (at: Spot, like?: Spot) => { const aim = aimAt(at, wand.tool, like, true); if (aim && act(aim)) said = null; else if (aim && 'build' in aim && aim.lacks && !aim.why) say(aim); };
  /** One step nearer along x or z, the longer way first. */
  const stepTo = ({ x, z }: Spot, to: Spot): Spot => (Math.abs(to.x - x) > Math.abs(to.z - z) ? { x: x + Math.sign(to.x - x), z } : { x, z: z + Math.sign(to.z - z) });
  /** Goes on with the row as the mouse moves. Floors follow its tiles. Walls follow the corners it comes near, so a shaky hand still draws a straight wall. */
  const drawTo = (seen: Spot) => {
    if (!drag || !isRow(wand.tool) || (wand.tool === 'roof' && wand.finish.cut) || wand.finish.pane) return;
    const now = under(seen, wand.tool);
    // With the tray a row of straight walls goes only the way that they stand.
    if (TRAY && isWall(wand.tool) && !wand.form) {
      const along = wand.turn % 2 ? 'z' : 'x', to = Math.floor(now[along]) + 0.5;
      if (longAt(drag.at, true)) { const on = Math.round((now[along] - drag.at[along]) / 2); for (let i = 0; i < Math.min(100, Math.abs(on)); i++) buildAt(drag.at = { ...drag.at, [along]: drag.at[along] + 2 * Math.sign(on) }); return; }
      for (let i = 0; i < 200 && drag.at[along] !== to; i++) { drag.at = { ...drag.at, [along]: drag.at[along] + Math.sign(to - drag.at[along]) }; buildAt(drag.at); }
      return;
    }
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
      if (isFlat(wand.tool) && formFor(wand.tool, wand.form)) {
        const to = cornerFor(p, drag.at);
        if (drag.at.x !== to.x || drag.at.z !== to.z) buildAt(drag.at = to, to);
        continue;
      }
      if (isFlat(wand.tool)) {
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
    if (isFlat(wand.tool) && formFor(wand.tool, wand.form)) return cornerFor(at, undefined, wand.tool === 'floor');
    if (TRAY && isWall(wand.tool) && !wand.form) { const long = longAt(at); if (long) return long; const { x, z } = meant(at, wand.tool); return { x, z }; }
    if (isFlat(wand.tool) || wand.form) return placeOf('floor', at.x, at.z);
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
    if (e.button === 0) { const from = under(at, wand.tool); drag = { id: e.pointerId, at: startAt(from), from, turn: ('build' in aim && aim.plan.turn) || 0 }; canvas.setPointerCapture(e.pointerId); }
  }, true);
  window.addEventListener('pointermove', e => {
    mouse = e.pointerType === 'mouse' && (e.target === canvas || drag) ? { x: e.clientX, y: e.clientY } : null;
    if (drag?.id === e.pointerId) { e.stopImmediatePropagation(); drawTo(app.ground(e.clientX, e.clientY)); }
  }, true);
  for (const name of ['pointerup', 'pointercancel'] as const) window.addEventListener(name, e => { if (drag?.id === e.pointerId) { e.stopImmediatePropagation(); drag = null; } }, true);
  window.addEventListener('blur', () => { drag = null; });

  /** What the outline of the first room asks for next. The wand changes to it by itself, once each time, so that people can still choose something else. */
  let asks: string | null = null;
  const followRoom = () => {
    const next = wand.out && wand.kit === 'wand' && firstRoom.outline ? roomNow(app.game.land)?.next ?? null : null;
    if (next === asks) return;
    asks = next;
    if (next && wand.tool !== next && !drag) choose(next); else if (drag) asks = null;
  };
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
      followRoom();
      tellMisfit();
      if (said && performance.now() > said.until) said = null;
      app.pin(says, said ? { x: said.at.x, y: said.high, z: said.at.z, wide } : null);
      // Furniture stands on the floors, so it goes first.
      wand.aim = wand.out && mouse && !(wand.tool === 'take' && furnishing.taking && furnishing.over) ? aimAt(app.ground(mouse.x, mouse.y)) : null;
      const { aim } = wand, long = TRAY && isLongKind(wand.tool) && (aim && 'build' in aim ? !!aim.also || (aim.done && wand.long) : !wand.form && !wand.finish.pane && !firstRoom.outline && isSlantedHere(here(), app.game.position));
      // The cards say what it takes.
      if (long !== wand.long) { wand.long = long; wand.shown(); }
      if (!furnishing.held) closedGround.at = said && ring ? ring : aim && 'build' in aim && aim.why === NEAR_PUZZLE ? puzzleAt(aim.plan) : null;
    },
  };
};
