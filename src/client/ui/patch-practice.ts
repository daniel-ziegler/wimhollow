// The short practice that comes with a new kind of patch: an empty patchwork, two or three pieces, and beside it what they do in a fight. So far there is one, for chains.
// It has a patchwork of its own and never touches the real one, which is why nothing has to be put back when somebody skips it, leaves or is attacked.
// The fight is a film of 37 pictures from the game itself, in three versions that only differ after the fourth hit.
import { itemInfo, type ItemId } from '../../rules/items';
import { CHAIN_GIFT, TAUGHT, type Lesson } from '../../rules/patch-ways';
import { picture } from './pictures';
import bursts from './practice/bursts.webp';
import ghost from './practice/ghost.webp';
import hits from './practice/hits.webp';
import './patch-practice.css';

/** What a kind is called, what it is in one sentence, and what the spirit says before and after its practice. */
export const KINDS: { readonly [L in Lesson]: { name: string; is: string; before: string; after: string } } = {
  chain: { name: 'Chains', is: 'One patch sets off the next.', before: 'One stitch is only a stitch. Put two side by side, and the first one wakes the second. Try it on this old rag.', after: 'There! Hear how they chatter? Now go and try it on somebody rude.' },
  strong: { name: 'Strong elements', is: 'More of one element does more. Four of it wake a bonus, and eight a bigger one.', before: 'One red thread is warm. Four red threads, and you had better hold the sleeve away from your face.', after: 'Ooh, toasty. Stick to one color for a while. See what it does.' },
  big: { name: 'Big ones', is: 'Each changes how you fight, and a strong enemy that does the same trick teaches it.', before: 'This one isn’t mine. I only borrowed it, a long time ago.', after: 'You have to get your own. A Veteran Thistlurk knows that stitch. It won’t tell you nicely.' },
};
export const hasPractice = (lesson: Lesson) => lesson === 'chain';

interface Piece { item: ItemId; x: number; y: number; /** In quarters to the right, and it only grows, so that it always turns the same way. */ turn: number; el?: HTMLButtonElement }
const WIDE = 4, HIGH = 3, STEPS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
/** The film: milliseconds for each picture, and the pictures in which one of the four hits lands. After the last of them the film that fits the chain goes on. */
const FILM = { each: 66, pictures: 37, across: 7, down: 6, lands: [33, 6, 13, 19], rests: 24 } as const;
const FILMS = [hits, bursts, ghost] as const;
/** In milliseconds: from one piece of a chain to the next, and how long the ghost shows before the end. */
const LIGHT = 150, GHOST = 1700;
const SAYS = ['Turn the Woodpecker, so that it points at the Seed Pod.', 'Watch your fourth hit.', 'Put the Echo Shell where the Seed Pod points.', 'Your fourth hit again. Now a ghost of you joins in.', `“${KINDS.chain.after}”`] as const;
const END = SAYS.length - 1;

