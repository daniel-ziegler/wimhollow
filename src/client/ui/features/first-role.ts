// The moment of your first weapon, which your workbench shows until you have one: a sword, a staff and a shield on a piece of the patchwork, and you above them with a thread to each. The rules are in rules/features/first-role.ts.
// Once it is made, its first patch is sewn on beside it, in the same window. Whoever made theirs in some other way sees that part by itself.
// Pressing one puts it in your hands, lights its thread and shows what it takes. The button crafts it right here. It is no class and never says so: all three recipes are yours whatever you take.
import { ROLE_IDS, ROLES, type Role } from '../../../rules/first-role';
import type { RoleNews } from '../../../rules/features/first-role';
import { LEAVE_REACH } from '../../../rules/config';
import { enoughFor } from '../../../rules/features/crafting';
import { chestsBy, stockOf } from '../../../rules/features/storage';
import { ITEMS, listItems, RECIPES, type Items } from '../../../rules/items';
import { ARMS_DO } from '../../../rules/teaches';
import { farToUse } from '../../../rules/things';
import { choosesRole, hearRoles, rolesNow } from '../../first-role';
import { fightOf } from '../../fight';
import { named } from '../../goals';
import { hands } from '../../hands';
import { isFor } from '../../keys';
import { studio, type Posed } from '../../view/studio';
import { Leaves } from '../leaves';
import { moments } from '../moments';
import { picture, pictureUrl } from '../pictures';
import { soundFiles } from '../../sound-files';
import { handOver } from './bag';
import { boardPage } from './patchwork';
import { patchLines } from '../tip';
import { RIBBON } from './reward';
import type { StartScreen } from './screen';
import './first-role.css';

/** Seconds: how long nothing can be pressed, so that a second press on the workbench doesn't press anything, how long a character takes to turn around once, how long you see what you made, how long the cards take to go, how long to wait for an answer, how long after your first patch came to begin with it where no window is open, and when to give up on it. */
const STAYS = 0.3, TURN = 1.5, SHOWS = 1.5, GOES = 0.4, ANSWER = 3, CALM = 1, LATE = 20;
/** Seconds into it: when the patch lands on its pocket. */
const LANDS = 0.9;
/** now: shows the choice at this workbench if you have no weapon yet, and says whether it did. others: opens the workbench's own window instead. Set by crafting.ts and below, which each need the other. */
export const showsArms: { now(bench: number): boolean; others(bench: number): void } = { now: () => false, others() {} };
/** How far you look to each side, in radians, which way you stand, and how far to the side, so that what you hold shows. */
const LOOKS = 0.16, STANDS: Record<Role, number> = { protector: 0.6, supporter: -0.75, fighter: 0.3 }, ASIDE: Record<Role, number> = { protector: 0, supporter: 0.4, fighter: 0 };
/** How many tiles of height the picture shows: a staff needs more, and you shouldn't change your size. */
const TALL = 2.15;
/** From left to right. */
const ORDER: readonly Role[] = ['fighter', 'supporter', 'protector'];
/** The thread to each, and how far a thread stays away from what it joins, in pixels. */
const THREAD: Record<Role, string> = { fighter: '#f08a74', supporter: '#a9d77c', protector: '#a9a4f7' }, APART = 7;
const CROSS = '<svg viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"><path d="m9 9 30 30M39 9 9 39"/></svg>';
const posed = (role: Role | null): Posed => `as-${role ?? 'nobody'}`;

