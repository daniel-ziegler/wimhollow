// The songs of the Moonwood Harp on the screen: the sign beside the weapon shows the one you play, and small round ones by your health those that you feel, from whoever plays them.
// Going on to the next song with the right click is in abilities.ts.
import type { HarpNews } from '../../../rules/features/harp';
import { SONG, SONGS } from '../../../rules/songs';
import { feelsNow, forgetSongs, hearSongs, keepPace, playsNow, songArt } from '../../songs';
import { bullet, STATS } from '../effect';
import { LIVE_ART, rightArt } from '../right-art';
import { MORE_TIPS } from '../tip';
import type { StartScreen } from './screen';
import './harp.css';

const WHAT = [STATS.walk, STATS.attack, STATS.taken] as const;
export const harp: StartScreen = app => {
  const { game } = app;
  if (!game.gear) return {};
  const row = document.createElement('div'); row.id = 'songs'; row.hidden = true; row.setAttribute('role', 'list'); row.setAttribute('aria-label', 'Songs you hear');
  let drawn = '', shown = '';
  LIVE_ART.moonwood_lantern = () => { const { song, ready } = playsNow(game); return songArt(song, ready); };
  const redraw = () => {
    if (game.worn.weapon !== 'moonwood_lantern') return;
    for (const old of document.querySelectorAll('#worn .right-click .right-art, #offhand .right-art')) old.outerHTML = rightArt('moonwood_lantern');
  };
  SONGS.forEach(({ name, much, strong }, song) => MORE_TIPS.set(`song-${song}`, () => {
    const now = feelsNow(game, game.you, performance.now()).find(f => f.song === song);
    return `<div class="tip-text"><h2>${name}</h2>${bullet(`<span class="num">${song === 2 ? '−' : '+'}${Math.round((now?.strong ? strong : much) * 100)}%</span> ${WHAT[song]!}`)}</div>`;
  }));
  return {
    welcome() { forgetSongs(game); drawn = shown = ''; row.hidden = true; row.innerHTML = ''; },
    news(news) { hearSongs(game, news as HarpNews); },
    frame(now) {
      keepPace(game);
      const { song, ready } = playsNow(game), is = `${song} ${ready}`;
      if (is !== drawn) { drawn = is; redraw(); }
      const felt = feelsNow(game, game.you, now), text = felt.map(f => `${f.song}${f.strong ? '!' : ''}`).join(' ');
      if (text !== shown) {
        shown = text;
        if (!row.isConnected) document.getElementById('tracks')?.prepend(row);
        row.innerHTML = felt.map(f => `<span role="listitem" tabindex="0" data-tip="song-${f.song}" aria-label="${SONGS[f.song]!.name}" class="${f.strong ? 'strong' : ''}"><svg viewBox="0 0 48 48" aria-hidden="true">${songArt(f.song, f.strong)}</svg></span>`).join('');
        row.hidden = !felt.length;
      }
      for (const [i, f] of felt.entries()) row.children[i]?.classList.toggle('ends', !f.strong && f.left < SONG.lasts * 0.25);
    },
  };
};