/** Opens it. hers: the spirit opened it, and can sew more of them afterwards. ends: it was finished or skipped. Returns what closes it without that, when an enemy comes or somebody walks away. */
export function practiceChain(hers: boolean, ends: () => void): { close(): void } {
  const box = document.createElement('section');
  box.id = 'patch-practice'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Practice: chains');
  box.innerHTML = `<div class="sheet"><header><p aria-live="polite"></p><button type="button" class="skip">Skip</button></header><div class="cloth">${Array.from({ length: WIDE * HIGH }, () => '<i></i>').join('')}</div><div class="fight"><div></div></div><footer hidden><p>${hers ? 'She can sew these for you now' : 'You get these now'}</p><div>${(hers ? TAUGHT.chain : Object.keys(CHAIN_GIFT) as ItemId[]).map(id => picture(id, false, true)).join('')}</div><button type="button" class="done">Done</button></footer></div>`;
  document.getElementById('hud')!.append(box);
  const find = <T extends HTMLElement>(what: string) => box.querySelector<T>(what)!, cloth = find('.cloth'), cells = [...cloth.querySelectorAll('i')], film = find('.fight div');
  const pieces: Piece[] = [{ item: 'woodpecker', x: 0, y: 1, turn: 3 }, { item: 'firecracker', x: 1, y: 1, turn: 0 }];
  let step = 0, landed = 0, missed = 0, shows = 0, picture37 = 0, last = 0, asked = 0;
  const waits = new Set<number>(), later = (what: () => void, ms: number) => { const id = window.setTimeout(() => { waits.delete(id); what(); }, ms); waits.add(id); };
  for (const url of FILMS) new Image().src = url;

  const at = (x: number, y: number) => pieces.find(p => p.x === x && p.y === y);
  const ahead = (p: Piece): [number, number] => { const [dx, dy] = STEPS[p.turn % 4]!; return [p.x + dx, p.y + dy]; };
  function chain(): Piece[] { const all = [pieces[0]!]; for (let next = at(...ahead(all[0]!)); next && !all.includes(next); next = at(...ahead(next))) all.push(next); return all; }
  function sit({ el, x, y }: Piece) { const cell = cells[y * WIDE + x]!; Object.assign(el!.style, { left: `${cell.offsetLeft + 4}px`, top: `${cell.offsetTop + 4}px`, width: `${cell.offsetWidth - 8}px`, height: `${cell.offsetHeight - 8}px` }); }
  function sew(piece: Piece) {
    const el = piece.el = document.createElement('button');
    el.type = 'button'; el.className = 'piece'; el.setAttribute('aria-label', `${itemInfo(piece.item).name}. Turn it`);
    el.innerHTML = `<b></b>${picture(piece.item, false, true)}${piece === pieces[0] ? `<span>${'<i></i>'.repeat(FILM.lands.length)}</span>` : ''}`;
    cloth.append(el);
    const turn = () => { piece.turn++; missed = 0; draw(); };
    let from: { x: number; y: number; left: number; top: number; far: boolean } | null = null;
    // The game must not walk or swing while somebody turns a piece with the keys.
    el.addEventListener('keydown', e => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); e.stopPropagation(); turn(); });
    el.addEventListener('pointerdown', e => { if (e.button) return; el.setPointerCapture(e.pointerId); from = { x: e.clientX, y: e.clientY, left: el.offsetLeft, top: el.offsetTop, far: false }; });
    el.addEventListener('pointermove', e => {
      if (!from) return;
      const dx = e.clientX - from.x, dy = e.clientY - from.y;
      if (!from.far && Math.hypot(dx, dy) < 7) return;
      from.far = true; el.classList.add('held'); el.style.left = `${from.left + dx}px`; el.style.top = `${from.top + dy}px`;
    });
    const drop = (keeps: boolean) => {
      if (!from) return;
      const moved = from.far; from = null; el.classList.remove('held');
      if (keeps && !moved) { turn(); return; }
      const x = Math.floor((el.offsetLeft + el.offsetWidth / 2) / cloth.clientWidth * WIDE), y = Math.floor((el.offsetTop + el.offsetHeight / 2) / cloth.clientHeight * HIGH);
      if (keeps && x >= 0 && y >= 0 && x < WIDE && y < HIGH) { const other = at(x, y); if (other && other !== piece) { other.x = piece.x; other.y = piece.y; } piece.x = x; piece.y = y; }
      missed = 0; draw();
    };
    el.addEventListener('pointerup', () => drop(true)); el.addEventListener('pointercancel', () => drop(false));
  }
  function draw() {
    const all = chain(), long = all.length;
    if (step === 0 && long > 1) step = 1; else if (step === 1 && long < 2) step = 0; else if (step === 2 && long > 2) step = 3; else if (step === 3 && long < 3) step = 2;
    for (const piece of pieces) {
      if (!piece.el) sew(piece);
      sit(piece); piece.el!.querySelector('b')!.style.transform = `rotate(${piece.turn * 90}deg)`;
      piece.el!.classList.toggle('on', all.includes(piece) && all.includes(at(...ahead(piece))!));
    }
    const [x, y] = ahead(pieces[1]!);
    cells.forEach((cell, i) => cell.classList.toggle('here', step === 2 && x === i % WIDE && y === Math.floor(i / WIDE)));
    find('header p').textContent = step === 0 && missed > 1 ? 'Press the Woodpecker to turn it.' : step === END && !hers ? 'Chains are yours now.' : SAYS[step]!;
    find('.skip').hidden = step === END; find('footer').hidden = step !== END;
    pips();
  }
  const pips = () => pieces[0]!.el!.querySelectorAll('span i').forEach((pip, i) => pip.classList.toggle('full', i < landed));
  /** The fourth hit. Returns how many pieces went off. */
  function goOff(): number {
    const all = chain();
    all.forEach((piece, i) => later(() => { piece.el!.classList.add('lit'); later(() => piece.el!.classList.remove('lit'), 380); }, i * LIGHT));
    if (all.length < 2) { missed++; draw(); }
    if (step === 1) later(() => { if (step === 1) bring(); }, 900);
    else if (step === 3) later(() => { if (step === 3) { step = END; draw(); } }, GHOST);
    return all.length;
  }
  /** The third piece comes to a free place that isn't the right one yet. */
  function bring() {
    const [ax, ay] = ahead(pieces[1]!), spots = [[3, 0], [3, 2], [0, 0], [0, 2], [2, 0], [2, 2]] as const, [x, y] = spots.find(([sx, sy]) => !at(sx, sy) && !(sx === ax && sy === ay))!;
    pieces.push({ item: 'echo_shell', x, y, turn: 0 }); step = 2; draw();
  }
  const show = () => { film.style.backgroundImage = `url(${FILMS[shows]})`; film.style.backgroundPosition = `${picture37 % FILM.across / (FILM.across - 1) * 100}% ${Math.floor(picture37 / FILM.across) / (FILM.down - 1) * 100}%`; };
  function run(now: number) {
    asked = requestAnimationFrame(run);
    if (now - last < FILM.each) return;
    last = now; picture37 = (picture37 + 1) % FILM.pictures;
    const hit = FILM.lands.indexOf(picture37 as never);
    if (hit >= 0) { landed = hit + 1; pips(); if (landed === FILM.lands.length) shows = Math.min(FILMS.length, goOff()) - 1; }
    if (picture37 === FILM.rests) { landed = 0; pips(); }
    if (picture37 === 0) shows = 0;
    show();
  }
  const sizes = new ResizeObserver(() => { for (const piece of pieces) if (piece.el) sit(piece); });
  function close() { cancelAnimationFrame(asked); for (const id of waits) clearTimeout(id); sizes.disconnect(); box.remove(); }
  box.addEventListener('click', e => { if ((e.target as Element).closest('.skip, .done')) { close(); ends(); } });
  // Clicks here aren't swings.
  for (const kind of ['pointerdown', 'mousedown'] as const) box.addEventListener(kind, e => e.stopPropagation());
  draw(); show(); sizes.observe(cloth); asked = requestAnimationFrame(run);
  return { close };
}
