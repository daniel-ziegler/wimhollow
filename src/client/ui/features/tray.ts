// The building tray, on trial at ?test=tray: one screen for all that people build, walls and floors as well as furniture, in place of the wand's buttons and the furniture list.
// It only chooses. The wand (building.ts) and the furnishing screen (furnishing.ts) still do the work on the ground, each for its own pieces, and the tray puts the right one in your hands.
// There can be any number of pieces, so there are tabs by kind, a style to keep to, a search, and what you used last. Each card says what it takes. How much you have shows on pointing at a cost.
import { costOf as wallCost, isStone, isWall, STONE_PIECES, type Piece } from '../../../rules/features/building-plan';
import { canHave, costOf, hangs, isBasic, isPack, isPieceId, nameOf, PACKS, PACK_IDS, packOf, partOf, PIECE_IDS, type Part, type PieceId, type PlainPart } from '../../../rules/furniture';
import { holds, itemInfo, listItems, type Items } from '../../../rules/items';
import { angleOf, CURVE, DIAGONAL, isAslant, LARGE_CURVE, plainOf, STRAIGHT, type Form } from '../../../rules/wall-forms';
import { OFFERED, PLAIN, PLAIN_IDS, PLAINS, TOP_COSTS, WINDOW_COST, type Cut, type Finish, type Style } from '../../../rules/house';
import { TOP_WAYS } from './building';
import { TRIES_TRAY, wand } from '../../building';
import { furnishing } from '../../furnishing';
import { hands } from '../../hands';
import { drawnIn } from '../drawn';
import { pieceUrl } from '../furniture-pictures';
import { picture } from '../pictures';
import { PICTURES } from './building-pictures';
import { housePicture, type What } from './tray-pictures';
import type { App } from './screen';
import { tipOf, trayTips } from './tray-tips';
import './tray.css';
// Cut out of the pictures of the furniture, so that the tabs all look alike.
import beds from '../tray/beds.webp';
import seats from '../tray/seats.webp';
import tables from '../tray/tables.webp';
import storage from '../tray/storage.webp';
import lights from '../tray/lights.webp';
import decor from '../tray/decor.webp';

