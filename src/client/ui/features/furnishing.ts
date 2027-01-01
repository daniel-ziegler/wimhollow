// Furnishing a home. G, or the button with the chair, opens a list of the pieces in your packs with what each is made of. A click on one puts it in your hands, and a click on the ground sets it down.
// R, the right button and the wheel turn it, X puts it away, and Escape gives up on it. A click on a piece that stands somewhere picks it up again. For fingers a tap moves it, and the buttons do the rest.
import { isFor, KEY } from '../../keys';
import { besideWalls, canHave, costOf, FURNITURE_FLOOR, hangs, heightOf, hungOn, into, isBasic, isLittle, nameOf, outOf, PACKS, PACK_IDS, packOf, PARTS, refusalOf, roomOf, standsOf, type Closed, type Pack, type PieceId, type Stands } from '../../../rules/furniture';
import { closedOn, FURNISH_REACH, type FurnishingNews } from '../../../rules/features/furnishing';
import { holds, itemInfo, listItems } from '../../../rules/items';
import type { Thing } from '../../../rules/things';
import { closedGround, WALL_TURNED, whyRed } from '../why-red';
import { TRAY, wand } from '../../building';
import { fightOf } from '../../fight';
import { furnishing as mine } from '../../furnishing';
import { hands } from '../../hands';
import { Vector3 } from 'three';
import { meets } from '../../view/features/furnishing';
import { groundAt } from '../../view/mountain/ground';
import { floorHigh } from '../../view/decks';
import { storyOf } from '../../../rules/flights';
import { drawnIn } from '../drawn';
import { sizable } from '../sizable';
import { packUrl, pieceUrl } from '../furniture-pictures';
import { picture } from '../pictures';
import type { StartScreen } from './screen';
import { startTray } from './tray';
import './furnishing.css';

interface Spot { x: number; z: number }
const CHAIR = '<svg viewBox="0 0 32 32" fill="#e5cea8" stroke="#1d1830" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M9 4.5q7-3 14 0l-1 12H10z"/><path d="M8 20v8M24 20v8M12 22v5M20 22v5" fill="none" stroke-width="3"/><path d="M6.5 16.5h19v5h-19z" fill="#f5e9d2"/></svg>';
const CROSS = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" aria-hidden="true"><path d="m9 9 30 30M39 9 9 39"/></svg>';
/** Pieces go in steps this small, so that two are easy to line up. In tiles. */
const STEP = 1 / 16;
/** How long a piece stays hidden at the longest after you moved it, until the server says where it is, in milliseconds. */
const WAITS_MS = 1500;
/** The ground that is closed is looked at this often, in milliseconds. */
const LOOKS_MS = 1500;
/** The highest that any piece reaches, and in what steps to look for one under the pointer, in tiles. */
const TALL = 2.2, SLICE = 0.06;
const round = (n: number) => Math.round(n / STEP) * STEP;

