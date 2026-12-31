// "node scripts/items/elements.mjs" draws the pictures of the element patches: the sign of the element itself, in clean flat shapes. No two have the same outline.
// It also draws the three pendants with spirit energy, the patches that cast a spell, those for cooldowns, and those that make room for more patches. With names, such as fire_patch, it draws only those. A new element needs a line in SIGNS. It needs Playwright with Chromium, which cloud sessions have.
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const INK = '#4b2f3f', THREAD = '#fff3d6';
/** Two threads that go over and under each other, with a knot and loose ends at both sides. */
const braid = colors => {
  const at = (x, s) => 62 + s * 17 * Math.sin((x - 40) / 176 * 3 * Math.PI), way = (from, to, s) => Array.from({ length: 13 }, (_, i) => { const x = from + (to - from) * i / 12; return `${i ? 'L' : 'M'}${x.toFixed(1)} ${at(x, s).toFixed(1)}`; }).join('');
  const piece = (from, to, k) => `<path d="${way(from, to, k ? -1 : 1)}" fill="none" stroke-width="27" stroke-linecap="butt"/><path d="${way(from - 1, to + 1, k ? -1 : 1)}" fill="none" stroke="${colors[k]}" stroke-width="15" stroke-linecap="butt"/>`, part = 176 / 6;
  // At every crossing the other thread is on top.
  const pieces = Array.from({ length: 6 }, (_, i) => { const top = Math.floor((i + 1) / 2) % 2; return [1 - top, top].map(k => piece(40 + i * part, 40 + (i + 1) * part, k)).join(''); }).join('');
  const ends = [-1, 1].map(s => { const x = 128 + s * 92; return colors.map((c, k) => `<path d="M${x} 62l${s * 26} ${k ? 16 : -16}" stroke-width="20"/><path d="M${x} 62l${s * 26} ${k ? 16 : -16}" stroke="${c}" stroke-width="9"/>`).join('') + `<circle cx="${x}" cy="62" r="13" fill="#ffe9b0"/>`; }).join('');
  // The dot at the top leaves room for the outline, which the felt would cut off otherwise.
  return `<path d="M128 14v1" stroke="none"/>${pieces}${ends}`;
};
/** Round buttons of felt with a face, and a sign on top. felt, rim: the button. sign: what grows out of it, in a field of 256 by 256 with the button's middle at 128, 160.
 * Those that change what elements do: more stacks, friends, and another way to burn. */
