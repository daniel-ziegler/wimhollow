// "npm run places" sees whether a place looks quite different from the prototype that is online, as when the ground of the whole forest turned white and every test passed.
// It takes one picture of each place, here and there, and compares them roughly. Small changes in the look say nothing. It only warns: whoever meant the change goes on. Run "npm run build" first. docs/guide/pictures.md says more.
import { mkdirSync, readFileSync } from 'node:fs';
import { serveBuilt } from './built.mjs';
import { open } from './look.mjs';

const given = process.argv.slice(2), take = name => { const at = given.indexOf(`--${name}`); return at < 0 ? undefined : given.splice(at, 2)[1]; };
/** with: the address to compare with, such as the prototype's. url: another address in place of the build here. */
const other = take('with') ?? process.env.PLACES_WITH, url = take('url'), out = take('out') ?? '/tmp/places';
if (!other || given.length) { console.log('npm run places -- --with <the prototype\'s address> [--url address] [--out folder]'); process.exit(2); }
/** Where people stand in each, in the world that everyone plays in. */
const PLACES = { 'the start': null, 'the forest': '112,43.5', 'the Frozen Lake': '-132,-135.7', 'the High Peaks': '-229.5,-174.7' };
/** A picture is compared in this many parts, and a part counts once its color is this far off (0 to 441). From this share of them on, it warns. */
const WIDE = 32, HIGH = 20, FAR = 45, MUCH = 0.35;
const began = Date.now(), server = url ? null : await serveBuilt();
mkdirSync(out, { recursive: true });

async function picture(base, place, name) {
  const at = PLACES[place], address = new URL('/?alone&dev&time=day', base); if (at) address.searchParams.set('at', at);
  const game = await open(address.href, { out });
  try {
    const player = await game.player(name);
    await player.pastLook();
    // Only the world counts: buttons and words change all the time.
    await player.page.addStyleTag({ content: 'body > :not(#view) { visibility: hidden !important } body > :not(#view) * { visibility: hidden !important }' });
    await player.frames(30);
    return await player.shot();
  } finally { await game.close(); }
}
/** The share of the picture that is quite another color, from 0 to 1. */
async function apart(page, a, b) {
  return page.evaluate(async ([files, wide, high, far]) => {
    const [one, two] = await Promise.all(files.map(async file => {
      const image = new Image(); image.src = `data:image/png;base64,${file}`; await image.decode();
      const canvas = document.createElement('canvas'), g = canvas.getContext('2d'); canvas.width = wide; canvas.height = high;
      g.imageSmoothingQuality = 'high'; g.drawImage(image, 0, 0, wide, high);
      return g.getImageData(0, 0, wide, high).data;
    }));
    let off = 0;
    for (let i = 0; i < one.length; i += 4) if (Math.hypot(one[i] - two[i], one[i + 1] - two[i + 1], one[i + 2] - two[i + 2]) > far) off++;
    return off / (wide * high);
  }, [[a, b].map(path => readFileSync(path).toString('base64')), WIDE, HIGH, FAR]);
}

const jobs = Object.keys(PLACES), warned = [], failed = [], sheet = await open('about:blank', { out }), { page } = await sheet.player('compare');
// Two places at once, each here and there: more only share the same few processors.
await Promise.all([0, 1].map(async () => {
  for (let place; (place = jobs.shift());) try {
    const name = place.replace(/^the /, '').replaceAll(' ', '-').toLowerCase(), pictures = await Promise.all([picture(url ?? server.url, place, `${name}-here`), picture(other, place, `${name}-online`).catch(error => { throw Object.assign(error, { online: true }); })]);
    const share = await apart(page, ...pictures), much = share > MUCH;
    if (much) warned.push(place);
    console.log(`${much ? 'LOOK  ' : 'fine  '}${place}: ${Math.round(share * 100)}% looks quite different${much ? `. Compare ${pictures.join(' and ')}` : ''}`);
  } catch (error) { if (error.online) { console.log(`skipped ${place}: the version online didn't open there (${error.message.split('\n')[0]})`); continue; } failed.push(place); console.log(`FAILED ${place}: ${error.message.split('\n')[0]}`); }
}));
await sheet.close(); server?.close();
if (warned.length) console.log(`WARNING: ${warned.join(', ')} changed a lot. Fine if that was meant. If not, don't release it.`);
if (warned.length && process.env.GITHUB_ACTIONS) console.log(`::warning::${warned.join(', ')} changed a lot. Fine if that was meant.`);
console.log(`${Math.round((Date.now() - began) / 1000)} seconds`);
process.exit(failed.length ? 1 : 0);
