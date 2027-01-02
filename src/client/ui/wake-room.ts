// The first room of the cave that people might wake up in, only on /?test=wake-room: Wim touches the old device by accident and you wake up in it. Then the sign, the puzzle, the little door behind it and the door to the next room.
import { CAVE, caveIn, isUp, keepWalls } from '../../rules/cave';
import { AT, BOARD, farFromNiche, inRoom, isThrough, NICHE_REACH, sideDoor } from '../../rules/wake-room';
import { companionOf } from '../companion';
import { oldOn, oldStates } from '../old-puzzles';
import { CALLING } from '../view/features/companion';
import { ROOM } from '../wake-room';
import { groundSounds } from './features/ground-sounds';
import type { App, Screen } from './features/screen';
import './wake-room.css';

/** Milliseconds from the first picture: Wim comes, flies to the desk, bumps into it, the device comes on, its glass opens, and you can walk. */
const PACE = { fades: 1400, comes: 600, flies: 3300, bumps: 4700, on: 5100, glass: 6300, glassTakes: 1500, wakes: 7700 } as const;
const soft = (v: number, from: number, to: number) => { const t = Math.min(1, Math.max(0, (v - from) / (to - from))); return t * t * (3 - 2 * t); };
/** How long a door takes to sink, in milliseconds. */
const DOOR = 2300;
const LOOKS = { bed: { ...inRoom(AT.bed[0] + 0.9, AT.bed[1] + 0.4), wide: 9, deep: 7.5 }, puzzle: { ...inRoom(AT.puzzle[0], AT.puzzle[1] - 0.4), wide: 11.5, deep: 10 }, niche: { ...inRoom(AT.niche[0], AT.niche[1] + 0.6), wide: 8, deep: 7 }, side: { ...inRoom(AT.side[0] - 1, AT.side[1] + 0.4), wide: 9.5, deep: 8 } };

