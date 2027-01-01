// The great horn at a camp: E blows it, and everyone else gets a card with a button that takes them there. The rules are in rules/features/rally.ts.
import { type Call, CALLS, HORN_REACH, type RallyNews } from '../../../rules/features/rally';
import type { Thing } from '../../../rules/things';
import { fightOf } from '../../fight';
import { RALLIES } from '../../rallies';
import { soundVolume } from '../../volume';
import type { StartScreen } from './screen';
import './rally.css';

/** Two deep notes, the second one higher and longer. */
function blow(loud: number) {
  if (typeof AudioContext === 'undefined') return;
  const audio = new AudioContext(), out = audio.createGain(), soft = audio.createBiquadFilter();
  out.gain.value = loud; soft.type = 'lowpass'; soft.Q.value = 1.2; soft.connect(out); out.connect(soundVolume.speakers(audio));
  for (const [pitch, when, long] of [[146.8, 0, 0.55], [220, 0.5, 1.5]] as const) {
    const at = audio.currentTime + 0.03 + when;
    soft.frequency.setValueAtTime(320, at); soft.frequency.linearRampToValueAtTime(1500, at + 0.16); soft.frequency.linearRampToValueAtTime(620, at + long);
    for (const [part, much, off] of [[1, 0.5, -3], [1, 0.5, 4], [2, 0.16, 0]] as const) {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'sawtooth'; o.detune.value = off; o.frequency.setValueAtTime(pitch * part * 0.94, at); o.frequency.exponentialRampToValueAtTime(pitch * part, at + 0.12);
      g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(much, at + 0.09); g.gain.setValueAtTime(much, at + long * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, at + long);
      o.connect(g).connect(soft); o.start(at); o.stop(at + long + 0.05);
    }
  }
  setTimeout(() => void audio.close(), 3500);
}

export const rally: StartScreen = app => {
  const { game } = app, card = document.createElement('section'), said = document.createElement('p'), row = document.createElement('div'), go = document.createElement('button'), no = document.createElement('button'), left = document.createElement('i');
  card.id = 'rally'; card.hidden = true; card.setAttribute('role', 'status');
  go.type = no.type = 'button'; go.className = 'go'; go.textContent = 'Go there'; no.textContent = 'Not now';
  row.append(go, no); card.append(said, row, left);
  document.getElementById('hud')!.append(card);
  let call: Call | null = null, until = 0, sounded = -Infinity;
  const hide = () => { call = null; card.hidden = true; };
  go.addEventListener('click', () => { if (call) app.ask('rally', { come: call.camp }); go.blur(); });
  no.addEventListener('click', () => { hide(); no.blur(); });
  /** The horn beside you, if there is one. */
  const horn = () => {
    let best: Thing | null = null, near = HORN_REACH - 0.3;
    for (const thing of game.land.ofKind('landmark')) if (thing.state.look === 'callhorn') { const far = Math.hypot(thing.x - game.position.x, thing.z - game.position.z); if (far < near) { near = far; best = thing; } }
    return best && { thing: best, far: near };
  };
  return {
    welcome() { hide(); RALLIES.forget(); },
    news(news) {
      const heard = news as RallyNews;
      if ('blown' in heard) {
        const horn = game.land.things.get(heard.blown), away = horn ? Math.hypot(horn.x - game.position.x, horn.z - game.position.z) : 0;
        blow(0.3 / (1 + (away / 14) ** 2)); sounded = performance.now();
        return;
      }
      if ('came' in heard) { app.say(`${heard.came} is on the way to you.`); return; }
      const { who, by, name, camp, ms } = heard.call;
      RALLIES.hear(camp, by, ms);
      // Whoever stands nearby has just heard the horn itself.
      if (performance.now() - sounded > 400) blow(0.16);
      if (who === game.you) return;
      call = heard.call; until = performance.now() + ms;
      const from = document.createElement('strong'), to = document.createElement('strong');
      from.textContent = by; to.textContent = name.replace(/^The /, 'the ');
      said.replaceChildren(from, ' calls you to ', to); card.hidden = false;
    },
    frame(now) {
      if (!call) return;
      const spot = game.land.map.camps?.find(c => c.id === call!.camp), here = spot && Math.hypot(spot.x - game.position.x, spot.z - game.position.z) < 34;
      if (now >= until || here) { hide(); return; }
      left.style.setProperty('--left', String(Math.max(0, (until - now) / CALLS)));
      const down = fightOf(game).isDown;
      if (go.disabled !== down) go.disabled = down;
    },
    offer() {
      const near = horn();
      return near && { word: 'Blow', name: 'Great horn', far: Math.max(0, near.far - 0.4), at: { x: near.thing.x, y: 2.7, z: near.thing.z }, thing: near.thing.id, use: () => app.ask('rally', { blow: near.thing.id }) };
    },
  };
};
