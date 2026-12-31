// The pictures on the wand's buttons, in the colors and ink of the official art style.
const INK = '#1d1830';
const svg = (inside: string) => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">${inside}</svg>`;
const shape = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;

const wood = { dark: '#5f3943', shade: '#8a5240', mid: '#b0714a', light: '#dba468' }, stone = { dark: '#7d748f', mid: '#a59aa0', light: '#c9bda6' }, teal = { dark: '#1f5768', mid: '#2f7f83', light: '#59b3a4' };

export const PICTURES = {
  // Each piece is seen from above at a slant, like the world.
  wall: svg([
    shape('M5 33 L43 33 L43 42 L5 42Z', stone.mid), shape('M5 33h13v4.500H5Z', stone.light), shape('M18 33h14v4.500H18Z', stone.dark), shape('M11 37.500h15V42H11Z', stone.light), shape('M26 37.500h17V42H26Z', stone.mid),
    ...[7, 16, 25, 34].map((x, i) => shape(`M${x} 12h9v21h-9Z`, i % 2 ? wood.mid : wood.light)), shape('M4 7h40v6H4Z', wood.dark),
  ].join('')),
  floor: svg([
    shape('M3 25 L24 13 L45 25 L24 37Z', wood.mid), shape('M8.25 22 L13.5 19 L34.5 31 L29.25 34Z', wood.light), shape('M18.75 16 L24 13 L45 25 L39.75 28Z', wood.light), '<path d="M13.5 19 L34.5 31 M21 26.3 L26.3 23.3"/>',
    shape('M3 25 L24 37 L24 41 L3 29Z', wood.shade), shape('M45 25 L24 37 L24 41 L45 29Z', wood.dark),
  ].join('')),
  door: svg([
    shape('M8 9h7v34H8Z', wood.shade), shape('M33 9h7v34h-7Z', wood.shade), shape('M5 5h38v7H5Z', wood.dark), shape('M15 12h6v31h-6Z', teal.mid), shape('M21 12h6v31h-6Z', teal.light), shape('M27 12h6v31h-6Z', teal.mid),
    shape('M15 18h18v3.500H15Z', INK), shape('M15 34h18v3.500H15Z', INK), '<circle cx="29.5" cy="28" r="2" fill="#f2b63d"/>',
  ].join('')),
  stone_wall: svg([
    shape('M4 23 Q5 19 10 19 L20 19 Q24 20 23 27 L22 31 L5 31 Q3 28 4 23Z', stone.light), shape('M24 20 Q26 18 34 18 L41 20 Q45 22 44 30 L24 31Z', stone.mid),
    shape('M4 31 L15 31 Q17 36 15 42 L6 42 Q3 38 4 31Z', stone.dark), shape('M16 31 L32 31 Q34 36 32 42 L16 42Z', stone.light), shape('M33 31 L44 30 Q46 38 43 42 L33 42Z', stone.mid),
    shape('M5 21 Q9 17 14 19.500 Q12 23 8 22.500Z', '#74b257'),
  ].join('')),
  stone_gate: svg([
    shape('M3 14 Q8 10 13 14 L14 28 L13 42 L3 42 L2 28Z', stone.light), shape('M35 14 Q40 10 45 14 L46 28 L45 42 L35 42 L34 28Z', stone.mid),
    ...[14, 21, 28].map((x, i) => shape(`M${x} 19 L${x + 3.5} 16 L${x + 6} 19 V40 H${x}Z`, i % 2 ? wood.light : wood.mid)), shape('M13 24h22v4H13Z', wood.shade), shape('M13 34h22v4H13Z', wood.shade),
  ].join('')),
  take: svg([
    ...[7, 16, 25, 34].map((x, i) => shape(`M${x} 13h9v20h-9Z`, i % 2 ? wood.mid : wood.light)), shape('M4 8h40v6H4Z', wood.dark), shape('M5 33h20v9H5Z', stone.light), shape('M25 33h18v9H25Z', stone.dark),
    ...[[INK, 9.5], ['#e23b34', 6]].map(([color, wide]) => `<path d="M11 12 L37 38 M37 12 L11 38" stroke="${color}" stroke-width="${wide}"/>`),
  ].join('')),
};

