// Wim's memory of the market: once people have looked around there, Wim flies to the way into the round temple and waits. Coming close, or talking to him, shows four pictures of how it was, with his words, a song and a soft wind.
// The words are in rules/wim-lines.ts, the song in memory-sounds.ts. Wim isn't in the pictures, because they are his own memory (Becca).
import { fromMarket, REMEMBERS_AT } from '../../market-place';
import type { WimLineId } from '../../../rules/wim-lines';
import { companionOf } from '../../companion';
import { followsNone } from '../../goals';
import { hearMemory, remembersSoon, speaksOfMemory, waitsToRemember, waitWithMemory } from '../../memory';
import { music } from '../../music';
import { steed } from '../../steed/ride';
import { aboveYou } from '../../view/mountain/ground';
import { holdRain } from '../../view/sky';
import { wimRows, wimText } from '../../wim-lines';
import { isCovered } from './companion';
import { memorySounds } from './memory-sounds';
import night from './memory/goodnight.webp';
import fest from './memory/the-moon-fest.webp';
import street from './memory/the-street.webp';
import town from './memory/the-whole-town.webp';
import type { App } from './screen';
import './memory.css';

const PICTURES: readonly { readonly name: string; readonly src: string; readonly line: WimLineId }[] = [
  { name: 'street', src: street, line: 'memory.street' }, { name: 'fest', src: fest, line: 'memory.fest' }, { name: 'night', src: night, line: 'memory.night' }, { name: 'town', src: town, line: 'memory.town' },
];
/** In milliseconds, and in tiles. Becca wants people to wander around a bit first: so long, or until they are this near the temple by themselves, but Wim is beside them for at least `least`. */
const WANDERS = { longest: 18_000, near: 12, least: 2500 };
/** So close to Wim it begins, once Wim is there, in tiles. Then he says that he remembers, and it opens so long after that, in milliseconds. */
const CLOSE = 1.7, THERE = 0.4, SAYS = 2000;
/** The scene, in milliseconds: the song begins, a new picture comes every four bars of it, each over `blends`, and the second row of words after `second`. Then the wind takes it away. */
const SCENE = { song: 1700, each: 10_286, blends: 1500, first: 900, second: 2600, words: 900, ends: 41_770, gone: 1700 } as const;
/** The last picture goes over into the same view of the ruins: its middle in the market, and how much of the land it shows from top to bottom, in tiles. They were drawn from the same spot (`city` in the picture's own code). So long the ruins stay like that, and so long the view takes back to you, in milliseconds. */
const TOWN = { u: -7.4, tall: 54 } as const, RUINS = { stays: 1000, pace: 750, back: 3000 } as const;
/** Down the screen the ground looks shorter by this. */
const SLANT = Math.sin(Math.PI * 40 / 180);
/** So long after people can move again Wim asks them something, in milliseconds. */
const ASKS = 2000;
/** So long after the memory nothing else begins, which leaves time to read that. */
const LINGERS = 7000;
const ease = (t: number) => { const s = Math.max(0, Math.min(1, t)); return s * s * (3 - 2 * s); };