/** A piece of a house and its style, such as 'wall:stone'. */
type House = `${What}:${Style}`;
type Id = House | (typeof STONE_PIECES)[number] | PieceId;
type Kind = 'walls' | 'windows' | 'doors' | 'floors' | 'roofs' | 'garden' | 'bed' | 'seat' | 'table' | 'store' | 'light' | 'decor';
type Tab = Kind | 'all' | 'recent';
/** What each card builds, with its tab, its name and what else people may type for it. */
const HOUSE: Record<What, { tool: Piece; kind: Kind; name: string; words: string; /** It goes in a wall that is there. */ pane?: true; gable?: true; /** What it puts on a roof, which has no style of its own. */ top?: true }> = {
  wall: { tool: 'wall', kind: 'walls', name: 'wall', words: '' }, window: { tool: 'wall', kind: 'windows', name: 'window', words: 'glass', pane: true }, door: { tool: 'door', kind: 'doors', name: 'door', words: 'wall' },
  floor: { tool: 'floor', kind: 'floors', name: 'floor', words: '' }, stairs: { tool: 'stairs', kind: 'floors', name: 'stairs', words: 'steps upstairs second floor story' },
  roof: { tool: 'roof', kind: 'roofs', name: 'roof', words: 'roofing tiles gable', gable: true },
  hip: { tool: 'roof', kind: 'roofs', name: 'hip roof', words: 'roofing tiles four slopes' },
  dormer: { tool: 'roof', kind: 'roofs', name: 'Roof window', words: 'dormer attic glass', top: true }, chimney: { tool: 'roof', kind: 'roofs', name: 'Chimney', words: 'smoke stovepipe stack', top: true },
};
const WHATS = Object.keys(HOUSE) as What[];
/** What a style is called in the name of a piece. */
const STYLED: Record<Style, string> = { ...Object.fromEntries(PLAIN_IDS.map(id => [id, PLAINS[id].name])) as Record<keyof typeof PLAINS, string>, '': 'Wood', thatch: 'Thatched', stone: 'Cottage', leaf: 'Greenwood', mush: 'Mushroom', shore: 'Driftwood', spirit: 'Spirit' };
const isYard = (id: Id): id is (typeof STONE_PIECES)[number] => isStone(id);
const isHouse = (id: Id): id is House => id.includes(':');
const read = (id: House) => { const [what, style] = id.split(':') as [What, Style]; return { what, style, ...HOUSE[what] }; };
/** What the wand builds for a card. */
const toolOf = (id: Exclude<Id, PieceId>): Piece => (isHouse(id) ? read(id).tool : id);
const finishOf = (id: Id): Finish => { if (!isHouse(id)) return PLAIN; const { what, style, pane = false, gable = false } = read(id); return { style, pane, up: false, gable, cut: cutOf(what, style) }; };
/** The design that doors, windows and floors have now, which goes for every style. */
const cuts: Partial<Record<What, Cut>> = {};
/** What a card builds in its design of now. */
const cutOf = (what: What, style: Style): Cut => cuts[what] ?? (what === 'chimney' || what === 'dormer' ? what : style !== 'thatch' ? '' : what === 'door' ? 'arch' : what === 'window' ? 'arched' : '');
/** What people can choose. Some other designs of rules/house.ts were taken out of here, and stay only where someone built them. */
const DESIGNS: Partial<Record<What, Partial<Record<Cut, string>>>> = {
  door: { '': 'Planks', panel: 'Panels', glass: 'Glass', port: 'Round glass', arch: 'Stone arch', archpanel: 'Arch, panels', flower: 'Flower', moon: 'Moon', stained: 'Stained glass', curtain: 'Curtain', leaves: 'Leaves' },
  window: { '': 'Cross', wide: 'Wide', tall: 'Tall', twin: 'Twin', round: 'Round', shut: 'Shutters', arched: 'Stone arch', lattice: 'Lattice' },
  floor: { '': 'Classic', wide: 'Wide boards', parquet: 'Parquet', checks: 'Checks', bond: 'Bricks' },
  chimney: { chimney: 'Stone', brick: 'Brick', pipe: 'Stovepipe' },
};
const KINDS: Record<Part | PlainPart, Kind> = { double: 'bed', round: 'table', stool: 'seat', bench: 'seat', sofa: 'seat', dresser: 'store', bed: 'bed', night: 'table', desk: 'light', light: 'light', table: 'table', seat: 'seat', store: 'store', small: 'decor', rug: 'decor', deco: 'decor', special: 'decor', flowerbox: 'garden', pot: 'garden', shrub: 'garden', trough: 'garden', barrel: 'garden' };
/** What else people may type for a kind. */
const WORDS: Record<Kind, string> = { walls: 'building house', windows: 'building house', doors: 'building house', floors: 'building house', roofs: 'building house', garden: 'garden flowers plant outside window box', bed: 'bed sleep', seat: 'seat chair stool sit', table: 'table desk', store: 'storage shelf cupboard cabinet', light: 'light lamp', decor: 'decor decoration' };
const FORMS: readonly [Form, string][] = [[STRAIGHT, 'Straight'], [CURVE, 'Small curve'], [LARGE_CURVE, 'Large curve']];
const RECENT = 12, KEYS = 9;
const line = (d: string, wide = 2.6) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const CLOCK = line('M12 3a9 9 0 1 0 .01 0M12 7v5l3.500 2'), ALL = line('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'), LENS = line('M10.500 4a6.500 6.500 0 1 0 .01 0M15.500 15.500 20 20'), UP = line('m5 15 7-7 7 7', 3), CHECK = line('m5 12.500 4.500 5L19 7', 3.4);
const CLOSE = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
const MOVE = line('M12 3v18M3 12h18M9.500 5.500 12 3l2.500 2.500M9.500 18.500 12 21l2.500-2.500M5.500 9.500 3 12l2.500 2.500M18.500 9.500 21 12l-2.500 2.500', 2.2);
const face = (id: PieceId) => `<img src="${pieceUrl(id)}" alt="" draggable="false">`;
const tabFace = (url: string) => `<img src="${url}" alt="" draggable="false">`;
const TABS: readonly [Tab, string, string][] = [['all', 'All', ALL], ['recent', 'Recent', CLOCK], ['walls', 'Walls', housePicture('wall', 'clay')], ['windows', 'Windows', housePicture('window', 'cream')], ['doors', 'Doors', housePicture('door', '')], ['floors', 'Floors', housePicture('stairs', '')], ['roofs', 'Roofs', housePicture('roof', 'clay')], ['garden', 'Garden', face('oak_barrel')], ['bed', 'Beds', tabFace(beds)], ['seat', 'Seats', tabFace(seats)], ['table', 'Tables', tabFace(tables)], ['store', 'Storage', tabFace(storage)], ['light', 'Lights', tabFace(lights)], ['decor', 'Decor', tabFace(decor)]];
/** What the tips say. A | begins a new line. */
const TAB_TIPS: Record<Tab, string> = {
  all: 'Everything that you can build.', recent: 'What you used last.', walls: 'Walls in every style. Hold the mouse button and drag to build a row.', windows: 'Windows to put in the walls that you built.', doors: 'Doors to walk through. Two side by side open together.',
  floors: 'Floors, and stairs to the next story.', roofs: 'Roofs, and the windows and chimneys that go on them. The one over you shows while you work on it, and hides when you build anything else.', garden: 'Flower pots and plants for outside, and flower boxes that hang under windows.',
  bed: 'Beds for your home.', seat: 'Chairs, stools, benches and sofas.', table: 'Tables. Small things can stand on them.', store: 'Shelves, cupboards and dressers.', light: 'Lamps and candles.', decor: 'Rugs, pictures and small things.',
};
const HOUSE_TIPS: Record<What, string> = {
  wall: 'Click the ground to build it, or hold and drag for a row.', window: 'Click a wall that you built. It keeps its own style, and a new window takes the place of the old one.', door: 'Goes on the ground, or in place of a wall. Two side by side open together.',
  floor: 'Click the ground, or hold and drag to lay more. It ends at the walls by itself.', stairs: 'Go up them, and lay the floor of the next story from there.',
  roof: 'Goes over your rooms and makes two slopes with a ridge.', hip: 'Goes over your rooms and slopes down on all four sides.', dormer: 'Click the slope of a roof that you built.', chimney: 'Click a roof that you built.',
};
const FORM_TIPS: Partial<Record<Form, string>> = { [STRAIGHT]: 'Rotate it for walls that go across at 45°.', [CURVE]: 'A quarter of a small circle, for round corners.', [LARGE_CURVE]: 'A quarter of a circle twice as wide.' };
const kindOf = (id: Id): Kind => (isYard(id) ? 'walls' : isHouse(id) ? read(id).kind : KINDS[partOf(id)]);
const styleOf = (id: Id): string => (isYard(id) ? 'stonework' : isHouse(id) ? (read(id).top ? 'any' : read(id).style || 'wood') : packOf(id));
const STYLES: readonly [string, string][] = [['', 'Any style'], ['wood', 'Wood'], ...PLAIN_IDS.map(id => [id, PLAINS[id].name] as [string, string]), ['stonework', 'Rough stone'], ...PACK_IDS.map(id => [id, PACKS[id].name] as [string, string])];
const titleOf = (id: Id) => (isYard(id) ? (id === 'stone_wall' ? 'Stone wall' : 'Gate') : isHouse(id) ? (read(id).top ? read(id).name : `${STYLED[read(id).style]} ${read(id).name}`) : nameOf(id));
const takes = (id: Id): Items => { const one = takesOne(id); return wand.long && !isPieceId(id) && wand.tool === toolOf(id) && (isHouse(id) && read(id).pane === true) === wand.finish.pane ? Object.fromEntries(listItems(one).map(([item, of]) => [item, of * 2])) as Items : one; };
const takesOne = (id: Id): Items => (isPieceId(id) ? costOf(id) : isHouse(id) && read(id).top ? TOP_COSTS[cutOf(read(id).what, read(id).style)]! : isHouse(id) && read(id).pane ? WINDOW_COST : wallCost(toolOf(id), isWall(toolOf(id)) && wand.tool === toolOf(id) ? wand.form : STRAIGHT, finishOf(id)));
const plain = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ');
const EVERY: readonly Id[] = [...WHATS.flatMap(what => (HOUSE[what].top ? [''] as const : OFFERED).map((style): House => `${what}:${style}`)), ...STONE_PIECES, ...PIECE_IDS.filter(id => isBasic(packOf(id))), ...PIECE_IDS.filter(id => !isBasic(packOf(id)))];
const SOUGHT = new Map(EVERY.map(id => [id, plain(`${titleOf(id)} ${WORDS[kindOf(id)]} ${isHouse(id) ? read(id).words : ''} ${partOf(id as PieceId) === 'rug' ? 'carpet' : ''} ${STYLES.find(([style]) => style === styleOf(id))?.[1] ?? ''} ${listItems(takes(id)).map(([item]) => itemInfo(item).name).join(' ')}`)]));