/** The ground plan of a wall as it lies on the screen, from points in any size, drawn `across` wide. */
export function formPicture(points: readonly { x: number; y: number }[], stony: boolean, across = 32) {
  const xs = points.map(p => p.x), ys = points.map(p => p.y), left = Math.min(...xs), top = Math.min(...ys), wide = Math.max(...xs) - left, tall = Math.max(...ys) - top, size = across / Math.max(wide, tall, 1e-6);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${(24 + (p.x - left - wide / 2) * size).toFixed(1)} ${(24 + (p.y - top - tall / 2) * size).toFixed(1)}`).join(' ');
  return svg(`<path d="${d}" stroke-width="12"/><path d="${d}" stroke="${stony ? stone.light : wood.light}" stroke-width="8"/><path d="${d}" stroke="${stony ? stone.dark : wood.shade}" stroke-width="1.6" stroke-dasharray="${stony ? '1 7' : '5 4'}"/>`);
}
/** A floor as it lies on the screen, from its four corners in any size. */
export function floorPicture(corners: readonly { x: number; y: number }[]) {
  const size = 34 / Math.max(...[corners.map(p => p.x), corners.map(p => p.y)].map(at => Math.max(...at) - Math.min(...at)), 1e-6), at = corners.map(p => ({ x: 24 + p.x * size, y: 24 + p.y * size }));
  const word = (p: { x: number; y: number }) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`, on = (a: number, b: number, t: number) => ({ x: at[a]!.x + (at[b]!.x - at[a]!.x) * t, y: at[a]!.y + (at[b]!.y - at[a]!.y) * t });
  return svg([0, 1, 2].map(i => shape(`M${[on(0, 1, i / 3), on(0, 1, (i + 1) / 3), on(3, 2, (i + 1) / 3), on(3, 2, i / 3)].map(word).join(' L')}Z`, i % 2 ? wood.mid : wood.light)).join(''));
}
export const TURN = svg(`<path d="M38 24a14 14 0 1 1-5-10.700" stroke-width="8"/><path d="M27 15.500l12 2.500l1-12Z" fill="${INK}" stroke-width="5"/><path d="M38 24a14 14 0 1 1-5-10.700" stroke="#fbf3dc" stroke-width="4"/><path d="M29 14.500l9 2l.8-9Z" fill="#fbf3dc" stroke="#fbf3dc" stroke-width="1.5"/>`);

// The pale edge keeps them visible in front of dark leaves.
export const TWIGS = `<svg id="twigs" viewBox="0 0 170 26" aria-hidden="true" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${Array.from({ length: 10 }, (_, i) =>
  `<g transform="translate(${i * 17 + 1} 0)"><path d="M3 24 L6.5 4 L10 4.6 L7.5 24.5Z M8.5 13 L13.5 7.5" fill="none" stroke="#fff3c0" stroke-width="6"/><path d="M3 24 L6.5 4 L10 4.6 L7.5 24.5Z" fill="${wood.light}"/><path d="M8.5 13 L13.5 7.5" stroke-width="4"/><path d="M8.5 13 L13.5 7.5" stroke="${wood.light}" stroke-width="1.7"/></g>`).join('')}</svg>`;
/** The same for stone walls. */
export const STONES = `<svg id="stones" viewBox="0 0 170 26" aria-hidden="true" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round">${Array.from({ length: 10 }, (_, i) =>
  `<g transform="translate(${i * 17 + 1} 0)"><path d="M1.5 18 Q1 9 7 8 Q13.500 7.500 14 15 Q14.500 21 12 22 L4 22 Q2 21 1.500 18Z" fill="${i % 2 ? stone.mid : stone.light}" stroke="#fff3c0" stroke-width="4" paint-order="stroke"/><path d="M1.5 18 Q1 9 7 8 Q13.500 7.500 14 15 Q14.500 21 12 22 L4 22 Q2 21 1.500 18Z" fill="${i % 2 ? stone.mid : stone.light}"/></g>`).join('')}</svg>`;
