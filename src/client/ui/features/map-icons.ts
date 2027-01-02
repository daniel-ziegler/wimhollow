// The icons of places on the map. Each is drawn around 0, 0 and fits into 24 by 24 points, in the colors of the official art style.
// `shape` is the whole outline: it gets a cream rim and an ink line, so that the icon shows on grass, on the violet Hollow and on land nobody has seen.
// `parts` lie on it, one after another: filled with a color, and with a thin ink line if `line` says how thick.
const PANDA_EARS = 'M-9.4 -1Q-12.4 -9.4 -8.4 -9.4Q-4 -9 -2.6 -5ZM9.4 -1Q12.4 -9.4 8.4 -9.4Q4 -9 2.6 -5Z', PANDA_HEAD = 'M0 -6Q9.4 -6 9.4 1.4Q8.6 8.6 0 8.8Q-8.6 8.6 -9.4 1.4Q-9.4 -6 0 -6Z';
const INK = '#1d1830', RIM = '#fff3c0';

interface Part { path: Path2D; fill?: string; line?: number }
/** `glow` lies behind it, for what should be found at a glance. */
interface Icon { shape: Path2D; parts: readonly Part[]; glow?: string }
const icon = (shape: string, ...parts: readonly (readonly [path: string, fill: string | null, line?: number])[]): Icon =>
  ({ shape: new Path2D(shape), parts: parts.map(([path, fill, line]) => ({ path: new Path2D(path), ...(fill && { fill }), ...(line && { line }) })) });
const dot = (x: number, y: number, r: number, tall = r) => `M${x - r} ${y}a${r} ${tall} 0 1 0 ${r * 2} 0a${r} ${tall} 0 1 0 ${-r * 2} 0Z`;

const HAT = 'M-8 -1.5Q-5 -4 -4 -8Q-2.5 -12 3.5 -12.5Q3 -10 4.5 -7Q5.5 -3.5 8 -1.5Z', TOAD = 'M-9 -1.5Q-6.5 -4 -3.5 -1.8H3.5Q6.5 -4 9 -1.5Q11.5 2 10.5 6Q8 10.5 0 10.5Q-8 10.5 -10.5 6Q-11.5 2 -9 -1.5Z';
const CUSHION = 'M-4.6 -3.5Q-6 -9.5 0 -9.5Q6 -9.5 4.6 -3.5Z', FACE = 'M-9.5 -4Q-7.5 -5.5 0 -5Q7.5 -5.5 9.5 -4Q11 1 6 5.5Q3 8 2 10Q0 11.8 -2 10Q-3 8 -6 5.5Q-11 1 -9.5 -4Z';
const FEELERS = 'M-6.5 -4.5Q-6 -9 -9 -10.2Q-11 -10.6 -11.5 -8.8Q-14 -11.5 -10.5 -12.8Q-4.5 -13.5 -3.8 -5ZM6.5 -4.5Q6 -9 9 -10.2Q11 -10.6 11.5 -8.8Q14 -11.5 10.5 -12.8Q4.5 -13.5 3.8 -5Z';
const PICKETS = 'M-8.5 8V-4.5L-6 -8L-3.5 -4.5V8ZM-2.5 8V-4.5L0 -8L2.5 -4.5V8ZM3.5 8V-4.5L6 -8L8.5 -4.5V8Z', RAILS = 'M-10 -2.5H10V0H-10ZM-10 3H10V5.5H-10Z';
const LOW = 'M-9 5Q-9 1.5 0 1.5Q9 1.5 9 5Q9 8.5 0 8.5Q-9 8.5 -9 5Z', MID = 'M-6.5 -1Q-6.5 -4 0 -4Q6.5 -4 6.5 -1Q6.5 2 0 2Q-6.5 2 -6.5 -1Z', TOP = 'M-4 -6Q-4 -8.7 0 -8.7Q4 -8.7 4 -6Q4 -3.5 0 -3.5Q-4 -3.5 -4 -6Z';
const CAP = 'M-9.5 1Q-9.5 -8.5 0 -8.5Q9.5 -8.5 9.5 1Q5 2.8 0 2.8Q-5 2.8 -9.5 1Z', STEM = 'M-3 1.5H3Q2.8 5 4 8.5H-4Q-2.8 5 -3 1.5Z';
const TABLET = 'M-7 8.5V-2Q-7 -8.5 0 -8.5Q7 -8.5 7 -2V8.5Z';
const FALL = 'M-8 -5.5Q-8 -9 -4.5 -9H4.5Q8 -9 8 -5.5V5H-8Z', FOAM = 'M-9.5 6Q-9.5 2.6 -6 3Q-4 0.6 -1.5 2.4Q1 0.4 3.5 2.4Q6 1 7 3.2Q9.5 3.4 9.5 6Q9.5 8.8 6 8.8H-6Q-9.5 8.8 -9.5 6Z';

