// The small map at the top left, and the arrows to friends who are close but outside your screen. M or a tap makes the map big.
import { ahead } from '../../view/ahead';
import { middleOfSquare, type MapNews, SQUARE, squareAt } from '../../../rules/features/map';
import type { WorldMap } from '../../../rules/map';
import type { Thing, ThingKind } from '../../../rules/things';
import type { Person } from '../../game';
import { groundReady } from '../../view/mountain/ground';
import { hasUsed } from '../../levels';
import { COLORS } from '../../view/palette';
import { FINE, MapPicture } from './map-picture';
import './map.css';
import { side, type StartScreen } from './screen';

/** An arrow points to a friend who is up to this many tiles away. It goes once they are `more` further, so that it doesn't flicker. */
export const CLOSE = { far: 40, more: 3 } as const;
/** How many tiles fit across the small map, and at least across the big one. */
const ACROSS = 58, BIG_ACROSS = 60;
/** The map is drawn this often, in milliseconds. Walking moves it by about a point each time. */
const EVERY = 100;
/** Right and down on the screen, along the ground. Up on the map is up on the screen. */
const RIGHT = { x: 0.7431, z: -0.6691 }, DOWN = { x: 0.6691, z: 0.7431 };
const INK = '#1d1830', CREAM = '#fff3c0', WOOD = '#dba468';

/** What a base is made of. Pieces this many tiles apart belong together, and a few of them, or a workbench, make a base. */
const BUILT: ReadonlySet<ThingKind> = new Set(['wall', 'floor', 'door', 'workbench', 'storage_chest', 'gem_plant']), APART = 8, ENOUGH = 6;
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
    const solid = parts.filter(p => p.kind !== 'gem_plant'), of = solid.length ? solid : parts;
    bases.push({ x: of.reduce((sum, p) => sum + p.x, 0) / of.length, z: of.reduce((sum, p) => sum + p.z, 0) / of.length });
  }
  return bases;
}
const colorOf = (person: Person) => `#${(person.outfit?.cloak ?? COLORS.cloaks[person.look % COLORS.cloaks.length]!).toString(16).padStart(6, '0')}`;

const HOUSE = new Path2D('M-8 0 0 -8 8 0H5.5V7H-5.5V0Z'), DOOR = new Path2D('M-1.8 7V2.2H1.8V7Z'), CHEST = new Path2D('M-5 4.5V-1Q-5 -4.5 -1.5 -4.5H1.5Q5 -4.5 5 -1V4.5Z'), BAND = new Path2D('M-5 0H5M0 -1V1.6'), SPOOL = new Path2D('M-6 -8H6V-5H4V5H6V8H-6V5H-4V-5H-6Z'), THREAD = new Path2D('M-5 -4.5H5V4.5H-5Z'), PETALS = new Path2D(), ARROW = new Path2D('M0 -8 6 6.5 0 3.4 -6 6.5Z');
for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; PETALS.moveTo(0, 0); PETALS.arc(Math.sin(a) * 4, -Math.cos(a) * 4, 2.9, 0, 7); }

