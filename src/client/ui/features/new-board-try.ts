// The page for the patchwork with few rules (/?test=rest&item=new-board, rules/new-board.ts): the board beside the fight, or over it on a phone, with all patches to drag and turn. Every change counts at once, also in the middle of a fight, and patches light up on the board as they go off.
// Their cloth and the laces between them are in ui/woven-piece.ts and ui/patch-fabric.ts, and the pictures on it in ui/open-sides-art.ts.
// `&newboard=hearts`, `=prices` and `=seekers` are the same board with every patch there is. They lie on the table in groups, and those pages begin with the hearts and with the patches that have a price or look for a type (/?test=rest&item=new-hearts, new-prices, new-seekers).
import { boardWith, type Row } from '../../../rules/features/build';
import type { NewBoardNews } from '../../../rules/features/new-board';
import { layoutFor, lyingOf, NEW, NEW_POCKETS, patchOf, placedOf, helpEachOther, readBoard, supply, type Arm, type PatchInfo, type Role } from '../../../rules/new-board';
import { infoOf, sideOf, squaresOf, touches, turnedOnce, type Lying } from '../../../rules/open-sides';
import { FIELD, pack, WAYS, type Cell, type Element as Power } from '../../../rules/patchwork';
import { WOVEN } from '../../address';
import { POWERS } from '../../../rules/powers';
import { hands } from '../../hands';
import { isFor } from '../../keys';
import { halt, isHalted, stillHears } from '../../pace';
import { titleFor, wordsFor } from '../new-board-words';
import { pieceArt, Q, seam } from '../open-sides-art';
import { CUT } from '../patch-fabric';
import { lacedAt, wovenPiece } from '../woven-piece';
import { halo, linen } from './patchwork-cloth';
import type { StartScreen } from './screen';
import './new-board-try.css';

/** above: how far above a finger a patch hangs, in squares. OFF: squares of the table have whole numbers too, far from those of the board. How far down it lies is a number that a computer has exactly (5 / 16), or the cloth of a patch with two rows doesn't find its own squares. */
const ABOVE = 0.95, DRAGS = { mouse: 4, touch: 8 }, OFF = 100, TABLE = { x: 0, y: FIELD + 0.3125, w: FIELD, h: NEW.more ? 3 : 2 };
/** With every patch there is, the table shows one of these at a time. Each has squares of its own there, GAP further down than the last. */
const GROUPS: readonly (readonly [string, (info: PatchInfo) => boolean])[] = NEW.more ? [['Elements', i => !!i.gives], ['Seekers', i => !!i.grows], ['Triggers', i => !!i.does || !!i.repeats], ['Help', () => true], ['Hearts', i => !!i.health], ['Trades', i => !!i.price]] : [['All', () => true]], GAP = 10;
const groupOf = (id: Lying['id']) => { const info = patchOf(id)!, at = GROUPS.findIndex(([name, has]) => name !== 'Help' && has(info)); return at < 0 ? GROUPS.findIndex(([name]) => name === 'Help') : at; };
let tab = Math.max(0, GROUPS.findIndex(([name]) => name === { hearts: 'Hearts', prices: 'Trades', seekers: 'Seekers' }[NEW.more ?? 'hearts']));
const ARMS = [['Sword', 'moonsliver'], ['Staff', 'cloud_staff'], ['Shield', 'silver_shield']] as const, ROLES = [['Damage', 'damage'], ['Tank', 'tank'], ['Support', 'support']] as const;
/** Names as in the address, see crowdOf in rules/features/feel-try.ts. */
const FOES = [['One', 'cub.elite'], ['Group', 'imp.veteran*6']] as const;
interface Hand { readonly from: number; piece: Lying; readonly square: number; readonly pointer: number; readonly touch: boolean; x: number; y: number; readonly x0: number; readonly y0: number; readonly slip: readonly [number, number]; moved: boolean }

