// How a patch shows which of its sides connect, on trial (rules/open-sides.ts): an open side is frayed, with loose threads that hang out of it, and a closed one is folded over into a thick hem. Where two open sides meet, the threads become one seam.
// What has a direction is also drawn so that it points: the whole drawing turns with the patch, and only its face stays upright.
import { WAYS, type Cell, type Element } from '../../rules/patchwork';
import { infoOf, isSided, sideOf, squaresOf, type Lying, type Side, type SidedId } from '../../rules/open-sides';
import { patchCloth } from './patch-fabric';
import { dark, tintedCloth } from './features/patchwork-cloth';
import { around, SLOT_COLORS } from './kinds';
import { clothUrl } from './pictures';
import { shapedArt } from './shaped-art';

/** How wide a square is, and how far inside it the cloth ends: what is between two patches is the gap that gets sewn. */
export const Q = 64;
const GAP = 8, INK = '#3b2a3c', THREAD = '#fff3da', GOLD = '#ffc93d', CHEEK = '#f58fa0', WIDE = 2.4;
/** The color of each one's cloth. */
const COLORS: Record<SidedId, string> = {
  moonsliver: SLOT_COLORS.weapon, leather_boots: SLOT_COLORS.boots, blue_pendant: SLOT_COLORS.pendant,
  quick_feather: '#8fd8c4', firecracker: '#a3c763', woodpecker: '#dba468', echo_shell: '#eda0bd', spirit_bolt: '#4b4fa6',
  ladybird: '#f0634a', cloth_heart: '#e27fa6', fire_patch: '#ff9a68', lucky_penny: '#f2b63d',
  cloud_staff: SLOT_COLORS.weapon, silver_shield: SLOT_COLORS.weapon, healing_patch: '#9fd6a0', turtle: '#7fc2a0', black_cat: '#b9a7d6', queen_bee: '#f4c64a', mosquito: '#d9a0a0', candle: '#f3e2b8', crow_feather: '#a99fd0', shadow_patch: '#8d79cf', radiance_patch: '#ffe27a',
  siphon: '#8fd0e8', twin_cherry: '#f2a0a8', beehive: '#f2c14e', frog: '#8fcf7a', magpie_nest: '#b99a72', hot_coal: '#e8703f', night_owl: '#8a7cc4', sunflower: '#f5d04e', bird_bath: '#8fc7d8', star_lantern: '#f6d888', clover_heart: '#9fd6a0', firefly_heart: '#f0a05a', dove_heart: '#f3e2b8', heavy_heart: '#8d79cf', thorn_heart: '#f0634a', raven_heart: '#a99fd0',
};
export const colorOf = (id: SidedId, has: readonly Element[] = []): string => (has[0] && DYES[has[0]]) ?? COLORS[id];
/** What an element does to the cloth of whatever has it. */
const DYES: { readonly [E in Element]?: string } = { fire: '#ff7a4d', shadow: '#7d66c8', radiance: '#ffd84f' };
const n1 = (n: number) => n.toFixed(1);
const ink = (d: string, fill: string, more = '') => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${WIDE}" stroke-linejoin="round" stroke-linecap="round" ${more}/>`;
const line = (d: string, color: string, wide: number, more = '') => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${wide}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
/** A thread with a dark edge, so that it shows on light and on dark cloth. */
const thread = (d: string, color: string, wide = 2.6) => line(d, INK, wide + 2.6) + line(d, color, wide);

/** Loose threads along one edge of a square, drawn for the right side: how far along it and how far out each one ends. Short, close together and uneven, as the edge of torn cloth, so that they never look like legs. */
const FRAY = [[-20, 7.5, -1.6], [-13.4, 9.5, -0.6], [-6.7, 7.8, -0.8], [0, 10, 0.5], [6.7, 7.6, 0.4], [13.4, 9.6, 1.2], [20, 7.6, 1.4]] as const;
/** before, after: whether the piece goes on beside this square, so that the threads go on too. */
const fray = (color: string, before: boolean, after: boolean) => thread([...(before ? [[-26.8, 9, -0.5]] as const : []), ...FRAY, ...(after ? [[26.8, 8.4, 0.5]] as const : [])].map(([y, far, bend]) => `M${Q / 2 - GAP - 3} ${y}L${Q / 2 - GAP + far} ${y + bend}`).join(''), color, 2.9);
/** From the middle of a square, turned to one of its sides. */
const toward = ([x, y]: Cell, way: number, drawn: string) => `<g transform="translate(${(x + 0.5) * Q} ${(y + 0.5) * Q}) rotate(${way * 90})">${drawn}</g>`;

