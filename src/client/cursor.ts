// The mouse's own picture: a small arrow cut like a leaf, and a mitten over what can be pressed. It glows while you attack, so that nobody loses it in a fight.
// The browser draws it like any other cursor, the glow too, so it is never behind the hand. The styles of the page say `cursor: pointer` as always, and vite.config.ts puts these pictures there.

const INK = '#2a1b2c';
/** Each is drawn on 32 by 32, and points at `at`. */
const ARROW = { at: [3, 3], draw: (light: string, shade: string, vein: string) => `<g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path d="M12.6 16.6C14.4 20 16.6 23 20.4 25.6" stroke-width="6.4"/><path d="M12.6 16.6C14.4 20 16.6 23 20.4 25.6" stroke="${shade}" stroke-width="2.6"/><path d="M3 3C2.4 10.6 3.8 17.6 7.4 23.6C8.6 20.4 10.2 18 12.6 16.6C15.6 15.4 19.4 15.2 23.8 16C19.4 9.6 12 5 3 3Z" fill="${shade}"/><path d="M3 3C2.4 10.6 3.8 17.6 7.4 23.6C8.6 20.4 10.2 18 12.6 16.6Z" fill="${light}" stroke="none"/><path d="M5.6 6.4 11.4 14.8" stroke-width="1.3" stroke="${vein}"/></g>` };
const mitten = (hand: string) => (light: string, shade: string) => `<g stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"><path d="${hand}" fill="${light}"/><path d="M9.6 24.4H21.8V28.4A1.6 1.6 0 0 1 20.2 30H11.2A1.6 1.6 0 0 1 9.6 28.4Z" fill="#3aa292"/><path d="M20.4 16.8C20.9 18.6 20.6 20.4 19.6 22" fill="none" stroke="${shade}" stroke-width="2"/></g>`;
const HAND = { at: [11, 3], draw: mitten('M8.6 5.4A2.9 2.9 0 0 1 14.4 5.4V11.6C19.2 11.4 23.6 12.6 23.8 16.4C24 19.6 23.2 22 21.8 24.4H9.6C7.8 21.8 4.8 19.4 4.2 16.6C3.8 14.4 6.4 13.6 8.6 15.8Z') };
const OPEN = { at: [15, 15], draw: mitten('M9 9.4C9.4 5.6 12.4 3.6 15.8 3.6C20 3.6 23.6 6.6 23.8 12.4C24 17.6 23.4 21.2 21.8 24.4H9.6C7.8 21.8 4.8 18.4 3.8 15.6C3.2 13.4 6 12.2 8.8 14.8Z') };
const FIST = { at: [15, 15], draw: mitten('M8.6 13.4C8.8 10.4 11.6 9.2 15.4 9.2C20 9.2 23.6 10.6 23.8 15.4C24 19.2 23.4 21.8 21.8 24.4H9.6C7.4 22.4 5.2 20.4 5 17.6C4.8 15.4 6.6 14 8.6 15Z') };
type Shape = { at: number[]; draw(light: string, shade: string, vein: string): string };

/** Room around it for the glow, in pixels. */
const ROOM = 16;
/** glow: from 0 to 1. The dark ring outside keeps the light visible on snow and sand. */
const svg = ({ draw }: Shape, glow: number, scale: number) => {
  const size = glow ? 32 + 2 * ROOM : 32;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size * scale}" height="${size * scale}" viewBox="0 0 ${size} ${size}">${glow ? `<defs><radialGradient id="g"><stop offset="0" stop-color="#d8fbff" stop-opacity=".75"/><stop offset=".45" stop-color="#7fe9ff" stop-opacity=".9"/><stop offset=".72" stop-color="#2fb4ee" stop-opacity=".5"/><stop offset="1" stop-color="#1c6fd0" stop-opacity="0"/></radialGradient></defs><circle cx="26" cy="27" r="24" fill="url(#g)" opacity="${glow}"/><g transform="translate(${ROOM} ${ROOM})">${draw('#ffffff', '#c9f6ff', '#4fb3d9')}</g>` : draw('#fff8e6', '#f1d49b', '#b98a4e')}</svg>`;
};
const picture = async (shape: Shape, glow: number, scale: number) => {
  const image = new Image(); image.src = `data:image/svg+xml,${encodeURIComponent(svg(shape, glow, scale))}`; await image.decode();
  const canvas = document.createElement('canvas'); canvas.width = image.width; canvas.height = image.height; canvas.getContext('2d')!.drawImage(image, 0, 0);
  return canvas.toDataURL();
};
/** What a style says, with `otherwise` for browsers that can't. Null if this one can't show it. */
const style = async (shape: Shape, glow: number, otherwise: string) => {
  const [one, two] = await Promise.all([picture(shape, glow, 1), picture(shape, glow, 2)]), room = glow ? ROOM : 0, to = `${shape.at.map(n => n + room).join(' ')}, ${otherwise}`;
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
  const [arrow, hand, open, fist, dim, lit] = await Promise.all([style(ARROW, 0, 'default'), style(HAND, 0, 'pointer'), style(OPEN, 0, 'grab'), style(FIST, 0, 'grabbing'), style(ARROW, 0.5, 'default'), style(ARROW, 1, 'default')]);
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
