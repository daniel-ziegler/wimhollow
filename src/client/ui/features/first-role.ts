// The moment of your first level: what else there is to fight with, as a small web on cloth. You are in the middle with your sword, the shield and the staff are beside you, and threads join each of them with the first patches. The rules are in rules/features/first-role.ts, its words in rules/first-role.ts.
// Pressing one puts it in your hands and lights its threads. It is no class and never says so: every patch is joined with all three things, and all three recipes are yours since the third puzzle.
// So nothing here is called new, and whoever made the shield or the staff first keeps it.
import { ROLE_IDS, ROLES, type Role } from '../../../rules/first-role';
import type { RoleNews } from '../../../rules/features/first-role';
import { ITEMS, type ItemId } from '../../../rules/items';
import { choosesRole, hearRoles, roleOf, rolesNow } from '../../first-role';
import { fightOf } from '../../fight';
import { newPocket } from '../../new-pocket';
import { studio, type Posed } from '../../view/studio';
import { Leaves } from '../leaves';
import { moments } from '../moments';
import { picture, pictureUrl } from '../pictures';
import { RIBBON } from './reward';
import type { StartScreen } from './screen';
import './first-role.css';

/** Seconds: how long nothing can be pressed, so that a last blow doesn't press anything, how long a character takes to turn around once, and how long the cards take to go. */
const STAYS = 0.9, TURN = 1.5, GOES = 0.4;
/** How far you look to each side, in radians, which way you stand, and how far to the side, so that what you hold shows. */
const LOOKS = 0.16, STANDS: Record<Role, number> = { protector: 0.6, supporter: -0.75, fighter: 0.3 }, ASIDE: Record<Role, number> = { protector: 0, supporter: 0.4, fighter: 0 };
/** How many tiles of height the picture shows: a staff needs more, and you shouldn't change your size. */
const TALL = 2.15;
/** From left to right. You keep what you have in the middle. */
const ORDER: readonly Role[] = ['protector', 'fighter', 'supporter'];
/** The thread of each patch, and how far a thread stays away from what it joins, in pixels. */
const THREAD: Record<Role, string> = { protector: '#a9a4f7', fighter: '#f08a74', supporter: '#a9d77c' }, APART = 7;
const posed = (role: Role): Posed => `as-${role}`;

