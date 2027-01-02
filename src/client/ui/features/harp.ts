// The songs of the Moonwood Harp on the screen: the sign beside the weapon shows the one you play, and small round ones by your health those that you feel, from whoever plays them.
// Going on to the next song with the right click is in abilities.ts.
import type { HarpNews } from '../../../rules/features/harp';
import { SONGS } from '../../../rules/songs';
import { feelsNow, forgetSongs, hearSongs, keepPace, playsNow, SONG_LOOKS, songArt } from '../../songs';
import { allyBars } from '../../ally-bars';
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
  /** What a friend hears of each song, for the signs over their health. */
  const heardBy = (who: number) => { const felt = feelsNow(game, who, performance.now()); return SONGS.map((_, song) => { const f = felt.find(one => one.song === song); return { part: f?.part ?? 0, strong: !!f?.strong }; }); };
  return {
    welcome() { forgetSongs(game); drawn = shown = ''; row.hidden = true; row.innerHTML = ''; },
    news(news) { hearSongs(game, news as HarpNews); },
    frame(now) {
      keepPace(game); allyBars.songs = game.worn.weapon === 'moonwood_lantern' ? heardBy : null; allyBars.you = game.you;
      const { song, ready } = playsNow(game), is = `${song} ${ready}`;
      if (is !== drawn) { drawn = is; redraw(); }
      const felt = feelsNow(game, game.you, now), text = felt.map(f => `${f.song}${f.strong ? '!' : ''}`).join(' ');
      if (text !== shown) {
        shown = text;
        if (!row.isConnected) document.getElementById('tracks')?.prepend(row);
        row.innerHTML = felt.map(f => `<span role="listitem" tabindex="0" data-tip="song-${f.song}" aria-label="${SONGS[f.song]!.name}" class="${f.strong ? 'strong' : ''}"><svg viewBox="0 0 48 48" aria-hidden="true">${songArt(f.song, f.strong)}<circle class="back" cx="24" cy="24" r="27"/><circle class="left" cx="24" cy="24" r="27" pathLength="1" transform="rotate(-90 24 24)" style="--song:${SONG_LOOKS[f.song]!.color}"/></svg></span>`).join('');
        row.hidden = !felt.length;
      }
      for (const [i, f] of felt.entries()) { const one = row.children[i] as HTMLElement | undefined, left = (Math.ceil(f.part * 48) / 48).toFixed(3); if (!one) continue; if (one.dataset.left !== left) { one.dataset.left = left; one.style.setProperty('--left', left); } one.classList.toggle('ends', !f.strong && f.part < 0.25); }
    },
  };
};