export const furnishing: StartScreen = app => {
  const { game } = app, fight = fightOf(game), canvas = document.getElementById('view') as HTMLCanvasElement, hud = document.getElementById('hud')!;
  const open = document.createElement('button'), box = document.createElement('section'), says = document.createElement('div');
  open.id = 'furnish'; open.type = 'button'; open.hidden = true; open.setAttribute('aria-label', 'Furnish'); open.title = 'Furnish'; open.innerHTML = `${CHAIR}<kbd>${KEY.furnish}</kbd>`;
  box.id = 'furniture'; box.hidden = true; box.setAttribute('aria-label', 'Furniture');
  says.id = 'furniture-says'; says.hidden = true; says.setAttribute('role', 'status');
  hud.append(open, box, says);
  box.innerHTML = `<header><h2>Furnish</h2><button type="button" class="shut" aria-label="Close">${CROSS}</button></header><div class="packs" role="tablist"></div><h3></h3><div class="pieces"></div><footer></footer>`;
  sizable(box, { name: 'furniture', least: { w: 17, h: 20 }, most: { w: 46, h: 60 } });
  const list = box.querySelector<HTMLElement>('.pieces')!, tiles = drawnIn(list), last = new Map<string, string>();
  /** Writes a part of the list only when it changed. */
  const fill = (part: string, html: string) => { if (last.get(part) !== html) { last.set(part, html); box.querySelector(part)!.innerHTML = html; } };

  let tab: Pack = 'stone', closed: Closed[] = [], looked = -Infinity, mouse: { x: number; y: number } | null = null, touched: { x: number; y: number } | null = null, said = '';
  const waits = new Map<number, number>();
  /** How the last piece was turned, for the next one: what stands, and what hangs. */
  const lastWay = { stands: 0, hangs: 0 };

  /** On your own story: the land, and the furniture. */
  const here = () => game.land.on(game.position.story), pieces = () => [...game.land.ofKind('furniture')].filter(t => storyOf(t) === (game.position.story ?? 0));
  const kidsOf = (id: number) => (id ? pieces().filter(t => t.state.on === id) : []);
  const people = () => [...game.people.values()].map(p => (p.id === game.you ? game.position : p.shown));
  const has = (piece: PieceId) => (mine.has.kept[piece] ?? 0) > 0;
  const canMake = (piece: PieceId) => has(piece) || (canHave(mine.has.packs, piece) && holds(game.bag, costOf(piece)));
  const busy = () => fight.isDown || document.body.classList.contains('at-garden');
  const low = () => { const { x, z, story = 0 } = game.position; return groundAt(x, z) + floorHigh(x, z, story); };
  /** The ground under a point of the screen, or whatever is this high over it. */
  const under = ({ x, y }: { x: number; y: number }, high = 0) => app.ground(x, y, low() + high);

  /** Where a piece would stand when the hand is there. */
  function standAt(piece: PieceId, way: number, at: (high: number) => Spot): Stands {
    if (hangs(piece)) { const spot = at(0.8); return hungOn(here(), piece, spot, way) ?? { piece, ...spot, way, on: 0 }; }
    if (isLittle(piece)) for (const table of pieces()) {
      const stands = standsOf(table), top = stands && roomOf(stands.piece).top;
      if (!stands || !top || table.id === mine.held?.from) continue;
      const spot = at(FURNITURE_FLOOR + top.y), own = into(stands, spot), { x, z } = roomOf(piece), r = Math.max(x, z) * 0.8, wide = Math.max(0.02, top.x - r), deep = Math.max(0.02, top.z - r);
      if (Math.abs(own.x) > top.x || Math.abs(own.z) > top.z || (top.round && Math.hypot(own.x / top.x, own.z / top.z) > 1)) continue;
      // Near the edge it stays on.
      const far = top.round ? Math.max(1, Math.hypot(own.x / wide, own.z / deep)) : 1;
      return { piece, ...outOf(stands, { x: Math.max(-wide, Math.min(wide, own.x / far)), z: Math.max(-deep, Math.min(deep, own.z / far)) }), way, on: table.id };
    }
    const { x, z } = at(0);
    return besideWalls(here(), { piece, x: round(x), z: round(z), way, on: 0 });
  }
  function judge() {
    const { held, at } = mine;
    closedGround.at = null;
    if (!held || !at) { mine.why = null; return; }
    if (Math.hypot(at.x - game.position.x, at.z - game.position.z) > FURNISH_REACH) { mine.why = 'Too far away'; return; }
    const refused = refusalOf(here(), people(), closed, at, new Set([...(held.from ? [held.from] : []), ...kidsOf(held.from).map(t => t.id), ...waits.keys()]));
    // It would hang here if it were rotated.
    const turned = refused && hangs(at.piece) && !hungOn(here(), at.piece, at, at.way) && [1, 2, 3, 4, 5, 6, 7].some(by => hungOn(here(), at.piece, at, (at.way + by) % 8));
    mine.why = turned ? WALL_TURNED : refused?.why ?? null;
    if (refused?.near?.why.includes('puzzle')) closedGround.at = refused.near;
  }
  const settle = (at: Stands) => { mine.at = at; judge(); };
  /** The nearest spot around you where it fits, for a piece that no mouse leads yet. */
  function nearby(piece: PieceId, way: number) {
    const { x, z } = game.position;
    for (let i = 0; i < 160; i++) { const far = 0.32 * Math.sqrt(i) + 0.5, a = i * 2.4, spot = { x: x + Math.cos(a) * far, z: z + Math.sin(a) * far }; settle(standAt(piece, way, () => spot)); if (!mine.why) return; }
    settle(standAt(piece, way, () => ({ x: x + 0.7, z: z + 0.7 })));
  }
  /** The piece that shows at a point of the screen, the one in front first. */
  function pieceAt(point: { x: number; y: number }): Thing | null {
    const high = under(point, TALL), foot = under(point, 0), from = new Vector3(high.x, low() + TALL, high.z), way = new Vector3(foot.x - high.x, -TALL, foot.z - high.z).normalize();
    const all = pieces().flatMap(thing => { const at = standsOf(thing); return at && !mine.away.has(thing.id) && Math.hypot(at.x - game.position.x, at.z - game.position.z) < FURNISH_REACH ? [{ thing, at, y: heightOf(game.land, at) + FURNITURE_FLOOR, room: roomOf(at.piece) }] : []; });
    // By its real shape first, so that a click on a lamp's shade means the lamp. Near it counts too, because a pole is thin.
    let best: Thing | null = null, nearest = Infinity;
    for (const { thing, at, y } of all) { const far = meets(at, groundAt(at.x, at.z) + floorHigh(at.x, at.z, game.position.story ?? 0) + y, from, way); if (typeof far === 'number' && far < nearest) { best = thing; nearest = far; } }
    if (best) return best;
    for (let y = TALL; y > -SLICE; y -= SLICE) {
      const spot = under(point, y);
      for (const { thing, at, y: foot, room } of all) if (y >= foot + room.low - SLICE && y <= foot + room.high) { const own = into(at, spot); if (Math.abs(own.x) < room.x && Math.abs(own.z) < room.z) return thing; }
    }
    return null;
  }

  const drop = () => { closedGround.at = null; if (mine.held?.from) for (const id of [mine.held.from, ...kidsOf(mine.held.from).map(t => t.id)]) if (!waits.has(id)) mine.away.delete(id); mine.held = mine.at = mine.why = null; draw(); };
  const wait = (ids: readonly number[]) => { for (const id of ids) { mine.away.add(id); waits.set(id, performance.now() + WAITS_MS); } };
  function take(piece: PieceId) {
    if (!canMake(piece)) { const tile = box.querySelector(`[data-piece="${piece}"]`); tile?.classList.remove('no'); void (tile as HTMLElement | null)?.offsetWidth; tile?.classList.add('no'); return; }
    drop();
    const way = lastWay[hangs(piece) ? 'hangs' : 'stands'];
    mine.held = { piece, way, from: 0 };
    nearby(piece, way);
    draw();
  }
  function lift(thing: Thing) {
    const at = standsOf(thing)!;
    drop();
    mine.held = { piece: at.piece, way: at.way, from: thing.id }; const pack = packOf(at.piece); if (!isBasic(pack)) tab = pack;
    for (const id of [thing.id, ...kidsOf(thing.id).map(t => t.id)]) mine.away.add(id);
    settle(at); draw();
  }
  function turnOn(by: number) {
    if (!mine.held) return;
    const { piece } = mine.held, way = mine.held.way = (mine.held.way + by + 8) % 8;
    lastWay[hangs(piece) ? 'hangs' : 'stands'] = way;
    if (mine.at) settle(mine.at.on ? { ...mine.at, way } : hangs(piece) ? hungOn(here(), piece, mine.at, way) ?? { ...mine.at, way } : besideWalls(here(), { ...mine.at, way }));
  }
  function set() {
    const { held, at } = mine;
    if (!held || !at) return;
    judge();
    if (mine.why) { says.classList.remove('no'); void says.offsetWidth; says.classList.add('no'); return; }
    const { piece, x, z, way, on } = at;
    if (held.from) { wait([held.from, ...kidsOf(held.from).map(t => t.id)]); app.ask('furnishing', { move: held.from, x, z, way, on }); } else app.ask('furnishing', { put: piece, x, z, way, on });
    // With the tray the next one like it is in hand at once, as with walls.
    const again = TRAY && !held.from;
    mine.held = mine.at = null;
    if (again && canMake(piece)) mine.held = { piece, way: held.way, from: 0 };
    draw();
  }
  function putAway(only?: number) {
    const id = only ?? (mine.held ? mine.held.from : mouse ? pieceAt(mouse)?.id : 0);
    if (id) { wait([id, ...kidsOf(id).map(t => t.id)]); app.ask('furnishing', { away: id }); }
    if (only === undefined) mine.held = mine.at = null;
    mine.over = null; draw();
  }
  function begin() {
    // Plain furniture needs no pack, but only the tray has it.
    if ((!mine.has.packs.length && !TRAY) || busy()) return;
    if (!mine.has.packs.includes(tab)) tab = mine.has.packs[0] ?? tab;
    app.dropTool(); app.aim(null); mine.empties(); app.hold(null);
    mine.out = true; document.body.classList.add('furnishing'); box.hidden = false; open.setAttribute('aria-pressed', 'true'); looked = -Infinity; draw();
  }
  function end() { if (mine.out) drop(); mine.out = false; mine.over = null; document.body.classList.remove('furnishing'); box.hidden = true; says.hidden = true; said = ''; app.pin(says, null); open.setAttribute('aria-pressed', 'false'); mine.shown(); }

  mine.hands = { start: begin, stop: end, take, canMake, drop, turn: turnOn, set, putAway, pieceAt };
  const tray = TRAY ? startTray(app) : null;
  function draw() {
    mine.shown();
    open.hidden = mine.has.packs.length === 0;
    if (!mine.out) return;
    const { bag } = game, owned = mine.has.packs.includes(tab), { held } = mine, key = (name: string) => (hands.touch ? '' : `<kbd>${name}</kbd>`);
    const tile = (piece: PieceId) => {
      const kept = mine.has.kept[piece] ?? 0;
      return `<button type="button" data-piece="${piece}" class="${canMake(piece) ? '' : 'poor'}" aria-pressed="${held?.piece === piece}"><img src="${pieceUrl(piece)}" alt="" draggable="false"><b>${nameOf(piece)}</b>${kept ? `<em>${kept} put away</em>` : `<i>${listItems(costOf(piece)).map(([item, of]) => `<span class="${(bag[item] ?? 0) < of ? 'short' : ''}" title="${itemInfo(item).name}: you have ${bag[item] ?? 0}">${picture(item, false, true)}${of}</span>`).join('')}</i>`}</button>`;
    };
    fill('.packs', PACK_IDS.map(id => `<button type="button" role="tab" data-pack="${id}" class="${mine.has.packs.includes(id) ? '' : 'none'}" aria-selected="${id === tab}" title="${PACKS[id].name} Furniture Pack" aria-label="${PACKS[id].name} Furniture Pack"><img src="${packUrl(id)}" alt="" draggable="false"></button>`).join(''));
    fill('h3', `${PACKS[tab].name} Furniture Pack${owned ? '' : '<small>Ondalo sells this pack.</small>'}`);
    tiles.draw(PARTS.map(part => tile(`${tab}_${part}`)));
    fill('footer', held ? `<button type="button" data-do="turn">${key('R')}Turn</button>${hands.touch ? '<button type="button" data-do="set" class="main">Set down</button>' : ''}<button type="button" data-do="away">${key('X')}Put away</button><button type="button" data-do="back">${key('Esc')}Cancel</button>` : `<p>${hands.touch ? 'Tap' : 'Click'} a piece here to make it, or one in your home to move it.</p>`);
  }
  open.addEventListener('click', () => { if (mine.out) end(); else begin(); open.blur(); });
  box.addEventListener('click', e => {
    const on = e.target as Element, piece = on.closest<HTMLElement>('[data-piece]')?.dataset.piece, pack = on.closest<HTMLElement>('[data-pack]')?.dataset.pack, act = on.closest<HTMLElement>('[data-do]')?.dataset.do;
    (document.activeElement as HTMLElement | null)?.blur();
    if (on.closest('.shut')) end(); else if (piece) { if (mine.held?.piece === piece && !mine.held.from) drop(); else take(piece as PieceId); } else if (pack) { tab = pack as Pack; list.scrollTo(0, 0); draw(); } else if (act === 'turn') turnOn(1); else if (act === 'set') set(); else if (act === 'away') putAway(); else if (act === 'back') drop();
  });

  // Before the game's own input hears of it, because a press here must not also mean a blow.
  window.addEventListener('pointerdown', e => {
    if (!mine.out || e.target !== canvas) return;
    if (e.pointerType !== 'mouse') { touched = { x: e.clientX, y: e.clientY }; return; }
    if (e.button !== 0 && e.button !== 2) return;
    e.stopImmediatePropagation(); e.preventDefault();
    mouse = { x: e.clientX, y: e.clientY };
    if (e.button === 2) { turnOn(1); return; }
    if (mine.held) { follow(); set(); } else { const thing = pieceAt(mouse); if (thing) lift(thing); }
  }, true);
  window.addEventListener('pointermove', e => { if (mine.out || (TRAY && wand.out)) mouse = e.pointerType === 'mouse' && e.target === canvas ? { x: e.clientX, y: e.clientY } : null; }, true);
  function follow() { if (mouse && mine.held) { const from = mouse; settle(standAt(mine.held.piece, mine.held.way, high => under(from, high))); } }

  let wide = 0;
  /** Its name over a piece, and why it can't stand there. */
  function name(at: Stands | null) {
    const text = at ? `<b>${nameOf(at.piece)}</b>${mine.held && mine.why ? whyRed(mine.why) : ''}` : '';
    if (text !== said) { says.innerHTML = said = text; says.classList.toggle('bad', !!(mine.held && mine.why)); says.hidden = false; wide = says.offsetWidth; }
    app.pin(says, at ? { x: at.x, y: heightOf(game.land, at) + roomOf(at.piece).high + 0.15, z: at.z, wide } : null);
  }

  return {
    welcome() { end(); waits.clear(); mine.away.clear(); mine.has = { packs: [], kept: {} }; draw(); },
    changed() {
      for (const id of waits.keys()) if (!game.land.things.has(id)) { waits.delete(id); mine.away.delete(id); }
      // Someone else took it.
      if (mine.held?.from && !game.land.things.has(mine.held.from)) { mine.held = mine.at = null; }
      draw();
    },
    news(news) { const told = news as FurnishingNews; if ('packs' in told) { mine.has = told; draw(); mine.heard(); } },
    key(code) {
      if (tray?.key(code)) return true;
      if (isFor(code, 'furnish')) { if (mine.out) end(); else begin(); return mine.has.packs.length > 0; }
      if (!mine.out) return false;
      if (code === 'Escape') { if (mine.held) drop(); else end(); return true; }
      if (code === 'KeyQ') { end(); return true; }
      if (code === 'KeyR') { turnOn(1); return true; }
      if (code === 'KeyX') { putAway(); return true; }
      return false;
    },
    turn(way) { if (tray?.turn()) return true; if (!mine.out) return false; turnOn(way); return true; },
    tap(x, z) {
      if (!mine.out) return false;
      const point = touched;
      // Farther away it walks there.
      if (Math.hypot(x - game.position.x, z - game.position.z) > FURNISH_REACH) return false;
      if (mine.held) { settle(standAt(mine.held.piece, mine.held.way, high => (point ? under(point, high) : { x, z }))); return true; }
      const thing = point && pieceAt(point);
      if (thing) lift(thing);
      return thing !== null;
    },
    frame(now) {
      tray?.frame();
      // With the tray's button for taking back, the piece under the mouse gets a red mark and its name. Building asks for this before it marks a floor (ui/features/building.ts).
      const taking = TRAY && !mine.out && wand.out && wand.tool === 'take';
      if (taking || mine.taking) {
        const thing = taking && mouse && !wand.roofAt(mouse.x, mouse.y) ? pieceAt(mouse) : null, at = thing && standsOf(thing);
        mine.taking = taking; mine.over = at ?? null; name(at ?? null);
      }
      if (!mine.out) return;
      if (busy() || app.held) { end(); return; }
      if (now - looked > LOOKS_MS) { looked = now; closed = closedOn(game.land); }
      for (const [id, until] of waits) if (now > until) { waits.delete(id); mine.away.delete(id); }
      if (mine.held) { if (mouse) follow(); else judge(); mine.over = null; } else { const thing = mouse && pieceAt(mouse); mine.over = thing ? standsOf(thing) : null; }
      name(mine.at ?? mine.over);
    },
  };
};
