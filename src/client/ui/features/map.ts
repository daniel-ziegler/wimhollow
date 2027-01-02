// The small map at the top left, and the arrows to friends who are close but outside your screen. M or a tap makes the map big, and M, Escape, the X or a click beside it small again.
// Both zoom with + and −, the scroll wheel and two fingers. The big one can be dragged, and zooms out until all of the land is on it, also where nobody has been: there it shows only its shape (map-share.ts).
// On a computer the big one is a window: its edges and corners change its size, and the sign at its top moves it.
import { hardMarks, treasureSign } from '../hard-marks';
import { isFor } from '../../keys';
import { floorParts, outlineOf, withBelow } from '../../../rules/floor-parts';
import { CURVE, formOf, pathOf } from '../../../rules/wall-forms';
import { QUICK } from '../../address';
import { ahead, gently } from '../../view/ahead';
import type { PathNews } from '../../../rules/features/ending';
import { middleOfSquare, type MapNews, SQUARE } from '../../../rules/features/map';
import type { WorldMap } from '../../../rules/map';
import type { Thing, ThingKind } from '../../../rules/things';
import { exploredOf, hearExplored, isExplored } from '../../explored';
import type { Person } from '../../game';
import { HOME } from '../../home';
import { inFight } from '../../others';
import { isShutOff, noHomes } from '../../../rules/features/homeward';
import { mistOf } from '../../mist';
import { companionOf } from '../../companion';
import { alsoNext, picked, trackedGoals, whereNext } from '../../goals';
import { choose, chosenGoals, SEVERAL, unchoose } from '../../tracking';
import { campWay, leadsOn } from '../../camp-way';
import { raid } from '../../raid';
import { groundReady } from '../../view/mountain/ground';
import { COLORS } from '../../view/palette';
import { onPictureBack } from '../lost';
import { bridgesOf, drawBridge, drawWalks, type MapBridge, type MapWalk, type Stretch, walksOf } from './map-bridges';
import { paintedBeside } from './map-maker';
import { MapPicture } from './map-picture';
import { drawIcon } from './map-icons';
import { drawItemSign, ITEM_SIGN } from './map-item-sign';
import { itemInfo } from '../../../rules/items';
import { circled } from '../../mender';
import { markedOn, newlyMarked, type Marked } from '../../weapon-maps';
import { placesOn, type MapPlace } from './map-places';
import { isWaystoneId } from '../../../rules/waystones';
import { TRAVEL } from '../../waystones';
import { explorableOn, shareOf, type Explorable } from './map-share';
import { foundSquares, hintsOf, squaresOf } from './map-whole';
import { openShrine } from '../../levels';
import { WHOLE } from '../../played';
import './map.css';
import { sizeOf } from '../size';
import { Pane } from '../pane';
import { MORE_TIPS, Tip } from '../tip';
import { isFree, LOOKS, TURNS } from '../free-edge';
import { side, type StartScreen } from './screen';

/** An arrow points to a friend who is up to this many tiles away. It goes once they are `more` further, so that it doesn't flicker. */
export const CLOSE = { far: 40, more: 3 } as const;
/** Where the arrows to friends are right now, so that no other sign at the edge lies on one. */
export const FRIENDS_AT: { x: number; y: number }[] = [];
/** How many tiles fit across the small map, and at least across the big one. */
const ACROSS = 58, BIG_ACROSS = 60;
/** How far the small map zooms, against how it starts, and how many points a tile gets at most on the big one. */
const LEAST = 0.6, MOST = 3.5, BIG_MOST = 14;
/** Whoever has seen no more squares of the land than this has only just begun. */
const FEW = 12;
/** The big map has room for the clouds above the start once you have seen land this near to them, in tiles. */
const CLOUDS_SHOW = 70;
/** One press of + or −. */
const STEP = 1.5;
/** The map is drawn this often, in milliseconds. Walking moves it by about a point each time. */
const EVERY = 100;
/** Right and down on the screen, along the ground. Up on the map is up on the screen. */
const RIGHT = { x: 0.7431, z: -0.6691 }, DOWN = { x: 0.6691, z: 0.7431 };
const INK = '#1d1830', CREAM = '#fff3c0', WOOD = '#dba468';

/** Where to go next, in the blue of Wim and of the fireflies that wait there. How long one ring takes to spread, in milliseconds. */
const NEXT = { blue: '#7fd4ff', rings: 1800 } as const;
/** How the way to a map that you have just bought shows, once: how long each flash takes, in milliseconds, and how many there are. */
const POINT = { flash: 1300, times: 3 } as const;
/** Raiders, for as long as they are there. The first rings are wider, so that people look. In milliseconds. */
const RAID = { red: '#ff3b4e', rings: 1100, loud: 9000 } as const;

/** What a base is made of. Pieces this many tiles apart belong together, and a few of them, or a workbench, make a base. */
const BUILT: ReadonlySet<ThingKind> = new Set(['wall', 'furniture', 'floor', 'stairs', 'door', 'workbench', 'storage_chest', 'gem_plant', 'planter', 'cooking_fire', 'stone_wall', 'stone_gate', 'lantern', 'spirit_lamp']), APART = 8, ENOUGH = 6;
interface Spot { x: number; z: number }

/** The middle of each base. */
export function basesIn(things: Iterable<Thing>): Spot[] {
  const cells = new Map<string, Thing[]>(), key = (a: number, b: number) => `${a},${b}`, cell = (n: number) => Math.floor(n / APART);
  for (const thing of things) if (BUILT.has(thing.kind)) { const k = key(cell(thing.x), cell(thing.z)); cells.set(k, [...(cells.get(k) ?? []), thing]); }
  const bases: Spot[] = [];
  for (const first of [...cells.keys()]) {
    const parts: Thing[] = [], next = [first];
    for (let k = next.pop(); k !== undefined; k = next.pop()) {
      const here = cells.get(k);
      if (!here) continue;
      cells.delete(k);
      parts.push(...here);
      const [a, b] = k.split(',').map(Number) as [number, number];
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) next.push(key(a + i, b + j));
    }
    if (parts.length < ENOUGH && !parts.some(p => p.kind === 'workbench')) continue;
    // Plants can lie far around it, so the building itself says where it is.
    const solid = parts.filter(p => p.kind !== 'gem_plant' && p.kind !== 'planter'), of = solid.length ? solid : parts;
    bases.push({ x: of.reduce((sum, p) => sum + p.x, 0) / of.length, z: of.reduce((sum, p) => sum + p.z, 0) / of.length });
  }
  return bases;
}
const colorOf = (person: Person) => `#${(person.outfit?.cloak ?? COLORS.cloaks[person.look % COLORS.cloaks.length]!).toString(16).padStart(6, '0')}`;