export function wakeScreen(app: App): Screen {
  const { game } = app, box = document.createElement('div'), words = document.createElement('p'), skip = document.createElement('button'), end = document.createElement('div'), sounds = groundSounds();
  box.id = 'wake-room'; skip.type = 'button'; skip.textContent = 'Skip'; words.setAttribute('role', 'status'); box.append(words, skip);
  end.id = 'wake-room-end'; end.hidden = true; end.innerHTML = '<h2>The way to the next room is open</h2><p>That room isn’t built yet, so this is where the try ends.</p><button type="button">Play it again</button><button type="button" class="stays">Stay here</button>';
  document.body.append(box); document.getElementById('hud')!.append(end);
  const [again, stays] = [...end.querySelectorAll('button')]; let sent = false;
  again!.addEventListener('click', () => location.reload()); stays!.addEventListener('click', () => { end.hidden = true; });
  /** Since the first picture. null before that. */
  let began: number | null = null, asleep = true, looking = false, before = { up: false, solved: false, cave: -1 };
  /** When each came, by the clock of the pictures. */
  const at = { on: -1, solved: -1e9, gone: -1e9, niche: -1, whirls: -1, side: -1, up: -1e9, first: -1 };
  const say = (text: string) => { if (words.textContent !== text) { words.textContent = text; words.classList.toggle('shown', text !== ''); } };
  const wim = (text: string) => companionOf(game).remarks({ text, needs: [] });
  const wakes = () => { asleep = false; CALLING.at = null; CALLING.grown = 0; say(''); document.body.classList.remove('asleep-in-room'); box.classList.add('over'); setTimeout(() => box.remove(), 900); wim('You’re awake! I only touched it a little. Hm, and that old stone over there, is it asleep too?'); };
  skip.addEventListener('click', () => { if (began !== null) began = Math.min(began, performance.now() - PACE.glass); skip.hidden = true; });
  Object.assign(ROOM, { on: null, glass: 0, niche: 0, side: 0, whirls: null, flash: 0 });
  document.body.classList.add('asleep-in-room', 'in-wake-room');
  return {
    still: () => asleep,
    frame() {
      const now = performance.now(), old = oldOn(game.land.map).find(o => o.id === BOARD), state = old && oldStates(game).get(old.id), cave = caveIn(state), { position } = game;
      if (!game.me || document.querySelector('#loading:not(.gone)')) return;
      began ??= now;
      const t = now - began;
      let look: (typeof LOOKS)[keyof typeof LOOKS] | null = null;
      // ---- waking up ----
      box.style.setProperty('--black', String(1 - soft(t, 200, PACE.fades)));
      if (asleep) {
        look = LOOKS.bed;
        const fly = soft(t, PACE.flies, PACE.bumps), from = [AT.bed[0] + 2.4, AT.bed[1] + 0.9] as const, hop = Math.sin(soft(t, PACE.bumps, PACE.bumps + 500) * Math.PI) * 0.5;
        CALLING.at = inRoom(from[0] + (AT.desk[0] - from[0]) * fly + hop, from[1] + (AT.desk[1] - 0.1 - from[1]) * fly - hop * 0.4); CALLING.grown = soft(t, PACE.comes, PACE.comes + 900);
        say(t > PACE.on + 300 ? '' : t > PACE.bumps ? 'Oh! Oops. What did I touch?' : t > PACE.comes + 500 ? 'Hello? Is someone in there?' : '');
        if (t > PACE.wakes) wakes();
      }
      if (t > PACE.on && at.on < 0) at.on = now;
      ROOM.on = at.on < 0 ? null : now - at.on; ROOM.glass = soft(t, PACE.glass, PACE.glass + PACE.glassTakes); ROOM.flash = Math.max(0, soft(t, PACE.bumps - 80, PACE.bumps + 60) - soft(t, PACE.on, PACE.on + 900));
      // ---- the puzzle and the doors ----
      if (old && state) {
        sounds.frame({ ...state, cave: cave >= CAVE.open ? cave : CAVE.none }, Math.hypot(position.x - old.x, position.z - old.z));
        const up = isUp(state), solved = state.solved === true, first = before.cave < 0;
        if (!first) {
          if (up && !before.up) at.up = now;
          if (solved && !before.solved) at.solved = now;
          if (cave >= CAVE.open && before.cave < CAVE.open) { at.niche = now; wim('Look, a little door! It was there the whole time!'); }
          if (cave >= CAVE.whirls && before.cave < CAVE.whirls) at.whirls = now;
          if (cave >= CAVE.given && before.cave < CAVE.given) at.side = now + 2600;
        }
        before = { up, solved, cave };
      }
      ROOM.niche = at.niche < 0 ? 0 : Math.min(1, (now - at.niche) / DOOR); ROOM.whirls = at.whirls < 0 ? null : now - at.whirls; ROOM.side = at.side < 0 ? 0 : Math.min(1, Math.max(0, (now - at.side) / DOOR));
      const within = (since: number, a: number, b: number) => now > since + a && now < since + b;
      if (within(at.up, 0, 4600) || within(at.solved, 1200, 8200)) look = LOOKS.puzzle;
      if (at.niche > 0 && within(at.niche, 0, DOOR + 400) || at.whirls > 0 && within(at.whirls, 0, 2400)) look = LOOKS.niche;
      if (at.side > 0 && within(at.side, -300, DOOR + 500)) look = LOOKS.side;
      if (at.side > 0 && now > at.side + 200 && at.first < 0) { at.first = now; sounds.thud(); wim('The big door opens! I wonder what’s behind it.'); }
      // This page walks by itself, so it needs the door too.
      keepWalls(game.land, null, [], ROOM.side > 0.7 ? [] : [sideDoor()]);
      if (look) app.look(look); else if (looking) app.look(null);
      looking = look !== null;
      if (!sent && ROOM.side >= 1 && isThrough(position)) { sent = true; end.hidden = false; }
    },
    offer() {
      const old = oldOn(game.land.map).find(o => o.id === BOARD), far = farFromNiche(game.position);
      if (!old || ROOM.niche < 0.6 || far > NICHE_REACH || caveIn(oldStates(game).get(old.id)) !== CAVE.open) return null;
      return { word: 'Touch', name: 'Old crystal', far: Math.max(0, far - 1), at: { ...inRoom(AT.niche[0], AT.niche[1]), y: 2.3 }, through: true, use: () => app.ask('cave', { read: true }) };
    },
  };
}