const PLAIN = {
  friendship_braid: { felt: '#f4b6bc', rim: '#cf7f8c', sign: braid(['#f0743a', '#6cc7bd']) },
  acorn_cup: { felt: '#c98a5a', rim: '#96603f', sign: `<path d="M74 40c4 40 26 56 54 56s50-16 54-56Z" fill="#a0683c"/><path d="M90 58h76M100 76h56" stroke="${THREAD}" stroke-width="4" stroke-dasharray="9 7"/><path d="M70 40h116" stroke-width="16" stroke="${INK}"/><path d="M72 40h112" stroke="#c99a63" stroke-width="7"/>` },
  honey_drop: { felt: '#f0a530', rim: '#c9781c', sign: `<path d="M128 8c16 28 34 42 34 62a34 34 0 0 1-68 0c0-20 18-34 34-62Z" fill="#ffc23d"/><path d="M112 72c0 10 5 16 13 18" fill="none" stroke="#fff3c0" stroke-width="6"/>` },
  night_owl: { felt: '#4d4680', rim: '#2f2a52', sign: `<path d="M80 10c8 12 20 16 48 16s40-4 48-16c8 22 8 50-4 72H84C72 60 72 32 80 10Z" fill="#8470b8"/><circle cx="108" cy="52" r="17" fill="#ffd257"/><circle cx="148" cy="52" r="17" fill="#ffd257"/><circle cx="108" cy="52" r="5" fill="#2a1c2e"/><circle cx="148" cy="52" r="5" fill="#2a1c2e"/><path d="M122 66h12l-6 11Z" fill="#f29a3a"/>` },
  tinderbox: { felt: '#9a8272', rim: '#6d594d', sign: `<path d="M84 92L160 34M172 92L96 34" stroke-width="28"/><path d="M84 92L160 34M172 92L96 34" stroke="#c98a5a" stroke-width="14"/><path d="M128 8c8 16 22 24 20 42c-1 12-10 19-20 19s-19-7-20-19c-1-16 14-24 20-42Z" fill="#ff9a3c"/>` },
  // Those that count the patches of one element: a wind chime, the ears of a cat, a lantern with a star in it.
  wind_chime: { felt: '#a9ded0', rim: '#5fa99c', sign: `${[[62, 78], [95, 98], [128, 84], [161, 98], [194, 78]].map(([x, y]) => `<path d="M${x} 30V${y}" stroke-width="22"/><path d="M${x} 30V${y}" stroke="#ffd257" stroke-width="10"/>`).join('')}<path d="M44 24H212" stroke-width="28"/><path d="M44 24H212" stroke="#c98a5a" stroke-width="15"/>` },
  black_cat: { felt: '#4a4266', rim: '#2f2947', sign: [-1, 1].map(s => `<path d="M${128 + s * 14} 98L${128 + s * 62} 14Q${128 + s * 84} 60 ${128 + s * 80} 118Z" fill="#4a4266"/><path d="M${128 + s * 40} 92L${128 + s * 61} 46Q${128 + s * 70} 74 ${128 + s * 68} 100Z" fill="#f4a6b4" stroke="none"/>`).join('') },
  star_lantern: { felt: '#f6c343', rim: '#c98a24', sign: `<path d="M110 22a18 13 0 0 1 36 0" fill="none" stroke-width="7"/><path d="M78 30h100v80H78Z" fill="#fff0b8"/><path d="M128 36l9 20 21 3-15 15 4 21-19-10-19 10 4-21-15-15 21-3Z" fill="#ffc23f" stroke-width="5"/><path d="M70 28h116" stroke-width="26"/><path d="M70 28h116" stroke="#8d7bd0" stroke-width="13"/>` },
  // Those with an area: a line, the outline of a diamond, a circle.
  frog: { felt: '#86cc6e', rim: '#4f9a4c', sign: [-1, 1].map(s => `<circle cx="${128 + s * 42}" cy="72" r="30" fill="#86cc6e"/><circle cx="${128 + s * 42}" cy="70" r="17" fill="#fff"/><circle cx="${128 + s * 42}" cy="72" r="9" fill="#2a1c2e"/>`).join('') },
  pinwheel: { felt: '#6cc7bd', rim: '#3f9a94', sign: ['#f0605a', '#ffc93f', '#58a8d8', '#a684e0'].map((c, i) => `<path transform="rotate(${i * 90} 128 56)" d="M128 56V6C160 6 166 34 128 56Z" fill="${c}"/>`).join('') + '<circle cx="128" cy="56" r="8" fill="#fff6e0"/>' },
  fairy_ring: { felt: '#c9b2ea', rim: '#9a7fc4', sign: [[70, 70, 0.8], [186, 70, 0.8], [128, 52, 1.1]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-10 0V34H10V0Z" fill="#fff1dc"/><path d="M-34 4C-32 -42 32 -42 34 4Z" fill="#e8504a"/><circle cx="-12" cy="-12" r="6" fill="#fff" stroke="none"/><circle cx="12" cy="-16" r="5" fill="#fff" stroke="none"/></g>`).join('') },
  glass_bead: { felt: '#a4dcf0', rim: '#5a9cc4', sign: `<path d="M26 58h50M180 58h50" stroke-width="15"/><path d="M26 58h50M180 58h50" stroke="#ffd23f" stroke-width="6"/><circle cx="128" cy="56" r="50" fill="#c8f0fb"/><circle cx="128" cy="56" r="27" fill="#fff3b0" stroke="none"/><path d="M94 48c5-14 14-21 26-24" fill="none" stroke="#fff" stroke-width="8"/>` },
  // Those with which a tank earns their armor (rules/features/tough.ts).
  turtle: { felt: '#86c26a', rim: '#4f8a4a', sign: `<path d="M56 96c0-52 32-84 72-84s72 32 72 84Z" fill="#b9814f"/><path d="M128 28l26 16v26l-26 16-26-16V44Z" fill="#f6c552"/><path d="M102 44L74 40M154 44l28-4M102 70L62 84M154 70l40 14" stroke-width="5"/><path d="M50 96h156" stroke-width="18"/><path d="M50 96h156" stroke="#f6c552" stroke-width="8"/>` },
  // Three daisies on one stem, tied to each other.
  daisy_chain: { felt: '#86c26a', rim: '#4f8a4a', sign: `<path d="M44 74q84 44 168 0" fill="none" stroke-width="17"/><path d="M44 74q84 44 168 0" fill="none" stroke="#6fae55" stroke-width="7"/>${[[48, 62, 0.72], [208, 62, 0.72], [128, 52, 1]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})">${Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45})" d="M0 -8C-20 -26 -12 -48 0 -48C12 -48 20 -26 0 -8Z" fill="#fffaf0"/>`).join('')}<circle r="16" fill="#ffc93d"/></g>`).join('')}` },
  burdock: { felt: '#7fb562', rim: '#4f8a4a', sign: `${Array.from({ length: 11 }, (_, i) => `<path transform="rotate(${(i - 5) * 22} 128 60)" d="M112 26C120 22 118 6 128 2C138 6 136 22 144 26Z" fill="#cf6fae"/>`).join('')}<circle cx="128" cy="60" r="40" fill="#b9dc7e"/><path d="M104 46q12 0 14 12M130 34q10 4 8 16M136 62q12-2 16 8M108 70q10-2 14 8" stroke="#5f8f45" stroke-width="5" fill="none"/>` },
  red_kerchief: { felt: '#f0705c', rim: '#a62c3f', sign: `<path d="M186 40l52-22-6 32 14 24-58-14Z" fill="#c9343c"/><path d="M52 34h142l-71 66Z" fill="#e2473f"/><path d="M48 24c26 12 124 12 150 0l4 20c-30 16-128 16-158 0Z" fill="#ff8a6b"/><circle cx="96" cy="60" r="7" fill="#fff3d6" stroke="none"/><circle cx="123" cy="70" r="7" fill="#fff3d6" stroke="none"/><circle cx="150" cy="60" r="7" fill="#fff3d6" stroke="none"/>` },
  // Those that change what spirit energy does.
  rain_barrel: { felt: '#b9814f', rim: '#7d5233', sign: `<path d="M76 34h104l10 74H66Z" fill="#b9814f"/><path d="M104 36l-4 70M152 36l4 70" stroke-width="4"/><path d="M71 78h114" stroke-width="18"/><path d="M71 78h114" stroke="#aeb8c4" stroke-width="8"/><ellipse cx="128" cy="34" rx="54" ry="15" fill="#4aa8ff"/><path d="M104 32c10-6 22-7 32-5" fill="none" stroke="#d6efff" stroke-width="5"/>` },
  swallow: { felt: '#4f7fc4', rim: '#33568f', sign: `<path d="M112 60C84 40 52 34 14 40c14 34 48 58 104 60ZM144 60c28-20 60-26 98-20c-14 34-48 58-104 60Z" fill="#33568f"/><path d="M86 110c-4-44 10-88 42-88s46 44 42 88Z" fill="#4f7fc4"/><path d="M102 110c0-24 10-38 26-38s26 14 26 38Z" fill="#f28a5a"/><circle cx="112" cy="50" r="6" fill="#2a1c2e" stroke="none"/><circle cx="144" cy="50" r="6" fill="#2a1c2e" stroke="none"/><path d="M118 58h20l-10 16Z" fill="#ffc93f"/>` },
  full_moon: { felt: '#565a9c', rim: '#383a70', sign: `<circle cx="128" cy="56" r="50" fill="#fff3c4"/><g fill="#ecd793" stroke="none"><circle cx="108" cy="42" r="11"/><circle cx="148" cy="62" r="14"/><circle cx="116" cy="78" r="7"/></g><path d="M40 28l5 12 12 5-12 5-5 12-5-12-12-5 12-5ZM214 26l4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" fill="#ffe27a" stroke-width="4"/>` },
  blood_thistle: { felt: '#7fae5c', rim: '#527a3d', sign: `<path d="M78 98C62 84 58 66 62 50c18 6 28 20 32 38M178 98c16-14 20-32 16-48c-18 6-28 20-32 38" fill="#7fae5c"/><path d="M84 56L70 14l28 20L108 4l20 26L148 4l10 30l28-20l-14 42Z" fill="#d6365c"/><path d="M82 54h92c4 32-14 52-46 52S78 86 82 54Z" fill="#8f2746"/><path d="M100 68l12 14M128 66v18M156 68l-12 14" stroke="${THREAD}" stroke-width="4"/>` },
  kettle_drum: { felt: '#d98a4a', rim: '#a55c2a', sign: `<path d="M64 48c0 40 24 62 64 62s64-22 64-62Z" fill="#d98a4a"/><ellipse cx="128" cy="46" rx="68" ry="20" fill="#fff3d6"/><path d="M84 66l-6 20M128 70v24M172 66l6 20" stroke-width="5"/><path d="M96 38L52 8M160 38l44-30" stroke-width="12"/><circle cx="100" cy="40" r="10" fill="#e8504a"/><circle cx="156" cy="40" r="10" fill="#e8504a"/>` },
  garden_gnome: { felt: '#f6cfab', rim: '#d99a72', sign: `<path d="M60 108C76 60 104 34 140 6C146 44 172 70 196 108Z" fill="#e8504a"/><path d="M58 106C96 90 160 90 198 106" fill="none" stroke-width="26"/><path d="M58 106C96 90 160 90 198 106" fill="none" stroke="#fff6e0" stroke-width="14"/>` },
  bird_bath: { felt: '#b8c0cc', rim: '#858d9b', sign: `<path d="M50 56h156c-6 32-34 50-78 50s-72-18-78-50Z" fill="#d5dbe4"/><path d="M62 56h132c-20 12-112 12-132 0Z" fill="#74c4ee"/><path d="M112 50c-2-26 16-40 36-36c10 2 14 10 14 16l14 6l-14 4c-2 12-12 18-26 18c-12 0-20-2-24-8Z" fill="#5aa6e0"/><circle cx="150" cy="28" r="4" fill="#2a1c2e" stroke="none"/>` },
};
const svg = ({ felt, rim, sign }) => `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
<filter id="felt" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".08" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".5" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 .25  0 0 0 0 .15  0 0 0 0 .15  0 0 0 -.9 .52"/><feComposite in2="d" operator="in" result="grain"/><feMerge><feMergeNode in="d"/><feMergeNode in="grain"/></feMerge></filter>
<g filter="url(#felt)"><g stroke="${INK}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">${sign}<circle cx="128" cy="166" r="82" fill="${rim}"/></g><circle cx="128" cy="164" r="68" fill="${felt}"/></g>
<circle cx="128" cy="165" r="73" fill="none" stroke="${THREAD}" stroke-width="4.5" stroke-dasharray="12 8" stroke-linecap="round"/>
${[-1, 1].map(s => `<ellipse cx="${128 + s * 44}" cy="182" rx="12" ry="9" fill="#ff9db0" opacity=".85"/><circle cx="${128 + s * 27}" cy="162" r="11" fill="#2a1c2e"/><circle cx="${128 + s * 27 + 3.5}" cy="158" r="4" fill="#fff"/><circle cx="${128 + s * 27 - 3.5}" cy="166.5" r="2" fill="#fff"/>`).join('')}
<path d="M115 178q13 14 26 0" fill="none" stroke="#2a1c2e" stroke-width="5" stroke-linecap="round"/></svg>`;