/** The inventory above the bar, and the large windows: bag and crafting, a workbench, cooking, chopping, the map, both shops, and your house. */
const WINDOWS = '#hud.unfolds, #map.big, :is(#bag, #bench, #cook, #chop, #wares, #weapon-maps, #house):not([hidden])';
export function startTray(app: App) {
  const { game } = app, box = document.createElement('section'), key = (name: string) => `<kbd>${name}</kbd>`;
  box.id = 'tray'; box.hidden = true; box.setAttribute('aria-label', 'Build');
  box.innerHTML = `<div class="forms" role="toolbar" aria-label="Designs" hidden></div><button type="button" class="look" aria-expanded="false" hidden></button>
<div class="tabs" role="tablist">${TABS.map(([id, name, pic]) => `<button type="button" role="tab" data-tab="${id}" ${tipOf(name, TAB_TIPS[id])}>${pic}<span>${name}</span></button>`).join('')}</div>
<div class="find"><select aria-label="Style" ${tipOf('Style', 'Shows only pieces in one style.')}>${STYLES.map(([id, name]) => `<option value="${id}">${name}</option>`).join('')}</select><label ${tipOf('Search', 'Looks through all pieces by name, style or material.')}>${LENS}<input type="text" placeholder="Search" aria-label="Search" autocomplete="off" spellcheck="false"></label></div>
<button type="button" class="round seek" aria-label="Search" ${tipOf('Search', 'Looks through all pieces by name, style or material.')}>${LENS}</button>
<div class="cards"></div><button type="button" class="go" data-go="-1" aria-label="Back" hidden><i>${UP}</i></button><button type="button" class="go" data-go="1" aria-label="More pieces" hidden><i>${UP}</i></button>
<button type="button" class="every" ${tipOf('Show all', 'Makes the tray taller, or small again.')} hidden><span></span>${UP}</button>
<div class="deeds"><button type="button" data-do="turn" ${tipOf('Rotate', 'Turns the piece by 45° each time. The dark dot shows how it stands.')}>${key('R')}<i class="dial"></i><span>Rotate</span></button><button type="button" data-do="move" ${tipOf('Move', 'Click furniture that you set down to pick it up, then click its new place.')}><i>${MOVE}</i><span>Move</span></button><button type="button" data-do="take" ${tipOf('Take back', 'Click a piece to take it back. You get its materials, and furniture is kept for you.|The right mouse button does the same at any time.|For the roof over you, open Roofs first.')}>${key('X')}<i>${PICTURES.take}</i><span>Take back</span></button><button type="button" data-do="set" class="set" ${tipOf('Set down', 'Puts the furniture where it is now.')}><i>${CHECK}</i><span>Set down</span></button><button type="button" data-do="done" ${tipOf('Done', 'Closes the tray. What you built stays.')}>${key('B')}<i>${CHECK}</i><span>Done</span></button></div>`;
  document.getElementById('hud')!.append(box);
  const q = <E extends HTMLElement>(what: string) => box.querySelector<E>(what)!, list = q('.cards'), cards = drawnIn(list), shapes = q('.forms'), look = q('.look'), search = q<HTMLInputElement>('input'), style = q<HTMLSelectElement>('select'), dial = q('.dial');
  let tab: Tab = 'walls', recent: Id[] = [], begun = false, dialed = '', shaped = '', looked = '';
  /** Whether the designs show. They come by themselves with another door or window in hand, and only until one is picked or they are closed, because they lie over the ground that people build on. */
  let picking = false;

  trayTips(box);
  const tellOf = (id: Id) => (isYard(id) ? (id === 'stone_wall' ? 'A low wall for a yard. Click the ground, or hold and drag for a row.' : 'A gate for stone walls. It can also take the place of one.') : isHouse(id) ? HOUSE_TIPS[read(id).what] : hangs(id) ? (partOf(id) === 'flowerbox' ? 'Hangs under a window.' : 'Hangs on a wall.') : 'Click it, then click where it should stand.');
  /** What the wand builds now. */
  let held: Exclude<Id, PieceId> | null = null;
  const hand = () => furnishing.hands!;
  const isOpen = () => wand.out || furnishing.out;
  const chosen = (): Id | null => (furnishing.out ? furnishing.held?.piece ?? null : wand.out && wand.tool !== 'take' ? (held && toolOf(held) === wand.tool ? held : isStone(wand.tool) ? wand.tool : 'wall:') : null);
  /** Without the wand, people build only the stone walls that they carry. */
  const has = (id: Id) => isYard(id) ? Boolean(game.bag.builders_wand || game.bag.stone_wall) : (isHouse(id) ? Boolean(game.bag.builders_wand) && (!isPack(read(id).style) || (furnishing.has.packs as readonly string[]).includes(read(id).style)) : canHave(furnishing.has.packs, id) || (furnishing.has.kept[id] ?? 0) > 0);
  const enough = (id: Id) => (isPieceId(id) ? hand().canMake(id) : holds(game.bag, takes(id)));
  /** What the cards show. A search looks through everything, whichever tab is open. */
  function shown(): readonly Id[] {
    const words = plain(search.value).split(' ').filter(Boolean), from = words.length || tab === 'all' ? EVERY : tab === 'recent' ? recent : EVERY.filter(id => kindOf(id) === tab);
    const found = from.filter(id => has(id) && (!style.value || styleOf(id) === style.value || styleOf(id) === 'any') && words.every(word => ` ${SOUGHT.get(id)!}`.includes(` ${word}`)));
    // What is called so comes before what is only made of it.
    const named = (id: Id) => words.every(word => ` ${plain(titleOf(id))}`.includes(` ${word}`));
    return words.length ? [...found.filter(named), ...found.filter(id => !named(id))] : found;
  }
  const refuse = (id: Id) => { const card = list.querySelector<HTMLElement>(`[data-id="${id}"]`); card?.classList.remove('no'); void card?.offsetWidth; card?.classList.add('no'); };
  /** How the last piece of each sort stood, so that the next one of it stands the same. Walls and what goes in them share it. */
  type Sort = 'edge' | 'floor' | 'stairs' | 'roof' | 'top';
  const stood: Partial<Record<Sort, { form: Form; turn: number }>> = {};
  const sortOf = (id: Exclude<Id, PieceId>): Sort => { const tool = toolOf(id); return isHouse(id) && read(id).top ? 'top' : tool === 'floor' || tool === 'stairs' || tool === 'roof' ? tool : 'edge'; };
  /** A door or a window goes the way from one end of a curve to the other. */
  function standAs(id: Exclude<Id, PieceId>) {
    if (held) stood[sortOf(held)] = { form: wand.form, turn: wand.turn };
    const { form, turn } = stood[sortOf(id)] ?? { form: STRAIGHT, turn: 0 }, bends = isWall(toolOf(id)) && !(isHouse(id) && read(id).pane), angle = angleOf(form, turn);
    wand.form = form >= CURVE && !bends ? angle % 2 as Form : form; wand.turn = form >= CURVE && !bends ? angle >> 1 : turn;
  }
  const topWayOf = () => wand.turn * 2 + (wand.form === DIAGONAL ? 1 : 0);
  const onWalls = () => tab === 'walls' || tab === 'windows' || tab === 'doors';
  function useWand(id: Exclude<Id, PieceId> | null) { if (furnishing.out) hand().stop(); if (!id) { wand.takesWalls = onWalls() || (wand.walling && (tab === 'all' || tab === 'recent')); wand.takesRoofs = tab === 'roofs' || wand.roofing; } wand.start(); if (id) standAs(id); else if (held) stood[sortOf(held)] = { form: wand.form, turn: wand.turn }; held = id; wand.tool = id ? toolOf(id) : 'take'; wand.finish = id ? finishOf(id) : PLAIN; wand.draw(); }
  // The outline of the first room asks for the next piece, and a stone wall in hand for more of them.
  wand.choose = tool => {
    const id: Exclude<Id, PieceId> = isStone(tool) ? tool : `${tool === 'stairs' || tool === 'door' || tool === 'floor' || tool === 'roof' ? tool : 'wall'}:${held && isHouse(held) ? read(held).style : ''}`;
    standAs(id); held = id; wand.tool = toolOf(id); wand.finish = finishOf(id); tab = kindOf(id); picking = false; list.scrollTo(0, 0); wand.draw();
  };
  function choose(id: Id) {
    const before = chosen();
    if (isPieceId(id)) {
      if (furnishing.held?.piece === id && !furnishing.held.from) { hand().drop(); return; }
      if (!hand().canMake(id)) { refuse(id); return; }
      if (!furnishing.out) hand().start();
      hand().take(id);
    } else useWand(id);
    if (tab !== 'recent') recent = [id, ...recent.filter(other => other !== id)].slice(0, RECENT); else if (!recent.includes(id)) recent.push(id);
    // It would lie over the ground that people now want to build on.
    box.classList.remove('tall');
    picking = id !== before && isHouse(id) && ['door', 'window'].includes(read(id).what);
    draw();
    list.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  const move = () => { if (furnishing.out) hand().drop(); else hand().start(); };
  const turn = () => { if (furnishing.out) hand().turn(1); else if (eighths() !== null) wand.turnOn(); draw(); };
  const done = () => { if (furnishing.out) hand().stop(); if (wand.out) furnishing.empties(); if (wand.tool === 'take') { standAs('wall:'); held = 'wall:'; wand.tool = 'wall'; wand.finish = PLAIN; } };

  /** In eighths of a turn. null: it can't be turned. */
  function eighths(): number | null {
    const id = chosen();
    if (!id) return null;
    if (isPieceId(id)) return furnishing.held!.way;
    const tool = toolOf(id);
    if (tool === 'roof' && wand.finish.cut) return TOP_WAYS[wand.finish.cut] === 1 ? null : topWayOf();
    if (tool === 'roof' && wand.finish.gable) return (wand.turn * 2 + (wand.form === DIAGONAL ? 7 : 0)) % 8;
    if (tool === 'floor' || tool === 'roof') return wand.form === DIAGONAL ? 1 : 0;
    if (isAslant(wand.form)) return (wand.turn * 2 + 7) % 8;
    return wand.form === DIAGONAL && tool !== 'stone_gate' ? wand.turn * 2 + 1 : (tool === 'stairs' ? wand.turn : wand.turn % (isWall(tool) && wand.form ? 4 : 2)) * 2;
  }
  /** Arrows wherever the row of pieces goes on, and how many there are, so that nobody misses those out of sight. */
  const goes = [...box.querySelectorAll<HTMLElement>('.go')], every = q('.every');
  let count = 0;
  function ends() {
    if (box.hidden) return;
    const { scrollLeft, clientWidth, scrollWidth } = list, tall = box.classList.contains('tall'), wide = scrollWidth > clientWidth + 2, text = tall ? 'Show less' : `Show all ${count}`;
    goes[0]!.hidden = tall || scrollLeft < 4; goes[1]!.hidden = tall || scrollLeft + clientWidth > scrollWidth - 4;
    every.hidden = !tall && !wide;
    if (every.firstElementChild!.textContent !== text) every.firstElementChild!.textContent = text;
  }
  list.addEventListener('scroll', ends, { passive: true });
  new ResizeObserver(ends).observe(list);
  function draw() {
    const open = isOpen();
    if (box.hidden === open) { box.hidden = !open; document.body.classList.toggle('tray', open); if (!open) { picking = false; search.value = ''; box.classList.remove('seeking'); } }
    if (!open) return;
    const now = chosen(), { bag } = game, all = shown(), taking = wand.out && wand.tool === 'take';
    cards.draw(all.length ? all.map((id, i) => {
      const kept = !isPieceId(id) ? 0 : furnishing.has.kept[id] ?? 0;
      const cost = kept ? `<em>${kept} put away</em>` : listItems(takes(id)).map(([item, of]) => `<span class="${(bag[item] ?? 0) < of ? 'short' : ''}">${picture(item, false, true)}${of}</span>`).join('');
      const needs = kept ? 'You put it away, so it costs nothing.' : `Takes ${listItems(takes(id)).map(([item, of]) => `${itemInfo(item).name} ×${of} (you have ${bag[item] ?? 0})`).join(', ')}.`;
      return `<button type="button" data-id="${id}" ${tipOf(titleOf(id), `${tellOf(id)}|${needs}`)} class="${enough(id) ? '' : 'poor'}" aria-pressed="${id === now}">${i < KEYS ? key(String(i + 1)) : ''}${isYard(id) ? PICTURES[id] : isHouse(id) ? housePicture(read(id).what, read(id).style, cutOf(read(id).what, read(id).style)) : face(id)}<b>${titleOf(id)}</b><small>${cost}</small></button>`;
    }) : [`<p>${search.value ? 'Nothing found' : tab === 'recent' ? 'What you build shows up here' : 'Nothing in this style'}</p>`]);
    count = all.length; requestAnimationFrame(ends);
    for (const b of box.querySelectorAll<HTMLElement>('[data-tab]')) b.setAttribute('aria-selected', String(!search.value && b.dataset.tab === tab));
    const wall = now !== null && !isPieceId(now) && isWall(toolOf(now)) && !(isHouse(now) && read(now).pane), looks = wall ? FORMS.map(([form, name]) => `<button type="button" data-form="${form}" ${tipOf(name, FORM_TIPS[form]!)} aria-pressed="${form === plainOf(wand.form) || (!form && wand.form === DIAGONAL)}">${wand.pictureOf((!form && wand.form === DIAGONAL) || form === plainOf(wand.form) ? wand.form : form)}<span>${name}</span></button>`).join('') : '';
    // Doors, windows and floors come in several designs. They stand before the shapes of a wall.
    const own = now !== null && isHouse(now) ? read(now) : null, names = own && DESIGNS[own.what], rows = `${names && own ? (Object.keys(names) as Cut[]).map(cut => `<button type="button" data-cut="${cut}" ${tipOf(names[cut]!, `Changes the design of the ${own.name.toLowerCase()}.`)} aria-pressed="${cut === cutOf(own.what, own.style)}">${housePicture(own.what, own.style, cut)}<span>${names[cut]}</span></button>`).join('') : ''}${names && looks ? '<hr>' : ''}${looks}`;
    if (!rows) picking = false;
    shapes.hidden = !picking; look.hidden = !rows;
    // The small button says which one is in use, and opens them.
    const cut = names && own ? cutOf(own.what, own.style) : null, form = wand.form === DIAGONAL ? STRAIGHT : plainOf(wand.form);
    const small = !rows ? '' : `${cut !== null && own ? housePicture(own.what, own.style, cut) : wand.pictureOf(wand.form)}<span>${cut !== null ? names![cut] : FORMS.find(([id]) => id === form)?.[1]}</span>${UP}`;
    if (small !== looked) { look.innerHTML = looked = small; Object.assign(look.dataset, { tipTitle: cut !== null ? 'Design' : 'Shape', tipText: cut !== null ? `Shows every design of the ${own!.name.toLowerCase()}.` : 'Straight or curved walls.' }); }
    look.setAttribute('aria-expanded', String(picking));
    if (rows !== shaped) shapes.innerHTML = `${shaped = rows}<button type="button" class="shut" aria-label="Close the designs">${CLOSE}</button>`;
    const at = eighths(), dots = [0, 1, 2, 3, 4, 5, 6, 7].map(i => `<circle cx="${(Math.cos(i * Math.PI / 4) * 36).toFixed(1)}" cy="${(Math.sin(i * Math.PI / 4) * 36).toFixed(1)}" r="${i === at ? 6.5 : 3.5}" fill="${i === at ? '#8a4f2a' : '#cfae78'}"/>`).join('');
    const drawing = `<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="46" fill="#fdf4df" stroke="#5a3823" stroke-width="4"/>${dots}<rect x="-19" y="-7" width="38" height="14" rx="3" fill="#dba468" stroke="#4a3022" stroke-width="3" transform="rotate(${(at ?? 0) * 45})"/></svg>`;
    if (drawing !== dialed) dial.innerHTML = dialed = drawing;
    q<HTMLButtonElement>('[data-do=turn]').disabled = at === null;
    q('[data-do=take]').setAttribute('aria-pressed', String(taking));
    q('[data-do=move]').setAttribute('aria-pressed', String(furnishing.out && !furnishing.held));
    q('.set').hidden = !(hands.touch && furnishing.held);
  }
  wand.shown = furnishing.shown = draw;

  box.addEventListener('click', e => {
    const on = e.target as Element, of = (what: string) => on.closest<HTMLElement>(`[data-${what}]`)?.dataset[what], id = of('id'), to = of('tab'), form = of('form'), cut = of('cut'), act = of('do'), by = of('go'), now = chosen();
    if (!on.closest('.find')) (document.activeElement as HTMLElement | null)?.blur();
    if (on.closest('.look')) { picking = !picking; draw(); return; }
    if (on.closest('.shut')) { picking = false; draw(); return; }
    if (form || cut !== undefined) picking = false;
    if (id) choose(id as Id);
    else if (to) { tab = to as Tab; if (tab !== 'all' && tab !== 'recent') { wand.takesRoofs = tab === 'roofs'; wand.takesWalls = onWalls(); } search.value = ''; list.scrollTo(0, 0); draw(); }
    else if (form) { if (Number(form) || wand.form >= CURVE) {
      // From one curve to another, and back to a straight wall, the angle stays.
      const to = Number(form) as Form, angle = angleOf(wand.form, wand.turn);
      if (!to) { wand.form = angle % 2 as Form; wand.turn = angle >> 1; } else if (wand.form >= CURVE) wand.form = isAslant(wand.form) ? to + 2 as Form : to; else { wand.form = to; wand.turn = 0; }
    } wand.draw(); draw(); }
    else if (cut !== undefined && now && isHouse(now)) { cuts[read(now).what] = cut as Cut; wand.finish = finishOf(now); wand.draw(); draw(); }
    else if (act === 'turn') turn(); else if (act === 'move') move(); else if (act === 'take') useWand(null); else if (act === 'set') hand().set(); else if (act === 'done') done();
    // Almost as far as what shows, so that the last piece of before is still there.
    else if (by) list.scrollBy({ left: Number(by) * Math.max(120, list.clientWidth - 150), behavior: 'smooth' });
    else if (on.closest('.every')) { box.classList.toggle('tall'); list.scrollTo(0, 0); ends(); }
    else if (on.closest('.seek')) { if (box.classList.toggle('seeking')) search.focus(); else { search.value = style.value = ''; draw(); } }
  });
  search.addEventListener('input', () => { list.scrollTo(0, 0); draw(); });
  search.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') { search.value = ''; search.blur(); draw(); } else if (e.key === 'Enter') { const first = shown()[0]; search.blur(); if (first) choose(first); }
  });
  style.addEventListener('change', () => { style.blur(); list.scrollTo(0, 0); draw(); });

  // A press anywhere else closes the designs, and still does what it does there.
  window.addEventListener('pointerdown', e => { if (picking && !(e.target as Element).closest?.('#tray :is(.forms, .look)')) { picking = false; draw(); } }, true);
  // Taking back is the same for everything: the button and then a click, or the right mouse button at any time. Furniture is looked for first, because it stands on the floors.
  const canvas = document.getElementById('view');
  window.addEventListener('pointerdown', e => {
    if (!isOpen() || e.target !== canvas) return;
    if (!(e.pointerType === 'mouse' && e.button === 2) && !(wand.out && wand.tool === 'take' && e.button === 0)) return;
    const thing = wand.out && wand.roofAt(e.clientX, e.clientY) ? null : hand().pieceAt({ x: e.clientX, y: e.clientY });
    if (thing) hand().putAway(thing.id);
    if (thing || (furnishing.out && e.button === 2)) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);

  return {
    turn(): boolean { if (!wand.out) return false; turn(); return true; },
    /** Whether there is anything to furnish with. Then it shows the furniture. */
    furnishes(): boolean { if (!game.bag.builders_wand && !furnishing.has.packs.length) return false; if (['walls', 'windows', 'doors', 'floors', 'roofs'].includes(tab)) tab = 'bed'; list.scrollTo(0, 0); return true; },
    frame() {
      // The tray would lie over such a window, so opening one ends building. A piece in hand goes back or costs nothing.
      if (isOpen() && document.querySelector(WINDOWS)) done();
      if (TRIES_TRAY && !begun && game.bag.builders_wand && !document.getElementById('loading')) { begun = true; useWand('wall:'); }
    },
    key(code: string): boolean {
      if (!isOpen()) return false;
      if (picking && (code === 'Escape' || /^Digit[1-9]$/.test(code))) { picking = false; draw(); if (code === 'Escape') return true; }
      const digit = /^Digit([1-9])$/.exec(code)?.[1];
      if (digit) { const id = shown()[Number(digit) - 1]; if (id) choose(id); return true; }
      if (code === 'KeyR') turn(); else if (code === 'KeyX' && !furnishing.held?.from) useWand(null);
      else if (code === 'Escape' && furnishing.held) hand().drop();
      else if (code === 'KeyB' || code === 'KeyG' || code === 'KeyQ' || code === 'Escape') done();
      // Not at once, or the box would get the slash too.
      else if (code === 'Slash') setTimeout(() => { box.classList.add('seeking'); search.focus(); });
      else return false;
      return true;
    },
  };
}
