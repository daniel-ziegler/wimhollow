// The moment of your first weapon: a sword, a staff and a shield on a piece of the patchwork, and you above them with a thread to each. The rules are in rules/features/first-role.ts.
// Pressing one puts it in your hands and lights its thread. It is no class and never says so: all three recipes are yours whatever you take, and your goal leads to the one you took.
// It stands in for the card of the three recipes.
import { ROLE_IDS, ROLES, type Role } from '../../../rules/first-role';
import type { RoleNews } from '../../../rules/features/first-role';
import { ITEMS } from '../../../rules/items';
import { ARMS_DO } from '../../../rules/teaches';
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
/** From left to right. */
const ORDER: readonly Role[] = ['fighter', 'supporter', 'protector'];
/** The thread to each, and how far a thread stays away from what it joins, in pixels. */
const THREAD: Record<Role, string> = { fighter: '#f08a74', supporter: '#a9d77c', protector: '#a9a4f7' }, APART = 7;
const posed = (role: Role | null): Posed => `as-${role ?? 'nobody'}`;

export const firstRole: StartScreen = app => {
  const { game } = app, hud = document.getElementById('hud')!, all = document.createElement('div'), leaves = new Leaves();
  all.id = 'roles'; all.hidden = true;
  all.setAttribute('role', 'dialog'); all.setAttribute('aria-modal', 'true'); all.setAttribute('aria-labelledby', 'roles-title');
  leaves.front.id = 'roles-leaves'; hud.append(all, leaves.front);
  let picked: Role | null = null, age = 0, left: number | null = null, spun: Partial<Record<Role, number>> = {}, heard: Record<number, Role> | null = null, friends = '';
  const sounds = (sound: 'pick' | 'wear') => fightOf(game).note({ t: 'scene', sound, by: game.you, ...game.position });

  const button = (role: Role) => { const { item } = ROLES[role];
    return `<button type="button" role="radio" aria-checked="false" data-role="${role}" style="--thread:${THREAD[role]}"><span class="art" data-end><img src="${pictureUrl(item)}" alt="" draggable="false"></span><strong>${ITEMS[item].name}</strong><span class="does">${ARMS_DO[item]}</span><span class="friends"></span></button>`;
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
  /** A thread goes from you to each. */
  function sew() {
    const svg = all.querySelector<SVGElement>('.threads');
    if (!svg) return;
    // Where things lie, whatever still moves or grows.
    const cloth = svg.parentElement!, box = (e: HTMLElement) => { let x = e.offsetWidth / 2, y = e.offsetHeight / 2; for (let at: HTMLElement | null = e; at && at !== cloth; at = at.offsetParent as HTMLElement | null) { x += at.offsetLeft; y += at.offsetTop; } return { x, y, h: e.offsetHeight / 2 + APART }; };
    const you = box(all.querySelector<HTMLElement>('.you')!);
    svg.setAttribute('viewBox', `0 0 ${cloth.clientWidth} ${cloth.clientHeight}`);
    svg.innerHTML = ORDER.map((role, i) => {
      const to = box(all.querySelector<HTMLElement>(`[data-role=${role}] [data-end]`)!), side = i - 1, x = you.x + side * you.h * 0.5, y = you.y + you.h * (side ? 0.55 : 1), d = `M${x.toFixed(1)} ${y.toFixed(1)}Q${to.x.toFixed(1)} ${(y + (to.y - to.h - y) * 0.15).toFixed(1)} ${to.x.toFixed(1)} ${(to.y - to.h).toFixed(1)}`;
      return `<g class="${role === picked ? 'lit' : ''}" style="--thread:${THREAD[role]}"><path d="${d}"/>${role === picked ? `<path class="runs" pathLength="100" d="${d}"/>` : ''}</g>`;
    }).join('');
  }
  function mark() {
    for (const card of all.querySelectorAll<HTMLElement>('[data-role]')) card.setAttribute('aria-checked', String(card.dataset.role === picked));
    all.dataset.tries = picked ?? '';
    const go = all.querySelector<HTMLButtonElement>('.go')!;
    go.disabled = !picked; go.textContent = picked ? `Make the ${ITEMS[ROLES[picked].item].name}` : 'Press one to try it';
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
    all.innerHTML = `<div class="dim"></div><div class="middle"><div class="cloth"><h2 id="roles-title">${RIBBON}<b>Your first weapon!</b></h2><svg class="threads" aria-hidden="true"></svg><div class="you"><i></i><canvas></canvas></div><div class="web" role="radiogroup" aria-labelledby="roles-title">${ORDER.map(button).join('')}</div></div><button type="button" class="go" disabled></button><p class="later">You can make the others any time.</p></div>`;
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
      if ('came' in (news as RoleNews)) { const { item, first } = ROLES[(news as { came: Role }).came]; moments.tell({ title: `For your ${ITEMS[item].name}`, rows: [{ picture: picture(first), name: ITEMS[first].name, text: 'A new patch' }] }); }
      if (!('roles' in (news as RoleNews))) return;
      const roles = rolesNow(game);
      // What a friend takes while you are here is one quiet line.
      if (heard) for (const [id, role] of Object.entries(roles)) { const name = game.people.get(Number(id))?.name, { item } = ROLES[role]; if (Number(id) !== game.you && !heard[Number(id)] && name) moments.tell({ quiet: true, title: `${name} makes ${item === 'acorn_shield' ? 'an' : 'a'} ${ITEMS[item].name}`, rows: [{ picture: picture(item) }] }); }
      heard = { ...roles };
    },
    still: () => !all.hidden,
    frame(now, elapsed) {
      const seconds = elapsed / 1000;
      leaves.frame(Math.min(0.05, seconds));
      if (all.hidden) { if (choosesRole(game) && game.me && !busy(now)) open(); return; }
      // Made meanwhile in some other way, as by a stage.
      if (left === null && !choosesRole(game)) { hide(); return; }
      age += Math.min(0.25, seconds);
      if (left !== null) { if (age - left > GOES && (roleOf(game) || age - left > 3)) hide(); return; }
      // Nobody is held here while something hits them. It comes again after the fight.
      if (moments.inFight(game, now)) { hide(); return; }
      showFriends();
      const { me } = game, s = studio();
      if (!me) return;
      const role = picked, t = Math.min(1, (age - ((role && spun[role]) ?? -9)) / TURN), round = t < 1 ? t * t * (3 - 2 * t) * Math.PI * 2 : 0, as = posed(role);
      s.arm(me, me.wears, new Map([[as, { turn: (role ? STANDS[role] : 0) + Math.sin(age * 0.7) * LOOKS + round, holds: role && ROLES[role].item, aside: role ? ASIDE[role] : 0 }]]), seconds);
      const canvas = all.querySelector('canvas')!; s.draw(as, canvas, canvas.clientWidth, canvas.clientHeight, TALL);
    },
  };
};