export const firstRole: StartScreen = app => {
  const { game } = app, hud = document.getElementById('hud')!, all = document.createElement('div'), leaves = new Leaves();
  all.id = 'roles'; all.hidden = true;
  all.setAttribute('role', 'dialog'); all.setAttribute('aria-modal', 'true'); all.setAttribute('aria-labelledby', 'roles-title');
  leaves.front.id = 'roles-leaves'; hud.append(all, leaves.front);
  /** The workbench you are at, since when the rules are asked, and since when it is made. */
  let bench: number | null = null, asked: number | null = null, left: number | null = null;
  /** Whose first patch still has to be shown, for how long it has waited, and since when it shows. */
  let sewn: Role | null = null, waited = 0, sews: number | null = null, landed = false;
  let picked: Role | null = null, age = 0, spun: Partial<Record<Role, number>> = {}, heard: Record<number, Role> | null = null, friends = '';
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
    const go = all.querySelector<HTMLButtonElement>('.go')!, costs = all.querySelector<HTMLElement>('.costs')!, item = picked && ROLES[picked].item, have = stock(), needs = item ? listItems(RECIPES[item].needs) : [], short = needs.filter(([id, of]) => (have[id] ?? 0) < of);
    costs.innerHTML = needs.map(([id, of]) => `<span class="${(have[id] ?? 0) < of ? 'lacks' : ''}">${picture(id)}<b>${Math.min(have[id] ?? 0, of)}/${of}</b><em>${ITEMS[id].name}</em></span>`).join('');
    go.disabled = !item || short.length > 0 || left !== null;
    go.textContent = !item ? 'Press one to try it' : left !== null ? `${ITEMS[item].name} crafted!` : short.length ? `You need ${short.map(([id, of]) => named(id, of - (have[id] ?? 0)).replace(' ', ' more ')).join(' and ')}` : `Craft the ${ITEMS[item].name}`;
    sew();
  }
  /** What a craft here can use: your bag and the chests by the workbench. */
  function stock(): Readonly<Items> { const table = bench === null ? undefined : game.land.things.get(bench); return table ? stockOf(game.bag, chestsBy(game.land, table)) : game.bag; }
  function pick(role: Role, focus = false) {
    if (left !== null || asked !== null || age < STAYS) return;
    if (picked !== role) { spun[role] = age; sounds('pick'); }
    picked = role; mark();
    if (focus) all.querySelector<HTMLElement>(`[data-role=${role}]`)!.focus({ preventScroll: true });
  }
  function take() {
    if (!picked || left !== null || asked !== null || age < STAYS || !enoughFor(stock(), ROLES[picked].item)) return;
    asked = age;
    app.ask('firstRole', { choose: picked });
  }
  /** It is yours. You see yourself with it for a moment. */
  function made(role: Role) {
    if (all.hidden) return;
    picked = role; asked = null; left = age; spun[role] = age;
    soundFiles.play('craft'); sounds('wear');
    all.classList.add('made'); mark();
    (document.activeElement as HTMLElement | null)?.blur();
    leaves.burst(innerWidth / 2, innerHeight / 2, { count: 60, speed: 900, from: 20, front: 1, unit: Math.min(1, innerWidth / 900 + 0.3), seconds: 2 });
  }
  /** Your first patch is sewn on beside your weapon, and says what it does. False while the board isn't here yet. */
  function showSewn(): boolean {
    const role = sewn!, { item, first, fits } = ROLES[role], board = boardPage()?.first(first);
    if (!board) return false;
    sewn = null; landed = false; picked = role; asked = null; bench = null;
    all.innerHTML = `<div class="dim"></div><div class="middle"><div class="cloth sews"><h2 id="roles-title">${RIBBON}<b>Your first patch!</b></h2><div class="board">${board}</div><div class="says tip-text"><h2>${ITEMS[first].name}</h2><p class="why">${fits.find(f => f.patch === first)?.why ?? ''}</p>${patchLines(first)}</div><p class="later">It touches your ${ITEMS[item].name}, so it works.<br>You find both in your Patchwork${hands.touch ? '' : ' (P)'}.</p><button type="button" class="go">Let’s go!</button></div></div>`;
    all.classList.remove('going', 'made'); all.hidden = false; age = 0; left = null; sews = 0;
    hud.classList.add('at-roles'); document.body.classList.add('at-roles');
    window.dispatchEvent(new Event('blur'));
    (document.activeElement as HTMLElement | null)?.blur();
    requestAnimationFrame(() => requestAnimationFrame(() => all.querySelector('.board')?.classList.add('sewn')));
    return true;
  }
  function open(at: number) {
    sews = null;
    bench = at; asked = null;
    all.innerHTML = `<div class="dim"></div><div class="middle"><div class="cloth"><h2 id="roles-title">${RIBBON}<b>Your first weapon!</b></h2><svg class="threads" aria-hidden="true"></svg><div class="you"><i></i><canvas></canvas></div><div class="web" role="radiogroup" aria-labelledby="roles-title">${ORDER.map(button).join('')}</div></div><div class="costs" aria-live="polite"></div><button type="button" class="go" disabled></button><p class="later">You can make the others any time. <button type="button" class="others">See all recipes</button></p></div><button type="button" class="shut" aria-label="Leave the workbench">${CROSS}</button>`;
    picked = null; age = 0; left = null; spun = {}; friends = '';
    all.classList.remove('going', 'made'); all.hidden = false; showFriends(); mark();
    hud.classList.add('at-roles'); document.body.classList.add('at-roles');
    window.dispatchEvent(new Event('blur')); // lets go of every key and press
    (document.activeElement as HTMLElement | null)?.blur();
  }
  function hide() { all.hidden = true; bench = null; sews = null; hud.classList.remove('at-roles'); document.body.classList.remove('at-roles'); }
  all.addEventListener('click', e => { const at = e.target as Element, card = at.closest<HTMLElement>('[data-role]'); if (card) pick(card.dataset.role as Role); else if (at.closest('.go')) { if (sews === null) take(); else if (age > LANDS) hide(); } else if (at.closest('.others')) others(); else if (at.closest('.shut') && left === null) hide(); });
  function others() { const at = bench; if (at === null || left !== null) return; hide(); showsArms.others(at); }
  // Whoever walked here for another recipe gets that one.
  showsArms.now = at => {
    const { wants } = handOver;
    if (!choosesRole(game) || !game.me || (wants && performance.now() < wants.until && !ROLE_IDS.some(id => ROLES[id].item === wants.recipe))) return false;
    open(at); return true;
  };
  // No key reaches the world behind it.
  addEventListener('keydown', e => {
    if (all.hidden || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return;
    e.stopImmediatePropagation();
    const way = { ArrowRight: 1, ArrowDown: 1, KeyD: 1, ArrowLeft: -1, ArrowUp: -1, KeyA: -1 }[e.code], digit = /^Digit([1-3])$/.exec(e.code)?.[1], enter = /^(Enter|NumpadEnter|Space)$/.test(e.code), count = ORDER.length;
    if (enter && !picked && document.activeElement?.closest('#roles [data-role]')) return; // picks that one
    e.preventDefault();
    if (e.repeat) return;
    if (sews !== null) { if (age > LANDS && (enter || e.code === 'Escape' || e.code === 'KeyE' || isFor(e.code, 'patchwork'))) hide(); return; }
    if (way) pick(ORDER[picked ? (ORDER.indexOf(picked) + way + count) % count : way > 0 ? 0 : count - 1]!, true);
    else if (digit) pick(ORDER[Number(digit) - 1]!, true);
    else if (enter) { if (document.activeElement?.closest('#roles .others')) others(); else if (document.activeElement?.closest('#roles .shut')) hide(); else take(); }
    else if ((e.code === 'Escape' || e.code === 'KeyE') && left === null) hide();
  }, true);

  // The threads are drawn in pixels, and pictures and fonts come a moment later.
  new ResizeObserver(() => { if (!all.hidden) sew(); }).observe(all);
  all.addEventListener('load', () => sew(), true); void document.fonts?.ready.then(() => sew());

  return {
    welcome() { hide(); heard = null; sewn = null; },
    news(news) {
      hearRoles(game, news as RoleNews);
      if ('made' in (news as RoleNews)) { const role = (news as { made: Role | null }).made; asked = null; if (role) made(role); return; }
      if ('sewn' in (news as RoleNews)) { sewn = (news as { sewn: Role }).sewn; waited = 0; return; }
      if ('came' in (news as RoleNews)) { const { item, first } = ROLES[(news as { came: Role }).came]; moments.tell({ title: `For your ${ITEMS[item].name}`, rows: [{ picture: picture(first), name: ITEMS[first].name, text: 'A new patch' }] }); }
      if (!('roles' in (news as RoleNews))) return;
      const roles = rolesNow(game);
      // What a friend takes while you are here is one quiet line.
      if (heard) for (const [id, role] of Object.entries(roles)) { const name = game.people.get(Number(id))?.name, { item } = ROLES[role]; if (Number(id) !== game.you && !heard[Number(id)] && name) moments.tell({ quiet: true, title: `${name} makes ${item === 'acorn_shield' ? 'an' : 'a'} ${ITEMS[item].name}`, rows: [{ picture: picture(item) }] }); }
      heard = { ...roles };
    },
    changed() { if (!all.hidden && left === null && sews === null) mark(); },
    still: () => !all.hidden,
    frame(now, elapsed) {
      const seconds = elapsed / 1000;
      leaves.frame(Math.min(0.05, seconds));
      if (sewn) waited += Math.min(0.25, seconds);
      if (all.hidden) {
        // They made their weapon in some other way, or they come back to a world from before this.
        if (sewn && waited > CALM && !app.still && game.me && !moments.inTheWay(game, now)) { if (!showSewn() && waited > LATE) sewn = null; }
        return;
      }
      if (sews !== null) {
        age += Math.min(0.25, seconds);
        if (!landed && age > LANDS) { landed = true; soundFiles.play('craft'); leaves.burst(innerWidth / 2, innerHeight * 0.4, { count: 30, speed: 600, from: 20, front: 1, unit: Math.min(1, innerWidth / 900 + 0.3), seconds: 1.6 }); }
        if (moments.inFight(game, now)) hide();
        return;
      }
      // Made meanwhile in some other way.
      if (left === null && asked === null && !choosesRole(game)) { hide(); return; }
      age += Math.min(0.25, seconds);
      if (asked !== null && age - asked > ANSWER) asked = null;
      if (left !== null && age - left > SHOWS) { if (sewn && showSewn()) return; all.classList.add('going'); if (age - left > SHOWS + GOES) { hide(); return; } }
      // Nobody is held here while something hits them, nor after the workbench is gone or something carried you off.
      const table = bench === null ? undefined : game.land.things.get(bench);
      if (left === null && (moments.inFight(game, now) || !table || farToUse(table, game.position) > LEAVE_REACH || !game.land.reaches(game.position, table))) { hide(); return; }
      showFriends();
      const { me } = game, s = studio();
      if (!me) return;
      const role = picked, t = Math.min(1, (age - ((role && spun[role]) ?? -9)) / TURN), round = t < 1 ? t * t * (3 - 2 * t) * Math.PI * 2 : 0, as = posed(role);
      s.arm(me, me.wears, new Map([[as, { turn: (role ? STANDS[role] : 0) + Math.sin(age * 0.7) * LOOKS + round, holds: role && ROLES[role].item, aside: role ? ASIDE[role] : 0 }]]), seconds);
      const canvas = all.querySelector('canvas')!; s.draw(as, canvas, canvas.clientWidth, canvas.clientHeight, TALL);
    },
  };
};