const HOUSE = new Path2D('M-8 0 0 -8 8 0H5.5V7H-5.5V0Z'), DOOR = new Path2D('M-1.8 7V2.2H1.8V7Z'), CHEST = new Path2D('M-5 4.5V-1Q-5 -4.5 -1.5 -4.5H1.5Q5 -4.5 5 -1V4.5Z'), BAND = new Path2D('M-5 0H5M0 -1V1.6'), WISP = new Path2D('M0 -8.5C1.6 -4.6 5.4 -2.6 5.4 1.6A5.4 5.4 0 0 1 -5.4 1.6C-5.4 -1.2 -3.4 -2.2 -2.8 -4.8C-1.6 -4.2 -0.6 -5.6 0 -8.5Z'), HEART = new Path2D('M0 -0.8A2.4 2.4 0 1 1 -0.01 -0.8Z'), ARROW = new Path2D('M0 -8 6 6.5 0 3.4 -6 6.5Z');

export const map: StartScreen = app => {
  const { game } = app, box = document.createElement('div'), opener = document.createElement('button'), canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!, friends = document.createElement('div');
  box.id = 'map'; opener.type = 'button'; opener.className = 'opener';
  opener.setAttribute('aria-keyshortcuts', 'M');
  const key = document.createElement('kbd');
  key.textContent = 'M'; key.ariaHidden = 'true';
  /** Over the icons of places, for their names. */
  const names = document.createElement('span');
  names.id = 'map-names';
  const zooms = document.createElement('div');
  zooms.className = 'zooms';
  const [closer, further] = ([['+', 'Zoom in', STEP], ['−', 'Zoom out', 1 / STEP]] as const).map(([sign, label, by]) => {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = sign; button.ariaLabel = `${label} on the map`;
    button.addEventListener('click', e => { e.stopPropagation(); zoomBy(by); button.blur(); });
    zooms.append(button);
    return button;
  }) as [HTMLButtonElement, HTMLButtonElement];
  const shut = document.createElement('button'), beside = document.createElement('div');
  shut.type = 'button'; shut.className = 'shut'; shut.ariaLabel = 'Close the map'; shut.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
  /** All that lies beside the big map. A click there closes it, and does nothing in the world. */
  beside.id = 'map-beside'; beside.hidden = true;
  shut.addEventListener('click', e => { e.stopPropagation(); grow(false); shut.blur(); });
  beside.addEventListener('click', () => grow(false));
  /** The strip along the top of the big map: how much of the land you have explored. The map is moved by it. */
  const share = document.createElement('div');
  share.className = 'share';
  box.append(canvas, opener, names, key, zooms, shut, share);
  side().prepend(beside, box);
  friends.id = 'friends'; friends.ariaHidden = 'true';
  const hud = document.getElementById('hud')!;
  hud.prepend(friends);
  // Worlds with gear have one for everything on the screen, see bag.ts.
  if (!game.gear) new Tip(box, hud);

  let picture: MapPicture | null = null, pathed = false, big = false, smallZoom = 1, bigZoom = 1, wanted = 1, bigMost = 1, bigLeast = 1, drawnAt = 0, stale = true, bases: Spot[] = [], bridges: readonly MapBridge[] = [], walks: readonly MapWalk[] = [], floors = new Path2D(), walls = new Path2D();
  /** Where on the map a zoom stays still, the middle of the big map once it was moved, and what the map showed last. */
  let from: { x: number; y: number } | null = null, middleAt: Spot | null = null, view: (Spot & { k: number }) | null = null, pointed: { readonly to: readonly Marked[]; since: number | null } | null = null;
  /** All that there is to explore, once it was looked at. */
  let explorable: Explorable | null = null, looksAt: WorldMap | null = null;
  function survey() {
    const { land } = game, { map } = land;
    if (looksAt === map) return;
    looksAt = map; explorable = null;
    gently(explorableOn(land), found => { explorable = found; tellShare(); drawnAt = 0; }, () => game.land.map !== map);
  }
  /** Only the number changes as people walk, and only as the text of a node that is there, because anything put in makes the browser style the whole side of the screen again. */
  const explored = document.createElement('b'), percent = document.createTextNode(''); explored.append(percent);
  function tellShare() {
    if (!explorable) { share.replaceChildren(); return; }
    const now = shareOf(explorable, exploredOf(game));
    if (percent.data !== now) percent.data = now;
    if (!explored.isConnected) share.replaceChildren('Explored ', explored);
  }
  /** How far each arrow has moved along the edge, out from under a list or button, and where it is on its way to. */
  const moved = new Map<number, { turn: number; to: number; looked: number }>();
  const arrows = new Map<number, HTMLElement>(), calm = matchMedia('(prefers-reduced-motion: reduce)');

  /** The squares of land on the map. */
  const shownOf = () => (WHOLE ? squaresOf(game.land.map) : [...exploredOf(game)]);
  /** What a worker paints now. The same picture is often asked for twice before it is there. */
  let inWork: { land: WorldMap; pathed: boolean } | null = null;
  /** Painting the land takes a moment, so it is done behind the loading screen. */
  function prepare(land: WorldMap) {
    const done = () => picture?.map === land && picture.pathed === pathed;
    if (done() || (inWork?.land === land && inWork.pathed === pathed)) return;
    if (picture?.map !== land) picture = null;
    const over = () => game.land.map !== land || done(), show = (made: MapPicture) => { picture = made; made.reveal(shownOf()); if (!WHOLE) made.reveal(hintsOf(land)); drawnAt = 0; };
    // A test link or a stage opens without waiting for it: the map fills in a few seconds later. So does whoever is new, because the map is hidden while they pick their look.
    // While people play it is never painted at once, because that stops the game for up to two seconds. The first win over the Wartlock did that to everyone, for the path that it opens. The old picture stays until the new one is done.
    const late = () => over() || pathed !== asked, beside = async () => {
      const mine = inWork = { land, pathed: asked };
      const had = WHOLE ? null : shownOf(), painted = await paintedBeside(game.landName, asked, had, ({ all, hints }) => foundSquares(land, all, hints));
      if (inWork === mine) inWork = null;
      if (late()) return;
      if (painted) {
        const made = new MapPicture(land, asked, painted.whole, () => { drawnAt = 0; }), known = new Set(had);
        // One piece at a time, because taken in all at once the picture stopped the game.
        gently((function* () { for (const { piece, image } of painted.shown) { yield; made.take(piece, image); } return made; })(), () => {
          // Only what people have seen since then is new.
          if (had) made.reveal(shownOf().filter(square => !known.has(square)));
          picture = made; drawnAt = 0;
        }, late);
      } else gently(MapPicture.slowly(land, asked, shownOf), show, late);
    };
    const paint = () => { if (QUICK || exploredOf(game).size <= FEW || !document.getElementById('loading')) void beside(); else ahead(() => { if (!over()) { show(MapPicture.atOnce(land, pathed)); } }); }, asked = pathed;
    if (land.mountain) void groundReady(land).then(paint); else paint();
  }
  function grow(to: boolean) {
    if (!to) HOME.over();
    big = to; drawnAt = 0; pointed = null;
    // Only the first time that the map opens after you bought one. While you choose your home it waits.
    if (to && !HOME.picking) { const news = newlyMarked(game); if (news.length) pointed = { to: news, since: null }; }
    pane.place();
    // The big one always opens with everything on it. The small one stays as you left it.
    bigZoom = wanted = big ? 1 : smallZoom; from = null; middleAt = null;
    names.replaceChildren(); // This also puts their tooltip away.
    box.classList.toggle('big', big); beside.hidden = !big;
    opener.setAttribute('aria-label', big ? 'Make the map small' : 'Make the map big');
    opener.setAttribute('aria-expanded', String(big));
  }
  const pane = new Pane(box, {
    name: 'map', least: { w: 360, h: 280 }, own: { on: () => big, handle: '.share' },
    home: ({ x, y, w, h }) => { const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), wide = Math.min(w, 61 * rem, innerHeight * 1.45 - 15 * rem), high = Math.min(h, 45 * rem); return { x: x + (w - wide) / 2, y: y + (h - high) / 2, w: wide, h: high }; },
  });
  // A tap on an icon only says what it is, except on a waystone that you have bought, which takes you there.
  box.addEventListener('click', e => { if (dragged) return; if (HOME.picking && big) { const at = fromMiddle(e); if (view) HOME.tries(shifted(view, at.x / view.k, at.y / view.k)); return; } const { go: to, track } = (e.target as Element).closest<HTMLElement>('#map-names i')?.dataset ?? {}; if (big && track) { if (SEVERAL && chosenGoals().includes(track)) unchoose(track); else choose(track); drawnAt = 0; return; } if (big && isWaystoneId(to)) { grow(false); TRAVEL.to(to); return; } if (!big || !(e.target as Element).closest('#map-names i')) grow(!big); opener.blur(); });
  HOME.map = grow;
  grow(false);

  /** Zooms towards a spot on the map, from its middle. Without one, towards you. */
  function zoomBy(by: number, at: { x: number; y: number } | null = null) {
    wanted = Math.max(big ? bigLeast : LEAST, Math.min(big ? bigMost : MOST, wanted * by));
    from = at;
  }
  /** One step of the way to the wanted zoom. Says whether anything changed. */
  function zoomOn(): boolean {
    const zoom = big ? bigZoom : smallZoom;
    if (zoom === wanted) return false;
    const next = Math.abs(wanted / zoom - 1) < 0.01 ? wanted : zoom * (wanted / zoom) ** 0.35;
    if (!big) { smallZoom = next; return true; }
    if (view) {
      const { me } = game, { k, x, z } = view, dx = me ? me.shown.x - x : 0, dz = me ? me.shown.z - z : 0;
      const own = { x: (dx * RIGHT.x + dz * RIGHT.z) * k, y: (dx * DOWN.x + dz * DOWN.z) * k }, still = from ?? own, share = 1 / k - zoom / (next * k);
      middleAt = shifted(view, still.x * share, still.y * share);
    }
    bigZoom = next;
    return true;
  }
  const shifted = ({ x, z }: Spot, right: number, down: number): Spot => ({ x: x + right * RIGHT.x + down * DOWN.x, z: z + right * RIGHT.z + down * DOWN.z });
  const fromMiddle = (e: MouseEvent) => { const { left, top, width, height } = canvas.getBoundingClientRect(); return { x: e.clientX - left - width / 2, y: e.clientY - top - height / 2 }; };

  // On the map the wheel and two fingers zoom it, and not the game or the page.
  box.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * (e.deltaMode ? 33 : 1) * (e.ctrlKey ? 0.01 : 0.002)), fromMiddle(e)); }, { passive: false });
  const fingers = new Map<number, { x: number; y: number }>();
  /** The press moved the map, so the click at its end means nothing. */
  let dragged = false, went = 0;
  box.addEventListener('pointerdown', e => {
    if (e.button || (e.target as Element).closest('.zooms, .shut, .home-card')) return;
    if (!fingers.size) { dragged = false; went = 0; }
    // The window itself is moved or changes its size.
    if ((e.target as Element).closest('.edge, .share')) { dragged = true; return; }
    fingers.set(e.pointerId, fromMiddle(e));
  });
  addEventListener('pointermove', e => {
    const was = fingers.get(e.pointerId);
    if (!was) return;
    const is = fromMiddle(e), dx = is.x - was.x, dy = is.y - was.y, other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
    fingers.set(e.pointerId, is);
    went += Math.hypot(dx, dy);
    if (other) {
      const before = Math.hypot(was.x - other.x, was.y - other.y), after = Math.hypot(is.x - other.x, is.y - other.y);
      dragged = true;
      if (before > 10 && after > 10) zoomBy(after / before, { x: (is.x + other.x) / 2, y: (is.y + other.y) / 2 });
    }
    if (went > 8) dragged = true;
    if (dragged && big && view) { const share = 1 / view.k / fingers.size; view = { ...view, ...shifted(view, -dx * share, -dy * share) }; middleAt = view; drawnAt = 0; }
  });
  for (const end of ['pointerup', 'pointercancel'] as const) addEventListener(end, e => { fingers.delete(e.pointerId); });

  /** Nothing is on the map before you have seen where it is, except your friends. Where the team looks things over all of it is (client/played.ts). */
  const isSeen = (at: Spot) => WHOLE || isExplored(game, at);
  function look() {
    stale = false;
    const things = [...game.land.things.values()].filter(isSeen);
    bases = basesIn(things);
    bridges = bridgesOf(game.land.map).filter(isSeen); walks = walksOf(game.land.map).filter(isSeen);
    floors = new Path2D(); walls = new Path2D();
    const parts = floorParts(withBelow(things)), parted = new Set(parts.map(p => `${p.x},${p.z}`));
    for (const p of parts) outlineOf(p)?.forEach(([x, z], i) => { if (i) floors.lineTo(p.x + x, p.z + z); else floors.moveTo(p.x + x, p.z + z); });
    for (const { kind, x, z, state } of things) {
      if ((kind === 'floor' || kind === 'stairs') && formOf(state)) { floors.moveTo(x, z - 1); floors.lineTo(x + 1, z); floors.lineTo(x, z + 1); floors.lineTo(x - 1, z); floors.closePath(); continue; }
      if (kind === 'floor' && parted.has(`${x - 0.5},${z - 0.5}`)) continue;
      if (kind === 'floor' || kind === 'stairs') floors.rect(x - 0.5, z - 0.5, 1, 1);
      else if (kind === 'wall' || kind === 'door' || kind === 'stone_wall' || kind === 'stone_gate') pathOf({ x, z, state }, formOf(state) >= CURVE ? 6 : 1).forEach((at, i) => { if (i) walls.lineTo(at.x, at.z); else walls.moveTo(at.x, at.z); });
    }
  }

  /** Puts a spot with its name over each icon that shows. Only what changed is touched, so that a tooltip stays. */
  // Browsers keep canvases like this one on the graphics chip too, so it is empty after they lost that.
  onPictureBack(() => { picture = null; prepare(game.land.map); });
  function name(shown: readonly { place: MapPlace; x: number; y: number; wide: number }[]) {
    while (names.childElementCount > shown.length) names.lastElementChild!.remove();
    shown.forEach(({ place, x, y, wide }, i) => {
      const spot = (names.children[i] ?? names.appendChild(document.createElement('i'))) as HTMLElement, at = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
      const tip = `place: ${place.name} ${place.line ?? ''}`;
      if (!MORE_TIPS.has(tip)) MORE_TIPS.set(tip, () => `<div class="tip-text"><h2>${place.name}</h2>${place.camp ? hardMarks(place.camp) + treasureSign(place.camp) : ''}${place.line ? `<p>${place.line}</p>` : ''}</div>`);
      if (spot.dataset.tip !== tip) spot.dataset.tip = tip;
      if (spot.dataset.go !== place.go) { if (place.go) spot.dataset.go = place.go; else delete spot.dataset.go; }
      if (spot.dataset.track !== place.track) { if (place.track) spot.dataset.track = place.track; else delete spot.dataset.track; }
      if (spot.style.transform !== at) spot.style.transform = at;
      if (spot.style.width !== `${wide}px`) spot.style.width = spot.style.height = `${wide}px`;
    });
  }

  /** How far something reaches on the screen, along both of its sides, in tiles. */
  interface Reach { left: number; right: number; top: number; bottom: number }
  const NOWHERE: Reach = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  function reachOf(spots: Iterable<Spot>, from = NOWHERE): Reach {
    let { left, right, top, bottom } = from;
    for (const { x, z } of spots) {
      const a = x * RIGHT.x + z * RIGHT.z, b = x * DOWN.x + z * DOWN.z;
      left = Math.min(left, a); right = Math.max(right, a); top = Math.min(top, b); bottom = Math.max(bottom, b);
    }
    return { left, right, top, bottom };
  }
  /** These are thousands of squares and the map is drawn 10 times a second, so each is looked at again only when it is another one. */
  let ofSeen: { of: unknown; reach: Reach } | null = null, ofAll: { of: unknown; reach: Reach } | null = null;
  const reachSeen = () => { const of = WHOLE ? game.land.map : exploredOf(game); if (ofSeen?.of !== of) ofSeen = { of, reach: reachOf(shownOf().map(middleOfSquare)) }; return ofSeen.reach; };
  const reachAll = () => { if (!explorable) return NOWHERE; if (ofAll?.of !== explorable) ofAll = { of: explorable, reach: reachOf([...explorable.squares].map(middleOfSquare)) }; return ofAll.reach; };

  /** What the big map shows, from the side of the camera: at first all that you have seen, and zoomed out all of the land. */
  function whole(me: Spot, wide: number, high: number) {
    // Also where your weapon maps lead, mostly to land that you haven't seen. Otherwise a map that you have just bought doesn't seem to show anything. The shrine for a waiting level too, which was a half sign in a corner.
    const seen = reachOf([me, ...markedOn(game).filter(m => m.step === 'own'), ...[circled(game) ?? []].flat(), ...[openShrine(game) ?? []].flat()], reachSeen()), room = SQUARE * 2.4;
    // Room for the clouds above what you have seen of the start, so that people see that there may be something up there.
    // Whoever has only just begun, far below them, still sees their own land large.
    let { top } = seen;
    if (!WHOLE) for (const { x, z } of hintsOf(game.land.map).map(middleOfSquare)) {
      const a = x * RIGHT.x + z * RIGHT.z, b = x * DOWN.x + z * DOWN.z;
      if (a > seen.left - SQUARE && a < seen.right + SQUARE && b > seen.top - CLOUDS_SHOW) top = Math.min(top, b);
    }
    const all = reachAll(), left = Math.min(seen.left, all.left), right = Math.max(seen.right, all.right), first = Math.min(top, all.top), last = Math.max(seen.bottom, all.bottom);
    const fit = (across: number, down: number) => Math.min(wide / Math.max(BIG_ACROSS, across + room), high / Math.max(BIG_ACROSS * high / wide, down + room));
    const fits = fit(seen.right - seen.left, seen.bottom - top), least = Math.min(1, fit(right - left, last - first + room) / fits);
    // Whoever looks at all of it still does once the window has another size.
    if (wanted <= bigLeast && bigLeast < 1) { if (bigZoom === wanted) bigZoom = least; wanted = least; }
    bigLeast = least; wanted = Math.max(wanted, least);
    bigMost = Math.max(1, BIG_MOST / fits);
    const scale = fits * bigZoom, a = (seen.left + seen.right) / 2, b = (top + seen.bottom) / 2;
    // Its middle can be anywhere that keeps the land on it. Zoomed out there is more room above and below, because the sign with the share lies at the top.
    const to = middleAt ?? { x: a * RIGHT.x + b * DOWN.x, z: a * RIGHT.z + b * DOWN.z };
    const held = (n: number, from: number, until: number, size: number) => { const spare = Math.max(0, (until - from + room - size / scale) / 2), middle = (from + until) / 2; return Math.max(middle - spare, Math.min(middle + spare, n)); };
    const c = held(to.x * RIGHT.x + to.z * RIGHT.z, left, right, wide), d = held(to.x * DOWN.x + to.z * DOWN.z, first, last, high);
    return { x: c * RIGHT.x + d * DOWN.x, z: c * RIGHT.z + d * DOWN.z, scale };
  }

  /** Sparks of Wim that rise and circle around the place it leads you to, over a soft light. now: in seconds. */
  function sparkle(now: number) {
    const light = pen.createRadialGradient(0, 0, 2, 0, 0, 17), ring = now * 1000 % NEXT.rings / NEXT.rings;
    light.addColorStop(0, '#c9efffd0'); light.addColorStop(0.5, `${NEXT.blue}70`); light.addColorStop(1, `${NEXT.blue}00`);
    pen.fillStyle = light; pen.beginPath(); pen.arc(0, 0, 17, 0, 7); pen.fill();
    pen.beginPath(); pen.arc(0, 0, 6 + ring * 11, 0, 7); pen.globalAlpha = 1 - ring; pen.strokeStyle = '#e4f6ff'; pen.lineWidth = 2; pen.stroke(); pen.globalAlpha = 1;
    for (let i = 0; i < 7; i++) {
      const f = (now * 0.45 + i * 0.37) % 1, turn = i * 2.4 + now * 0.9, far = 11 - 5 * f, x = Math.cos(turn) * far, y = Math.sin(turn) * far * 0.7 + 5 - 13 * f, r = (1.6 + (i % 3) * 0.6) * Math.sin(Math.PI * Math.min(1, 0.15 + f * 0.85));
      pen.beginPath(); pen.arc(x, y, r + 1, 0, 7); pen.fillStyle = '#2f86d8c0'; pen.fill();
      pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fillStyle = i % 2 ? NEXT.blue : '#ffffff'; pen.fill();
    }
  }

  /** While you choose your home: what can't be it lies in the dark. */
  function shade() {
    const { land } = game, cleared = mistOf(game).clearedAt !== null, dark = new Path2D();
    for (const { x, z, radius } of noHomes(land)) if (isSeen({ x, z })) { dark.moveTo(x + radius, z); dark.arc(x, z, radius, 0, 7); }
    for (const square of shownOf()) { const { x, z } = middleOfSquare(square); if (isShutOff(land, { x, z }, cleared)) dark.rect(x - SQUARE / 2, z - SQUARE / 2, SQUARE, SQUARE); }
    pen.fillStyle = '#1d1830a8'; pen.fill(dark);
  }

  const size = sizeOf(canvas, () => draw());
  function draw() {
    const me = game.me, { wide, high } = size, sharp = Math.min(2, devicePixelRatio);
    if (!me || !wide) return;
    if (stale) look();
    if (canvas.width !== Math.round(wide * sharp) || canvas.height !== Math.round(high * sharp)) { canvas.width = Math.round(wide * sharp); canvas.height = Math.round(high * sharp); }
    const places = placesOn(game).filter(place => place.unseen || isSeen(place)), middle = big ? whole(me.shown, wide, high) : { ...me.shown, scale: (wide / ACROSS) * smallZoom }, k = middle.scale;
    view = { x: middle.x, z: middle.z, k };
    closer.disabled = wanted >= (big ? bigMost : MOST); further.disabled = wanted <= (big ? bigLeast : LEAST);
    const spot = ({ x, z }: Spot) => { const dx = x - middle.x, dz = z - middle.z; return { x: (dx * RIGHT.x + dz * RIGHT.z) * k, y: (dx * DOWN.x + dz * DOWN.z) * k }; };
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, canvas.width, canvas.height);

    // On the land, in tiles.
    pen.setTransform(k * RIGHT.x * sharp, k * DOWN.x * sharp, k * RIGHT.z * sharp, k * DOWN.z * sharp, canvas.width / 2, canvas.height / 2);
    pen.translate(-middle.x, -middle.z);
    if (big && !WHOLE && explorable) pen.drawImage(explorable.shape, explorable.start, explorable.start);
    picture?.draw(pen, (at, far) => { const { x, y } = spot(at); return Math.abs(x) < wide / 2 + far * k && Math.abs(y) < high / 2 + far * k; });
    pen.save();
    pen.setTransform(sharp, 0, 0, sharp, canvas.width / 2, canvas.height / 2);
    drawWalks(pen, walks.flatMap(({ from, to }): Stretch[] => { const a = spot(from), b = spot(to), off = (p: number, q: number, most: number) => Math.min(Math.abs(p), Math.abs(q)) > most / 2 + 30; return off(a.x, b.x, wide) || off(a.y, b.y, high) ? [] : [[a.x, a.y, b.x, b.y]]; }), k);
    pen.restore();
    for (const bridge of bridges) {
      const at = spot(bridge), room = (bridge.long + 2) * k + 20;
      if (Math.abs(at.x) > wide / 2 + room || Math.abs(at.y) > high / 2 + room) continue;
      const { cos, sin } = bridge;
      pen.save();
      pen.setTransform(sharp, 0, 0, sharp, canvas.width / 2 + at.x * sharp, canvas.height / 2 + at.y * sharp);
      pen.rotate(Math.atan2(cos * DOWN.x - sin * DOWN.z, cos * RIGHT.x - sin * RIGHT.z));
      drawBridge(pen, bridge, k);
      pen.restore();
    }
    if (HOME.picking) shade();
    pen.fillStyle = WOOD; pen.fill(floors);
    pen.strokeStyle = INK; pen.lineWidth = Math.max(0.35, 1.4 / k); pen.stroke(walls);

    // Signs, which keep their size. Friends and bases that don't fit stay at the edge, on their side of it.
    const small = wide < 120 ? 0.8 : 1, inside = (at: { x: number; y: number }, room: number) => {
      if (big) { const x = wide / 2 - room, y = high / 2 - room; return { x: Math.max(-x, Math.min(x, at.x)), y: Math.max(-y, Math.min(y, at.y)), out: Math.abs(at.x) > x || Math.abs(at.y) > y }; }
      const far = Math.hypot(at.x, at.y), most = wide / 2 - room, share = far > most ? most / far : 1;
      return { x: at.x * share, y: at.y * share, out: share < 1 };
    };
    const sign = (at: { x: number; y: number }, size: number, turn: number, paint: () => void) => {
      pen.setTransform(sharp, 0, 0, sharp, canvas.width / 2 + at.x * sharp, canvas.height / 2 + at.y * sharp);
      pen.rotate(turn); pen.scale(size * small, size * small);
      pen.lineJoin = 'round'; pen.strokeStyle = INK;
      paint();
    };
    const solid = (path: Path2D, color: string, line = 2.4) => { pen.lineWidth = line * 2; pen.stroke(path); pen.fillStyle = color; pen.fill(path); };
    // The way to what you have just bought flashes a few times. Then only its sign is left.
    // Counted from the first picture, so that a slow device doesn't miss it.
    const since = pointed ? performance.now() - (pointed.since ??= performance.now()) : 0;
    if (since >= POINT.flash * POINT.times) pointed = null;
    const isPointed = (o: Spot) => pointed?.to.find(m => m.x === o.x && m.z === o.z), flash = calm.matches ? 1 : (1 - Math.cos(since / POINT.flash * Math.PI * 2)) / 2, fades = Math.min(1, since / 250, (POINT.flash * POINT.times - since) / 500);
    const at = me.shown, shown: { place: MapPlace; x: number; y: number; wide: number }[] = [];
    // With the whole land on it there are many, so they are smaller until you zoom in.
    const less = !big ? 1 : WHOLE ? Math.min(1, (wide < 500 ? 0.62 : 0.8) * Math.sqrt(bigZoom)) : Math.max(0.62, Math.min(1, Math.sqrt(bigZoom)));
    // Fewer icons are easier to read, so one that would lie on another isn't drawn.
    for (const place of places) {
      // Weapon maps stay on the big map for good, and on the small one only while you follow them. The puzzle itself still shows there.
      if (!big && place.shows && !place.wanted) continue;
      const p = inside(spot(place), place.boss ? 14 : place.shows && big ? 24 : 11);
      if (p.out && place.small) continue;
      // The small map shows only what is in its range, bosses too, and where you should go now. The big one shows them all until you zoom in.
      if (p.out && (!big || bigZoom > 1 || middleAt) && !place.wanted && !isPointed(place)) continue;
      const wide = 24 * (place.shows ? ITEM_SIGN[place.shows.how] : place.boss || place.go ? 1.1 : place.small ? 0.6 : 0.85) * (big ? 1.15 : 0.9) * small * less;
      const lies = () => shown.find(o => Math.hypot(o.x - p.x, o.y - p.y) < (o.wide + wide) * (WHOLE && big ? 0.34 : 0.42));
      let over = lies();
      // Where a map leads always shows, because people paid for it. It moves aside instead.
      if (over && (place.shows || place.over)) { const away = Math.hypot(p.x - over.x, p.y - over.y), by = (over.wide + wide) * 0.43 / (away || 1); p.x = over.x + (away ? p.x - over.x : 1) * by; p.y = over.y + (p.y - over.y) * by; over = lies(); }
      if (over && !place.shows && !place.over) continue;
      shown.push({ place, x: p.x, y: p.y, wide });
    }
    // The way from you to the place that was asked for.
    if (big && pointed) for (const to of pointed.to) {
      const a = spot(at), b = inside(spot(to), 24);
      pen.globalAlpha = flash;
      pen.setTransform(sharp, 0, 0, sharp, canvas.width / 2, canvas.height / 2);
      pen.beginPath(); pen.moveTo(a.x, a.y); pen.lineTo(b.x, b.y); pen.lineCap = 'round'; pen.setLineDash([1, 11]);
      pen.strokeStyle = INK; pen.lineWidth = 7; pen.stroke(); pen.strokeStyle = CREAM; pen.lineWidth = 3.6; pen.stroke(); pen.setLineDash([]); pen.lineCap = 'butt'; pen.globalAlpha = 1;
    }
    // The first ones last, so that they lie on top.
    for (const { place, wide, ...p } of [...shown].reverse()) sign(p, wide / 24 / small, 0, () => (place.shows ? drawItemSign(pen, place.shows.item, place.shows.how) : drawIcon(pen, place.icon, place.faded)));
    /** Whether one of your weapon maps leads to this place of the picture, or the mushroom cook is there. Its goal then only shines around that and covers neither it nor its name. */
    const paid = (p: { x: number; y: number }) => shown.some(o => (o.place.shows?.how === 'waits' || o.place.over) && Math.hypot(o.x - p.x, o.y - p.y) < 22);
    // Also where nobody has been yet, because it is where you are sent.
    const wim = companionOf(game), found = leadsOn(game.position), next: ReturnType<typeof whereNext> = found ? { ...found, wide: 1, deep: 1, tall: 1, count: 0, sign: undefined } : whereNext(game);
    // While Wim leads you, it is the sign for where to go. After the first trail there may be a closer goal beside the story.
    // The goal that you clicked is the one to show, and Wim's only while it is the same.
    const follows = trackedGoals(game), own = picked() !== null && next !== null, isWims = own && wim.leadsTo !== null && Math.hypot(wim.leadsTo.x - next.x, wim.leadsTo.z - next.z) < 3;
    if (next && (own ? !isWims : !(wim.here && wim.leading && (!wim.free || wim.toMarket)))) {
      const p = inside(spot(next), 9), along = calm.matches ? 0.4 : performance.now() % NEXT.rings / NEXT.rings, color = follows[0]?.color ?? NEXT.blue;
      sign(p, big ? 1.15 : 1, 0, () => {
        pen.beginPath(); pen.arc(0, 0, (next.sign ? 8 : 5) + along * 7, 0, 7); pen.globalAlpha = 1 - along; pen.strokeStyle = color; pen.lineWidth = 2.4; pen.stroke(); pen.globalAlpha = 1;
        if (next.sign) { drawIcon(pen, next.sign.icon); return; }
        pen.beginPath(); pen.arc(0, 0, 5, 0, 7); pen.strokeStyle = INK; pen.lineWidth = 4; pen.stroke(); pen.fillStyle = color; pen.fill();
        pen.beginPath(); pen.arc(0, 0, 2.1, 0, 7); pen.fillStyle = '#ffffff'; pen.fill();
      });
      if (!paid(p)) shown.push({ place: { ...next, icon: 'shrine', name: found ? 'The open gate' : next.sign?.name ?? 'Your next goal' }, x: p.x, y: p.y, wide: 20 * small });
    }
    // The others that you follow, smaller and still, each in its color. A weapon has its own sign there.
    for (const { name: called, color, ...to } of alsoNext(game)) {
      const p = inside(spot(to), 9);
      if (paid(p)) continue;
      sign(p, big ? 1.05 : 0.85, 0, () => { pen.beginPath(); pen.arc(0, 0, 5, 0, 7); pen.strokeStyle = INK; pen.lineWidth = 4; pen.stroke(); pen.fillStyle = color; pen.fill(); pen.beginPath(); pen.arc(0, 0, 2.1, 0, 7); pen.fillStyle = '#ffffff'; pen.fill(); });
      shown.push({ place: { ...to, icon: 'shrine', name: called }, x: p.x, y: p.y, wide: 18 * small });
    }
    const goal = wim.here && (picked() === null || isWims) ? wim.leadsTo : null;
    if (goal) {
      const p = inside(spot(goal), 13), now = calm.matches ? 0 : performance.now() / 1000;
      sign(p, big ? 1.5 : 1, 0, () => sparkle(now));
      if (!paid(p)) shown.push({ place: { ...goal, icon: 'shrine', name: 'Wim is leading you here' }, x: p.x, y: p.y, wide: 30 * small });
    }
    // Somebody drew around this place with a pen: two turns that don't quite meet.
    const around = big ? circled(game) : null;
    if (around) sign(spot(around), 1, 0, () => {
      for (const [color, width] of [[CREAM, 7], ['#b0473f', 3.4]] as const) {
        pen.beginPath();
        for (let i = 0; i <= 44; i++) { const a = i / 44 * 11.6 - 2.2, r = 23 + i * 0.09 + 1.4 * Math.sin(a * 1.7); pen.lineTo(Math.cos(a) * r * 1.12, Math.sin(a) * r * 0.92); }
        pen.strokeStyle = color; pen.lineWidth = width; pen.lineCap = pen.lineJoin = 'round'; pen.stroke(); pen.lineCap = 'butt'; pen.lineJoin = 'miter';
      }
    });
    // Once more, over the light of a goal at the same place.
    for (const { place, wide: size, x, y } of shown) {
      if (place.over) sign({ x, y }, size / 24 / small, 0, () => drawIcon(pen, place.icon));
      if (place.shows?.how !== 'waits') continue;
      const points = big ? isPointed(place) : undefined, ring = calm.matches ? 0.4 : performance.now() % NEXT.rings / NEXT.rings;
      if (points) sign({ x, y }, 1, 0, () => { pen.beginPath(); pen.arc(0, 0, 18 + ring * 16, 0, 7); pen.globalAlpha = (1 - ring) * fades; pen.strokeStyle = '#ffc93d'; pen.lineWidth = 4; pen.stroke(); pen.globalAlpha = 1; });
      const follow = follows.find(goal => goal.name === place.track);
      if (follow) sign({ x, y }, size / 24 / small, 0, () => { pen.beginPath(); pen.arc(0, 0, 14.5, 0, 7); pen.strokeStyle = INK; pen.lineWidth = 5; pen.stroke(); pen.strokeStyle = follow.color; pen.lineWidth = 2.8; pen.stroke(); });
      sign({ x, y }, size / 24 / small * (points ? 1 + 0.35 * fades : 1), 0, () => drawItemSign(pen, place.shows!.item, 'waits'));
      if (points) sign({ x, y }, 1, 0, () => {
        const called = points.all.map(id => itemInfo(id).name).join(' and ');
        pen.globalAlpha = fades; pen.font = '600 15px Fredoka, sans-serif'; pen.textAlign = 'center'; pen.textBaseline = 'middle';
        // Inside the map, also beside an edge.
        const half = pen.measureText(called).width / 2 + 10, left = wide / 2 - half - 6, to = Math.max(-left, Math.min(left, x)) - x, down = y > high / 2 - 66 ? -36 : 36;
        pen.beginPath(); pen.roundRect(to - half, down - 13, half * 2, 26, 13); pen.fillStyle = INK; pen.fill(); pen.fillStyle = CREAM; pen.fillText(called, to, down + 1); pen.globalAlpha = 1;
      });
    }
    if (wim.here) {
      const p = inside(spot(wim.at), 9), along = calm.matches || !wim.leading ? 0 : performance.now() % NEXT.rings / NEXT.rings;
      sign(p, big ? 1.25 : 1, 0, () => {
        if (along) { pen.beginPath(); pen.arc(0, 0, 6 + along * 8, 0, 7); pen.globalAlpha = 1 - along; pen.strokeStyle = NEXT.blue; pen.lineWidth = 2.4; pen.stroke(); pen.globalAlpha = 1; }
        solid(WISP, NEXT.blue, 1.6); pen.fillStyle = '#ffffff'; pen.fill(HEART);
      });
      shown.push({ place: { x: wim.at.x, z: wim.at.z, icon: 'shrine', name: 'Wim' }, x: p.x, y: p.y, wide: 20 * small });
    }
    // The last ones of a camp whose gate waits for them.
    for (const foe of campWay.last) {
      const p = inside(spot(foe), 9);
      sign(p, big ? 1.15 : 1, 0, () => { pen.beginPath(); pen.arc(0, 0, 4.4, 0, 7); pen.strokeStyle = INK; pen.lineWidth = 3.6; pen.stroke(); pen.fillStyle = RAID.red; pen.fill(); });
      shown.push({ place: { ...foe, icon: 'camp', name: 'One of the last enemies here' }, x: p.x, y: p.y, wide: 18 * small });
    }
    const raided = raid.at && inside(spot(raid.at), 11);
    if (raided) shown.push({ place: { ...raid.at!, icon: 'camp', name: 'Raiders!' }, x: raided.x, y: raided.y, wide: 22 * small });
    name(shown);
    const houses = bases.map(base => {
      const p = spot(base), edge = inside(p, 11);
      // Above the building, so that what is in it stays in sight.
      const at = edge.out ? edge : inside({ x: p.x, y: p.y - 11 }, 11);
      sign(at, edge.out ? 0.8 : 1, 0, () => { solid(HOUSE, '#f0634a', 1.8); pen.fillStyle = CREAM; pen.fill(DOOR); });
      return at;
    });
    for (const thing of game.land.things.values()) {
      // One that was opened has nothing left in it, unless it is for keeping things in.
      const { kind } = thing, found = kind === 'chest' && !thing.state.open;
      if ((!found && kind !== 'storage_chest') || !isSeen(thing)) continue;
      const p = spot(thing);
      if (inside(p, 4).out) continue;
      // Where the sign of a house would lie under it, it stands beside the house.
      const house = houses.find(h => Math.hypot(h.x - p.x, h.y - p.y) < 13 * small);
      sign(house ? { x: house.x + 12 * small, y: house.y + 3 * small } : p, big ? 1.1 : 0.85, 0, () => { solid(CHEST, found ? '#f2b63d' : '#b0714a', 1.6); pen.lineWidth = 1.4; pen.stroke(BAND); });
    }
    if (raided) {
      const now = performance.now(), along = calm.matches ? 0.4 : (now - raid.since) % RAID.rings / RAID.rings, wide = now - raid.since < RAID.loud ? 26 : 12;
      sign(raided, big ? 1.15 : 1, 0, () => {
        pen.beginPath(); pen.arc(0, 0, 6 + along * wide, 0, 7); pen.globalAlpha = 1 - along; pen.strokeStyle = RAID.red; pen.lineWidth = 3.4; pen.stroke(); pen.globalAlpha = 1;
        pen.beginPath(); pen.arc(0, 0, 6, 0, 7); pen.strokeStyle = INK; pen.lineWidth = 4; pen.stroke(); pen.fillStyle = RAID.red; pen.fill();
        pen.fillStyle = '#ffffff'; pen.fillRect(-1.2, -3.8, 2.4, 4.6); pen.fillRect(-1.2, 1.8, 2.4, 2.2);
      });
    }
    for (const person of game.people.values()) {
      if (person === me) continue;
      const p = inside(spot(person.shown), 8);
      sign(p, p.out ? 0.8 : 1, 0, () => {
        pen.beginPath(); pen.arc(0, 0, 5, 0, 7);
        pen.lineWidth = 6.5; pen.stroke(); pen.strokeStyle = CREAM; pen.lineWidth = 3.4; pen.stroke();
        pen.fillStyle = colorOf(person); pen.fill();
        if (!big) return;
        pen.font = '800 13px Nunito, ui-rounded, system-ui, sans-serif'; pen.textAlign = 'center';
        pen.strokeStyle = INK; pen.lineWidth = 4; pen.strokeText(person.name, 0, 21); pen.fillStyle = CREAM; pen.fillText(person.name, 0, 21);
      });
    }
    const { picking } = HOME;
    if (picking?.at) {
      const p = spot(picking.at), along = calm.matches ? 0.4 : performance.now() % NEXT.rings / NEXT.rings;
      sign(p, 1.5, 0, () => { pen.beginPath(); pen.arc(0, 0, 8 + along * 12, 0, 7); pen.globalAlpha = 1 - along; pen.strokeStyle = '#fff8e4'; pen.lineWidth = 2.6; pen.stroke(); pen.globalAlpha = 1; drawIcon(pen, 'home'); });
    }
    const ahead = { x: Math.sin(at.facing), z: Math.cos(at.facing) };
    sign(spot(at), 0.95, Math.atan2(ahead.x * RIGHT.x + ahead.z * RIGHT.z, -(ahead.x * DOWN.x + ahead.z * DOWN.z)), () => solid(ARROW, '#fff8e4', 1.8));
  }

  /** Puts an arrow at the edge of the screen for each friend who is close and outside it. */
  function point() {
    const me = game.me;
    FRIENDS_AT.length = 0;
    if (!me) return;
    let from: { x: number; y: number } | null = null;
    const placed: { x: number; y: number; name: HTMLElement; says: string; more: number }[] = [], fights = inFight(), away = (p: Person) => Math.hypot(p.shown.x - me.shown.x, p.shown.z - me.shown.z);
    // The nearest first, because one arrow stands for all who would lie on it. Whoever has it keeps it until another is clearly nearer, so that the name doesn't flicker.
    for (const person of [...game.people.values()].map(person => ({ person, far: away(person) - (arrows.get(person.id)?.hidden === false ? 3 : 0) })).sort((a, b) => a.far - b.far).map(one => one.person)) {
      if (person === me) continue;
      const far = away(person);
      let arrow = arrows.get(person.id);
      const near = far < CLOSE.far + (arrow && !arrow.hidden ? CLOSE.more : 0), to = near ? app.onScreen({ x: person.shown.x, y: 0.6, z: person.shown.z }) : null;
      // Not in a fight: everyone is close then, and on a phone their names lay over it.
      if (!to || fights || (to.x > 0 && to.x < innerWidth && to.y > 0 && to.y < innerHeight)) { if (arrow) arrow.hidden = true; moved.delete(person.id); continue; }
      if (!arrow) {
        arrow = document.createElement('div');
        arrow.innerHTML = '<svg viewBox="-13 -13 26 26"><path d="M0 -10.5 8.5 8 0 4.2 -8.5 8Z"/></svg><b></b>';
        arrow.querySelector('b')!.textContent = person.name;
        arrow.style.setProperty('--cloak', colorOf(person));
        arrows.set(person.id, arrow);
        friends.append(arrow);
      }
      from ??= app.onScreen({ x: me.shown.x, y: 0.6, z: me.shown.z });
      // Around an oval, which keeps clear of what lies in the corners, and of the bar.
      const x = to.x - from.x, y = to.y - from.y, middle = { x: innerWidth / 2, y: (innerHeight - 60) / 2 }, wide = middle.x - 52, high = middle.y - 58, place = (turn: number) => { const a = Math.atan2(y / high, x / wide) + turn; return { x: middle.x + Math.cos(a) * wide, y: middle.y + Math.sin(a) * high }; };
      const now = performance.now(), fresh = !moved.has(person.id), way = moved.get(person.id) ?? { turn: 0, to: 0, looked: -Infinity }; moved.set(person.id, way);
      if (now - way.looked > LOOKS) {
        way.looked = now; if (!isFree(place(way.to)) || (way.to && isFree(place(0)))) way.to = TURNS.find(turn => isFree(place(turn))) ?? 0;
        if (fresh) way.turn = way.to;
      }
      way.turn += (way.to - way.turn) * 0.12;
      const at = place(way.turn), other = placed.find(o => Math.abs(o.x - at.x) < 58 && Math.abs(o.y - at.y) < 40);
      if (other) { other.more++; arrow.hidden = true; continue; }
      placed.push({ ...at, name: arrow.querySelector('b')!, says: person.name, more: 0 });
      arrow.hidden = false;
      arrow.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -50%)`;
      (arrow.firstChild as SVGElement).style.transform = `rotate(${Math.atan2(to.x - at.x, at.y - to.y).toFixed(3)}rad)`;
    }
    FRIENDS_AT.push(...placed);
    for (const { name, says, more } of placed) { const text = more ? `${says} +${more}` : says; if (name.textContent !== text) name.textContent = text; }
    for (const [id, arrow] of arrows) if (!game.people.has(id)) { arrow.remove(); arrows.delete(id); moved.delete(id); }
  }

  return {
    welcome() { for (const arrow of arrows.values()) arrow.remove(); arrows.clear(); stale = true; prepare(game.land.map); survey(); },
    changed() { stale = true; },
    news(news) {
      if ('t' in (news as MapNews | PathNews)) { pathed = (news as PathNews).open; prepare(game.land.map); return; }
      const m = news as MapNews;
      hearExplored(game, m); stale = true; tellShare();
      if (WHOLE) return;
      if (m.all && picture) { picture.forget(); picture.reveal(hintsOf(picture.map)); }
      picture?.reveal(m.seen);
    },
    key(code) {
      if (big && ['Equal', 'NumpadAdd', 'Minus', 'NumpadSubtract'].includes(code)) { zoomBy(code === 'Equal' || code === 'NumpadAdd' ? STEP : 1 / STEP); return true; }
      if (!isFor(code, 'map') && !(code === 'Escape' && big)) return false;
      grow(!big);
      return true;
    },
    frame(now) {
      point();
      if (!zoomOn() && !pointed && now - drawnAt < EVERY) return;
      drawnAt = now;
      draw();
    },
  };
};