const onBoard = ([x, y]: Cell) => x >= 0 && y >= 0 && x < FIELD && y < FIELD, onTable = ([x, y]: Cell) => x >= OFF && y >= 0 && x < OFF + TABLE.w && y % GAP < TABLE.h && y < GAP * GROUPS.length, isOff = (p: Lying) => p.x >= OFF / 2;
const drawnAt = ([x, y]: Cell): Cell => (x >= OFF / 2 ? [x - OFF + TABLE.x, y - tab * GAP + TABLE.y] : [x, y]), squareAt = (x: number, y: number): Cell => (y >= TABLE.y - 0.1 ? [Math.floor(x - TABLE.x) + OFF, Math.floor(y - TABLE.y) + tab * GAP] : [Math.floor(x), Math.floor(y)]);
const fits = (p: Lying, others: readonly Lying[]) => { const mine = squaresOf(p), taken = new Set(others.flatMap(squaresOf).map(String)); return (mine.every(onBoard) || !infoOf(p.id).gear && mine.every(onTable)) && !mine.some(c => taken.has(String(c))); };
const onto = (p: Lying, others: readonly Lying[]): Lying | null => { for (let y = 0; y < TABLE.h; y++) for (let x = 0; x < TABLE.w; x++) { const there = { ...p, x: OFF + x, y: groupOf(p.id) * GAP + y }; if (fits(there, others)) return there; } return null; };
/** A layout, and every other patch on the table. */
function laid(role: Role, arm: Arm): Lying[] {
  const all = layoutFor(role, arm).flatMap(([item, x, y, turn]) => lyingOf({ item, x, y, turn }) ?? []), left = [...supply()] as string[];
  for (const { id } of all) { const at = left.indexOf(id); if (at >= 0) left.splice(at, 1); }
  for (const id of left) { const there = onto({ id: id as Lying['id'], x: 0, y: 0, turn: 0 }, all); if (there) all.push(there); }
  return all;
}

