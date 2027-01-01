// The mouse's own picture: a small, clean arrow, which turns green over what can be pressed. It glows while you attack, so that nobody loses it in a fight.
// The browser draws it like any other cursor, the glow too, so it is never behind the hand. The styles of the page say `cursor: pointer` as always, and vite.config.ts puts these pictures there.
import { CURSOR } from './address';

const INK = '#2a1b2c';
/** How it looks as usual, over what can be pressed, and while you attack. */
type State = 'plain' | 'press' | 'lit';
type Colors = Record<State, readonly string[]>;
/** All are drawn upright with the tip at 0,0, about 28 long, and turned to the left afterwards. `whole` is the outline. */
const halves = (whole: string, half: string, light: string, shade: string, more = '') => `<path d="${whole}" fill="${light}"/><path d="${half}" fill="${shade}" stroke="none"/>${more}<path d="${whole}" fill="none"/>`;
const bar = (line: string, color: string, wide: number) => `<path d="${line}" stroke-width="${wide + 4}"/><path d="${line}" stroke="${color}" stroke-width="${wide}"/>`;
const LOOKS = {
  arrow: {
    colors: { plain: ['#fffaf0', '#a9dbea'], press: ['#a9ecdb', '#5cc4b0'], lit: ['#ffffff', '#bdf0fb'] } as Colors,
    draw: ([light, shade]: readonly string[]) => halves('M0 0C4.6 6.6 7.8 14.4 8.8 23Q8.9 24.8 7.3 24.2C4.8 22.6 2.4 21.4 0 20.8C-2.4 21.4 -4.8 22.6 -7.3 24.2Q-8.9 24.8 -8.8 23C-7.8 14.4 -4.6 6.6 0 0Z', 'M0 1.6V19.9C-2.6 20.4 -5 21.6 -7.8 23.4C-6.8 14.6 -4 7.4 0 1.6Z', light!, shade!),
  },
  sword: {
    colors: { plain: ['#fbfdff', '#b9c8d8'], press: ['#d5fff2', '#6fd3bf'], lit: ['#ffffff', '#a5ecff'] } as Colors,
    draw: ([light, shade]: readonly string[]) => `${bar('M0 20V28', '#a5673f', 2.8)}${halves('M0 0L4 6V17.5H-4V6Z', 'M0 1.6V17H-3.9V6Z', light!, shade!)}${bar('M-5.6 18.6H5.6', '#e2b765', 2)}`,
  },
  spirit: {
    colors: { plain: ['#b9effb', '#62c3e8', '#f4feff'], press: ['#ffe9a8', '#ffbf5e', '#fffbe8'], lit: ['#d9fbff', '#7fe0fa', '#ffffff'] } as Colors,
    draw: ([light, shade, heart]: readonly string[]) => halves('M0 0C5.4 5.4 8 10 7.8 15C7.8 18.6 8.8 21 11 23C7.8 23.8 5.4 23 3.8 21C3.4 24.2 2 26.8 -.6 28.8C-1 25.8 -2 23.4 -3.8 21C-5.4 23 -7.8 23.8 -11 23C-8.8 21 -7.8 18.6 -7.8 15C-8 10 -5.4 5.4 0 0Z', 'M0 1.4C-5 6 -7 10.4 -6.8 15C-6.8 18.4 -7.4 20.6 -9 22.3C-6.8 22.4 -5 21.4 -3.8 19.6C-2.2 21.4 -1 23.6 -.2 26C-.4 18 -3 14 0 1.4Z', light!, shade!, `<path d="M1.8 7.4C4.8 11 5 15 2 18C.4 15 .4 11 1.8 7.4Z" fill="${heart}" stroke="none"/>`),
  },
};
/** The other two can be tried with ?cursor=sword and ?cursor=spirit. */
const LOOK = CURSOR in LOOKS ? LOOKS[CURSOR as keyof typeof LOOKS] : LOOKS.arrow;
/** Where the tip is in a picture of 32 by 32. */
const TIP = 3.5;
interface Shape { state: State; /** Held down, it is a little smaller. */ size: number }
const ARROW: Shape = { state: 'plain', size: 1 }, PRESS: Shape = { state: 'press', size: 1 }, HELD: Shape = { state: 'press', size: 0.84 }, LIT: Shape = { state: 'lit', size: 1 };