export const firstRole: StartScreen = app => {
  const { game } = app, hud = document.getElementById('hud')!, all = document.createElement('div'), leaves = new Leaves();
  all.id = 'roles'; all.hidden = true;
  all.setAttribute('role', 'dialog'); all.setAttribute('aria-modal', 'true'); all.setAttribute('aria-labelledby', 'roles-title');
  leaves.front.id = 'roles-leaves'; hud.append(all, leaves.front);
  let picked: Role | null = null, age = 0, left: number | null = null, spun: Partial<Record<Role, number>> = {}, heard: Record<number, Role> | null = null, friends = '';
  /** What a fighter goes on with: whatever they fight with now, unless that is the staff. */
  const itemOf = (role: Role): ItemId => (role === 'fighter' && game.worn.weapon && game.worn.weapon !== 'bloom_staff' ? game.worn.weapon : ROLES[role].item);
  const sounds = (sound: 'pick' | 'wear') => fightOf(game).note({ t: 'scene', sound, by: game.you, ...game.position });

  /** Drawn as a thing beside you. You yourself are in the middle. */
  const isAside = (role: Role) => ROLES[role].recipe !== null, has = (role: Role) => [game.worn.weapon, game.worn.offhand].includes(itemOf(role)) || (game.bag[itemOf(role)] ?? 0) > 0;
  const button = (role: Role) => {
    const { first, says, does, alone } = ROLES[role], item = itemOf(role);
    return `<button type="button" role="radio" aria-checked="false" data-role="${role}" style="--thread:${THREAD[role]}"><span class="thing" data-end>${isAside(role) ? `<span class="art"><img src="${pictureUrl(item)}" alt="" draggable="false"></span><strong>${ITEMS[item].name}</strong><span>${game.people.size > 1 ? does : alone}</span>` : `<span class="art you"><i></i><canvas></canvas></span>`}<span class="friends"></span></span><span class="sewn"><span class="art" data-end>${picture(first)}</span><strong>${ITEMS[first].name}</strong><span>${says}</span></span></button>`;
  };
  /** Who of your friends picked what, by name. */
  function showFriends() {
    const roles = rolesNow(game), now = JSON.stringify(roles);
    if (now === friends) return;
    friends = now;
    for (const role of ROLE_IDS) {
      const names = Object.entries(roles).filter(([id, r]) => r === role && Number(id) !== game.you).flatMap(([id]) => game.people.get(Number(id))?.name ?? []), at = all.querySelector(`[data-role=${role}] .friends`)!;
      at.replaceChildren(...names.slice(0, 3).map(name => { const e = document.createElement('span'); e.textContent = name; return e; }));
    }
  }
  /** Every patch is sewn to all three things. Thick is what goes together best. */
  function sew() {
    const svg = all.querySelector<SVGElement>('.threads');
    if (!svg) return;
    // Where things lie, whatever still moves or grows.
    const cloth = svg.parentElement!, box = (e: HTMLElement) => { let x = e.offsetWidth / 2, y = e.offsetHeight / 2; for (let at: HTMLElement | null = e; at && at !== cloth; at = at.offsetParent as HTMLElement | null) { x += at.offsetLeft; y += at.offsetTop; } return { x, y, w: e.offsetWidth / 2 + APART, h: e.offsetHeight / 2 + APART }; };
    type Box = ReturnType<typeof box>;
    const edge = (a: Box, b: Box) => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.min(a.w / Math.abs(dx || 1e-6), a.h / Math.abs(dy || 1e-6)); return [a.x + dx * t, a.y + dy * t] as const; };
    const ends = ORDER.map(role => [...all.querySelectorAll<HTMLElement>(`[data-role=${role}] [data-end]`)].map(box) as [Box, Box]);
    svg.setAttribute('viewBox', `0 0 ${cloth.clientWidth} ${cloth.clientHeight}`);
    // Those that only cross lie below the others.
    svg.innerHTML = ORDER.flatMap((patch, i) => ORDER.map((_, n) => ({ patch, i, n }))).sort((a, b) => Number(a.i === a.n) - Number(b.i === b.n)).map(({ patch, i, n }) => {
      const a = ends[i]![1], b = ends[n]![0], [ax, ay] = edge(a, b), [bx, by] = edge(b, a), bend = i === n ? 0.16 : 0.07 * Math.sign(n - i), d = `M${ax.toFixed(1)} ${ay.toFixed(1)}Q${((ax + bx) / 2 + (by - ay) * bend).toFixed(1)} ${((ay + by) / 2 - (bx - ax) * bend).toFixed(1)} ${bx.toFixed(1)} ${by.toFixed(1)}`;
      return `<g class="${i === n ? 'own' : ''} ${patch === picked ? 'lit' : ''}" style="--thread:${THREAD[patch]}"><path d="${d}"/>${patch === picked ? `<path class="runs" pathLength="100" d="${d}"/>` : ''}</g>`;
    }).join('');
  }
  function mark() {
    for (const card of all.querySelectorAll<HTMLElement>('[data-role]')) card.setAttribute('aria-checked', String(card.dataset.role === picked));
    all.dataset.tries = picked ?? '';
    const go = all.querySelector<HTMLButtonElement>('.go')!, name = picked && ITEMS[itemOf(picked)].name;
    go.disabled = !picked; go.textContent = !picked ? 'Press one to try it' : has(picked) ? `Keep the ${name}` : `Try the ${name}`;
    all.querySelector('.later')!.textContent = picked ? `${game.bag[ROLES[picked].first] ? 'Another ' : ''}${ITEMS[ROLES[picked].first].name} comes with it. Mix them any way you like.` : 'You can make all of them. Mix them any way you like.';
    sew();
  }
  function pick(role: Role, focus = false) {
    if (left !== null || age < STAYS) return;
    if (picked !== role) { spun[role] = age; sounds('pick'); }
    picked = role; mark();
    if (focus) all.querySelector<HTMLElement>(`[data-role=${role}]`)!.focus({ preventScroll: true });
  }
  function take() {
    if (!picked || left !== null || age < STAYS) return;
    left = age; sounds('wear');
    all.classList.add('going');
    app.ask('firstRole', { choose: picked });
    (document.activeElement as HTMLElement | null)?.blur();
    leaves.burst(innerWidth / 2, innerHeight / 2, { count: 60, speed: 900, from: 20, front: 1, unit: Math.min(1, innerWidth / 900 + 0.3), seconds: 2 });
  }
  function open() {
    all.innerHTML = `<div class="dim"></div><div class="middle"><div class="cloth"><h2 id="roles-title">${RIBBON}<b>How do you like to fight?</b></h2><svg class="threads" aria-hidden="true"></svg><div class="web" role="radiogroup" aria-labelledby="roles-title">${ORDER.map(button).join('')}</div></div><button type="button" class="go" disabled></button><p class="later"></p></div>`;
    picked = null; age = 0; left = null; spun = {}; friends = '';
    all.classList.remove('going'); all.hidden = false; showFriends(); mark();
    hud.classList.add('at-roles'); document.body.classList.add('at-roles');
    window.dispatchEvent(new Event('blur')); // lets go of every key and press
    (document.activeElement as HTMLElement | null)?.blur();
  }
  function hide() { all.hidden = true; hud.classList.remove('at-roles'); document.body.classList.remove('at-roles'); }
  all.addEventListener('click', e => { const at = e.target as Element, card = at.closest<HTMLElement>('[data-role]'); if (card) pick(card.dataset.role as Role); else if (at.closest('.go')) take(); });
  // No key reaches the world behind it.
  addEventListener('keydown', e => {
    if (all.hidden || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return;
    e.stopImmediatePropagation();
    const way = { ArrowRight: 1, ArrowDown: 1, KeyD: 1, ArrowLeft: -1, ArrowUp: -1, KeyA: -1 }[e.code], digit = /^Digit([1-3])$/.exec(e.code)?.[1], enter = /^(Enter|NumpadEnter|Space)$/.test(e.code), count = ORDER.length;
    if (enter && !picked && document.activeElement?.closest('#roles [data-role]')) return; // picks that one
    e.preventDefault();
    if (e.repeat) return;
    if (way) pick(ORDER[picked ? (ORDER.indexOf(picked) + way + count) % count : way > 0 ? 0 : count - 1]!, true);
    else if (digit) pick(ORDER[Number(digit) - 1]!, true);
    else if (enter) take();
  }, true);

  // The threads are drawn in pixels, and pictures and fonts come a moment later.
  new ResizeObserver(() => { if (!all.hidden) sew(); }).observe(all);
  all.addEventListener('load', () => sew(), true); void document.fonts?.ready.then(() => sew());

  /** Whether something else fills the screen, or a fight or the pocket of the new level comes first. */
  const busy = (now: number) => now < newPocket.busyUntil || moments.inTheWay(game, now) || document.body.matches('.at-garden, .picking, .in-new-outfit') || document.getElementById('loading') !== null || document.querySelector('#bag:not([hidden]), #bench:not([hidden]), #unlocked:not([hidden]), #reward:not([hidden])') !== null;
  return {
    welcome() { hide(); heard = null; },
    news(news) {
      hearRoles(game, news as RoleNews);
      if (!('roles' in (news as RoleNews))) return;
      const roles = rolesNow(game);
      // What a friend picks while you are here is one quiet line.
      if (heard) for (const [id, role] of Object.entries(roles)) { const name = game.people.get(Number(id))?.name; if (Number(id) !== game.you && !heard[Number(id)] && name) moments.tell({ quiet: true, title: `${name} ${isAside(role) ? 'tries' : 'keeps'} the ${ITEMS[ROLES[role].item].name}`, rows: [{ picture: picture(ROLES[role].item) }] }); }
      heard = { ...roles };
    },
    still: () => !all.hidden,
    frame(now, elapsed) {
      const seconds = elapsed / 1000;
      leaves.frame(Math.min(0.05, seconds));
      if (all.hidden) { if (choosesRole(game) && game.me && !busy(now)) open(); return; }
      age += Math.min(0.25, seconds);
      if (left !== null) { if (age - left > GOES && (roleOf(game) || age - left > 3)) hide(); return; }
      // Nobody is held here while something hits them. It comes again after the fight.
      if (moments.inFight(game, now)) { hide(); return; }
      showFriends();
      const { me } = game, s = studio();
      if (!me) return;
      const role = picked ?? 'fighter', t = Math.min(1, (age - (spun[role] ?? -9)) / TURN), round = t < 1 ? t * t * (3 - 2 * t) * Math.PI * 2 : 0;
      s.arm(me, me.wears, new Map([[posed(role), { turn: STANDS[role] + Math.sin(age * 0.7) * LOOKS + round, holds: itemOf(role), aside: ASIDE[role] }]]), seconds);
      const canvas = all.querySelector('canvas')!; s.draw(posed(role), canvas, canvas.clientWidth, canvas.clientHeight, TALL);
    },
  };
};