export const newBoardTry: StartScreen = app => {
  if (!NEW.on) return {};
  const hud = document.getElementById('hud')!, box = document.createElement('section'), knob = document.createElement('button');
  let arm: Arm = 'moonsliver', role: Role | null = 'damage', foes = 0, friend = false, met = false, power = POWERS.now, open = !hands.touch, pieces = laid('damage', arm), hand: Hand | null = null, chosen: number | null = null, shakes: number | null = null, before = new Set<string>(), sent = '', own: { readonly pieces: Lying[]; readonly arm: Arm } | null = null, reads = open, stands = false;
  knob.id = 'new-board-open'; knob.type = 'button';
  box.id = 'new-board'; box.setAttribute('aria-label', 'Patchwork');
  box.innerHTML = '<div class="picks"></div><p class="says" role="status"><b></b><span></span></p><div class="room"><svg preserveAspectRatio="xMidYMin meet"></svg></div><div class="tabs" role="group" aria-label="Patches"></div><p class="still">The fight waits</p>';
  const svg = box.querySelector('svg')!, says = box.querySelector<HTMLElement>('.says span')!, title = box.querySelector<HTMLElement>('.says b')!, picks = box.querySelector<HTMLElement>('.picks')!, tabs = box.querySelector<HTMLElement>('.tabs')!, m = 0.14;
  svg.setAttribute('viewBox', `${-m * Q} ${-m * Q} ${(FIELD + 2 * m) * Q} ${(TABLE.y + TABLE.h + 2 * m) * Q}`);

  const rows = (): Row[] => pieces.filter(p => !isOff(p)).map(placedOf).map(({ item, x, y, turn }) => [item, x, y, turn]);
  /** Tells the rules, which count it from now on. */
  const send = () => { const board = pack(boardWith(rows(), NEW_POCKETS)), text = JSON.stringify(board); if (text !== sent) { sent = text; app.ask('patchwork', { board }); } };
  const meet = () => app.ask('testing', { meet: FOES[foes]![1] });
  function choose() {
    const group = (name: string, all: readonly (readonly [string, boolean, string])[]) => `<div role="group" aria-label="${name}">${all.map(([text, on, does]) => `<button type="button" aria-pressed="${on}" data-do="${does}">${text}</button>`).join('')}</div>`;
    picks.innerHTML = `<div class="line">${group('Weapon', ARMS.map(([text, a]) => [text, a === arm, `arm:${a}`]))}${group('Friend', [['Friend', friend, 'friend:x']])}</div><div class="line">${group('Layout', [...ROLES.map(([text, r]) => [text, r === role, `role:${r}`] as const), ...(own || role === null ? [['Yours', role === null, 'own:x'] as const] : [])])}${group('Enemies', FOES.map(([text], i) => [text, i === foes, `foes:${i}`]))}</div>`;
    tabs.innerHTML = GROUPS.length > 1 ? GROUPS.map(([name], i) => `<button type="button" aria-pressed="${i === tab}" data-tab="${i}">${name}</button>`).join('') : '';
    knob.textContent = open ? 'Close' : 'Patchwork'; knob.setAttribute('aria-expanded', String(open)); box.hidden = !open; document.body.classList.toggle('new-board-open', open);
  }

  /** All pieces with this one there. What lies in its way swaps places with it, or goes to the table. null: no room. */
  function put(p: Lying, from: number): Lying[] | null {
    if (!fits(p, [])) return null;
    // Back on the table it goes to its own group, whichever one is shown.
    if (isOff(p) && groupOf(p.id) !== tab) { const home = onto(p, pieces.filter((_, i) => i !== from)); return home && pieces.map((o, i) => (i === from ? home : o)); }
    const all = [...pieces]; all[from] = p;
    const mine = new Set(squaresOf(p).map(String)), rest = all.map((o, i) => ({ o, i })).filter(({ i }) => i !== from), inWay = rest.filter(({ o }) => squaresOf(o).some(c => mine.has(String(c)))), still = rest.filter(r => !inWay.includes(r)).map(r => r.o);
    for (const { o, i } of inWay) {
      const was = pieces[from]!, there = [{ ...o, x: was.x, y: was.y }, ...(infoOf(o.id).gear ? [] : [onto(o, [...still, p])])].find(t => t && fits(t, [...still, p]));
      if (!there) return null;
      all[i] = there; still.push(there);
    }
    return all;
  }
  /** What the board comes to with everything there. Whatever lies on the table is loose, so it gets a place of its own far away. */
  const read = (all: readonly Lying[]) => readBoard(all.map((p, i) => (isOff(p) ? { ...p, x: 1000 * (i + 1), y: 0 } : p)));
  const moved = (p: Lying): Lying => { const [x, y] = drawnAt([p.x, p.y]); return { ...p, x, y }; };
  function target({ piece, square, from, x, y, slip }: Hand): Lying[] | null { const [cx, cy] = squareAt(x - slip[0], y - slip[1]), [sx, sy] = squaresOf({ ...piece, x: 0, y: 0 })[square]!; return put({ ...piece, x: cx - sx, y: cy - sy }, from); }
  /** The elements that its cloth shows: what it gives, or what it got. */
  const dyes = (id: Lying['id'], got: readonly Power[] = []): readonly Power[] => { const gives = patchOf(id)?.gives; return !gives ? got : WOVEN ? [gives] : []; };
  const artOf = (p: Lying, sewn: ReadonlySet<string>, got?: readonly Power[]) => (WOVEN ? wovenPiece(p, sewn, dyes(p.id, got)) : pieceArt(p, sewn, false, dyes(p.id, got)));
  function hangs({ piece, square, x, y, slip }: Hand): string {
    const p = { ...piece, x: 0, y: 0 }, { below, above } = artOf(p, new Set()), [sx, sy] = squaresOf(p)[square]!;
    return `<g class="hangs" transform="translate(${(x - slip[0]) * Q} ${(y - slip[1]) * Q}) scale(1.06) translate(${-(sx + 0.5) * Q} ${-(sy + 0.5) * Q})">${below}${above}</g>`;
  }
  /** The squares around a patch that count for it, as one patch of light. */
  function area(all: readonly Lying[]): string {
    return all.flatMap((p, i) => {
      const info = patchOf(p.id), far = info?.helps?.area ?? info?.grows?.area; if (!far || isOff(p)) return [];
      const inside = ([x, y]: Cell) => squaresOf(p).some(([u, v]) => Math.abs(x - u) + Math.abs(y - v) <= far) && onBoard([x, y]), squares = Array.from({ length: FIELD * FIELD }, (_, n): Cell => [n % FIELD, Math.floor(n / FIELD)]).filter(inside);
      const edges = squares.flatMap(([x, y]) => WAYS.flatMap(([dx, dy]) => (inside([x + dx, y + dy]) ? [] : [`M${(x + 0.5 + dx / 2 - dy / 2) * Q} ${(y + 0.5 + dy / 2 - dx / 2) * Q}l${dy * Q} ${dx * Q}`]))).join('');
      return [`<g class="area ${chosen === i ? 'on' : ''}">${squares.map(([x, y]) => `<rect x="${x * Q}" y="${y * Q}" width="${Q}" height="${Q}"/>`).join('')}<path d="${edges}"/></g>`];
    }).join('');
  }
  function draw() {
    if (!open) return;
    const over = hand?.moved ? target(hand) : null, all = over ?? pieces, now = read(all), seams = touches(all).filter(t => t.sewn && !isOff(all[t.from]!) && helpEachOther(now, t.from, t.to)), key = (t: (typeof seams)[number]) => `${t.from} ${t.to} ${t.x} ${t.y} ${t.way}`;
    const sewnAt = (i: number) => new Set(seams.flatMap(t => { const [dx, dy] = WAYS[t.way]!; return t.from === i ? [`${t.x} ${t.y} ${t.way}`] : t.to === i ? [`${t.x + dx} ${t.y + dy} ${(t.way + 2) % 4}`] : []; }));
    const arts = all.map((p, i) => ({ p, i })).filter(({ p }) => !isOff(p) || Math.floor(p.y / GAP) === tab).filter(({ i }) => !hand?.moved || over || i !== hand.from).map(({ p, i }) => ({ p, i, ...artOf(moved(p), sewnAt(i), now.elements[i]) })), one = ({ i }: (typeof arts)[number], drawn: string) => `<g class="piece ${shakes === i ? 'shakes' : ''}" data-at="${i}">${drawn}</g>`;
    const tray = `<rect x="${TABLE.x * Q}" y="${TABLE.y * Q}" width="${TABLE.w * Q}" height="${TABLE.h * Q}" rx="16" fill="#cdb894" fill-opacity=".55" stroke="#a78d64" stroke-width="2.4"/>`, reaches = (s: (typeof seams)[number]) => [sideOf(all[s.from]!, s.way), sideOf(all[s.to]!, (s.way + 2) % 4)].some(side => side !== 'open');
    svg.innerHTML = `<defs>${CUT}</defs>${linen(Array.from({ length: FIELD * FIELD }, (_, i) => [i % FIELD, Math.floor(i / FIELD)] as const))}${tray}${area(all)}${arts.map(a => one(a, a.below)).join('')}${seams.map(s => `<g class="${before.has(key(s)) ? '' : 'new'}">${WOVEN ? lacedAt(s.x, s.y, s.way, all[s.from]!, all[s.to]!, dyes(all[s.from]!.id, now.elements[s.from]), dyes(all[s.to]!.id, now.elements[s.to])) : seam(s.x, s.y, s.way, reaches(s))}</g>`).join('')}${chosen !== null && (over || !hand?.moved) ? halo(squaresOf(moved(all[chosen]!))) : ''}${arts.map(a => one(a, a.above)).join('')}${hand?.moved && !over ? hangs(hand) : ''}`;
    before = new Set(seams.map(key)); shakes = null;
    title.textContent = chosen === null ? '' : titleFor(now, chosen);
    says.textContent = chosen === null ? `Drag patches, and ${hands.touch ? 'tap' : 'click'} one to turn it and read what it does.` : wordsFor(now, chosen);
    box.classList.toggle('drags', !!hand?.moved);
  }

  const at = (e: PointerEvent | MouseEvent) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse()); return [p.x / Q, p.y / Q] as const; };
  /** The first tap only tells what it does, and the next ones turn it, so that nobody has to change anything to read. */
  function turn(i: number, square: number) {
    const rest = pieces.filter((_, j) => j !== i); let p = pieces[i]!;
    for (let t = 0; t < 3; t++) { p = turnedOnce(p, square); for (const [dx, dy] of [[0, 0], ...WAYS] as const) { const there = { ...p, x: p.x + dx, y: p.y + dy }; if (fits(there, rest)) { pieces = pieces.map((o, j) => (j === i ? there : o)); role = null; choose(); draw(); send(); return; } } }
    shakes = i; draw();
  }
  const turnHeld = () => { if (!hand?.moved) return false; hand.piece = { ...hand.piece, turn: (hand.piece.turn + 1) % 4 }; draw(); return true; };
  let was: number | null = null;
  svg.addEventListener('pointerdown', e => {
    // A second finger, or the right button, turns what is in hand.
    if (hand) { if (e.pointerId !== hand.pointer) turnHeld(); return; }
    const [x, y] = at(e), cell = squareAt(x, y), from = pieces.findIndex(p => squaresOf(p).some(c => c[0] === cell[0] && c[1] === cell[1]));
    if (from < 0) { if (chosen !== null) { chosen = null; draw(); } return; }
    const piece = pieces[from]!, square = squaresOf(piece).findIndex(c => c[0] === cell[0] && c[1] === cell[1]);
    was = chosen; chosen = from;
    if (e.button === 2) { turn(from, square); return; }
    if (e.button) return;
    const touch = e.pointerType !== 'mouse', [mx, my] = drawnAt(cell);
    hand = { from, piece, square, pointer: e.pointerId, touch, x, y, x0: e.clientX, y0: e.clientY, slip: touch ? [0, ABOVE] : [x - mx - 0.5, y - my - 0.5], moved: false };
    svg.setPointerCapture(e.pointerId); draw();
  });
  svg.addEventListener('pointermove', e => {
    if (!hand || e.pointerId !== hand.pointer || !hand.moved && Math.hypot(e.clientX - hand.x0, e.clientY - hand.y0) < DRAGS[hand.touch ? 'touch' : 'mouse']) return;
    if (e.button === 2 && e.buttons & 2) { turnHeld(); return; }
    hand.moved = true; [hand.x, hand.y] = at(e); draw();
  });
  const lets = (e: PointerEvent) => {
    if (!hand || e.pointerId !== hand.pointer) return;
    const h = hand, over = h.moved && e.type !== 'pointercancel' ? target(h) : null; hand = null;
    if (over) { pieces = over; role = null; choose(); draw(); send(); } else if (h.moved) { shakes = h.from; draw(); } else if (e.type === 'pointerup' && was === h.from) turn(h.from, h.square); else draw();
  };
  svg.addEventListener('pointerup', lets); svg.addEventListener('pointercancel', lets);
  svg.addEventListener('contextmenu', e => e.preventDefault());
  svg.addEventListener('wheel', e => { if (turnHeld()) e.preventDefault(); }, { passive: false });
  /** The fight stands still while somebody reads or moves patches: on a phone as long as the board is open, and with a mouse while it is over the board. Any other key goes on with the fight. */
  function rest() {
    const should = open && (hands.touch || reads || !!hand); box.classList.toggle('rests', should);
    if (should === stands || should && isHalted()) return;
    stands = should; halt(should, box); stillHears.key = should ? code => !hands.touch || isFor(code, 'patchwork') || isFor(code, 'mount') : null;
  }
  box.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' && !reads && e.movementX | e.movementY) { reads = true; rest(); } });
  box.addEventListener('pointerleave', () => { if (!hand) { reads = false; rest(); } });
  window.addEventListener('pointermove', e => { if (reads && !hand && e.pointerType === 'mouse' && !box.contains(e.target as Node)) { reads = false; rest(); } });
  /** Another weapon in the place of the one on their own board. What lies in its way goes to the table. */
  function swapped(to: Arm): Lying[] | null {
    const from = pieces.findIndex(p => ARMS.some(([, a]) => a === p.id)), p = pieces[from]!, steps = [[0, 0], ...WAYS] as const;
    for (const [dx, dy] of steps) for (let t = 0; t < 4; t++) { const all = put({ id: to, x: p.x + dx, y: p.y + dy, turn: (p.turn + t) % 4 }, from); if (all) return all; }
    return null;
  }
  const shows = (is: boolean) => { open = is; reads = is; hand = null; choose(); draw(); rest(); };
  window.addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest?.('input, textarea')) return;
    if (!isFor(e.code, 'patchwork') && !isFor(e.code, 'mount') && open && reads && !hands.touch && e.code !== 'Escape') { reads = false; rest(); }
    if (isFor(e.code, 'patchwork') || e.code === 'Escape' && open && hands.touch) { shows(!open); e.preventDefault(); e.stopPropagation(); } else if (isFor(e.code, 'mount') && turnHeld()) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  knob.addEventListener('click', () => { shows(!open); knob.blur(); });
  picks.addEventListener('click', e => {
    const [does, what] = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')?.dataset.do?.split(':') ?? []; if (!does || !what) return;
    if (does === 'foes') foes = Number(what); else if (does === 'friend') { friend = !friend; app.ask('testing', { friends: friend ? 1 : 0, fights: true }); }
    // Another weapon brings the same kind of layout for it, or takes the place of the one on their own board. A layout keeps theirs under "Yours".
    else if (does === 'own') { if (own) ({ pieces, arm } = own); own = null; role = null; chosen = null; send(); }
    else if (does === 'arm' && role === null) { const all = swapped(what as Arm); if (all) { arm = what as Arm; pieces = all; chosen = null; send(); } }
    else { if (does === 'role' && role === null) own = { pieces, arm }; if (does === 'arm') arm = what as Arm; role = does === 'role' ? what as Role : role ?? 'damage'; pieces = laid(role, arm); chosen = null; send(); }
    meet(); choose(); draw(); (document.activeElement as HTMLElement | null)?.blur();
  });
  tabs.addEventListener('click', e => { const to = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]')?.dataset.tab; if (!to) return; tab = Number(to); if (chosen !== null && isOff(pieces[chosen]!)) chosen = null; choose(); draw(); (document.activeElement as HTMLElement | null)?.blur(); });
  hud.append(box, knob); choose(); draw();
  return {
    // What patches at the pendant do depends on its ability, where the page has several to pick.
    frame() { if (!met) { met = true; send(); } else if (!stands && open) rest(); if (power !== POWERS.now) { power = POWERS.now; if (chosen !== null && !hand) draw(); } },
    news(news) {
      if (!open) return;
      // The rules number what is on the board, in the order in which it was sent.
      const on = pieces.flatMap((p, i) => (isOff(p) ? [] : [i]));
      for (const n of (news as NewBoardNews).went) for (const g of svg.querySelectorAll(`[data-at="${on[n]}"]`)) g.animate([{ filter: 'brightness(1.5) drop-shadow(0 0 7px #ffd23f)' }, { filter: 'none' }], { duration: 420, easing: 'ease-out' });
    },
  };
};
