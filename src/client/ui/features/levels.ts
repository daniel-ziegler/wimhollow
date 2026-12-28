// Your level and the XP bar, a thin line below the item bar, the few words over a shrine, and the moment you level up. The rules are in rules/features/levels.ts.
import type { LevelNews, LevelUpNews } from '../../../rules/features/levels';
import type { Thing } from '../../../rules/things';
import { fightOf } from '../../fight';
import { hasUsed, hearLevels, shrineFor, standingOf } from '../../levels';
import { canSew } from '../../sewing';
import { MORE_TIPS } from '../tip';
import { youOnPlate } from './plates';
import './levels.css';
import { DEV, side, type StartScreen } from './screen';

/** From how far away a shrine can be used, in tiles, how close an enemy keeps you from it, and how high over it the words are. */
const REACH = 2.6, ANGRY = 5, OVER = 2.55;
/** Room between them and the edge of the screen, in points. */
const EDGE = 8;
/** How long the words about a new level stay, and what you just got, in milliseconds. */
const STAYS = 3200, GOT = 1500;
const RING = `<svg viewBox="-24 -24 48 48" aria-hidden="true"><circle r="15" fill="#3fc7b4"/><path d="M10 0Q9 -10 -1 -10Q5 -6 2 -1ZM-10 0Q-9 10 1 10Q-5 6 -2 1Z" fill="#e4fff7"/>${Array.from({ length: 10 }, (_, i) => `<rect x="-5" y="-22" width="10" height="7.5" rx="2.2" transform="rotate(${i * 36})" fill="#e6d9ba" stroke="#1d1830" stroke-width="2.2"/>`).join('')}</svg>`;

export const levels: StartScreen = app => {
  const { game } = app;
  if (!game.gear) return {};
  const hud = document.getElementById('hud')!, bar = document.createElement('div'), card = document.createElement('div'), moment = document.createElement('div');
  bar.id = 'level'; bar.tabIndex = 0; bar.dataset.tip = 'level';
  bar.innerHTML = '<div class="xp"><i></i></div><em></em><b></b>';
  const [xp, words, number] = bar.children as unknown as [HTMLElement, HTMLElement, HTMLElement], fill = xp.firstElementChild as HTMLElement;
  card.id = 'shrine'; card.hidden = true;
  card.innerHTML = '<h2>Shrine</h2><p></p><button type="button"><kbd aria-hidden="true">E</kbd>Level up</button>';
  const text = card.querySelector('p')!, button = card.querySelector('button')!;
  moment.id = 'level-up'; moment.hidden = true; moment.setAttribute('role', 'status');
  hud.append(bar, card, moment);

  const you = youOnPlate(game);
  /** On the longer first trail none of it shows yet. */
  let hides = game.intro;
  bar.hidden = hides;
  let drawn = '', sum = 0, gotAt = -Infinity, newAt = -Infinity, near: Thing | null = null;
  const say = (element: HTMLElement, words: string) => { if (element.textContent !== words) element.textContent = words; };

  /** Pockets are of no use before someone has a needle, so they wait. */
  const later = () => (canSew(game) ? '' : ' It waits until you have a needle.');
  MORE_TIPS.set('level', () => {
    const { level, have, needs, ready, top } = standingOf(game), kind = top ? 'Highest level' : ready > 1 ? `${ready} levels ready` : `${have} of ${needs} XP`;
    return `<div class="tip-text"><h2>Level ${level}</h2><p class="kind"><span>${kind}</span></p>${top ? '<p>You have used every shrine.</p>' : `<p>When the bar is full, level up at a shrine.</p><p>Each level gives you 1 more pocket.${canSew(game) ? '' : ' They wait until you have a needle.'}</p>`}</div>`;
  });
  const levelUp = () => { if (near) app.ask('levels', { shrine: near.id }); };
  button.addEventListener('click', () => { button.blur(); levelUp(); });

  const hint = () => { const shrine = shrineFor(game); return !shrine ? '' : shrine === 'unseen' ? 'Find a shrine' : 'Go to the shrine on your map'; };
  function draw() {
    const { level, have, needs, ready, top } = standingOf(game), now = `${level} ${have} ${top}`;
    if (now === drawn) return;
    drawn = now;
    say(number, String(level));
    fill.style.transform = `scaleX(${top ? 1 : Math.min(1, have / needs).toFixed(3)})`;
    bar.classList.toggle('full', ready > 0);
    bar.setAttribute('aria-label', top ? `Level ${level}, the highest` : `Level ${level}, ${have} of ${needs} XP`);
  }
  /** The closest shrine that you stand beside, unless you are in a fight. */
  function beside(): Thing | null {
    if (hides) return null;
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
        moment.innerHTML = `${RING}<h2>Level ${level}</h2><p>+1 pocket${canSew(game) ? '' : '<br>Saved until you have a needle'}</p>`;
        newAt = performance.now();
        return;
      }
      const { gain } = news as LevelNews;
      hides = (news as LevelNews).later === true; bar.hidden = hides;
      hearLevels(game, news as LevelNews);
      if (!gain || hides) return;
      const now = performance.now();
      sum = now - gotAt < GOT ? sum + gain : gain; gotAt = now;
    },
    frame(now) {
      you();
      if (hides) { near = null; app.pin(card, null); return; }
      draw();
      // On the line: what you just got, or where to go once it is full.
      say(words, now - gotAt < GOT ? `+${sum} XP` : bar.classList.contains('full') ? hint() : '');
      moment.hidden = now - newAt > STAYS;
      near = beside();
      // The words about the new level are enough while they show.
      if (!near || !moment.hidden) { app.pin(card, null); return; }
      const { level, have, needs } = standingOf(game), can = canUse(near);
      say(text, can ? `Level ${level + 1} gives you 1 more pocket.${later()}` : hasUsed(game, near) ? 'You have used this one. Each shrine works once.' : `Level ${level + 1} needs ${needs - have} more XP.`);
      button.hidden = !can;
      const over = { x: near.x, y: OVER, z: near.z };
      app.pin(card, over);
      // On a small screen it moves in from the edges.
      const { x, y } = app.onScreen(over), half = card.offsetWidth / 2;
      card.style.marginLeft = `${(Math.max(0, EDGE + half - x) - Math.max(0, x + half + EDGE - innerWidth)).toFixed(1)}px`;
      // Close up, the ring reaches so high that it would go off the top.
      card.style.marginTop = `${Math.max(0, EDGE + card.offsetHeight - y).toFixed(1)}px`;
    },
    offer() {
      const shrine = beside();
      return shrine && canUse(shrine) ? { word: 'Level up', name: 'Shrine', far: Math.hypot(shrine.x - game.position.x, shrine.z - game.position.z), at: { x: shrine.x, y: OVER, z: shrine.z }, thing: shrine.id, use: levelUp, sign: card } : null;
    },
  };
};
