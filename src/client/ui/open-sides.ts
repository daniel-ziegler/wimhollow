// A board to try patches that connect only on certain sides, only at /?test=rest&item=open-sides (`&sides` in the address). Nobody fights here, and nothing is saved: it is only about whether people see where a patch connects.
// What connects to what is in rules/open-sides.ts, and how it looks in woven-piece.ts, or with arrows in open-sides-art.ts.
import { WAYS, type Cell, type Element as Power } from '../../rules/patchwork';
import { infoOf, sideOf, SIDED, squaresOf, touches, turnedOnce, type Lying, type Side, type SidedId } from '../../rules/open-sides';
import { halo, linen } from './features/patchwork-cloth';
import { hands } from '../hands';
import { isFor } from '../keys';
import { arrows, pieceArt, Q, seam } from './open-sides-art';
import { CUT } from './patch-fabric';
import { lacedAt, wovenPiece } from './woven-piece';
import './open-sides.css';

const WIDE = 6, /** How far above a finger a patch hangs, in squares, so that the finger doesn't cover it. */ ABOVE = 0.95, DRAGS = { mouse: 4, touch: 8 };
/** What lies on the board at the start: a feather that quickens the sword and slows the boots, and a few that don't connect yet. */
const START: readonly Lying[] = [{ id: 'moonsliver', x: 1, y: 1, turn: 0 }, { id: 'leather_boots', x: 4, y: 3, turn: 0 }, { id: 'blue_pendant', x: 4, y: 1, turn: 0 }, { id: 'woodpecker', x: 2, y: 2, turn: 0 }, { id: 'firecracker', x: 3, y: 2, turn: 0 }, { id: 'ladybird', x: 1, y: 4, turn: 0 }, { id: 'echo_shell', x: 4, y: 4, turn: 3 }];
interface Hand { readonly from: number; piece: Lying; readonly square: number; readonly pointer: number; readonly touch: boolean; x: number; y: number; readonly x0: number; readonly y0: number; readonly slip: readonly [number, number]; moved: boolean }