/** Room around it for the glow, in pixels. */
const ROOM = 16;
/** One layer of the glow, which follows the outline: how far it reaches, how soft it is and its color. */
const layer = (name: string, reach: number, soft: number, color: string) => `<feMorphology in="SourceAlpha" operator="dilate" radius="${reach}"/><feGaussianBlur stdDeviation="${soft}" result="${name}"/><feFlood flood-color="${color}"/><feComposite in2="${name}" operator="in" result="${name}"/>`;
const GLOW = `<filter id="g" x="-60%" y="-60%" width="220%" height="220%">${layer('far', 2.2, 3.2, '#4fd8ff')}${layer('near', 1.4, 0.9, '#dcfbff')}<feMerge><feMergeNode in="far"/><feMergeNode in="far"/><feMergeNode in="near"/></feMerge></filter>`;
/** glow: from 0 to 1. */
const svg = ({ state, size: big }: Shape, glow: number, scale: number) => {
  const room = glow ? ROOM : 0, size = 32 + 2 * room, drawn = `<g transform="translate(${TIP + room} ${TIP + room}) rotate(-45) scale(${big})" stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="none">${LOOK.draw(LOOK.colors[state])}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size * scale}" height="${size * scale}" viewBox="0 0 ${size} ${size}">${glow ? `<defs>${GLOW}</defs><g filter="url(#g)" opacity="${glow}">${drawn}</g>` : ''}${drawn}</svg>`;
};
const picture = async (shape: Shape, glow: number, scale: number) => {
  const image = new Image(); image.src = `data:image/svg+xml,${encodeURIComponent(svg(shape, glow, scale))}`; await image.decode();
  const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height; canvas.getContext('2d')!.drawImage(image, 0, 0);
  return canvas.toDataURL();
};
/** What a style says, with `otherwise` for browsers that can't. Null if this one can't show it. */
const style = async (shape: Shape, glow: number, otherwise: string) => {
  const [one, two] = await Promise.all([picture(shape, glow, 1), picture(shape, glow, 2)]), tip = Math.round(TIP - 0.5) + (glow ? ROOM : 0), to = `${tip} ${tip}, ${otherwise}`;
  return [`image-set(url("${one}") 1x, url("${two}") 2x) ${to}`, `-webkit-image-set(url("${one}") 1x, url("${two}") 2x) ${to}`, `url("${one}") ${to}`].find(value => CSS.supports('cursor', value)) ?? null;
};

/** For so long it glows after the last blow, and then half as bright. In milliseconds. */
const GLOWS = 500, FADES = 1100;
/** Browsers show their own cursor where a large one would stick out of the page. */
const EDGE = 40;
const glows: (string | null)[] = [];
let shown = 0, last = -Infinity, at: { x: number; y: number } | null = null;

/** Call once, as the page starts. */
export async function drawCursors() {
  const { style: root } = document.documentElement, set = (name: string, value: string | null) => { if (value) root.setProperty(name, value); };
  const [arrow, hand, open, fist, dim, lit] = await Promise.all([style(ARROW, 0, 'default'), style(PRESS, 0, 'pointer'), style(PRESS, 0, 'grab'), style(HELD, 0, 'grabbing'), style(LIT, 0.5, 'default'), style(LIT, 1, 'default')]);
  set('--cursor', arrow); set('--cursor-hand', hand); set('--cursor-grab', open); set('--cursor-grabbing', fist);
  glows.push(null, dim!, lit!);
  window.addEventListener('pointermove', e => { at = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null; }, { passive: true });
}
/** Call in every picture. Only the land itself has the glow, not the windows and buttons over it. */
export function glowCursor(attacking: boolean, now: number) {
  if (attacking) last = now;
  const inside = at !== null && at.x > EDGE && at.y > EDGE && at.x < innerWidth - EDGE && at.y < innerHeight - EDGE, glow = !inside || now - last > FADES ? 0 : now - last > GLOWS ? 1 : 2;
  if (glow === shown || !glows.length) return;
  shown = glow;
  const canvas = document.getElementById('view')!;
  if (glow && glows[glow]) canvas.style.setProperty('--cursor', glows[glow]); else canvas.style.removeProperty('--cursor');
}
