// Your level and the XP bar under the hearts, the few words over a shrine, and the moment you level up. The rules are in rules/features/levels.ts.
import type { LevelNews, LevelUpNews } from '../../../rules/features/levels';
import type { Thing } from '../../../rules/things';
import { fightOf } from '../../fight';
import { hasUsed, hearLevels, standingOf } from '../../levels';
import { MORE_TIPS } from '../tip';
import './levels.css';
import { DEV, side, type StartScreen } from './screen';

/** From how far away a shrine can be used, in tiles, how close an enemy keeps you from it, and how high over it the words are. */
const REACH = 2.6, ANGRY = 5, OVER = 1.75;
/** Room between them and the edge of the screen, in points. */
const EDGE = 8;
/** How long the words about a new level stay, and what you just got, in milliseconds. */
const STAYS = 3200, GOT = 1500;
const FLOWER = `<svg viewBox="-24 -24 48 48" aria-hidden="true">${[0, 60, 120, 180, 240, 300].map(turn => `<path d="M0 -3C-9 -9 -8 -18 0 -22 8 -18 9 -9 0 -3Z" transform="rotate(${turn})" fill="#e4daf9" stroke="#1d1830" stroke-width="2.2" stroke-linejoin="round"/>`).join('')}<circle r="5.5" fill="#ffdf86" stroke="#1d1830" stroke-width="2.2"/></svg>`;

export const levels: StartScreen = app => {
  const { game } = app;
  if (!game.gear) return {};
  const hud = document.getElementById('hud')!, bar = document.createElement('div'), card = document.createElement('div'), moment = document.createElement('div');
  bar.id = 'level'; bar.tabIndex = 0; bar.dataset.tip = 'level';
  bar.innerHTML = '<b></b><div class="xp"><i></i><em></em></div><u hidden></u>';
  const [number, xp, got] = bar.children as unknown as [HTMLElement, HTMLElement, HTMLElement], [fill, words] = xp.children as unknown as [HTMLElement, HTMLElement];
  card.id = 'shrine'; card.hidden = true;
  card.innerHTML = '<h2>Shrine</h2><p></p><button type="button"><kbd aria-hidden="true">E</kbd>Level up</button>';
  const text = card.querySelector('p')!, button = card.querySelector('button')!;
  moment.id = 'level-up'; moment.hidden = true; moment.setAttribute('role', 'status');
  hud.append(card, moment);

  let drawn = '', sum = 0, gotAt = -Infinity, newAt = -Infinity, near: Thing | null = null;
  const say = (element: HTMLElement, words: string) => { if (element.textContent !== words) element.textContent = words; };

  MORE_TIPS.set('level', () => {
    const { level, have, needs, ready, top } = standingOf(game), kind = top ? 'Highest level' : ready > 1 ? `${ready} levels ready` : `${have} of ${needs} XP`;
    return `<div class="tip-text"><h2>Level ${level}</h2><p class="kind"><span>${kind}</span></p>${top ? '<p>You have used every shrine.</p>' : '<p>When the bar is full, level up at a shrine.</p><p>Each level gives you 1 more pocket.</p>'}</div>`;
  });
  const levelUp = () => { if (near) app.ask('levels', { shrine: near.id }); };
  button.addEventListener('click', () => { button.blur(); levelUp(); });

  function draw() {
    const { level, have, needs, ready, top } = standingOf(game), now = `${level} ${have} ${top}`;
    if (now === drawn) return;
    drawn = now;
    say(number, String(level));
    fill.style.transform = `scaleX(${top ? 1 : Math.min(1, have / needs).toFixed(3)})`;
    say(words, top ? 'Highest level' : ready ? 'Go to a shrine' : `${have} / ${needs} XP`);
    bar.classList.toggle('full', ready > 0);
    bar.setAttribute('aria-label', top ? `Level ${level}, the highest` : `Level ${level}, ${have} of ${needs} XP`);
  }
  /** The closest shrine that you stand beside, unless you are in a fight. */
  function beside(): Thing | null {
    const { x, z } = game.position, fight = fightOf(game);
    let best: Thing | null = null, far = REACH;
    for (const thing of game.land.things.values()) if (thing.kind === 'shrine') { const d = Math.hypot(thing.x - x, thing.z - z); if (d < far) { best = thing; far = d; } }
    return best && !fight.isDown && !fight.nearest(x, z, ANGRY, true) ? best : null;
  }
  const canUse = (shrine: Thing) => !hasUsed(game, shrine) && standingOf(game).ready > 0;

  if (DEV) {
    const more = document.createElement('button');
    more.type = 'button'; more.textContent = '+50 XP';
    more.addEventListener('click', () => { app.ask('levels', { xp: 50 }); more.blur(); });
    side().append(more);
  }
  return {
    welcome() { newAt = gotAt = -Infinity; },
    news(news) {
      if ('up' in (news as object)) {
        const { up, level } = news as LevelUpNews;
        if (up !== game.me?.id) return;
        moment.innerHTML = `${FLOWER}<h2>Level ${level}</h2><p>+1 pocket</p>`;
        newAt = performance.now();
        return;
      }
      const { gain } = news as LevelNews;
      hearLevels(game, news as LevelNews);
      if (!gain) return;
      const now = performance.now();
      sum = now - gotAt < GOT ? sum + gain : gain; gotAt = now;
      say(got, `+${sum} XP`);
    },
    frame(now) {
      // The hearts come a moment later than this.
      if (!bar.isConnected) document.getElementById('hearts')?.append(bar);
      draw();
      got.hidden = now - gotAt > GOT;
      moment.hidden = now - newAt > STAYS;
      near = beside();
      // The words about the new level are enough while they show.
      if (!near || !moment.hidden) { app.pin(card, null); return; }
      const { level, have, needs } = standingOf(game), can = canUse(near);
      say(text, can ? `Level ${level + 1} gives you 1 more pocket.` : hasUsed(game, near) ? 'You have used this one. Each shrine works once.' : `Level ${level + 1} needs ${needs - have} more XP.`);
      button.hidden = !can;
      const over = { x: near.x, y: OVER, z: near.z };
      app.pin(card, over);
      // On a small screen it moves in from the edges.
      const { x } = app.onScreen(over), half = card.offsetWidth / 2;
      card.style.marginLeft = `${(Math.max(0, EDGE + half - x) - Math.max(0, x + half + EDGE - innerWidth)).toFixed(1)}px`;
    },
    offer() {
      const shrine = beside();
      return shrine && canUse(shrine) ? { word: 'Level up', name: 'Shrine', far: Math.hypot(shrine.x - game.position.x, shrine.z - game.position.z), at: { x: shrine.x, y: OVER, z: shrine.z }, thing: shrine.id, use: levelUp, sign: card } : null;
    },
  };
};
