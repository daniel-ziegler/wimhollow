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
  writeFileSync(`${root}src/client/ui/items/${e}_patch.webp`, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64')); console.log(e);
}
await browser.close();
