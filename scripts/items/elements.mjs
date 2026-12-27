// "node scripts/items/elements.mjs" draws the pictures of the element patches: a round button of felt in the element's color, with a face, and its sign on top.
// Without names it draws all of them. A new element needs a line in LOOKS. It needs Playwright with Chromium, which cloud sessions have.
import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const INK = '#4b2f3f', THREAD = '#fff3d6';
/** felt, rim: the button. sign: what grows out of it, in a field of 256 by 256 with the button's middle at 128, 160. */
const LOOKS = {
  fire: { felt: '#f0743a', rim: '#cf5426', sign: `<path d="M128 12c10 22 36 34 34 62c-1 20-16 32-34 32s-34-13-34-33c0-16 10-22 14-36c5 6 8 9 10 14c8-10 12-24 10-39Z" fill="#ff9a3c"/><path d="M129 58c4 10 15 15 14 28c-1 9-7 14-15 14s-15-6-15-14c0-10 12-15 16-28Z" fill="#ffdf6a"/>` },
  lightning: { felt: '#8d7bd0', rim: '#6d5fb4', sign: `<path d="M146 8L92 66h30l-14 44l58-62h-32Z" fill="#ffc93f"/>` },
  life: { felt: '#6fbb5a', rim: '#4b9a45', sign: `<path d="M128 100C70 100 50 62 52 30c44-2 76 22 76 70Z" fill="#a6dc7e"/><path d="M128 100c58 0 78-38 76-70c-44-2-76 22-76 70Z" fill="#8bcf68"/><path d="M118 86C104 66 88 52 70 44M138 86c14-20 30-34 48-42" fill="none" stroke="${THREAD}" stroke-width="4" stroke-dasharray="9 7" stroke-linecap="round"/>` },
  wind: { felt: '#6cc7bd', rim: '#3f9a94', sign: `<path d="M48 78h104c26 0 30-38 4-40c-14-1-20 12-13 20" fill="none" stroke-width="30"/><path d="M48 78h104c26 0 30-38 4-40c-14-1-20 12-13 20" fill="none" stroke="#f2fffa" stroke-width="16"/><path d="M96 44h22" stroke-width="26"/><path d="M96 44h22" stroke="#f2fffa" stroke-width="12"/>` },
  shadow: { felt: '#5b3788', rim: '#3a2159', sign: `<path d="M152 14a46 46 0 1 0 22 66a38 38 0 1 1-22-66Z" fill="#a65fe0"/>` },
  radiance: { felt: '#f6c343', rim: '#d9992b', sign: `<path d="M128 6l11 22 23-11-4 25 25 3-18 17 14 20H77l14-20-18-17 25-3-4-25 23 11Z" fill="#ffe27a"/><circle cx="128" cy="58" r="20" fill="#fff6cf"/>` },
  // Those that change what elements do: more stacks, friends, and another way to burn.
  acorn_cup: { felt: '#c98a5a', rim: '#96603f', sign: `<path d="M74 40c4 40 26 56 54 56s50-16 54-56Z" fill="#a0683c"/><path d="M90 58h76M100 76h56" stroke="${THREAD}" stroke-width="4" stroke-dasharray="9 7"/><path d="M70 40h116" stroke-width="16" stroke="${INK}"/><path d="M72 40h112" stroke="#c99a63" stroke-width="7"/>` },
  honey_drop: { felt: '#f0a530', rim: '#c9781c', sign: `<path d="M128 8c16 28 34 42 34 62a34 34 0 0 1-68 0c0-20 18-34 34-62Z" fill="#ffc23d"/><path d="M112 72c0 10 5 16 13 18" fill="none" stroke="#fff3c0" stroke-width="6"/>` },
  tinderbox: { felt: '#9a8272', rim: '#6d594d', sign: `<path d="M84 92L160 34M172 92L96 34" stroke-width="28"/><path d="M84 92L160 34M172 92L96 34" stroke="#c98a5a" stroke-width="14"/><path d="M128 8c8 16 22 24 20 42c-1 12-10 19-20 19s-19-7-20-19c-1-16 14-24 20-42Z" fill="#ff9a3c"/>` },
};
const svg = ({ felt, rim, sign }) => `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
<filter id="felt" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".08" numOctaves="3" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".5" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 .25  0 0 0 0 .15  0 0 0 0 .15  0 0 0 -.9 .52"/><feComposite in2="d" operator="in" result="grain"/><feMerge><feMergeNode in="d"/><feMergeNode in="grain"/></feMerge></filter>
<g filter="url(#felt)"><g stroke="${INK}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round">${sign}<circle cx="128" cy="166" r="82" fill="${rim}"/></g><circle cx="128" cy="164" r="68" fill="${felt}"/></g>
<circle cx="128" cy="165" r="73" fill="none" stroke="${THREAD}" stroke-width="4.5" stroke-dasharray="12 8" stroke-linecap="round"/>
${[-1, 1].map(s => `<ellipse cx="${128 + s * 44}" cy="182" rx="12" ry="9" fill="#ff9db0" opacity=".85"/><circle cx="${128 + s * 27}" cy="162" r="11" fill="#2a1c2e"/><circle cx="${128 + s * 27 + 3.5}" cy="158" r="4" fill="#fff"/><circle cx="${128 + s * 27 - 3.5}" cy="166.5" r="2" fill="#fff"/>`).join('')}
<path d="M115 178q13 14 26 0" fill="none" stroke="#2a1c2e" stroke-width="5" stroke-linecap="round"/></svg>`;

const root = fileURLToPath(new URL('../../', import.meta.url)), find = createRequire(import.meta.url);
let playwright;
try { playwright = find('playwright'); } catch { playwright = find(`${execSync('npm root -g', { encoding: 'utf8' }).trim()}/playwright`); }
const browser = await playwright.chromium.launch(), page = await browser.newPage();
for (const e of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(LOOKS)) {
  const url = await page.evaluate(async src => {
    const image = new Image(); image.src = `data:image/svg+xml,${encodeURIComponent(src)}`; await image.decode();
    const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 256 }); canvas.getContext('2d').drawImage(image, 0, 0); return canvas.toDataURL('image/webp', 0.9);
  }, svg(LOOKS[e]));
  writeFileSync(`${root}src/client/ui/items/${/_|tinderbox/.test(e) ? e : `${e}_patch`}.webp`, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')); console.log(e);
}
await browser.close();
