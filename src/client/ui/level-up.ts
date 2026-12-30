// The two new versions of the moment after a level-up (client/level-look.ts), only for the person whose level it is. ui/features/levels.ts starts them.
// Neither takes a click or a key, and a fight ends both at once: the pocket is then marked at the bag all the same.
import { LEVEL_LOOK, LIGHT, newPocket } from '../level-look';
import { boardPage } from './features/patchwork';
import type { App } from './features/screen';
import { moments } from './moments';
import './level-up.css';

/** Milliseconds after the level-up. cloth: it opens as the light arrives, the pocket is sewn on, and it goes into the bag. */
const CLOTH = { opens: LIGHT.there - 100, sews: LIGHT.there + 650, goes: LIGHT.there + 4300, flies: 650 } as const;
/** light: from you to the bag, and how long the sign stays large there. */
const ORB = { leaves: LIGHT.there + 250, flies: 950, sign: 12_000 } as const;
/** How high over the shrine the cloth hangs, and over you the words, in tiles. */
const OVER = 1.95, HEAD = 1.75;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

export class LevelUp {
  private readonly cloth = document.createElement('div');
  private readonly words = document.createElement('div');
  private readonly orb = document.createElement('i');
  private readonly sign = document.createElement('div');
  private now_: { level: number; at: { x: number; z: number }; since: number; opened: boolean; sewn: boolean; going: boolean } | null = null;
  private signUntil = -Infinity;

  constructor(private readonly app: App) {
    const { cloth, words, orb, sign } = this;
    cloth.id = 'level-cloth'; words.id = 'level-words'; orb.id = 'level-orb'; sign.id = 'level-sign';
    for (const e of [cloth, words, orb, sign]) { e.hidden = true; document.getElementById('hud')!.append(e); }
    cloth.setAttribute('role', 'status'); sign.setAttribute('role', 'status');
  }
  /** Whether it is on, so that the words over the shrine stay away. */
  get on() { return this.now_ !== null; }

  begin(level: number, at: { x: number; z: number }) {
    this.stop();
    const now = performance.now();
    this.now_ = { level, at, since: now, opened: false, sewn: false, going: false };
    newPocket.flies = true;
    newPocket.busyUntil = now + (LEVEL_LOOK.is === 'cloth' ? CLOTH.goes + CLOTH.flies : ORB.leaves + ORB.flies) + 500;
  }
  stop() { newPocket.flies = false; this.now_ = null; this.app.pin(this.cloth, null); this.app.pin(this.words, null); this.orb.hidden = true; }
  forget() { this.stop(); this.sign.hidden = true; this.signUntil = -Infinity; }

  /** The bag has it. */
  private lands(shows: boolean) {
    this.stop();
    newPocket.mark(true); newPocket.changed(); newPocket.busyUntil = performance.now() + 500;
    const bag = document.getElementById('satchel');
    if (bag && !calm.matches) bag.animate([{ scale: 1 }, { scale: 1.22, offset: 0.35 }, { scale: 0.96, offset: 0.7 }, { scale: 1 }], { duration: 480, easing: 'ease-out' });
    if (shows) this.signUntil = performance.now() + ORB.sign;
  }

  frame(now: number, busy: boolean) {
    const { game } = this.app, fights = moments.inFight(game, now);
    this.sign.hidden = !(newPocket.waits && now < this.signUntil && !busy && !fights);
    if (!this.sign.hidden) this.place();
    const up = this.now_;
    if (!up) return;
    const age = now - up.since;
    // Whoever is attacked needs to see that, and a window over all of it hides it.
    if (fights || busy) { boardPage()?.sews(LEVEL_LOOK.is === 'cloth'); this.lands(LEVEL_LOOK.is === 'light'); return; }
    if (LEVEL_LOOK.is === 'cloth') this.frameCloth(up, age); else this.frameLight(up, age);
  }

