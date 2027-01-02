// What you just got in XP, the few words over a shrine, and the moment you level up. The rules are in rules/features/levels.ts.
import { MOST_LEVEL, type LevelNews, type LevelUpNews } from '../../../rules/features/levels';
import type { Thing } from '../../../rules/things';
import { fightOf } from '../../fight';
import { nextCost, threadsGive, threadsUsed } from '../../threads';
import { spelled } from '../spelled';
import { THREAD, threadLevel } from '../../../rules/golden-thread';
import { hasUsed, hearLevels, shrineFor, standingOf } from '../../levels';
import { canSew } from '../../sewing';
import { LevelUp } from '../level-up';
import { moments } from '../moments';
import { MORE_TIPS } from '../tip';
import { levelAt } from '../../../rules/professions';
import { learned } from '../../skills';
import { effectLines } from '../effect';
import { yourFace } from './you';
import './levels.css';
import { DEV, side, type StartScreen } from './screen';

/** From how far away a shrine can be used, in tiles, how close an enemy keeps you from it, and how high over it the words are. */
const REACH = 2.6, ANGRY = 5, OVER = 2.55;
/** Room between them and the edge of the screen, in points. */
const EDGE = 8;
/** How long the sign over the shrine stays away after a new level, and how long what you just got shows, in milliseconds. */
const STAYS = 3200, GOT = 1500;
/** Whether your XP is always there as a number below your face, such as 340 / 900. false brings back only what you just got. */
const NUMBER = true;
const RING = `<svg viewBox="-24 -24 48 48" aria-hidden="true"><circle r="15" fill="#3fc7b4"/><path d="M10 0Q9 -10 -1 -10Q5 -6 2 -1ZM-10 0Q-9 10 1 10Q-5 6 -2 1Z" fill="#e4fff7"/>${Array.from({ length: 10 }, (_, i) => `<rect x="-5" y="-22" width="10" height="7.5" rx="2.2" transform="rotate(${i * 36})" fill="#e6d9ba" stroke="#1d1830" stroke-width="2.2"/>`).join('')}</svg>`;

export const levels: StartScreen = app => {
  const { game } = app, face = yourFace(game);
  // Without gear there are no levels, only your face.
  if (!game.gear) return { frame: () => face(false) };
  const hud = document.getElementById('hud')!, words = document.createElement('div'), card = document.createElement('div');
  words.id = 'level'; words.innerHTML = '<b></b><span></span>';
  const [got, rest] = words.children as unknown as [HTMLElement, HTMLElement];
  card.id = 'shrine'; card.hidden = true;
  card.innerHTML = '<h2>Shrine</h2><p></p><button type="button"><kbd aria-hidden="true">E</kbd>Level up</button>';
  const text = card.querySelector('p')!, button = card.querySelector('button')!;
  hud.append(words, card);
  const newer = new LevelUp(app);

  /** On the longer first trail none of it shows yet. */
  let hides = game.intro;
  let sum = 0, gotAt = -Infinity, newAt = -Infinity, near: Thing | null = null;
  /** The shrine that just gave a level. Nobody has to hear that it is used up before they have walked away from it. */
  let justUsed: number | null = null;
  const say = (element: HTMLElement, words: string) => { if (element.textContent !== words) element.textContent = words; };

  /** Pockets are of no use before someone has a needle, so they wait. */
  const later = () => (canSew(game) ? '' : ' It waits until you have a needle.');
  MORE_TIPS.set('level', () => {
    const { level, have, needs, ready, top } = standingOf(game), kind = top ? 'Highest level' : ready > 1 ? `${ready} levels ready` : `${have} of ${needs} XP`;
    return `<div class="tip-text"><h2>Level ${level}</h2><p class="kind"><span>${kind}</span></p>${top ? `${effectLines([{ does: { k: 'use', use: 'shrines' } }])}${THREAD.on && (threadsUsed() || [...game.recipes].some(threadLevel)) ? `<p class="fx"><i class="dot"></i><span>Golden Thread level ${threadsUsed()}: ${threadsGive()} health, damage and healing. Level ${threadsUsed() + 1} takes ${spelled(nextCost())} golden silk</span></p>` : ''}` : effectLines([{ does: { k: 'use', use: 'levels' } }, { does: { k: 'use', use: 'pocket', many: 1 } }])}${game.gear ? `<p class="kind"><span>Cooking level ${levelAt('cooking', learned.cooking)}</span></p>` : ''}</div>`;
  });
  const levelUp = () => { if (near) app.ask('levels', { shrine: near.id }); };
  button.addEventListener('click', () => { button.blur(); levelUp(); });

  const hint = () => { const shrine = shrineFor(game); return !shrine ? '' : shrine === 'unseen' ? 'Find a shrine' : 'Go to the shrine on your map'; };
  /** The closest shrine that you stand beside, unless you are in a fight. */
  function beside(): Thing | null {
    if (hides) return null;
    const { x, z } = game.position, fight = fightOf(game);
    let best: Thing | null = null, far = REACH;
    for (const thing of game.land.ofKind('shrine')) { const d = Math.hypot(thing.x - x, thing.z - z); if (d < far && game.land.reaches(game.position, thing)) { best = thing; far = d; } }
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
    welcome() { newer.stop(); newAt = gotAt = -Infinity; },
    news(news) {
      if ('up' in (news as object)) {
        const { up, level, shrine } = news as LevelUpNews;
        if (up !== game.me?.id) return;
        const at = game.land.things.get(shrine);
        // Without a needle there is no patchwork to show yet.
        if (canSew(game) && at) { newer.begin(level, at); justUsed = shrine; newAt = performance.now(); return; }
        moments.tell({ title: `Level ${level}!`, rows: [{ picture: RING, name: '+1 pocket', text: canSew(game) ? undefined : 'Saved until you have a needle' }] });
        newAt = performance.now();
        return;
      }
      const { gain } = news as LevelNews;
      hides = (news as LevelNews).later === true;
      hearLevels(game, news as LevelNews);
      if (!gain || hides) return;
      const now = performance.now();
      sum = now - gotAt < GOT ? sum + gain : gain; gotAt = now;
    },
    frame(now) {
      face(!hides);
      newer.frame(now, ['bag', 'bench'].some(id => document.getElementById(id)?.hidden === false));
      if (hides) { say(got, ''); say(rest, ''); near = null; app.pin(card, null); return; }
      // Below your face: what you just got, and how much you have, or where to go once it is full.
      const gains = now - gotAt < GOT, stands = standingOf(game), counts = NUMBER && !stands.ready && stands.level < MOST_LEVEL; // by the level alone, because shrines come a moment later
      say(got, gains ? `+${sum}${counts ? '' : ' XP'}` : '');
      say(rest, counts ? `${stands.have} / ${stands.needs}` : !gains && stands.ready ? hint() : '');
      near = beside();
      if (near?.id !== justUsed) justUsed = null;
      // The light goes over to you first.
      if (!near || newer.on || near.id === justUsed || now - newAt < STAYS) { app.pin(card, null); return; }
      const { level, have, needs, top } = stands, can = canUse(near);
      say(text, can ? `Level ${level + 1} gives you 1 more pocket.${later()}` : hasUsed(game, near) ? 'You have used this one. It works again once you have used all the others.' : top ? 'You have the highest level already.' : `Level ${level + 1} needs ${needs - have} more XP.`);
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
