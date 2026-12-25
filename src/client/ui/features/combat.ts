// Hearts, the Punch button and the sounds of a fight.
import { HERO } from '../../../rules/features/combat';
import { fightOf } from '../../fight';
import './combat.css';
import { FightSounds } from './combat-sounds';
import { side, type StartScreen } from './screen';

const HEART = '<svg viewBox="0 0 32 30" aria-hidden="true"><path d="M16 27C5 19 2.5 14 3 9.5 3.500 5 7 2.800 10.200 3 13 3.200 15 5 16 7.500 17 5 19 3.200 21.800 3 25 2.800 28.500 5 29 9.500 29.500 14 27 19 16 27Z"/></svg>';
/** With an angry imp this close, a tap near you is a punch and not a walk. A peaceful one has to be tapped itself. */
const FIGHTING = 4, NEAR = 2.6, ON_IT = 0.9;

export const combat: StartScreen = app => {
  const fight = fightOf(app.game), sounds = new FightSounds(), hud = document.getElementById('hud')!;
  const make = (id: string, tag = 'div') => { const e = document.createElement(tag); e.id = id; return e; };
  const hearts = make('hearts'), hurt = make('hurt'), knocked = make('knocked'), punch = make('punch', 'button') as HTMLButtonElement, sound = document.createElement('button');
  hearts.innerHTML = HEART.repeat(HERO.hearts); hearts.setAttribute('role', 'img');
  knocked.textContent = 'You were knocked out. You still have all your things.';
  punch.type = sound.type = 'button'; punch.textContent = 'Punch';
  punch.hidden = !matchMedia('(pointer: coarse)').matches;
  // On press and not on release, so that it feels quick. Only a keyboard's click has no pointer.
  punch.addEventListener('pointerdown', e => { e.preventDefault(); press('button', null); });
  punch.addEventListener('click', e => { if (e.detail === 0) { press('button', null); held.clear(); } punch.blur(); });
  for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, () => { held.delete('button'); held.delete('mouse'); });
  window.addEventListener('keyup', e => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
  /** What is held down to punch: keys by their code, the button or the mouse. Holding goes on punching. */
  const held = new Set<string>();
  /** Punches at once if you are free to, and otherwise as soon as you are. */
  const go = (now: number, at: { x: number; z: number } | null) => { const ask = fight.punch(now, at); if (ask) app.ask('combat', ask); };
  const press = (by: string, at: { x: number; z: number } | null) => { const now = performance.now(); sounds.wake(); held.add(by); byMouse = by === 'mouse'; fight.want(now); go(now, at); };
  let byMouse = false;
  const label = () => { sound.textContent = sounds.on ? 'Sound: on' : 'Sound: off'; };
  sound.addEventListener('click', () => { sounds.toggle(); label(); sound.blur(); });
  label();
  hud.prepend(hurt, knocked); hud.append(hearts, punch); side().append(sound);

  let shown = -1;
  return {
    still: () => fight.isDown,
    pace: () => fight.pace,
    key(code) {
      if (code !== 'Space' && code !== 'KeyJ') return false;
      press(code, null);
      return true;
    },
    press(x, z) { press('mouse', { x, z }); return true; },
    tap(x, z) {
      const me = app.game.position, dx = x - me.x, dz = z - me.z;
      if (Math.hypot(dx, dz) > NEAR || !(fight.nearest(me.x, me.z, FIGHTING, true) || fight.nearest(x, z, ON_IT))) return false;
      byMouse = false; sounds.wake(); fight.want(performance.now()); go(performance.now(), { x, z });
      return true;
    },
    frame(now) {
      // Only once you are free, so that letting go doesn't leave one more punch waiting.
      if (held.size && !fight.busy(app.game.you, now)) fight.want(now);
      go(now, byMouse ? app.pointer : null);
      const word = fight.weapon === 'fists' ? 'Punch' : 'Swing';
      if (punch.textContent !== word) punch.textContent = word;
      for (const h of fight.happened) {
        sounds.play(h, app.game);
        if (h.t === 'bit' && h.who === app.game.you) hurt.animate([{ opacity: 0.8 }, { opacity: 0 }], 420);
      }
      if (fight.hearts !== shown) {
        [...hearts.children].forEach((h, i) => h.classList.toggle('off', i >= fight.hearts));
        if (fight.hearts < shown) hearts.animate([{ transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], 260);
        shown = fight.hearts;
        hearts.setAttribute('aria-label', `${shown} of ${HERO.hearts} hearts`);
      }
      knocked.classList.toggle('on', fight.isDown);
    },
  };
};