  private frameCloth(up: NonNullable<typeof this.now_>, age: number) {
    const { cloth, app } = this, page = boardPage(), bag = document.getElementById('satchel');
    if (!page || age < CLOTH.opens) return;
    if (!up.opened) {
      up.opened = true;
      cloth.innerHTML = `<div class="piece-of"><h2>Level ${up.level}!</h2>${page.small()}<p>+1 pocket<small>Room for one more patch</small></p></div>`;
    }
    const over = { x: up.at.x, y: OVER, z: up.at.z };
    app.pin(cloth, over);
    // On a small screen it moves in from the edges.
    const { x, y } = app.onScreen(over), half = cloth.offsetWidth / 2;
    cloth.style.marginLeft = `${(Math.max(0, 8 + half - x) - Math.max(0, x + half + 8 - innerWidth)).toFixed(1)}px`;
    cloth.style.marginTop = `${Math.max(0, 8 + cloth.offsetHeight - y).toFixed(1)}px`;
    if (!up.sewn && age >= CLOTH.sews) { up.sewn = true; page.sews(true); cloth.firstElementChild!.classList.add('sewn'); }
    const inner = cloth.firstElementChild as HTMLElement;
    if (!up.going && age >= CLOTH.goes) {
      up.going = true;
      const a = inner.getBoundingClientRect(), b = bag?.getBoundingClientRect();
      if (b && a.width && !calm.matches) {
        const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
        inner.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * 0.35}px, ${dy * 0.35 - 60}px) scale(.7)`, opacity: 1, offset: 0.45 }, { transform: `translate(${dx}px, ${dy}px) scale(.12)`, opacity: 0.6 }], { duration: CLOTH.flies, easing: 'ease-in', fill: 'forwards' });
      } else inner.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CLOTH.flies, fill: 'forwards' });
    }
    if (age >= CLOTH.goes + CLOTH.flies) this.lands(false);
  }

  private frameLight(up: NonNullable<typeof this.now_>, age: number) {
    const { words, orb, app } = this, { x, z } = app.game.position;
    if (age < LIGHT.there) return;
    if (!up.opened) { up.opened = true; words.textContent = `Level ${up.level}!`; words.classList.remove('comes'); void words.offsetWidth; words.classList.add('comes'); }
    app.pin(words, { x, y: HEAD, z });
    const t = (age - ORB.leaves) / ORB.flies;
    if (t < 0) return;
    if (t >= 1) { this.orb.hidden = true; if (age > ORB.leaves + ORB.flies && !up.sewn) { up.sewn = true; const { since } = up; this.lands(true); this.now_ = { ...up, since, going: true }; } if (age > LIGHT.there + 2200) this.stop(); return; }
    if (calm.matches) return;
    // One light with a body of its own, longer the faster it goes. Nothing stays behind it.
    const bag = document.getElementById('satchel')!.getBoundingClientRect(), from = app.onScreen({ x, y: 0.75, z }), to = { x: bag.left + bag.width / 2, y: bag.top + bag.height / 2 };
    const mid = { x: from.x + (to.x - from.x) * 0.35 + 40, y: Math.min(from.y, to.y) - 70 }, e = t * t * (1.6 - 0.6 * t);
    const on = (k: number) => ({ x: (1 - k) ** 2 * from.x + 2 * k * (1 - k) * mid.x + k * k * to.x, y: (1 - k) ** 2 * from.y + 2 * k * (1 - k) * mid.y + k * k * to.y });
    const p = on(e), q = on(Math.max(0, e - 0.05)), fast = Math.hypot(p.x - q.x, p.y - q.y);
    orb.hidden = false;
    orb.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%) rotate(${Math.atan2(p.y - q.y, p.x - q.x).toFixed(3)}rad) scale(${(1 + Math.min(1.6, fast / 45)).toFixed(3)}, 1)`;
    orb.style.opacity = String(Math.min(1, t * 6));
  }

  /** The sign points at the bag, wherever that is on this screen. */
  private place() {
    const { sign } = this, bag = document.getElementById('satchel')?.getBoundingClientRect();
    if (!bag) return;
    if (!sign.firstChild) sign.innerHTML = `${boardPage()?.pocket() ?? ''}<b>+1 pocket<small>Room for one more patch</small></b><kbd aria-hidden="true">P</kbd>`;
    const wide = sign.offsetWidth, mid = bag.left + bag.width / 2, left = Math.max(8, Math.min(innerWidth - 8 - wide, mid - wide / 2));
    sign.style.left = `${left.toFixed(1)}px`; sign.style.top = `${(bag.top - sign.offsetHeight - 16).toFixed(1)}px`; sign.style.setProperty('--at', `${(mid - left).toFixed(1)}px`);
  }
}