export const map: StartScreen = app => {
  const { game } = app, box = document.createElement('button'), canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!, friends = document.createElement('div');
  box.id = 'map'; box.type = 'button';
  box.setAttribute('aria-keyshortcuts', 'M');
  const key = document.createElement('kbd');
  key.textContent = 'M'; key.ariaHidden = 'true';
  box.append(canvas, key);
  side().prepend(box);
  friends.id = 'friends'; friends.ariaHidden = 'true';
  document.getElementById('hud')!.prepend(friends);

  let picture: MapPicture | null = null, big = false, drawnAt = 0, stale = true, bases: Spot[] = [], floors = new Path2D(), walls = new Path2D();
  const seen = new Set<number>(), arrows = new Map<number, HTMLElement>();

  /** Painting the land takes a moment, so it is done behind the loading screen. */
  function prepare(land: WorldMap) {
    if (picture?.map === land) return;
    picture = null;
    const paint = () => ahead(() => { if (game.land.map !== land || picture?.map === land) return; picture = new MapPicture(land); picture.reveal([...seen]); drawnAt = 0; });
    if (land.mountain) void groundReady().then(paint); else paint();
  }
  function grow(to: boolean) {
    big = to; drawnAt = 0;
    box.classList.toggle('big', big);
    box.setAttribute('aria-label', big ? 'Make the map small' : 'Make the map big');
    box.setAttribute('aria-expanded', String(big));
  }
  box.addEventListener('click', () => { grow(!big); box.blur(); });
  grow(false);

  const isSeen = ({ x, z }: Spot) => seen.has(squareAt(x, z));
  function look() {
    stale = false;
    const { things } = game.land;
    bases = basesIn(things.values());
    floors = new Path2D(); walls = new Path2D();
    for (const { kind, x, z, state } of things.values()) {
      if (kind === 'floor') floors.rect(x - 0.5, z - 0.5, 1, 1);
      else if (kind === 'wall' || kind === 'door') { const along = Number(state.turn) % 2; walls.moveTo(x - (along ? 0 : 0.5), z - (along ? 0.5 : 0)); walls.lineTo(x + (along ? 0 : 0.5), z + (along ? 0.5 : 0)); }
    }
  }

  /** What the big map shows: all that you have seen, seen from the side of the camera. */
  function whole(me: Spot, wide: number, high: number) {
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (const { x, z } of [me, ...[...seen].map(middleOfSquare)]) {
      const a = x * RIGHT.x + z * RIGHT.z, b = x * DOWN.x + z * DOWN.z;
      left = Math.min(left, a); right = Math.max(right, a); top = Math.min(top, b); bottom = Math.max(bottom, b);
    }
    const a = (left + right) / 2, b = (top + bottom) / 2, room = SQUARE * 2.4;
    return { x: a * RIGHT.x + b * DOWN.x, z: a * RIGHT.z + b * DOWN.z, scale: Math.min(wide / Math.max(BIG_ACROSS, right - left + room), high / Math.max(BIG_ACROSS * high / wide, bottom - top + room)) };
  }

  function draw() {
    const me = game.me, wide = canvas.clientWidth, high = canvas.clientHeight, sharp = Math.min(2, devicePixelRatio);
    if (!me || !wide) return;
    if (stale) look();
    if (canvas.width !== Math.round(wide * sharp) || canvas.height !== Math.round(high * sharp)) { canvas.width = Math.round(wide * sharp); canvas.height = Math.round(high * sharp); }
    const middle = big ? whole(me.shown, wide, high) : { ...me.shown, scale: wide / ACROSS }, k = middle.scale;
    const spot = ({ x, z }: Spot) => { const dx = x - middle.x, dz = z - middle.z; return { x: (dx * RIGHT.x + dz * RIGHT.z) * k, y: (dx * DOWN.x + dz * DOWN.z) * k }; };
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, canvas.width, canvas.height);

    // On the land, in tiles.
    pen.setTransform(k * RIGHT.x * sharp, k * DOWN.x * sharp, k * RIGHT.z * sharp, k * DOWN.z * sharp, canvas.width / 2, canvas.height / 2);
    pen.translate(-middle.x, -middle.z);
    if (picture) { const { shown, start } = picture; pen.drawImage(shown, start, start, shown.width / FINE, shown.height / FINE); }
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
    const at = me.shown;
    const houses = bases.map(base => {
      const p = spot(base), edge = inside(p, 11);
      // Above the building, so that what is in it stays in sight.
      const at = edge.out ? edge : inside({ x: p.x, y: p.y - 11 }, 11);
      sign(at, edge.out ? 0.8 : 1, 0, () => { solid(HOUSE, '#f0634a', 1.8); pen.fillStyle = CREAM; pen.fill(DOOR); });
      return at;
    });
    for (const thing of game.land.things.values()) {
      // One that was opened has nothing left in it, unless it is for keeping things in.
      const { kind } = thing, found = kind === 'chest' && !thing.state.open && isSeen(thing);
      if (!found && kind !== 'storage_chest') continue;
      const p = spot(thing);
      if (inside(p, 4).out) continue;
      // Where the sign of a house would lie under it, it stands beside the house.
      const house = houses.find(h => Math.hypot(h.x - p.x, h.y - p.y) < 13 * small);
      sign(house ? { x: house.x + 12 * small, y: house.y + 3 * small } : p, big ? 1.1 : 0.85, 0, () => { solid(CHEST, found ? '#f2b63d' : '#b0714a', 1.6); pen.lineWidth = 1.4; pen.stroke(BAND); });
    }
    // Shrines that you have come across: bright while you can still use them, and gray after that.
    for (const thing of game.land.things.values()) {
      if (thing.kind !== 'shrine' || !isSeen(thing)) continue;
      const p = spot(thing), used = hasUsed(game, thing);
      if (!inside(p, 4).out) sign(p, big ? 1.1 : 0.85, 0, () => { solid(PETALS, used ? '#8d889c' : '#e4daf9', 1.6); pen.beginPath(); pen.arc(0, 0, 2.3, 0, 7); pen.fillStyle = used ? '#5a547a' : '#f2b63d'; pen.fill(); });
    }
    // Where the Seamantis hangs, for whoever can wake her.
    const { mantis } = game.land.map;
    if (mantis && game.gear && (game.bag.golden_thimble ?? 0) > 0) {
      const p = inside(spot(mantis), 11);
      sign(p, p.out ? 0.8 : 1, 0, () => { solid(SPOOL, CREAM, 1.8); pen.fillStyle = '#e23a42'; pen.fill(THREAD); pen.lineWidth = 1.2; pen.stroke(THREAD); });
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
    const ahead = { x: Math.sin(at.facing), z: Math.cos(at.facing) };
    sign(spot(at), 0.95, Math.atan2(ahead.x * RIGHT.x + ahead.z * RIGHT.z, -(ahead.x * DOWN.x + ahead.z * DOWN.z)), () => solid(ARROW, '#fff8e4', 1.8));
  }

  /** Puts an arrow at the edge of the screen for each friend who is close and outside it. */
  function point() {
    const me = game.me;
    if (!me) return;
    let from: { x: number; y: number } | null = null;
    for (const person of game.people.values()) {
      if (person === me) continue;
      const far = Math.hypot(person.shown.x - me.shown.x, person.shown.z - me.shown.z);
      let arrow = arrows.get(person.id);
      const near = far < CLOSE.far + (arrow && !arrow.hidden ? CLOSE.more : 0), to = near ? app.onScreen({ x: person.shown.x, y: 0.6, z: person.shown.z }) : null;
      if (!to || (to.x > 0 && to.x < innerWidth && to.y > 0 && to.y < innerHeight)) { if (arrow) arrow.hidden = true; continue; }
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
      const x = to.x - from.x, y = to.y - from.y, middle = { x: innerWidth / 2, y: (innerHeight - 60) / 2 }, wide = middle.x - 52, high = middle.y - 58, share = 1 / Math.hypot(x / wide, y / high);
      arrow.hidden = false;
      arrow.style.transform = `translate(${(middle.x + x * share).toFixed(1)}px, ${(middle.y + y * share).toFixed(1)}px) translate(-50%, -50%)`;
      (arrow.firstChild as SVGElement).style.transform = `rotate(${Math.atan2(x, -y).toFixed(3)}rad)`;
    }
    for (const [id, arrow] of arrows) if (!game.people.has(id)) { arrow.remove(); arrows.delete(id); }
  }

  return {
    welcome() { for (const arrow of arrows.values()) arrow.remove(); arrows.clear(); stale = true; prepare(game.land.map); },
    changed() { stale = true; },
    news(news) {
      const m = news as MapNews;
      if (m.all) { seen.clear(); picture?.forget(); }
      for (const square of m.seen) seen.add(square);
      picture?.reveal(m.seen);
    },
    key(code) {
      if (code !== 'KeyM' && !(code === 'Escape' && big)) return false;
      grow(!big);
      return true;
    },
    frame(now) {
      point();
      if (now - drawnAt < EVERY) return;
      drawnAt = now;
      draw();
    },
  };
};
