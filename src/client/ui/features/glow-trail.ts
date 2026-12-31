// What makes the glow cap hunt impossible to miss: Wim points it out, and an orange arrow bobs over the floating glow cap, or shows the way to it at the edge of the screen. Its goal is in client/glow-trail.ts.
import type { TrailNews } from '../../../rules/features/glow-trail';
import { companionOf } from '../../companion';
import { hands } from '../../hands';
import { trailAt, trailNow } from '../../glow-trail';
import { isHiding } from './companion';
import './glow-trail.css';
import type { StartScreen } from './screen';

/** The arrow's tip is so high over the ground, in tiles, and higher over the guards. It keeps so far from the edges of the screen, in points: at the sides, at the top below the goals, and above the bar. On a touch screen also from the button to punch at the right. */
const OVER = 2.15, EDGE = { side: 44, top: 215, bottom: 170, punch: 130, high: 320 };
/** At a ring the choice is right there, so the arrow only comes when people are this far from it, in tiles. */
const LEFT = 7;
/** Wim waits this long after it came, in milliseconds, so that people see it first. */
const POINTS = 900;

export const glowTrail: StartScreen = app => {
  const { game } = app, arrow = document.createElement('div');
  arrow.id = 'glow-arrow'; arrow.hidden = true; arrow.setAttribute('aria-hidden', 'true');
  arrow.innerHTML = '<svg viewBox="-20 -44 40 46"><path d="M0 0 17 -19H7.5V-40H-7.5V-19H-17Z"/></svg>';
  document.getElementById('hud')!.append(arrow);
  /** Since when Wim has something to say about a new one. null: it is said. */
  let since: number | null = null;
  return {
    welcome() { trailNow.light = null; trailNow.picked = false; since = null; arrow.hidden = true; },
    news(news) {
      const { light, picked = false } = news as TrailNews, was = trailNow.light, now = performance.now();
      if (light?.is === 'first' && (was?.is !== 'first' || light.ms > 0)) since = now + (light.ms || 0);
      if (!light) since = null;
      Object.assign(trailNow, { light, picked, heard: now });
    },
    frame(now) {
      const { light } = trailNow, at = trailAt(now);
      if (since !== null && now - since > POINTS && !isHiding() && companionOf(game).points('glow.trail')) since = null;
      const far = at ? Math.hypot(at.x - game.drawnAt.x, at.z - game.drawnAt.z) : 0;
      arrow.hidden = !light || !at || isHiding() || ((light.is === 'ring' || light.is === 'guarded') && far < LEFT);
      if (arrow.hidden || !at) return;
      const to = app.onScreen({ x: at.x, y: OVER, z: at.z }), y = Math.min(innerHeight - EDGE.bottom, Math.max(EDGE.top, to.y)), right = hands.touch && y > innerHeight - EDGE.high ? EDGE.punch : EDGE.side, x = Math.min(innerWidth - right, Math.max(EDGE.side, to.x)), off = Math.hypot(to.x - x, to.y - y) > 30;
      arrow.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${(off ? Math.atan2(to.y - y, to.x - x) - Math.PI / 2 : 0).toFixed(3)}rad)`;
    },
  };
};