/** A whole figure cut out of felt, with the face wherever it has room. face: its middle and its size. */
const figure = (cut, thread, [x, y, size], over = '') => `${svg(PLAIN.frog).split('<g filter')[0]}<g filter="url(#felt)"><g stroke="${INK}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">${cut}</g></g>
<g fill="none" stroke="${THREAD}" stroke-width="4" stroke-dasharray="10 7" stroke-linecap="round">${thread}</g>${over}<g transform="translate(${x} ${y}) scale(${size})">${[-1, 1].map(s => `<ellipse cx="${s * 40}" cy="16" rx="11" ry="8" fill="#ff9db0" opacity=".9"/><circle cx="${s * 24}" r="10" fill="#2a1c2e"/><circle cx="${s * 24 + 3.5}" cy="-4" r="3.8" fill="#fff"/>`).join('')}<path d="M-11 12q11 11 22 0" fill="none" stroke="#2a1c2e" stroke-width="5" stroke-linecap="round"/></g></svg>`;
/** The signs of the elements: clean shapes in two or three flat steps, without a face or stitches, so that they are the calm and clear ones among the figures. lines: drawn with an outline of their own. */
const sign = (cut, over = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><g stroke="${INK}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round">${cut}</g><g stroke="none">${over}</g></svg>`;
const lines = (d, color) => `<path d="${d}" fill="none" stroke-width="42"/><path d="${d}" fill="none" stroke="${color}" stroke-width="25"/>`;
const GUST = 'M22 104H150C190 104 196 48 156 44C136 42 126 56 128 70M22 152H196C240 152 240 98 206 100M58 200H140C172 200 174 240 146 242';
/** The element patches: a flame, a bolt, two leaves, a gust, a moon and a sun. */
const SIGNS = {
  fire: sign('<path d="M138 12C146 58 214 88 214 162C214 212 178 244 128 244S42 212 42 160C42 124 62 102 72 72C88 82 98 94 102 110C124 84 136 52 138 12Z" fill="#f0643a"/>', '<path d="M136 96C140 128 180 142 180 182C180 214 158 233 128 233S76 214 76 180C76 156 92 144 100 126C108 134 112 142 114 150C126 136 134 118 136 96Z" fill="#ffb13d"/><path d="M130 158C134 176 154 182 154 204C154 222 144 233 128 233S102 222 102 204C102 186 124 180 130 158Z" fill="#fff0a6"/>'),
  lightning: sign('<path d="M116 126L38 158L62 172L22 222L98 178L80 164L132 142ZM150 118L214 142L200 156L240 196L172 170L186 156L142 138Z" fill="#3fa9ff"/><path d="M160 8L62 134H112L84 250L206 104H148L192 8Z" fill="#7fd9ff"/>', '<path d="M163 26L96 118H138L116 178L164 120H126L168 26Z" fill="#f4ffff"/>'),
  life: sign(`<path d="M128 244C124 206 124 176 132 142" fill="none" stroke-width="32"/><path d="M128 244C124 206 124 176 132 142" fill="none" stroke="#5a9e48" stroke-width="15"/><path d="M130 168C60 172 18 128 18 54C94 54 132 98 130 168Z" fill="#a6dc7e"/><path d="M132 142C128 76 164 26 238 18C246 92 204 142 132 142Z" fill="#7cc55e"/>`, '<path d="M126 160C74 160 34 126 25 61C44 104 80 136 126 160ZM138 136C142 88 176 44 231 25C204 62 172 100 138 136Z" fill="#fff" opacity=".34"/>'),
  wind: sign(lines(GUST, '#c9f4e8')),
  shadow: sign('<path d="M170 16C98 4 26 56 26 132S92 248 160 238C196 232 220 212 232 184C194 198 152 184 136 146C118 102 130 50 170 16Z" fill="#a873e6"/><path d="M200 52l9 23 23 9-23 9-9 23-9-23-23-9 23-9Z" fill="#ffe27a" stroke-width="7"/>', '<path d="M140 21C84 28 34 72 34 132S86 236 146 232C98 222 66 182 66 130C66 82 96 40 140 21Z" fill="#cda6f5"/>'),
  radiance: sign(`<path d="${Array.from({ length: 24 }, (_, i) => { const a = i * Math.PI / 12, r = i % 2 ? 84 : 120; return `${i ? 'L' : 'M'}${(128 + Math.sin(a) * r).toFixed(1)} ${(128 - Math.cos(a) * r).toFixed(1)}`; }).join('')}Z" fill="#ffc23f"/>`, '<circle cx="128" cy="128" r="66" fill="#ffe58a"/><circle cx="128" cy="128" r="43" fill="#fffbe0"/>'),
};
/** Those for cooldowns: glass with sand that runs, and a small house whose bird looks out. */
const CLOCKS = {
  hourglass: figure(`<path d="M66 44V212M190 44V212" stroke-width="22"/><path d="M66 44V212M190 44V212" stroke="#f2b63d" stroke-width="10"/><path d="M78 40H178C180 88 150 108 138 128C150 148 180 168 178 216H78C76 168 106 148 118 128C106 108 76 88 78 40Z" fill="#d9f3fa"/><path d="M96 92H160C152 108 140 116 133 128V176C152 180 168 192 172 214H84C88 192 104 180 123 176V128C116 116 104 108 96 92Z" fill="#ffc93f" stroke-width="4"/><rect x="42" y="14" width="172" height="34" rx="15" fill="#c98a5a"/><rect x="42" y="208" width="172" height="34" rx="15" fill="#c98a5a"/>`, '<path d="M56 31H200M56 225H200"/>', [128, 64, 0.72]),
  cuckoo_clock: figure(`<path d="M92 196V222M164 196V214" stroke-width="7"/><path d="M92 218c14 0 14 32 0 32s-14-32 0-32ZM164 210c14 0 14 32 0 32s-14-32 0-32Z" fill="#f2b63d"/><path d="M56 204V92L128 34L200 92V204Z" fill="#c98a5a"/><path d="M128 10L230 92L212 114L128 48L44 114L26 92Z" fill="#e8504a"/><circle cx="128" cy="166" r="33" fill="#fff3d6"/><path d="M128 166V144M128 166L144 174" stroke-width="6"/><path d="M82 128a46 46 0 0 1 92 0Z" fill="#584866"/><path d="M92 128a36 38 0 0 1 72 0Z" fill="#6cc7bd"/><path d="M119 116h18l-9 14Z" fill="#ffc93f" stroke-width="5"/>`, '<path d="M50 92L128 30L206 92M68 136V192H88M188 136V192H168"/>', [0, 0, 0], [-1, 1].map(s => `<circle cx="${128 + s * 17}" cy="110" r="6.5" fill="#2a1c2e"/><circle cx="${128 + s * 17 + 2}" cy="107.5" r="2.5" fill="#fff"/><ellipse cx="${128 + s * 25}" cy="121" rx="6" ry="4" fill="#ff9db0"/>`).join('')),
};

/** Those that make room for more patches: a wooden pin with a spring, and a line that two small cloths hang from. */
const hung = (x, color) => `<path d="M${x - 40} 92C${x - 14} 97 ${x + 14} 97 ${x + 40} 92L${x + 44} 196C${x + 14} 206 ${x - 14} 206 ${x - 44} 196Z" fill="${color}"/>${[-25, 25].map(d => `<rect x="${x + d - 8}" y="66" width="16" height="44" rx="6" fill="#f2b63d" stroke-width="5"/>`).join('')}`;
const small = (x, y) => [-1, 1].map(s => `<ellipse cx="${x + s * 27}" cy="${y + 11}" rx="7" ry="5" fill="#ff9db0" opacity=".9"/><circle cx="${x + s * 16}" cy="${y}" r="7" fill="#2a1c2e"/><circle cx="${x + s * 16 + 2.5}" cy="${y - 2.5}" r="2.7" fill="#fff"/>`).join('') + `<path d="M${x - 7} ${y + 8}q7 7 14 0" fill="none" stroke="#2a1c2e" stroke-width="4" stroke-linecap="round"/>`;
const ROOMS = {
  clothespin: figure(`<path d="M60 22C74 12 106 14 112 30L122 96V226C122 240 76 240 74 226L64 120Z" fill="#c98a5a"/><path d="M196 22C182 12 150 14 144 30L134 96V226C134 240 180 240 182 226L192 120Z" fill="#c98a5a"/><path d="M58 92H198" stroke-width="32"/><path d="M58 92H198" stroke="#f2b63d" stroke-width="17"/><circle cx="128" cy="92" r="25" fill="#f2b63d"/><circle cx="128" cy="92" r="9" fill="#fff3d6" stroke-width="5"/>`, '<path d="M78 34L84 66M178 34L172 66M88 206H108M148 206H168"/>', [128, 156, 0.95]),
  clothesline: figure(`<path d="M32 40V232M224 40V232" stroke-width="28"/><path d="M32 40V232M224 40V232" stroke="#c98a5a" stroke-width="15"/><path d="M32 64C84 90 172 90 224 64" fill="none" stroke-width="16"/><path d="M32 64C84 90 172 90 224 64" fill="none" stroke="#fff3d6" stroke-width="6"/>${hung(80, '#e8504a')}${hung(176, '#4fb8bd')}`, '<path d="M48 124L45 187C68 195 92 195 115 187L112 124M144 124L141 187C164 195 188 195 211 187L208 124"/>', [0, 0, 0], small(80, 146) + small(176, 146)),
};

/** A fat little pot whose lid is pushed up by what bubbles in it. */
const POTS = {
  simmering_pot: figure(`<path d="M84 222l-12 22M172 222l12 22" stroke-width="22"/><path d="M40 142C6 134 6 176 40 170M216 142c34-8 34 34 0 28" fill="none" stroke-width="27"/><path d="M40 142C6 134 6 176 40 170M216 142c34-8 34 34 0 28" fill="none" stroke="#f2b63d" stroke-width="13"/><path d="M50 118C54 84 78 96 88 82C100 66 124 74 132 84C150 70 170 78 174 90C194 88 204 100 206 118Z" fill="#f0607f"/><circle cx="52" cy="66" r="15" fill="#ff93a8"/><circle cx="26" cy="100" r="9" fill="#ff93a8"/><path d="M34 118C28 192 58 232 128 232S228 192 222 118Z" fill="#66789f"/><rect x="24" y="106" width="208" height="28" rx="14" fill="#8294bb"/><g transform="rotate(9 140 60)"><path d="M70 74C74 38 104 28 140 28S206 38 210 74Z" fill="#66789f"/><rect x="60" y="64" width="160" height="19" rx="9" fill="#8294bb"/><circle cx="140" cy="20" r="13" fill="#f2b63d"/></g>`, '<path d="M52 152C56 194 80 216 128 217S200 194 204 152"/>', [128, 166, 1]),
};

/** The pendants with spirit energy, in the style of the other pendants: a cord, a drop of gold, and what shines inside. */
const pendant = (dark, sign) => `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><g stroke="#4a2a30" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
<path d="M65 16C60 92 196 92 191 16" fill="none" stroke-width="22"/><path d="M65 16C60 92 196 92 191 16" fill="none" stroke="#97573f" stroke-width="13"/><circle cx="128" cy="80" r="15" fill="#f2ae37"/><circle cx="128" cy="78" r="5" fill="#6d3b2b"/>
<path d="M128 92C102 126 66 146 66 186a62 62 0 0 0 124 0C190 146 154 126 128 92Z" fill="#f2ae37"/><path d="M128 126c-17 22-42 36-42 61a42 42 0 0 0 84 0c0-25-25-39-42-61Z" fill="${dark}"/></g>
<path d="M80 172c4-13 14-23 26-36" fill="none" stroke="#ffe49a" stroke-width="7" stroke-linecap="round"/>${sign}</svg>`;
const PENDANTS = {
  yellow_pendant: pendant('#6b4312', `<path d="M128 146c5 21 11 29 32 38c-21 9-27 17-32 38c-5-21-11-29-32-38c21-9 27-17 32-38Z" fill="#ffd23f" stroke="#fff3b8" stroke-width="4" stroke-linejoin="round"/><path d="M128 166c3 10 7 14 17 18c-10 4-14 8-17 18c-3-10-7-14-17-18c10-4 14-8 17-18Z" fill="#fff9dc"/>`),
  blue_pendant: pendant('#17346e', `<path d="M128 141c-12 18-31 29-31 48a31 31 0 0 0 62 0c0-19-19-30-31-48Z" fill="#3f9cf5" stroke="#bfe3ff" stroke-width="4" stroke-linejoin="round"/><path d="M99 190c10-8 19 7 29 0s19-7 29 0c0 18-13 28-29 28s-29-10-29-28Z" fill="#2272d6"/><path d="M111 184c1-8 6-13 11-20" fill="none" stroke="#eaf7ff" stroke-width="6" stroke-linecap="round"/>`),
  white_pendant: pendant('#46558c', `<g stroke-linejoin="round" stroke-linecap="round"><path d="M101 220C97 196 104 166 134 148c8-5 14-8 19-9c5 12 5 24 1 35l-9 2l5 7c-4 9-10 16-17 21l-9-1l2 7c-6 4-13 5-20 5Z" fill="#f4f7ff" stroke="#c3cff0" stroke-width="4"/><path d="M96 226C108 200 122 176 145 153" fill="none" stroke="#8fa2d6" stroke-width="5"/></g>`),
};

/** Patches that cast a spell: a small scroll of violet cloth with a face, and what it casts above. */
const scroll = sign => `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><g stroke="${INK}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">
<rect x="52" y="40" width="152" height="178" rx="10" fill="#6a54a8"/><rect x="32" y="20" width="192" height="34" rx="17" fill="#fbe9c4"/><rect x="32" y="206" width="192" height="34" rx="17" fill="#fbe9c4"/>${sign}</g>
<rect x="64" y="64" width="128" height="132" rx="8" fill="none" stroke="${THREAD}" stroke-width="4" stroke-dasharray="11 8" stroke-linecap="round" opacity=".8"/>
${[-1, 1].map(s => `<ellipse cx="${128 + s * 38}" cy="185" rx="9" ry="6.5" fill="#ff9db0" opacity=".9"/><circle cx="${128 + s * 23}" cy="173" r="9" fill="#2a1c2e"/><circle cx="${128 + s * 23 + 3}" cy="170" r="3.4" fill="#fff"/>`).join('')}<path d="M118 183q10 10 20 0" fill="none" stroke="#2a1c2e" stroke-width="4.5" stroke-linecap="round"/></svg>`;
const SPELLS = {
  spirit_bolt: scroll(`<path d="M196 84c-26 2-46 6-62 14a30 30 0 1 0 26 34c10-14 22-30 36-48Z" fill="#a9cdf5"/><circle cx="130" cy="121" r="17" fill="#fdfeff" stroke="none"/>`),
  fireball_patch: scroll(`<path d="M172 70c-12 2-22 0-32 6c-24 3-42 20-42 42a33 33 0 0 0 66 0c0-14 2-28 8-48Z" fill="#f2703a"/><circle cx="131" cy="120" r="17" fill="#ffd45e" stroke="none"/>`),
  bolt_patch: scroll(`<path d="M146 66L98 122h26l-12 36l50-52h-28Z" fill="#ffc93f"/>`),
  healing_patch: scroll(`<path d="M114 70h28v28h28v28h-28v28h-28v-28H86V98h28Z" fill="#7fd05f"/>`),
  whirlwind_patch: scroll(`${[[78, 52], [104, 38], [130, 24]].map(([y, r]) => `<path d="M${128 - r} ${y}a${r} 11 0 1 0 ${2 * r} 0a${r} 11 0 0 0 ${-1.5 * r} -9" fill="none" stroke-width="20"/><path d="M${128 - r} ${y}a${r} 11 0 1 0 ${2 * r} 0a${r} 11 0 0 0 ${-1.5 * r} -9" fill="none" stroke="#bff0e4" stroke-width="9"/>`).join('')}<path d="M120 146q10 6 14 0" fill="none" stroke-width="20"/><path d="M120 146q10 6 14 0" fill="none" stroke="#bff0e4" stroke-width="9"/>`),
  claw_patch: scroll([-1, 0, 1].map(s => `<path d="M${150 + s * 34} 68c4 32-10 62-44 86c12-28 18-56 24-84c6-6 14-8 20-2Z" fill="#c3a2ff"/>`).join('')),
  sunbeam_patch: scroll(`<path d="M106 96L82 154H174L150 96Z" fill="#fff0a6"/><circle cx="128" cy="90" r="25" fill="#ffd23f"/><path d="M128 124V146M108 122L100 146M148 122L156 146" stroke="#ffc23f" stroke-width="7"/>`),
  knife_patch: scroll(`${[-32, 0, 32].map(a => `<g transform="rotate(${a} 128 168)"><path d="M128 66c10 12 12 28 10 52h-20c-2-24 0-40 10-52Z" fill="#dff3f8"/><path d="M114 120h28" /><path d="M128 122v22" stroke-width="13"/><path d="M128 123v20" stroke="#4fb8bd" stroke-width="6"/></g>`).join('')}`),
};

/** Connectors for spirit energy with several squares: a glass bead with a face for each, on a golden thread. */
const beads = (r, ...at) => `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><g stroke-linejoin="round" stroke-linecap="round" fill="none"><path d="M${at.map(p => p.join(' ')).join('L')}" stroke="${INK}" stroke-width="24"/><path d="M${at.map(p => p.join(' ')).join('L')}" stroke="#ffd23f" stroke-width="11"/></g>
${at.map(([x, y]) => `<g transform="translate(${x} ${y}) scale(${r / 40})"><circle r="40" fill="#a4dcf0" stroke="${INK}" stroke-width="6"/><circle cy="4" r="22" fill="#fff3b0" opacity=".75"/><path d="M-27-8c4-11 11-16 20-19" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><circle cx="-11" cy="3" r="5" fill="#2a1c2e"/><circle cx="11" cy="3" r="5" fill="#2a1c2e"/><path d="M-6 12q6 6 12 0" fill="none" stroke="#2a1c2e" stroke-width="3" stroke-linecap="round"/><ellipse cx="-20" cy="12" rx="5" ry="3.5" fill="#ff9db0"/><ellipse cx="20" cy="12" rx="5" ry="3.5" fill="#ff9db0"/></g>`).join('')}</svg>`;
const STRINGS = { bead_string: beads(38, [44, 128], [128, 128], [212, 128]), bead_corner: beads(50, [66, 72], [190, 72], [190, 190]) };

/** On trial: lesser and greater element patches, and a burst without an element. */
const shrunk = (look, x, y, size) => `<g transform="translate(${x} ${y}) scale(${size})">${look.replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`, whole = inside => `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">${inside}</svg>`;
const TRIAL = {
  ...Object.fromEntries(['fire', 'wind'].flatMap(e => [[`lesser_${e}`, whole(shrunk(SIGNS[e], 38, 42, 0.7))], [`greater_${e}`, whole(shrunk(SIGNS[e], 0, 62, 0.56) + shrunk(SIGNS[e], 114, 62, 0.56) + shrunk(SIGNS[e], 38, 18, 0.7))]])),
  seed_pod: figure('<path d="M128 26C186 60 214 108 208 158C202 212 166 236 128 236S54 212 48 158C42 108 70 60 128 26Z" fill="#8fc46a"/><path d="M128 26C152 66 160 120 154 232M128 26C104 66 96 120 102 232" fill="none"/><path d="M128 40C142 80 146 130 142 234H114C110 130 114 80 128 40Z" fill="#d9f0a8" stroke-width="4"/>', '<path d="M74 118C68 160 76 196 92 212M182 118C188 160 180 196 164 212"/>', [128, 160, 0.9]),
};

const root = fileURLToPath(new URL('../../', import.meta.url)), find = createRequire(import.meta.url);
let playwright;
try { playwright = find('playwright'); } catch { playwright = find(`${execSync('npm root -g', { encoding: 'utf8' }).trim()}/playwright`); }
const browser = await playwright.chromium.launch(), page = await browser.newPage();
const all = { ...Object.fromEntries([...Object.entries(SIGNS).map(([e, look]) => [`${e}_patch`, look]), ...Object.entries(PLAIN).map(([item, look]) => [item, svg(look)])]), ...PENDANTS, ...SPELLS, ...STRINGS, ...CLOCKS, ...ROOMS, ...POTS, ...TRIAL };
for (const item of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(all)) {
  const url = await page.evaluate(async src => {
    const image = new Image(); image.src = `data:image/svg+xml,${encodeURIComponent(src)}`; await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }); canvas.getContext('2d').drawImage(image, 0, 0); return canvas.toDataURL('image/webp', 0.9);
  }, all[item]);
  writeFileSync(`${root}src/client/ui/items/${item}.webp`, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')); console.log(item);
}
await browser.close();