/** The edges of a piece that look one way, as one stretch each: from, to along that edge. */
function stretch(cells: readonly Cell[], way: number): { at: number; from: number; to: number } {
  const [dx, dy] = WAYS[way]!, xs = cells.map(c => c[0]), ys = cells.map(c => c[1]), left = Math.min(...xs) * Q, right = (Math.max(...xs) + 1) * Q, top = Math.min(...ys) * Q, low = (Math.max(...ys) + 1) * Q;
  return dx ? { at: dx > 0 ? right - GAP : left + GAP, from: top + GAP, to: low - GAP } : { at: dy > 0 ? low - GAP : top + GAP, from: left + GAP, to: right - GAP };
}
/** The cloth folded over along a side: a thick, smooth roll with a neat row of stitches. */
function hem(cells: readonly Cell[], way: number, color: string): string {
  const { at, from, to } = stretch(cells, way), across = way % 2 === 1, inward = way === 0 || way === 1 ? -1 : 1, mid = at + inward * 3.4, p = (u: number, v: number) => (across ? `${n1(u)} ${n1(v)}` : `${n1(v)} ${n1(u)}`);
  const d = `M${p(from + 1, mid)}L${p(to - 1, mid)}`;
  return line(d, INK, 12.6) + line(d, color, 8.6) + line(`M${p(from + 2, mid)}L${p(to - 2, mid)}`, THREAD, 2, 'stroke-dasharray="4.5 4.5"');
}
/** The two rolls of a scroll, which is closed there by being what it is. */
function rod(cells: readonly Cell[], way: number): string {
  const { at, from, to } = stretch(cells, way), across = way % 2 === 1, inward = way < 2 ? -1 : 1, mid = at + inward * 3.5, w = to - from + 9, x = across ? from - 4.5 : mid - 5.5, y = across ? mid - 5.5 : from - 4.5;
  return `<rect x="${n1(x)}" y="${n1(y)}" width="${across ? w : 11}" height="${across ? 11 : w}" rx="4" fill="#fbe6bd" stroke="${INK}" stroke-width="${WIDE}"/>`;
}

