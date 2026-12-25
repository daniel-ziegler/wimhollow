// The pictures on the wand's buttons, in the colors and ink of the official art style.
const INK = '#1d1830';
const svg = (inside: string) => `<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">${inside}</svg>`;
const shape = (d: string, fill: string) => `<path d="${d}" fill="${fill}"/>`;

const wood = { dark: '#5f3943', shade: '#8a5240', mid: '#b0714a', light: '#dba468' }, stone = { dark: '#7d748f', mid: '#a59aa0', light: '#c9bda6' }, teal = { dark: '#1f5768', mid: '#2f7f83', light: '#59b3a4' };

export const PICTURES = {
  wand: svg([
    shape('M13 43 L10 40 Q19 31 24 20 L28.5 22.5 Q22 34 13 43Z', wood.mid), shape('M24 21 Q19 13 25 8 Q22.5 14 28 18Z', wood.light), shape('M28 23 Q37 24 39 16 Q35 20 29.5 18Z', wood.light),
    shape('M33 5 L38 11 L32.5 18.5 L27.5 11.500Z', '#6fc8dc'), shape('M33 5 L33.5 11.5 L27.5 11.500Z', '#b9f0ee'), shape('M33.5 11.5 L38 11 L32.5 18.500Z', '#4aa3c0'),
    shape('M18 30 Q11 29 9 23 Q17 22 20 27Z', '#67a457'), `<path d="M41 24v5M38.5 26.500h5M20 4v4M18 6h4" stroke="#fff3c0"/>`,
  ].join('')),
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
  // A wall that comes apart, and an arrow back to you.
  take: svg([
    ...[[8, -9], [18, 5], [28, 14]].map(([x, turn], i) => `<g transform="rotate(${turn} ${x! + 5} 20)">${shape(`M${x} 6h9v18h-9Z`, i % 2 ? wood.mid : wood.light)}</g>`),
    '<path d="M39 28 Q38 40 23 39" stroke-width="7.5"/><path d="M39 28 Q38 40 23 39" stroke="#f0634a" stroke-width="4.2"/>', shape('M25 31 L12 38.5 L25 46Z', '#f0634a'),
  ].join('')),
};

// The pale edge keeps them visible in front of dark leaves.
export const TWIGS = `<svg id="twigs" viewBox="0 0 170 26" aria-hidden="true" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round">${Array.from({ length: 10 }, (_, i) =>
  `<g transform="translate(${i * 17 + 1} 0)"><path d="M3 24 L6.5 4 L10 4.6 L7.5 24.5Z M8.5 13 L13.5 7.5" fill="none" stroke="#fff3c0" stroke-width="6"/><path d="M3 24 L6.5 4 L10 4.6 L7.5 24.5Z" fill="${wood.light}"/><path d="M8.5 13 L13.5 7.5" stroke-width="4"/><path d="M8.5 13 L13.5 7.5" stroke="${wood.light}" stroke-width="1.7"/></g>`).join('')}</svg>`;