const PEAKS = 'M-11 8.5L-4 -4.5L-1.6 -1L2.6 -9L11 8.5Z', SNOW = 'M2.6 -9L6.2 -1.6L3.8 -3L2.4 -0.8L0.6 -2.8L-1 -2.1ZM-4 -4.5L-1.6 -1L-0.9 0.8L-3 -0.4L-4.6 1.4L-6.8 0.7Z';
// The ring of a shrine, eight stones, and the whirl of light in it.
const RING = Array.from({ length: 8 }, (_, i) => dot(8 * Math.sin((i + 0.5) * Math.PI / 4), -8 * Math.cos((i + 0.5) * Math.PI / 4), 2.7)).join(''), WHIRL = 'M4.6 0Q4.2 -4.6 -0.6 -4.6Q2 -3 1 -0.6ZM-4.6 0Q-4.2 4.6 0.6 4.6Q-2 3 -1 0.6Z';

// A shrine that you have used: the light is gone, some of its stones have fallen, and a tick lies over it.
const LEFT = [0, 1, 2, 3, 4, 5, 6, 7].filter(i => i > 1 && i < 6).map(i => dot(8 * Math.sin((i + 0.5) * Math.PI / 4), -8 * Math.cos((i + 0.5) * Math.PI / 4), 2.7)).join('');
// A waystone: two bent stones that hold a gem.
const HORNS_OF = 'M-3 9.5Q-11 7 -10.5 -1Q-10 -8 -4.5 -11Q-6.5 -5 -5.5 0Q-4.5 4 0 5.5Q4.5 4 5.5 0Q6.5 -5 4.5 -11Q10 -8 10.5 -1Q11 7 3 9.5Z', GEM = 'M0 -8.5L3.8 -2.6L0 3.4L-3.8 -2.6Z', GEM_BIG = 'M0 -11.5L5 -3.4L0 4.8L-5 -3.4Z', FACET_BIG = 'M0 -11.5L5 -3.4L0 -1.8Z';
const WOOL = 'M-10 0Q-11 -5 -6.5 -6Q-4 -9.6 0 -8.4Q4 -9.6 6.5 -6Q11 -5 10 0Q10.5 4.5 6 5H-6Q-10.5 4.5 -10 0Z', MUZZLE = 'M-4.4 -1.6Q0 -4 4.4 -1.6L3.6 5.6Q0 10 -3.6 5.6Z', HORNS = 'M-4 -2.4Q-9.6 -4.6 -10 1Q-9.6 5.6 -6 4.4M4 -2.4Q9.6 -4.6 10 1Q9.6 5.6 6 4.4';

const WINGS = 'M-1 -1Q-4 -9.5 -9 -8Q-12 -6 -9.5 -1Q-8 1 -5.5 1.2Q-9 3.5 -7 7Q-4 9.5 -1 3ZM1 -1Q4 -9.5 9 -8Q12 -6 9.5 -1Q8 1 5.5 1.2Q9 3.5 7 7Q4 9.5 1 3Z', FUZZ = 'M-2.2 -3Q-2.2 -6 0 -6Q2.2 -6 2.2 -3L1.6 6Q0 8.5 -1.6 6Z';
const HERON = 'M-8.5 6.5Q-9.5 1 -4 0.5Q0.5 0 0.5 -4Q0.5 -9.5 4.5 -9.5Q7.5 -9.5 7.8 -6.8Q7.5 -4.5 5.5 -3.5Q6 3 3 6.5Q-1 10 -8.5 6.5Z', BEAK = 'M7.4 -8L13 -5.6L7 -5Z';