/** Eyes, cheeks and a smile, as the pictures of the other patches have them. */
const face = (x: number, y: number, turn: number, k = 1, mirrored = false) => `<g transform="translate(${x} ${y}) ${mirrored ? 'scale(1 -1)' : ''} rotate(${-turn * 90}) scale(${k})">${[-5.4, 5.4].map(ex => `<circle cx="${ex}" cy="-1" r="2.5" fill="${INK}"/><circle cx="${ex + 0.8}" cy="-1.9" r=".9" fill="#fff"/>`).join('')}<circle cx="-9" cy="3.2" r="2.3" fill="${CHEEK}"/><circle cx="9" cy="3.2" r="2.3" fill="${CHEEK}"/>${line('M-2.3 2.2Q0 5 2.3 2.2', INK, 1.7)}</g>`;
/** What points, drawn to the right from the upper left corner of its first square. Its far end reaches over the edge of the cloth. */
const POINTING: { readonly [I in SidedId]?: (turn: number) => string } = {
  // A whole feather: a sharp tip, and barbs that come apart where its quill is bare.
  quick_feather: turn => ink('M125 32Q106 12 78 12Q56 12 41 21L36 15L34 23L25 18L26 27L18 26L23 32L18 38L26 37L25 46L34 41L36 49L41 43Q56 52 78 52Q106 52 125 32Z', '#45a89c')
    + `<path d="M121 32Q104 48 78 48Q58 48 42 39L40 32Z" fill="#2f7f83"/>`
    + line('M52 19L60 31M66 16L74 31M96 19L88 31M52 45L60 33M66 48L74 33M96 45L88 33', '#8fd8c4', 2)
    + line('M3 32H112', INK, 6.2) + line('M3 32H112', THREAD, 3.2)
    + `<ellipse cx="74" cy="32" rx="14" ry="11" fill="#45a89c"/>${face(74, 32, turn, 1.15)}`,
  // A glass tube that is thin where it drinks, and wide where it pours out again.
  siphon: turn => line('M-1 32H14', INK, 8.4) + line('M0 32H14', '#cfeaf6', 4.2)
    + ink('M12 27L26 17Q40 12 48 20L60 13Q64 32 60 51L48 44Q40 52 26 47L12 37Z', '#cfeaf6') + `<path d="M20 34Q30 30 40 34T57 33L58 47L48 41Q40 48 27 44L18 38Z" fill="#4aa3dd"/>`
    + ink('M70 24Q76 32 70 37Q64 32 70 24Z', '#4aa3dd', 'transform="translate(-5 1)"') + line('M26 23Q32 19 38 20', '#ffffff', 2.4) + face(37, 31, turn, 1),
  // Two cherries hang at one end, and their bare stem reaches out of the other.
  twin_cherry: turn => line('M1 32Q28 30 46 32Q66 20 84 20M46 32Q62 46 92 45', INK, 7) + line('M1 32Q28 30 46 32Q66 20 84 20M46 32Q62 46 92 45', '#7fb55a', 3.6)
    + ink('M26 31Q30 12 50 13Q48 28 26 31Z', '#67a457') + `<circle cx="90" cy="20" r="14.5" fill="#e2475a" stroke="${INK}" stroke-width="2.4"/><circle cx="106" cy="42" r="16.5" fill="#f0606e" stroke="${INK}" stroke-width="2.4"/>` + line('M82 13Q85 9 90 9M96 34Q99 29 105 29', '#ffc4c8', 2.4) + face(90, 21, turn, 0.85) + face(106, 43, turn, 1),
  // A round pod with a fuse at one end, which bursts open at the other.
  firecracker: turn => thread('M15 32Q9 24 5 30T-1 32', '#f2b63d', 3)
    + ink('M44 20L53 12L53 22L63 20L57 28L66 32L57 36L63 44L53 42L53 52L44 44Z', '#ffdf86') + [[53, 27], [55, 33], [52, 38]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="#8a5240" stroke="${INK}" stroke-width="1.2"/>`).join('')
    + ink('M12 32Q14 15 32 14Q44 14 50 19L43 25L49 32L43 39L50 45Q44 50 32 50Q14 49 12 32Z', '#67a457') + line('M18 24Q24 18 34 18M18 40Q24 46 34 46', '#cfe07c', 2, 'stroke-dasharray="4 3.5"') + face(29, 32, turn),
  // The fan of a shell opens to one side, and its sound goes out there.
  echo_shell: turn => ink('M12 27Q9 32 12 37L19 40L19 24Z', '#c94f86')
    + ink('M17 32L30 13Q36 10 39 15Q45 15 45 21Q51 23 49 28Q53 32 49 36Q51 41 45 43Q45 49 39 49Q36 54 30 51Z', '#f3a6a0') + line('M23 27L36 17M25 30L44 24M25 34L44 40M23 37L36 47', '#c4524a', 1.8)
    + line('M54 23Q59 32 54 41M60 18Q67 32 60 46', INK, 5) + line('M54 23Q59 32 54 41M60 18Q67 32 60 46', THREAD, 2.4) + `<ellipse cx="34" cy="32" rx="11" ry="8.5" fill="#f3a6a0"/>` + face(34, 32, turn, 0.9),
  // A bird from the side: its tail at one end, its beak at the other.
  woodpecker: turn => {
    const mirrored = turn === 2, body = ink('M20 27L2 21L7 28L-1 32L7 36L3 43L20 39Z', '#3f3d6b') + ink('M43 27L67 33L43 38Z', '#f2b63d') + line('M45 33H61', INK, 1.5)
      + ink('M14 33Q16 20 32 18Q49 17 49 31Q49 46 33 47Q17 47 14 33Z', '#fff3da') + ink('M15 32Q18 23 29 25Q36 30 30 38Q22 44 15 32Z', '#4b4878') + line('M20 31Q25 29 29 32', '#cfc8ee', 1.6)
      + ink('M47 23Q43 11 30 10Q21 9 16 14Q22 15 23 19Q19 19 17 22Q31 19 36 25Q42 27 47 23Z', '#f0534a') + `<circle cx="41" cy="30" r="3" fill="${INK}"/><circle cx="42" cy="29" r="1" fill="#fff"/><circle cx="38" cy="37" r="2.8" fill="${CHEEK}"/>`;
    return mirrored ? `<g transform="translate(0 64) scale(1 -1)">${body}</g>` : body;
  },
  // Light that runs out at both open ends of its scroll.
  spirit_bolt: turn => line('M-1 32H65', '#1d1f5c', 10) + line('M1 32H63', '#8fd8ff', 6) + line('M6 32H58', '#ffffff', 2.4) + ink('M32 15Q34 27 45 32Q34 37 32 49Q30 37 19 32Q30 27 32 15Z', '#e6f6ff') + face(32, 32, turn, 0.72),
};
/** The picture of one without a direction, upright however it lies. */
function upright(p: Lying, cells: readonly Cell[]): string {
  if (infoOf(p.id).gear && p.id !== 'blue_pendant') return shapedArt({ item: p.id, x: p.x, y: p.y, turn: p.turn }, cells, Q)!;
  const x = cells.reduce((n, c) => n + c[0] + 0.5, 0) / cells.length * Q, y = cells.reduce((n, c) => n + c[1] + 0.5, 0) / cells.length * Q, size = cells.length > 3 ? 78 : 41;
  return `<image href="${clothUrl(p.id)}" x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}"/>`;
}
/** The cloth of a piece and the picture on it, which lies over the seams, so that a beak or a fuse reaches across. sewn: which of its edges have a seam, as "x y way", so that no threads hang there. plain: as patches look where arrows say it. dyed: the elements that it has. One colors all of the cloth, and two a half each. */
export function pieceArt(p: Lying, sewn: ReadonlySet<string>, plain: boolean, dyed: readonly Element[] = []): { below: string; above: string } {
  const cells = squaresOf(p), dyes = dyed.flatMap(e => DYES[e] ?? []), color = dyes[0] ?? COLORS[p.id], { gear } = infoOf(p.id), edge = dark(color, gear ? 0.5 : 0.42), sides = [0, 1, 2, 3].map(way => sideOf(p, way)), night = p.id === 'spirit_bolt', cloth = gear ? color : night ? '#4b4fa6' : tintedCloth(color), d = around(cells, Q, GAP, 9);
  const has = (x: number, y: number) => cells.some(c => c[0] === x && c[1] === y), loose = plain ? '' : cells.map(c => WAYS.map(([dx, dy], way) => (sides[way] === 'closed' || has(c[0] + dx, c[1] + dy) || sewn.has(`${c[0]} ${c[1]} ${way}`) ? '' : toward(c, way, fray(gear ? '#ffe3c4' : night ? '#c9b2ea' : THREAD, has(c[0] + dy, c[1] - dx), has(c[0] - dy, c[1] + dx))))).join('')).join('');
  const shade = `<path d="${d}" fill="${INK}" opacity=".22" transform="translate(2.5 4)"/>`, halves = dyes.length > 1 ? `dyes-${dyes.map(c => c.slice(1)).join('-')}` : '', body = `${halves && `<defs><linearGradient id="${halves}" x1="0" y1="0" x2="1" y2="1">${dyes.map((c, i) => `<stop offset="${i / dyes.length}" stop-color="${c}"/><stop offset="${(i + 1) / dyes.length}" stop-color="${c}"/>`).join('')}</linearGradient></defs>`}<path d="${d}" fill="${halves ? `url(#${halves})` : cloth}" stroke="${edge}" stroke-width="${WIDE + 0.4}" stroke-linejoin="round"/>`;
  const folded = plain ? '' : sides.map((s, way) => (s !== 'closed' ? '' : night ? rod(cells, way) : hem(cells, way, dark(color, 0.34)))).join('');
  const stitches = gear || plain ? line(around(cells, Q, GAP + 5, 6), gear ? '#ffe3c4' : dark(color, 0.3), 1.8, 'stroke-dasharray="5 4.5" opacity=".8"') : '';
  const points = !plain && POINTING[p.id], [x, y] = [p.x * Q, p.y * Q];
  const art = points ? `<g transform="translate(${x} ${y}) rotate(${p.turn * 90} 32 32)">${points(p.turn)}</g>` : upright(p, cells);
  return { below: `${loose}${shade}${body}${stitches}${folded}`, above: art };
}
/** The same with the finished cloth (patch-fabric.ts). With two elements each has one corner of it, parted from the lower left to the upper right. Gear keeps its own look, in the color of its element. */
export function wovenArt(p: Lying, sewn: ReadonlySet<string>, has: readonly Element[]): { below: string; above: string } {
  if (infoOf(p.id).gear) return pieceArt(p, sewn, false, has);
  const old = pieceArt(p, sewn, false), cells = squaresOf(p);
  const cloth = (element: Element | null) => patchCloth(cells, element, (x, y, way) => (sideOf(p, way) === 'closed' ? 'closed' : sewn.has(`${x} ${y} ${way}`) ? 'sewn' : 'open'));
  if (has.length < 2) return { below: cloth(has[0] ?? null), above: has.length ? `<g filter="url(#patch-cut)">${old.above}</g>` : old.above };
  const xs = cells.map(c => c[0]), ys = cells.map(c => c[1]), l = Math.min(...xs) * Q - 8, r = (Math.max(...xs) + 1) * Q + 8, t = Math.min(...ys) * Q - 8, b = (Math.max(...ys) + 1) * Q + 8, name = `two-${l}-${t}-${r}-${b}`;
  const line = `M${l} ${b}L${r} ${t}`;
  return { below: `<defs><clipPath id="${name}-a"><path d="M${l} ${t}H${r}L${l} ${b}Z"/></clipPath><clipPath id="${name}-b"><path d="M${r} ${b}H${l}L${r} ${t}Z"/></clipPath><clipPath id="${name}-c"><path d="${around(cells, Q, 8, 9)}"/></clipPath></defs><g clip-path="url(#${name}-a)">${cloth(has[0]!)}</g><g clip-path="url(#${name}-b)">${cloth(has[1]!)}</g><g clip-path="url(#${name}-c)"><path d="${line}" stroke="${INK}" stroke-width="6.5"/><path d="${line}" stroke="${THREAD}" stroke-width="3" stroke-dasharray="6 4.5"/></g>`, above: `<g filter="url(#patch-cut)">${old.above}</g>` };
}
/** Two pieces sewn together across their gap, on top of both. half: leaves the middle free, for an arrow or for what reaches across. */
export function seam(x: number, y: number, way: number, half: boolean): string {
  const far = GAP + 1.5, xs = (half ? [-16, 16] : [-14.5, 0, 14.5]).map(v => `M-7 ${v - 4.6}L7 ${v + 4.6}M7 ${v - 4.6}L-7 ${v + 4.6}`).join('');
  return `<path d="M${-far} -21Q0 -18 ${far} -21V21Q0 18 ${-far} 21Z" fill="#fff3da"/>${line(`M${-far} -21Q0 -18 ${far} -21M${-far} 21Q0 18 ${far} 21`, INK, WIDE)}${line(xs, INK, 6.4)}${line(xs, GOLD, 3.4)}`.replace(/^/, `<g transform="translate(${n1((x + 0.5 + WAYS[way]![0] / 2) * Q)} ${n1((y + 0.5 + WAYS[way]![1] / 2) * Q)}) rotate(${way * 90})"><g class="stitch">`) + '</g></g>';
}
/** The arrows of before, at the sides of whatever doesn't connect everywhere. */
export function arrows(p: Lying, works: (x: number, y: number, way: number) => boolean): string {
  if (!isSided(p.id)) return '';
  const cells = squaresOf(p);
  return cells.flatMap(([x, y]) => WAYS.map(([dx, dy], way) => {
    const side: Side = sideOf(p, way);
    if (side === 'closed' || cells.some(c => c[0] === x + dx && c[1] === y + dy)) return '';
    return `<g transform="translate(${n1((x + 0.5 + dx * 0.47) * Q)} ${n1((y + 0.5 + dy * 0.47) * Q)}) rotate(${(way + (side === 'takes' ? 2 : 0)) * 90})"><path d="M-7 -11L10 0L-7 11Z" fill="${works(x, y, way) ? GOLD : '#b9b0a0'}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/></g>`;
  })).join('');
}