export function openSides(): void {
  const hud = document.getElementById('hud')!, box = document.createElement('section');
  box.id = 'open-sides'; box.setAttribute('aria-label', 'Patches with open and closed sides');
  box.innerHTML = `<div class="top"><button type="button" data-arrows="">Shown by the patch</button><button type="button" data-arrows="1">Shown by arrows</button></div><p class="says" role="status"></p><div class="room"><svg class="field" preserveAspectRatio="xMidYMin meet"></svg></div>`;
  const svg = box.querySelector('svg')!, says = box.querySelector<HTMLElement>('.says')!, room = box.querySelector('.room')!;
  let pieces: Lying[] = [], old = false, hand: Hand | null = null, chosen: SidedId | null = null, before = new Set<string>(), shakes: SidedId | null = null, upright = false;

  // ---- where things can lie: the board, and the table for what isn't on it ----
  const table = () => (upright ? { x: 0, y: WIDE + 0.35, w: WIDE, h: 2 } : { x: WIDE + 0.6, y: 0, w: 3, h: WIDE });
  /** The table's squares have whole numbers too, far from those of the board, so that nothing there touches the board. */
  const OFF = 100, onBoard = ([x, y]: Cell) => x >= 0 && y >= 0 && x < WIDE && y < WIDE, onTable = ([x, y]: Cell) => { const t = table(); return x >= OFF && y >= 0 && x < OFF + t.w && y < t.h; };
  const drawnAt = ([x, y]: Cell): Cell => { const t = table(); return x >= OFF / 2 ? [x - OFF + t.x, y + t.y] : [x, y]; };
  const squareAt = (x: number, y: number): Cell => { const t = table(); return (upright ? y >= t.y - 0.1 : x >= t.x - 0.3) ? [Math.floor(x - t.x) + OFF, Math.floor(y - t.y)] : [Math.floor(x), Math.floor(y)]; };
  const fits = (p: Lying, others: readonly Lying[]) => { const mine = squaresOf(p), taken = new Set(others.flatMap(squaresOf).map(String)); return (mine.every(onBoard) || !infoOf(p.id).gear && mine.every(onTable)) && !mine.some(c => taken.has(String(c))); };
  function onto(p: Lying, others: readonly Lying[]): Lying | null {
    const { w, h } = table();
    // Apart from the others if there is room, so that the threads of each stay free.
    for (const apart of [true, false]) for (const turn of [p.turn, 0, 1]) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const there = { ...p, turn, x: OFF + x, y }; if (fits(there, others) && !(apart && touches([there, ...others]).some(t => !t.from))) return there; }
    return null;
  }
  /** All pieces with this one there. What lies in its way swaps places with it, or goes to the table. null: no room. */
  function put(p: Lying, from: number): Lying[] | null {
    const all = [...pieces]; all[from] = p;
    const mine = new Set(squaresOf(p).map(String)), rest = all.map((o, i) => ({ o, i })).filter(({ i }) => i !== from), inWay = rest.filter(({ o }) => squaresOf(o).some(c => mine.has(String(c)))), still = rest.filter(r => !inWay.includes(r)).map(r => r.o);
    if (!fits(p, [])) return null;
    for (const { o, i } of inWay) {
      const was = pieces[from]!, there = [{ ...o, x: was.x, y: was.y }, ...(infoOf(o.id).gear ? [] : [onto(o, [...still, p])])].find(t => t && fits(t, [...still, p]));
      if (!there) return null;
      all[i] = there; still.push(there);
    }
    return all;
  }

  /** Where pieces touch on the board. Whatever lies on the table is loose there, also beside another. */
  const joins = (all: readonly Lying[]) => touches(all).filter(t => all[t.from]!.x < OFF / 2);

  // ---- what it says ----
  const list = (names: readonly string[]) => names.join(', ').replace(/, ([^,]*)$/, ' and $1');
  function sentence(all: readonly Lying[]): string {
    const at = all.findIndex(p => p.id === chosen);
    if (at < 0) return `${hands.touch ? 'Drag a patch, and tap it to turn it' : 'Drag a patch, and click it to turn it'}.`;
    const p = all[at]!, { name, says: words } = infoOf(p.id), mine = joins(all).filter(t => t.from === at || t.to === at), side = (t: (typeof mine)[number]) => sideOf(p, t.from === at ? t.way : (t.way + 2) % 4), nameOf = (t: (typeof mine)[number]) => infoOf(all[t.from === at ? t.to : t.from]!.id).name;
    if (p.x >= OFF / 2) return `${name} isn’t on the board.`;
    const parts = (['takes', 'gives', 'open'] as Side[]).flatMap(s => { const names = [...new Set(mine.filter(t => t.sewn && side(t) === s).map(nameOf))]; return names.length ? [`${words[s]} ${list(names)}`] : []; });
    const folded = [...new Set(mine.filter(t => !t.sewn && side(t) === 'closed').map(nameOf))].filter(n => !mine.some(t => t.sewn && nameOf(t) === n));
    if (parts.length) return `${name}${/^(its)/.test(parts[0]!) ? ': ' : ' '}${list(parts)}.`;
    return folded.length ? `${name} connects to nothing: only closed sides touch ${list(folded)}.` : `${name} connects to nothing yet.`;
  }

  // ---- drawing ----
  /** The finished cloth of the new board, or for arrows the plain one of before. */
  const dyeOf = (p: Lying): readonly Power[] => (p.id === 'fire_patch' ? ['fire'] : []), artOf = (p: Lying, sewn: ReadonlySet<string>) => (old ? pieceArt(p, true) : wovenPiece(p, sewn, dyeOf(p)));
  const moved = (p: Lying): Lying => { const [x, y] = drawnAt([p.x, p.y]); return { ...p, x, y }; };
  function view() {
    const { width, height } = room.getBoundingClientRect(), was = upright;
    upright = width < height * 1.15;
    if (was !== upright) { const on = pieces.filter(p => p.x < OFF / 2); for (const p of pieces.filter(q => q.x >= OFF / 2)) on.push(onto(p, on)!); pieces = on; }
    const t = table(), m = 0.16, w = upright ? WIDE : t.x + t.w, h = upright ? t.y + t.h : WIDE;
    svg.setAttribute('viewBox', `${-m * Q} ${-m * Q} ${(w + 2 * m) * Q} ${(h + 2 * m) * Q}`);
  }
  function draw() {
    const over = hand?.moved ? target(hand) : null, all = over?.all ?? pieces, seams = joins(all).filter(t => t.sewn), key = (t: (typeof seams)[number]) => `${all[t.from]!.id} ${all[t.to]!.id} ${t.x} ${t.y} ${t.way}`;
    const sewnAt = (i: number) => new Set(seams.flatMap(t => { const [dx, dy] = WAYS[t.way]!; return t.from === i ? [`${t.x} ${t.y} ${t.way}`] : t.to === i ? [`${t.x + dx} ${t.y + dy} ${(t.way + 2) % 4}`] : []; }));
    const shown = all.map((p, i) => ({ p, i })).filter(({ i }) => !hand?.moved || over || i !== hand.from);
    const arts = shown.map(({ p, i }) => ({ p, i, ...artOf(moved(p), sewnAt(i)) })), one = ({ p }: (typeof shown)[number], drawn: string) => `<g class="piece ${shakes === p.id ? 'shakes' : ''}" data-id="${p.id}">${drawn}</g>`;
    const reaches = (s: (typeof seams)[number]) => [sideOf(all[s.from]!, s.way), sideOf(all[s.to]!, (s.way + 2) % 4)].some(side => side !== 'open') || [all[s.from]!, all[s.to]!].some(p => p.id === 'spirit_bolt');
    const t = table(), ground = linen(Array.from({ length: WIDE * WIDE }, (_, i) => [i % WIDE, Math.floor(i / WIDE)] as const)), tray = `<rect x="${t.x * Q}" y="${t.y * Q}" width="${t.w * Q}" height="${t.h * Q}" rx="16" fill="#cdb894" fill-opacity=".55" stroke="#a78d64" stroke-width="2.4"/>`;
    const points = old ? shown.map(({ p, i }) => { const sewn = sewnAt(i); return arrows(moved(p), (x, y, way) => p.x < OFF / 2 && sewn.has(`${x} ${y} ${way}`)); }).join('') : '';
    svg.innerHTML = `<defs>${CUT}</defs>${ground}${tray}${arts.map(a => one(a, a.below)).join('')}${seams.map(s => `<g class="${before.has(key(s)) ? '' : 'new'}">${old ? seam(s.x, s.y, s.way, reaches(s)) : lacedAt(s.x, s.y, s.way, all[s.from]!, all[s.to]!, dyeOf(all[s.from]!), dyeOf(all[s.to]!))}</g>`).join('')}${over ? halo(squaresOf(moved(all[hand!.from]!))) : ''}${arts.map(a => one(a, a.above)).join('')}${points}${hand?.moved && !over ? hangs(hand) : ''}`;
    before = new Set(seams.map(key)); shakes = null;
    says.textContent = sentence(all);
    for (const b of box.querySelectorAll<HTMLElement>('[data-arrows]')) b.setAttribute('aria-pressed', String(!!b.dataset.arrows === old));
    box.classList.toggle('drags', !!hand?.moved);
  }
  /** What hangs at the pointer while there is no place for it. Over a place it lies there already, sewn on, so that people see what it would connect to. */
  function hangs({ piece, square, x, y, slip }: Hand): string {
    const p = { ...piece, x: 0, y: 0 }, { below, above } = artOf(p, new Set()), [sx, sy] = squaresOf(p)[square]!, cx = (x - slip[0]) * Q, cy = (y - slip[1]) * Q;
    return `<g class="hangs" transform="translate(${cx} ${cy}) scale(1.06) translate(${-(sx + 0.5) * Q} ${-(sy + 0.5) * Q})">${below}${above}${old ? arrows(p, () => false) : ''}</g>`;
  }

  // ---- hands ----
  const at = (e: PointerEvent | MouseEvent) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse()); return [p.x / Q, p.y / Q] as const; };
  function target({ piece, square, from, x, y, slip }: Hand): { all: Lying[] } | null {
    const [cx, cy] = squareAt(x - slip[0], y - slip[1]), [sx, sy] = squaresOf({ ...piece, x: 0, y: 0 })[square]!, all = put({ ...piece, x: cx - sx, y: cy - sy }, from);
    return all && { all };
  }
  /** Turns a piece where it lies, and moves it a step if it needs that. */
  function turn(i: number, square: number) {
    const rest = pieces.filter((_, j) => j !== i); let p = pieces[i]!;
    chosen = p.id;
    for (let t = 0; t < 3; t++) {
      p = turnedOnce(p, square);
      for (const [dx, dy] of [[0, 0], ...WAYS] as const) { const there = { ...p, x: p.x + dx, y: p.y + dy }; if (fits(there, rest)) { pieces = pieces.map((o, j) => (j === i ? there : o)); draw(); return; } }
    }
    shakes = p.id; draw(); says.textContent = `There is no room to turn ${infoOf(p.id).name} here.`;
  }
  const turnHeld = () => { if (!hand?.moved) return false; hand.piece = { ...hand.piece, turn: (hand.piece.turn + 1) % 4 }; draw(); return true; };
  svg.addEventListener('pointerdown', e => {
    // A second finger, or the right button, turns what is in hand.
    if (hand) { if (e.pointerId !== hand.pointer) turnHeld(); return; }
    const [x, y] = at(e), cell = squareAt(x, y), from = pieces.findIndex(p => squaresOf(p).some(c => c[0] === cell[0] && c[1] === cell[1]));
    if (from < 0) { if (chosen) { chosen = null; draw(); } return; }
    const piece = pieces[from]!, square = squaresOf(piece).findIndex(c => c[0] === cell[0] && c[1] === cell[1]);
    if (e.button === 2) { turn(from, square); return; }
    if (e.button) return;
    const touch = e.pointerType !== 'mouse', [mx, my] = drawnAt(cell);
    hand = { from, piece, square, pointer: e.pointerId, touch, x, y, x0: e.clientX, y0: e.clientY, slip: touch ? [0, ABOVE] : [x - mx - 0.5, y - my - 0.5], moved: false };
    svg.setPointerCapture(e.pointerId);
    chosen = piece.id; draw();
  });
  svg.addEventListener('pointermove', e => {
    if (!hand || e.pointerId !== hand.pointer) return;
    if (!hand.moved && Math.hypot(e.clientX - hand.x0, e.clientY - hand.y0) < DRAGS[hand.touch ? 'touch' : 'mouse']) return;
    // With the mouse a second button is a move too, as long as the first is down.
    if (e.button === 2 && e.buttons & 2) { turnHeld(); return; }
    hand.moved = true; [hand.x, hand.y] = at(e);
    draw();
  });
  const lets = (e: PointerEvent) => {
    if (!hand || e.pointerId !== hand.pointer) return;
    const h = hand, over = h.moved && e.type !== 'pointercancel' ? target(h) : null; hand = null;
    if (over) { pieces = over.all; draw(); } else if (h.moved) { shakes = h.piece.id; draw(); } else if (e.type === 'pointerup') turn(h.from, h.square); else draw();
  };
  svg.addEventListener('pointerup', lets); svg.addEventListener('pointercancel', lets);
  svg.addEventListener('contextmenu', e => e.preventDefault());
  svg.addEventListener('wheel', e => { if (turnHeld()) e.preventDefault(); }, { passive: false });
  window.addEventListener('keydown', e => { if (isFor(e.code, 'mount') && !e.repeat && !e.ctrlKey && !e.metaKey && turnHeld()) { e.preventDefault(); e.stopPropagation(); } }, true);
  box.addEventListener('click', e => { const b = (e.target as Element).closest<HTMLElement>('[data-arrows]'); if (b) { old = !!b.dataset.arrows; draw(); } });

  hud.append(box); document.body.classList.add('tries-sides');
  const begins = () => { pieces = [...START]; for (const id of Object.keys(SIDED) as SidedId[]) if (!pieces.some(p => p.id === id)) pieces.push(onto({ id, x: 0, y: 0, turn: 0 }, pieces)!); };
  begins(); view(); draw();
  new ResizeObserver(() => { if (!hand) { view(); draw(); } }).observe(room);
}