const TENT = 'M-10 8.5L-1 -7.5H1L10 8.5Z', TUFT = 'M-7 -8L-3.5 -7L-2.4 -10.5L0 -7.6L2.4 -10.5L3.5 -7L7 -8L4 0H-4Z', POT = 'M-6 -5H6Q9.5 0 7.5 5Q6 8.6 3.5 8.6H-3.5Q-6 8.6 -7.5 5Q-9.5 0 -6 -5Z';
const TOWER = 'M-8.5 3.5Q-8 -1.5 -4.5 -2.4Q-6.5 -2.8 -6 -4Q-4.6 -9.5 0 -9.5Q4.6 -9.5 6 -4Q6.5 -2.8 4.5 -2.4Q8 -1.5 8.5 3.5Z', BELL = 'M0 -9.5Q5.5 -9 6 -2Q6.4 3 9 6H-9Q-6.4 3 -6 -2Q-5.5 -9 0 -9.5Z';
const POLE = 'M-6.5 -9.5H-4V9.5H-6.5Z', FLAG = 'M-4 -9Q1 -11 4 -8.4Q6.5 -6.6 9.5 -8V0.5Q6 2.2 3 0.4Q0 -1.4 -4 0.6Z';
const PACK = 'M-7.5 -4Q-7.5 -6.5 -4.5 -6.5H4.5Q7.5 -6.5 7.5 -4V6Q7.5 9 4.5 9H-4.5Q-7.5 9 -7.5 6Z', ROLL = 'M-7 -10.5H7Q9 -10.5 9 -8.2Q9 -6 7 -6H-7Q-9 -6 -9 -8.2Q-9 -10.5 -7 -10.5Z';
const COLUMNS = 'M-8 -4H-4V9H-8ZM4 0H8V9H4ZM-2 5H2V9H-2Z', LINTEL = 'M-10 -4Q-9.5 -9.5 -3 -9.5Q1.5 -9.5 2.4 -6L0.6 -4Z';
const HULL = 'M-11 -2.5Q-8 0 0 0Q8 0 11 -2.5Q10.5 6.5 4 6.5H-4Q-10.5 6.5 -11 -2.5Z', PADDLE = 'M2.6 -10.5L4.6 -9.6L0.4 1H-1.8ZM1.6 -10.8Q3.6 -13 5.4 -11.6Q7 -10 5.6 -7.4L2.2 -8.6Z';
const TRUNK = 'M-1.8 4H1.8L3 10H-3Z', ROUND = 'M-9.5 -1Q-11 -5.5 -6.5 -7Q-4.5 -11.5 0 -10.8Q4.5 -11.5 6.5 -7Q11 -5.5 9.5 -1Q10 4 5 4.6Q0 6.5 -5 4.6Q-10 4 -9.5 -1Z', PINE = 'M0 -12L4.5 -5.5H2.8L7 0.2H4.8L9 6H-9L-4.8 0.2H-7L-2.8 -5.5H-4.5Z';
const PLATES = 'M-10 1.5Q-9 -3 -4.5 -2.4Q-6 -6.5 -4 -8Q0 -12 4 -8Q6 -6.5 4.5 -2.4Q9 -3 10 1.5Q5.5 5.2 0 3.6Q-5.5 5.2 -10 1.5Z';
const LID = 'M-11 -0.6Q-9.5 -7.4 0 -7.4Q9.5 -7.4 11 -0.6Q6 1.2 0 1.2Q-6 1.2 -11 -0.6Z', KNOB = 'M-1.2 -7V-8.4Q-2.6 -9.2 -2.2 -10.4Q0 -12.4 2.2 -10.4Q2.6 -9.2 1.2 -8.4V-7Z', COOK = 'M-5 0H5Q6.6 6 5.4 8.6Q3.6 10.6 0 10.6Q-3.6 10.6 -5.4 8.6Q-6.6 6 -5 0Z', LADLE = 'M8.2 2H10V7Q11.6 7.6 11.4 9Q11 10.8 9.1 10.8Q7.2 10.8 6.8 9Q6.6 7.6 8.2 7Z';
/** A rock with crystals of this color, for what a Treasure map shows. */
const ore = (color: string, shine: string) => { const rock = 'M-10 9Q-11.5 3 -7 1.5L7 1.5Q11.5 3 10 9Z', gems = 'M-8 4L-8.6 -3L-5.6 -6.6L-3 -3.4L-2.6 -8L0.6 -11.5L3.8 -7.6L3.6 -2.4L6.2 -5L8.8 -2L7.6 4Z'; return icon(`${rock}${gems}`, [gems, color, 1.2], ['M-1.2 1.5L-1.4 -7.2L0.5 -9.4L0.6 1.5ZM-6.8 2L-7.2 -2.6L-5.7 -4.4L-5.2 2Z', shine], [rock, '#8d8794', 1.3]); };
const ICONS = {
  golden: icon(`${ROUND}${TRUNK}`, [TRUNK, '#8a5a34', 1], [ROUND, '#f5b93c', 1.2], ['M-6 -4.5Q-4 -8.8 0.5 -8.6Q-2.6 -6.6 -3 -3.6Q-4.6 -4.8 -6 -4.5Z', '#fff0a0']),
  moon_tree: icon(`${PLATES}${TRUNK}`, [TRUNK, '#55608f', 1], [PLATES, '#a3bdf5', 1.2], ['M-2.8 -6.4Q0 -9.6 2.4 -7.4Q0 -7.2 -1 -4.8Z', '#f4faff']),
  ember_pine: icon(`${PINE}${TRUNK}`, [TRUNK, '#6a3a38', 1], [PINE, '#f27c44', 1.2], ['M0 -9.6L2 -6H-1.6ZM-1 -3.8L1.4 -0.6H-4Z', '#ffd9a0']),
  wartlock: icon(`${HAT}${TOAD}`,
    [HAT, '#2f7f83', 1.2], [TOAD, '#8a65a0', 1.2], ['M-10 5.6Q0 9 10 5.6Q8 10.2 0 10.2Q-8 10.2 -10 5.6Z', '#e6d9ba'], [dot(0, -7, 1.7), '#ffdf86'],
    [dot(-4.6, 1.6, 2.7), '#fff8e4'], [dot(4.6, 1.6, 2.7), '#fff8e4'], [dot(-3.9, 2, 1.5), INK], [dot(3.9, 2, 1.5), INK], ['M-8 -1.6L-2 0.8M8 -1.6L2 0.8', null, 2]),
  seamantis: icon(`${FEELERS}${CUSHION}${FACE}`,
    [FEELERS, '#e27fa6', 0.8], [CUSHION, '#f0634a', 1.2], [FACE, '#fbeadb', 1.2], [dot(0, -7, 1.2), '#ffdf86'],
    ['M-8.6 -2Q-3 -3.2 -2 3Q-7.6 4.2 -8.6 -2Z', INK], ['M8.6 -2Q3 -3.2 2 3Q7.6 4.2 8.6 -2Z', INK], [dot(-6.3, -0.7, 0.75), '#fff8e4'], [dot(5, -0.7, 0.75), '#fff8e4'], ['M-1.3 7.6Q0 8.6 1.3 7.6', null, 1]),
  bellwether: icon(`${WOOL}${MUZZLE}`, [WOOL, '#9b78b4', 1.2], [HORNS, null, 4.6], [MUZZLE, '#f1dfc4', 1.2], [dot(-1.9, 1.6, 1), INK], [dot(1.9, 1.6, 1), INK], ['M-1.2 5.6Q0 6.4 1.2 5.6', null, 1]),
  // A flat hat over two lights, and the face of a red panda.
  knightshift: icon('M-10 -1.5H10V0.8H-10ZM-5.4 -1.5L-4.4 -8.4H4.4L5.4 -1.5ZM-5 0.8H5L3.4 8.6H-3.4Z', ['M-5 0.8H5L3.4 8.6H-3.4Z', '#26364f', 1.2], ['M-5.4 -1.5L-4.4 -8.4H4.4L5.4 -1.5Z', '#3d5678', 1.2], ['M-10 -1.5H10V0.8H-10Z', '#3d5678', 1.2], [dot(-2, 3.4, 1.1), '#ffd257'], [dot(2, 3.4, 1.1), '#ffd257']),
  snufferer: icon(`${PANDA_EARS}${PANDA_HEAD}`, [PANDA_EARS, '#b94c2d', 1.2], [PANDA_HEAD, '#d96a3c', 1.2], ['M-7.6 3Q-6 -0.6 -2.4 2.4Q0 0.6 2.4 2.4Q6 -0.6 7.6 3Q5 8.4 0 8.4Q-5 8.4 -7.6 3Z', '#fff1dc'], [dot(-3.8, 0.8, 1.5), INK], [dot(3.8, 0.8, 1.5), INK], [dot(0, 4, 0.9), INK]),
  garden: icon(`${PICKETS}${RAILS}`, [RAILS, '#b0714a', 1], [PICKETS, '#dba468', 1]),
  cairns: icon(`${LOW}${MID}${TOP}`, [LOW, '#a59aa0', 1.2], [MID, '#c9bda6', 1.2], [TOP, '#e6d9ba', 1.2]),
  mushroom: icon(`${CAP}${STEM}`, [STEM, '#fff3c0', 1.2], [CAP, '#d9618f', 1.2], [dot(-4.5, -2.4, 1.6), '#fff3c0'], [dot(1, -5, 1.7), '#fff3c0'], [dot(5, -1, 1.4), '#fff3c0']),
  moth: icon(`${WINGS}${FUZZ}`, [WINGS, '#eda0bd', 1.2], [FUZZ, '#f6ead0', 1], [dot(-7.6, -4.6, 1.5), '#ffdf86'], [dot(7.6, -4.6, 1.5), '#ffdf86']),
  heron: icon(`${HERON}${BEAK}`, [BEAK, '#f2b63d', 1], [HERON, '#dde8ea', 1.2], ['M-8.5 6.5Q-9.5 1 -4 0.5Q0 1.5 1.5 4.5Q-3 8 -8.5 6.5Z', '#54749a', 1], [dot(5, -7, 0.9), INK]),
  ruin: icon(TABLET, [TABLET, '#c9bda6'], [dot(0, -4.2, 1.8), '#59b3a4', 0.8], ['M-3.8 0.4H3.8M-3.8 3.2H3.8M-3.8 6H1.2', null, 1.3]),
  waterfall: icon(`${FALL}${FOAM}`, [FALL, '#3e9c9c', 1], ['M-5.6 -7V2H-3.8V-7ZM-1 -8.4V0H0.8V-8.4ZM3.8 -7V2H5.6V-7Z', '#a8e0d4'], [FOAM, '#f2fbf2', 1.2]),
  mountain: icon(PEAKS, [PEAKS, '#7f8bab', 1], [SNOW, '#ffffff', 0.8]),
  // The areas of the wide land.
  camp: icon(TENT, [TENT, '#c4524a', 1.2], ['M-3.4 8L0 -1L3.4 8Z', INK], ['M-2.4 -10.5L0 -6.5L2.4 -10.5', null, 1.6]),
  thistle: icon(`${TUFT}${dot(0, 1, 4.6)}M-1.2 5H1.2V10H-1.2Z`, [TUFT, '#d9618f', 1.1], ['M-1.2 5H1.2V10H-1.2Z', '#3a8152', 0.8], [dot(0, 1, 4.6), '#3a8152', 1.2]),
  honey: icon(`${POT}${dot(0, -5.2, 6, 2.2)}`, [POT, '#b0714a', 1.2], ['M-6 -5.2Q-6 -7.4 0 -7.4Q6 -7.4 6 -5.2V-1Q4.6 1 3.2 -1V-3Q1.4 -1.4 0.4 -3V2Q-1.4 4.2 -2.6 2V-3Q-4.4 -1.6 -6 -3Z', '#f2b63d', 0.9]),
  caps: icon(`${TOWER}M-2 2H2V9H-2Z`, ['M-2 2H2V9H-2Z', '#e6d9ba', 1], [TOWER, '#8a65a0', 1.2]),
  spin: icon(dot(0, 0, 9), [dot(0, 0, 9), '#59b3a4', 1.2], ['M0.5 0Q3 -2.6 4.6 0.6Q5 5 0 5.4Q-6 5 -5.8 -0.6Q-5 -6.4 1.2 -6.4', null, 1.8]),
  bell: icon(BELL, [BELL, '#6d63c6', 1.2], [dot(0, 7.6, 1.9), '#ffdf86', 0.8]),
  shrine: icon(`${dot(0, 0, 8)}${RING}`, [dot(0, 0, 7), '#3fc7b4'], [WHIRL, '#e4fff7'], [RING, '#e6d9ba', 1.2]),
  sprig: icon('M0 10V1Q-9 1 -9 -8Q-1 -8 0 -1Q1 -8 9 -8Q9 1 0 1V10', ['M0 10V0', null, 2.6], ['M0 1Q-9 1 -9 -8Q-1 -8 0 1Z', '#8fd18a', 1.4], ['M0 1Q9 1 9 -8Q1 -8 0 1Z', '#5fae7c', 1.4]),
  amber: ore('#ffb13d', '#ffe9a8'),
  dawnsilver: ore('#d9e3ee', '#ffffff'),
  rose_quartz: ore('#f28db3', '#ffe3ea'),
  nightglass: ore('#3a4170', '#b4c2e2'),
  cache: icon('M0 -10L3 -3L10 0L3 3L0 10L-3 3L-10 0L-3 -3Z', ['M0 -10L3 -3L10 0L3 3L0 10L-3 3L-10 0L-3 -3Z', '#a5a4f2', 1.4]),
  spent: icon(`${dot(0, 0, 8)}${LEFT}`, [dot(0, 0, 7), '#6f6a7a', 1], [LEFT, '#a59aa0', 1.2], ['M-3.6 0.2L-1 3L4 -3.2', null, 2.6]),
  waystone: { ...icon(`${HORNS_OF}${GEM_BIG}`, [HORNS_OF, '#fff3c0', 1.2], [GEM_BIG, '#3fa9ff', 1.2], [FACET_BIG, '#e4f6ff']), glow: '#7fd4ff' },
  // Not bought yet.
  waystone_off: icon(`${HORNS_OF}${GEM}`, [HORNS_OF, '#8d8794', 1.2], [GEM, '#5b5668', 1.1]),
  // Where your Homeward Button takes you. Bases are red houses.
  home: icon('M-10 0L0 -9.5L10 0H7V8.5H-7V0Z', ['M-7 -1H7V8.5H-7Z', '#fbf3dc', 1], ['M-10 0L0 -9.5L10 0Z', '#3fa99f', 1.2], ['M0 7.4Q-4.6 4.4 -4.2 2.3Q-3.4 0.6 -1.6 1.1Q-0.5 1.4 0 2.6Q0.5 1.4 1.6 1.1Q3.4 0.6 4.2 2.3Q4.6 4.4 0 7.4Z', '#3fa99f']),
  // Only where the whole land shows, see map-whole.ts.
  start: icon(`${POLE}${FLAG}`, [POLE, '#b0714a', 1], [FLAG, '#f0634a', 1.2]),
  /** The Mender's ball of yarn. */
  yarn: icon(dot(0, 0, 9), [dot(0, 0, 9), '#7ccfc8', 1.2], ['M-8 -3Q0 -8 7 -5M-9 1Q0 -4 9 -1M-7.5 5Q1 0 8.5 3', null, 1.2]),
  /** The stump with the old spirit. */
  stump: icon('M-8 8V-5L-5 -9L-1 -6L3 -10L8 -4V8Q0 11 -8 8Z', ['M-8 8V-5L-5 -9L-1 -6L3 -10L8 -4V8Q0 11 -8 8Z', '#8a6a55', 1.2], ['M-8 0Q0 -4 8 0V8Q0 11 -8 8Z', '#c9a987', 1.2]),
  // The mushroom cook: its hat is the lid of its pot, with a knob. Below it a face, an apron and the ladle.
  cook: icon(`${LID}${KNOB}${COOK}${LADLE}`, [LADLE, '#dba468', 1], [COOK, '#f0dcc4', 1.2], ['M-5.6 5.2Q0 7 5.6 5.2Q5.6 10.4 0 10.4Q-5.6 10.4 -5.6 5.2Z', '#86b3b0', 1], [KNOB, '#b0714a', 1], [LID, '#c9785a', 1.2], [dot(-5.4, -3.4, 1.5, 1.1), '#fff3e0'], [dot(0.6, -5, 1.8, 1.2), '#fff3e0'], [dot(5.8, -2.8, 1.3, 1), '#fff3e0'], [dot(-2.3, 2.5, 1.1, 1.4), INK], [dot(2.3, 2.5, 1.1, 1.4), INK]),
  trader: icon(`${ROLL}${PACK}`, [ROLL, '#59b3a4', 1.2], [PACK, '#b0714a', 1.2], ['M-7.5 -2Q0 3.6 7.5 -2V-3.5H-7.5Z', '#dba468', 1], ['M-1.8 0.4H1.8V4H-1.8Z', '#ffdf86', 0.9]),
  gate: icon('M-7 -7H7V7H-7Z', ['M-7 -7H-3.4V7H-7Z', '#b9a68c', 1], ['M-3.4 -8H0V7H-3.4Z', '#dccdb2', 1], ['M0 -6.6H3.6V7H0Z', '#b9a68c', 1], ['M3.6 -7.6H7V7H3.6Z', '#dccdb2', 1], ['M-7.6 -2H7.6V0.6H-7.6Z', '#96765a', 1]),
  moon: icon(dot(0, 0, 9), [dot(0, 0, 9), '#7f8bab', 1.2], ['M2.6 -6.2A6.4 6.4 0 1 0 5.8 2.8A5.4 5.4 0 0 1 2.6 -6.2Z', '#fff3c0', 0.9]),
  market: icon(`${COLUMNS}${LINTEL}`, [COLUMNS, '#c9bda6', 1.1], [LINTEL, '#59b3a4', 1.2]),
  canoe: icon(`${PADDLE}${HULL}`, [PADDLE, '#dba468', 0.9], [HULL, '#c4524a', 1.2], ['M-7.6 2.6Q0 5 7.6 2.6', null, 1.2]),
} satisfies Record<string, Icon>;
export type IconName = keyof typeof ICONS;

/** Draws one where the pen stands. */
export function drawIcon(pen: CanvasRenderingContext2D, name: IconName, faded = false) {
  const { shape, parts, glow }: Icon = ICONS[name];
  pen.lineJoin = pen.lineCap = 'round';
  pen.globalAlpha = faded ? 0.55 : 1;
  if (glow) {
    const light = pen.createRadialGradient(0, 0, 7, 0, 0, 21);
    light.addColorStop(0, glow); light.addColorStop(0.55, `${glow}b0`); light.addColorStop(1, `${glow}00`);
    pen.fillStyle = light; pen.beginPath(); pen.arc(0, 0, 21, 0, 7); pen.fill();
  }
  pen.strokeStyle = RIM; pen.lineWidth = 6.4; pen.stroke(shape);
  pen.strokeStyle = INK; pen.lineWidth = 3.4; pen.stroke(shape);
  for (const { path, fill, line } of parts) {
    if (fill) { pen.fillStyle = fill; pen.fill(path); }
    if (line) { pen.lineWidth = line; pen.stroke(path); }
  }
  pen.globalAlpha = 1; pen.lineCap = 'butt';
}
