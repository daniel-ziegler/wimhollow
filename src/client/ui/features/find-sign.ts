// A sign at the edge of the screen that points to what your Treasure map marks nearby. When it is new it comes large, in its own light, and nudges that way three times. Then it stays, smaller and still. Which finds: client/find-leads.ts.
import { findLead, type FindLead, findLeads, LEAD_TONES, leadId, tellAgain, toldFor, TRIES_LEADS } from '../../find-leads';
import type { Find } from '../../finds-near';
import { FRIENDS_AT } from './map';
import { drawIcon } from './map-icons';
import { type StartScreen, side } from './screen';
import './find-sign.css';
import './look-try.css';

/** In points: how far a find is inside the screen when its sign goes, and how much further out when it comes back. */
const INSIDE = 46, AGAIN = 30;
/** In milliseconds: the light flies off first and the sign comes as it arrives. Within `NEW` after that it comes large. */
const AFTER = 350, NEW = 1500;
/** How long one takes to go, in milliseconds (find-sign.css). */
const GOES = 300;
/** How far along the edge it may move, in steps to both sides, and how often it looks whether that is needed, in milliseconds. */
const TURNS = [0, 0.18, -0.18, 0.36, -0.36, 0.54, -0.54, 0.72, -0.72, 0.9, -0.9], LOOKS = 300;
const hex = (color: number) => `#${color.toString(16).padStart(6, '0')}`;
type Point = { x: number; y: number };
/** Whether only the world is there, and no button, map or list. */
const isFree = ({ x, y }: Point) => [[0, 0], [-27, -24], [27, -24], [-27, 26], [27, 26]].every(([dx, dy]) => { const there = document.elementFromPoint(x + dx!, y + dy!); return !there || there.id === 'hud' || !there.closest('#hud, #side'); });
interface Sign { box: HTMLElement; tip: SVGElement; out: boolean; gone: number | null; /** How far it has moved along the edge, to where nothing of the interface lies, and where it is on its way to. */ turn: number; to: number; looked: number }

/** On trial: which of the two shows. */
function choice() {
  const panel = document.createElement('details'), title = document.createElement('summary'), row = document.createElement('div'), all: [FindLead, string][] = [['both', 'Both'], ['glimmer', 'Light'], ['sign', 'Sign']];
  panel.className = 'look-try'; panel.open = true; title.textContent = 'Rare finds nearby';
  const buttons = all.map(([how, name]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.addEventListener('click', () => { b.blur(); findLead.how = how; tellAgain(); show(); }); return b; }), again = document.createElement('button');
  again.type = 'button'; again.textContent = 'Show again'; again.addEventListener('click', () => { again.blur(); tellAgain(); });
  const show = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(all[i]![0] === findLead.how)));
  show(); row.append(...buttons, again); panel.append(title, row); side().append(panel);
}

export const findSign: StartScreen = app => {
  const { game } = app, all = document.createElement('div'), signs = new Map<string, Sign>();
  all.id = 'find-signs'; all.ariaHidden = 'true'; document.getElementById('hud')!.prepend(all);
  if (TRIES_LEADS) choice();
  const drop = (id: string) => { signs.get(id)?.box.remove(); signs.delete(id); };
  function make(icon: Find['icon']): Sign {
    const box = document.createElement('div'), body = document.createElement('span'), canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!;
    body.innerHTML = '<i></i><svg viewBox="-32 -32 64 64"><path d="M0 -33Q5 -24 14 -17.5A22 22 0 1 1 -14 -17.5Q-5 -24 0 -33Z"/></svg>';
    const [deep, pale] = LEAD_TONES[icon]!; box.style.setProperty('--deep', hex(deep)); box.style.setProperty('--pale', hex(pale));
    canvas.width = canvas.height = 96; pen.translate(48, 48); pen.scale(3, 3); drawIcon(pen, icon);
    body.append(canvas); box.append(body); all.append(box);
    return { box, tip: body.querySelector('svg')!, out: false, gone: null, turn: 0, to: 0, looked: -Infinity };
  }
  return {
    welcome() { [...signs.keys()].forEach(drop); },
    frame(now) {
      const leads = findLead.how === 'sign' || findLead.how === 'both' ? findLeads(game) : [];
      if (!leads.length && !signs.size) return;
      const you = game.me?.shown, shown = new Set<string>(); if (!you) return;
      const from = app.onScreen({ x: you.x, y: 0.6, z: you.z }), taken = [...FRIENDS_AT];
      for (const find of leads) {
        const id = leadId(find), to = app.onScreen({ x: find.x, y: 0.6, z: find.z }); let sign = signs.get(id);
        const edge = sign?.out ? INSIDE : INSIDE - AGAIN, seen = to.x > edge && to.x < innerWidth - edge && to.y > edge && to.y < innerHeight - edge;
        const age = toldFor(find, performance.now()) - AFTER;
        if (seen || age < 0) continue;
        if (!sign) signs.set(id, sign = make(find.icon));
        // Around a rounded box: closer to the edge than the oval of the arrows to friends, and still clear of the corners and the bar.
        const x = to.x - from.x, y = to.y - from.y, middle = { x: innerWidth / 2, y: (innerHeight - 120) / 2 }, wide = middle.x - 52, high = middle.y - 54, place = (turn: number) => { const a = Math.atan2(y / high, x / wide) + turn; const c = Math.cos(a), s = Math.sin(a), out = (Math.abs(c) ** 3.4 + Math.abs(s) ** 3.4) ** (-1 / 3.4); return { x: middle.x + c * out * wide, y: middle.y + s * out * high }; };
        if (now - sign.looked > LOOKS) {
          const clear = (turn: number) => { const p = place(turn); return taken.every(o => Math.hypot(o.x - p.x, o.y - p.y) > 64) && isFree(p); };
          sign.looked = now; if (!sign.out || !clear(sign.to) || (sign.to && clear(0))) sign.to = TURNS.find(clear) ?? 0;
          if (!sign.out) sign.turn = sign.to;
        }
        sign.turn += (sign.to - sign.turn) * 0.12;
        const at = place(sign.turn);
        // It points from where it is to the find itself, also when it had to move along the edge.
        const turned = Math.atan2(to.x - at.x, at.y - to.y);
        taken.push(at); shown.add(id);
        sign.box.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`; sign.tip.style.transform = `rotate(${turned.toFixed(3)}rad)`;
        sign.box.style.setProperty('--x', Math.sin(turned).toFixed(2)); sign.box.style.setProperty('--y', (-Math.cos(turned)).toFixed(2));
        if (!sign.out) { sign.out = true; sign.gone = null; sign.box.className = age < NEW ? 'on new' : 'on'; }
      }
      for (const [id, sign] of signs) if (!shown.has(id)) { if (sign.out) { sign.out = false; sign.gone = now; sign.box.className = ''; } else if (sign.gone !== null && now - sign.gone > GOES) drop(id); }
    },
  };
};