export function memoryScene(app: App) {
  const { game } = app, wim = companionOf(game), sounds = memorySounds(), all = document.createElement('div'), skip = document.createElement('button');
  all.id = 'memory'; all.hidden = true;
  all.setAttribute('role', 'dialog'); all.setAttribute('aria-modal', 'true'); all.setAttribute('aria-label', 'Wim’s memory');
  skip.type = 'button'; skip.className = 'skip'; skip.textContent = 'Skip';
  const slides = PICTURES.map(({ name }) => {
    const slide = document.createElement('div'), picture = document.createElement('img'), words = document.createElement('div');
    slide.className = `slide ${name}`; picture.alt = ''; picture.decoding = 'async'; words.className = 'words'; words.setAttribute('aria-live', 'polite');
    slide.append(picture, words); all.append(slide);
    return { slide, picture, words };
  });
  all.append(skip); document.getElementById('hud')!.append(all);
  /** Since when it runs, when it goes away, and since when nobody sees the page. */
  let runs = false, view: 'you' | 'ruins' | 'back' = 'you', seenAt = '', asks = Infinity, opens = Infinity, from = 0, ends = 0, left = 0, wandered = 0, ready = false, /** Wim waits for you with it. Otherwise it may wait somewhere for another reason (mender.ts). */ waiting = false;
  const clock = () => (left || performance.now()) - from;

  /** The pictures and the song are only fetched once Wim flies off. */
  const prepares = () => {
    if (ready) return;
    ready = true;
    slides.forEach(({ picture }, i) => { picture.src = PICTURES[i]!.src; void picture.decode?.().catch(() => {}); });
    sounds.prepares();
  };
  /** Wim says that he remembers, and a moment later it opens. */
  const remembers = () => {
    if (runs || opens < Infinity) return;
    // On a mount they would ride on through it.
    steed.getOff();
    prepares(); opens = performance.now() + SAYS; wim.telling = true;
    wim.remarks({ text: wimText('memory.begins'), needs: [] });
  };
  const begins = () => {
    if (runs) return;
    opens = Infinity; wim.telling = false;
    prepares();
    runs = true; view = 'you'; seenAt = ''; from = performance.now(); ends = SCENE.ends; left = 0;
    slides.forEach(({ words }, i) => words.replaceChildren(...wimRows(PICTURES[i]!.line).map(text => { const row = document.createElement('p'); row.textContent = text; return row; })));
    wim.hush(); document.body.classList.add('remembering'); draw(); all.hidden = false;
    window.dispatchEvent(new Event('blur')); // lets go of every key and press
    music.rest(true); holdRain(true);
    sounds.plays('in', 0, clock); sounds.plays('song', SCENE.song, clock); sounds.plays('out', SCENE.ends, clock);
  };
  const skips = () => {
    if (!runs || clock() >= ends) return;
    ends = clock(); sounds.stop('song', 1.2); sounds.stop('in', 0.4); sounds.plays('out', ends, clock);
  };
  /** Looks at the ruins right where the picture shows the town. An upright screen has the picture larger and further up. */
  const seesRuins = () => {
    const size = `${innerWidth}x${innerHeight}`;
    if (size === seenAt) return;
    view = 'ruins'; seenAt = size;
    const { width, height, top } = slides.at(-1)!.picture.getBoundingClientRect();
    if (!width) return;
    const tall = TOWN.tall * innerHeight / height, off = (top + height / 2) / innerHeight - 0.5;
    app.look({ ...fromMarket(0, TOWN.u - off * tall / SLANT), wide: 4, deep: (tall - 0.6) / SLANT, pace: 1, alone: true });
  };
  const over = () => {
    if (view !== 'you') app.look(null);
    view = 'you'; asks = performance.now() + ASKS; speaksOfMemory(game, performance.now() + LINGERS);
    runs = false; all.hidden = true; document.body.classList.remove('remembering');
    sounds.ends(); music.rest(false); holdRain(false); skip.blur();
    waitWithMemory(game, null); hearMemory(game, false); wim.awaits = null; waiting = false;
    app.ask('market', { remembered: true });
  };
  function draw() {
    const t = clock(), shows = ease((t - 300) / 1500) * (1 - ease((t - ends - 100) / 1600)), gone = 1 - shows;
    all.style.opacity = String(shows); all.style.filter = gone > 0.001 ? `blur(${(gone * 14).toFixed(1)}px) brightness(${1 + gone * 0.5})` : ''; all.style.transform = gone > 0.001 && t < ends ? `scale(${1 + gone * 0.06})` : '';
    slides.forEach(({ slide, words }, i) => {
      const since = t - (i === 0 ? 0 : SCENE.song + i * SCENE.each), next = i + 1 < slides.length ? t - SCENE.song - (i + 1) * SCENE.each : 0;
      slide.style.visibility = since >= 0 && next < SCENE.blends ? 'visible' : 'hidden';
      slide.style.opacity = String(i === 0 ? 1 : ease(since / SCENE.blends));
      // His words are gone before the next picture brings its own, so that two rows never lie over each other.
      words.style.opacity = i + 1 < slides.length ? String(1 - ease((next + SCENE.words) / SCENE.words)) : '1';
      [...words.children].forEach((row, n) => { (row as HTMLElement).style.opacity = String(ease((since - (i === 0 ? SCENE.song - SCENE.first : 0) - SCENE.first - n * SCENE.second) / SCENE.words)); });
    });
    skip.style.opacity = t < ends ? '' : '0';
  }
  skip.addEventListener('click', skips);
  // No key reaches the world behind it.
  addEventListener('keydown', e => {
    if (!runs || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return;
    e.stopImmediatePropagation();
    if (e.target === skip && /^(Enter|NumpadEnter|Space)$/.test(e.code)) return;
    e.preventDefault();
    if (e.code === 'Escape' && !e.repeat) skips();
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (!runs) return;
    if (document.hidden) left ||= performance.now(); else if (left) { from += performance.now() - left; left = 0; }
    sounds.rests(document.hidden);
  });
  return {
    get runs() { return runs; },
    /** Call for each picture. speaks: Wim still has something to say about how the market looks now. */
    frame(elapsedMs: number, speaks: boolean) {
      if (runs) {
        draw();
        // Whoever skips it before that comes straight back.
        const t = clock(), clear = ends + SCENE.gone;
        if (view !== 'back' && (view === 'ruins' || (t > SCENE.song + (PICTURES.length - 1) * SCENE.each + SCENE.blends && t < ends))) {
          if (t < clear + RUINS.stays) seesRuins(); else { view = 'back'; app.look({ x: game.position.x, z: game.position.z, wide: 4, deep: 24, pace: RUINS.pace }); }
        }
        if (t > clear + (view === 'you' ? 0 : RUINS.stays + RUINS.back)) over();
        return;
      }
      if (performance.now() > asks && wim.here && !wim.words && !isCovered()) { asks = Infinity; wim.remarks({ text: wimText('memory.asks'), needs: [] }); }
      // Whoever follows no goal only has it near the temple.
      if (!remembersSoon(game) || (followsNone() && opens === Infinity && Math.hypot(game.position.x - REMEMBERS_AT.x, game.position.z - REMEMBERS_AT.z) > WANDERS.near)) { if (waiting) { waiting = false; wim.awaits = null; waitWithMemory(game, null); } wandered = 0; if (opens < Infinity) { opens = Infinity; wim.telling = false; } return; }
      const { x, z } = game.position;
      if (!waitsToRemember(game)) {
        if (speaks || wim.words || !wim.here || isCovered()) return;
        wandered += Math.min(elapsedMs, 100);
        if (wandered < (Math.hypot(x - REMEMBERS_AT.x, z - REMEMBERS_AT.z) < WANDERS.near ? WANDERS.least : WANDERS.longest)) return;
        waitWithMemory(game, remembers); prepares(); waiting = true;
      }
      wim.awaits = { ...REMEMBERS_AT, y: aboveYou(REMEMBERS_AT.x, REMEMBERS_AT.z) + 1.15 };
      if (performance.now() > opens) { if (!isCovered()) begins(); return; }
      if (!isCovered() && Math.hypot(wim.at.x - REMEMBERS_AT.x, wim.at.z - REMEMBERS_AT.z) < THERE && Math.hypot(x - wim.at.x, z - wim.at.z) < CLOSE) remembers();
    },
  };
}
