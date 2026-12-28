// The order of the patches on one screen, only at /?test=patches: move patches and steps, choose what opens each, read what can't work, play from any step, approve, and send it all to Claude.
// Only the order and the notes on it belong to this page. Everything about a patch is what the game itself shows: ITEMS, picture() and tipText(). Never write a name, a number or a text of a patch here.
// Nothing here changes the game. What an order may say, and what is wrong with one, is in rules/patch-plan.ts.
import type { ItemId } from '../../rules/items';
import { ITEMS } from '../../rules/items';
import { COMES, COMES_IDS, IDEAS, nameOfStep, planText, problemsOf, suggestion, TRIGGER_IDS, TRIGGERS, type Comes, type PlanStep, type Problem, type Trigger } from '../../rules/patch-plan';
import { query, TEST } from '../address';
import { draft, isSuggested, keepDraft, linkTo } from './patch-kept';
import { picture } from './pictures';
import { canSend, copiesInstead, describeSetup, onCopyInstead, sendSetup } from './setup';
import { SEWS } from './stats';
import { fetchPage, VERSION } from '../still';
import { keptHere } from './pane';
import { Tip, tipText } from './tip';
import { hands } from '../hands';
import './patch-plan.css';

const nameOf = (item: ItemId) => ITEMS[item].name, few = (items: readonly ItemId[], last: string) => items.length > 3 ? `${items.slice(0, 2).map(nameOf).join(', ')} and ${items.length - 2} more` : items.map(nameOf).join(', ').replace(/, ([^,]*)$/, ` ${last} $1`);
/** What is wrong with a step, the same thing about several patches in one line. */
export function warnings(all: readonly Problem[]): string[] {
  const about = (kind: Problem['kind']) => all.filter(p => p.kind === kind), patches = (kind: Problem['kind']) => about(kind).map(p => p.patch!), lines: string[] = [], one = (items: readonly unknown[], a: string, b: string) => (items.length === 1 ? a : b);
  if (about('start').length) lines.push('The first step has to open with the Needle, and no other step can.');
  for (const { from } of about('trigger')) lines.push(from ? `This opens only after ${from}, which comes later.` : 'Players have reached this by the step before, so both open close together.');
  if (about('empty').length) lines.push('It has no patches.');
  for (const { much } of about('many')) lines.push(`${much} new patches at once is a lot to read.`);
  if (patches('pendant').length) lines.push(`${few(patches('pendant'), 'and')} ${one(patches('pendant'), 'does', 'do')} nothing without a pendant, which comes later.`);
  for (const { patch, needs } of about('needs')) lines.push(`${nameOf(patch!)} needs ${few(needs!, 'or')}, which ${one(needs!, 'comes', 'come')} later or never.`);
  for (const { patch, much } of about('pockets')) lines.push(`${nameOf(patch!)} takes ${much} pockets, more than players have by then.`);
  for (const { patch, from } of about('part')) lines.push(`${nameOf(patch!)} needs something from ${from}, so it can’t come before that.`);
  return lines;
}
const options = <T extends string>(ids: readonly T[], says: (id: T) => string, now: T) => ids.map(id => `<option value="${id}"${id === now ? ' selected' : ''}>${says(id)}</option>`).join('');

/** The page asks so often whether there is a newer build. */
const ASKS_MS = 30_000, PLACE = 'patch-plan-at';
/** Says whether it is open. */
export function patchPlan(): boolean {
  if (TEST !== 'patches' || query.get('step') !== null) return false;
  SEWS.always = true;
  const mine = draft(), box = document.createElement('section'), menu = document.createElement('div'), tips = document.createElement('div');
  let sure = false, busy = false, said = '', picked: ItemId | null = null, dragged: ItemId | null = null;
  box.id = 'patch-plan'; box.setAttribute('aria-label', 'The order of the patches'); menu.className = 'menu'; menu.hidden = true; menu.setAttribute('role', 'dialog');
  const steps = () => mine.plan.steps, stepOf = (id: string | undefined) => steps().find(s => s.id === id)!, homeOf = (patch: ItemId) => steps().find(s => s.patches.includes(patch)) ?? null;
  /** A step that changes isn't approved any more. */
  const changed = (...touched: (PlanStep | null)[]) => { for (const step of touched) if (step) mine.approved.delete(step.id); said = ''; sure = false; keepDraft(mine); draw(); };
  /** Puts a patch into a step before another one, or at its end. null: it is set aside. */
  function move(patch: ItemId, to: PlanStep | null, before: ItemId | null = null) {
    if (patch === before) return;
    const from = homeOf(patch), had = to === from && to ? to.patches.indexOf(patch) : -1;
    if (from) { const i = from.patches.indexOf(patch); from.patches.splice(i, 1); if (i < from.first) from.first--; } else mine.plan.aside.splice(mine.plan.aside.indexOf(patch), 1);
    if (!to) mine.plan.aside.push(patch);
    else {
      const i = before ? to.patches.indexOf(before) : to.patches.length;
      to.patches.splice(i, 0, patch);
      // Among those that open the step it is one of them, as it was if it only moved there.
      if (i < to.first || had >= 0 && i === to.first && had < to.first) to.first++;
      // A step always opens with something.
      if (!to.first) to.first = 1;
    }
    if (from && !from.first && from.patches.length) from.first = 1;
    changed(from, to);
  }
  function shift(step: PlanStep, to: number) { const all = steps(), from = all.indexOf(step); if (to < 0 || to >= all.length || to === from) return; all.splice(from, 1); all.splice(to, 0, step); changed(...all.slice(Math.min(from, to), Math.max(from, to) + 1)); }

  const chip = (item: ItemId, opens: boolean, still = false) => `<button type="button" class="chip${opens ? ' opens' : ''}" data-patch="${item}"${hands.touch ? '' : ` data-tip="${item}"`}${still ? '' : ' draggable="true"'}>${picture(item)}<span>${nameOf(item)}</span></button>`;
  function row(step: PlanStep, at: number, problems: readonly string[]): string {
    const { id } = step, done = mine.approved.has(id), note = mine.comments[id] ?? '', first = step.patches.slice(0, step.first), rest = step.patches.slice(step.first);
    const head = `<header><b class="nr">${at + 1}</b><div><h2>${nameOfStep(id)}</h2><p>${IDEAS[id]}</p></div>${done ? '' : `<span class="moves"><button type="button" data-do="up" aria-label="Move this step up"${at ? '' : ' disabled'}>↑</button><button type="button" data-do="down" aria-label="Move this step down"${at < steps().length - 1 ? '' : ' disabled'}>↓</button></span>`}</header>`;
    const wrong = problems.length ? `<ul class="wrong">${problems.map(p => `<li>${p}</li>`).join('')}</ul>` : '';
    const buttons = `<footer><button type="button" class="play" data-do="play">Play from here</button><button type="button" data-do="approve" aria-pressed="${done}">${done ? 'Approved' : 'Approve'}</button>${done && !note ? '' : `<input data-note maxlength="250" placeholder="Comment for Claude" aria-label="Comment on ${nameOfStep(id)}" value="${note.replace(/[&"<]/g, c => `&#${c.charCodeAt(0)};`)}">`}</footer>`;
    if (done) return `<li class="step done" data-step="${id}">${head}<p class="line">Opens after ${TRIGGERS[step.trigger].short}. ${step.patches.length} patches.</p><div class="chips small">${step.patches.map((p, i) => chip(p, i < step.first, true)).join('')}</div>${wrong}${buttons}</li>`;
    return `<li class="step" data-step="${id}">${head}<div class="sets"><label>Opens when<select data-set="trigger">${options(TRIGGER_IDS, t => TRIGGERS[t].says, step.trigger)}</select></label>${rest.length ? `<label>Then, for each reward<select data-set="comes">${options(COMES_IDS, c => COMES[c], step.comes)}</select></label>` : ''}</div>`
      + `<div class="group"><h3>${first.length > 1 ? 'Together, right away' : 'Right away'}</h3><div class="chips">${first.map(p => chip(p, true)).join('')}</div></div>${rest.length ? `<div class="group"><h3>Later, one at a time</h3><div class="chips">${rest.map(p => chip(p, false)).join('')}</div></div>` : ''}${wrong}${buttons}</li>`;
  }
  function draw() {
    const problems = problemsOf(mine.plan), down = box.scrollTop, done = mine.approved.size, all = steps().length, wrongs = steps().map((_, i) => warnings(problems.filter(p => p.step === i))), bad = wrongs.filter(w => w.length).length;
    box.innerHTML = `<div class="top"><div><h1>The order of the patches</h1><p>${done} of ${all} steps approved.${bad ? ` ${bad === 1 ? '1 step has' : `${bad} steps have`} a warning.` : ''} ${hands.touch ? 'Press a patch to read and move it.' : 'Point at a patch to read it. Click it to move it, or drag it.'}</p></div><div class="acts">${isSuggested(mine.plan) ? '' : `<button type="button" data-do="reset">${sure ? 'Press again to lose your changes' : 'Back to the suggestion'}</button>`}<button type="button" class="send" data-do="send"${busy ? ' disabled' : ''}>${busy ? 'Sending' : copiesInstead() ? 'Copy for Claude' : 'Send to Claude'}</button></div><p class="said" role="status">${said}</p></div>`
      + `<ol>${steps().map((s, i) => row(s, i, wrongs[i]!)).join('')}</ol><section class="aside" data-aside><h2>Set aside</h2><p>${mine.plan.aside.length ? 'Nobody gets these.' : 'Drag a patch here if it shouldn’t come at all.'}</p><div class="chips">${mine.plan.aside.map(p => chip(p, false)).join('')}</div></section>`;
    box.append(menu, tips); box.scrollTop = down;
  }
  function openMenu(patch: ItemId | null) {
    picked = patch; menu.hidden = !patch;
    if (!patch) return;
    const home = homeOf(patch), i = home ? home.patches.indexOf(patch) : -1, opens = home !== null && i < home.first, settled = home !== null && mine.approved.has(home.id);
    menu.innerHTML = `<div class="card"><header>${picture(patch)}<button type="button" data-menu="close" aria-label="Close">✕</button></header>${tipText(patch)}`
      + `<label>Step<select data-to>${steps().map((s, n) => `<option value="${s.id}"${s === home ? ' selected' : ''}>${n + 1}. ${nameOfStep(s.id)}</option>`).join('')}<option value=""${home ? '' : ' selected'}>Set aside</option></select></label>`
      + `${home ? `<button type="button" data-menu="first">${opens ? 'Let it come later' : 'Open the step with it'}</button>` : ''}${settled ? '<p>Changing it takes back your approval of this step.</p>' : ''}</div>`;
    menu.querySelector<HTMLElement>('select')!.focus();
  }
  async function send() {
    if (busy) return;
    if (!canSend()) { said = 'Comments can’t be sent from here.'; draw(); return; }
    busy = true; draw();
    const lines = steps().map((s, i) => `${i + 1}. ${nameOfStep(s.id)}${mine.approved.has(s.id) ? ' (approved)' : ''}: opens after ${TRIGGERS[s.trigger].short}, then ${COMES[s.comes].toLowerCase()}. ${s.patches.map((p, n) => (n < s.first ? `*${nameOf(p)}` : nameOf(p))).join(', ')}.${mine.comments[s.id] ? ` Comment: ${mine.comments[s.id]}` : ''}`);
    const arrived = await sendSetup([`Patch order, ${mine.approved.size} of ${steps().length} approved${isSuggested(mine.plan) ? ', as suggested' : ', changed'}:`, ...lines, ...(mine.plan.aside.length ? [`Set aside: ${mine.plan.aside.map(nameOf).join(', ')}`] : [])].join('\n')).catch(() => false);
    busy = false; said = arrived ? copiesInstead() ? 'Copied. Paste it into the chat with Claude.' : 'Sent. Claude has your order and your comments.' : 'It isn’t sent yet. If a small box asks for the family code, type it there. Otherwise press Send again. Nothing here is lost.'; draw();
  }

  const stepAt = (e: Event) => { const id = (e.target as Element).closest<HTMLElement>('[data-step]')?.dataset.step; return id ? stepOf(id) : null; };
  box.addEventListener('click', e => {
    const at = e.target as Element, step = stepAt(e), what = at.closest<HTMLElement>('[data-do]')?.dataset.do, inMenu = at.closest<HTMLElement>('[data-menu]')?.dataset.menu, patch = at.closest<HTMLElement>('[data-patch]')?.dataset.patch as ItemId | undefined;
    if (at === menu || inMenu === 'close') openMenu(null);
    else if (inMenu === 'first' && picked) {
      const home = homeOf(picked)!, i = home.patches.indexOf(picked), opens = i < home.first;
      home.patches.splice(i, 1);
      if (opens) { home.first = Math.max(1, home.first - 1); home.patches.splice(home.first, 0, picked); } else { home.patches.splice(home.first, 0, picked); home.first++; }
      openMenu(null); changed(home);
    } else if (patch) openMenu(patch);
    else if (what === 'send') void send();
    else if (what === 'reset') { if (!sure) { sure = true; draw(); return; } mine.plan = suggestion(); mine.approved.clear(); changed(); }
    else if (what && step) {
      if (what === 'play') { keepDraft(mine); location.assign(linkTo(mine.plan, steps().indexOf(step))); return; }
      if (what === 'approve') { if (!mine.approved.delete(step.id)) mine.approved.add(step.id); said = ''; keepDraft(mine); draw(); } else shift(step, steps().indexOf(step) + (what === 'up' ? -1 : 1));
    }
  });
  box.addEventListener('change', e => {
    const at = e.target as HTMLSelectElement, step = stepAt(e);
    if (at.matches('[data-to]') && picked) { const patch = picked; openMenu(null); move(patch, at.value ? stepOf(at.value) : null); }
    else if (step && at.dataset.set === 'trigger') { step.trigger = at.value as Trigger; changed(step); } else if (step && at.dataset.set === 'comes') { step.comes = at.value as Comes; changed(step); }
  });
  box.addEventListener('input', e => { const at = e.target as HTMLInputElement, step = stepAt(e); if (!step || !at.matches('[data-note]')) return; if (at.value.trim()) mine.comments[step.id] = at.value; else delete mine.comments[step.id]; keepDraft(mine); });
  // Nothing typed or scrolled here reaches the world behind it.
  box.addEventListener('keydown', e => { if (e.key === 'Escape' && picked) openMenu(null); e.stopPropagation(); });
  for (const type of ['wheel', 'pointerdown'] as const) box.addEventListener(type, e => e.stopPropagation());
  box.addEventListener('dragstart', e => { const patch = (e.target as Element).closest<HTMLElement>('[data-patch]')?.dataset.patch as ItemId | undefined; if (!patch) return; dragged = patch; e.dataTransfer?.setData('text/plain', patch); if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move'; box.classList.add('drags'); });
  const over = () => { box.querySelector('.over')?.classList.remove('over'); };
  box.addEventListener('dragover', e => { const to = (e.target as Element).closest('.step, .aside'); if (!dragged || !to) return; e.preventDefault(); if (!to.matches('.over')) { over(); to.classList.add('over'); } });
  box.addEventListener('dragend', () => { dragged = null; over(); box.classList.remove('drags'); });
  box.addEventListener('drop', e => { const to = (e.target as Element).closest<HTMLElement>('.step, .aside'), before = (e.target as Element).closest<HTMLElement>('[data-patch]')?.dataset.patch as ItemId | undefined; if (!dragged || !to) return; e.preventDefault(); const patch = dragged; dragged = null; box.classList.remove('drags'); move(patch, to.dataset.step ? stepOf(to.dataset.step) : null, to.dataset.step ? before ?? null : null); });
  describeSetup(() => ({ link: linkTo(mine.plan), plan: planText(mine.plan), approved: [...mine.approved], comments: mine.comments }));
  onCopyInstead(draw);
  // In #hud, where the game's tooltips have their looks.
  document.getElementById('hud')!.append(box);
  new Tip(box, tips);
  if (mine.fresh.length || mine.again.length) { keepDraft(mine); said = [mine.fresh.length ? `New in the game since you were here: ${mine.fresh.map(nameOf).join(', ')}.` : '', mine.again.length ? `Something changed in these steps, so approve them again: ${mine.again.map(nameOfStep).join(', ')}.` : ''].filter(Boolean).join(' '); }
  draw();
  box.scrollTop = keptHere.read<number>(PLACE) ?? 0; keptHere.write(PLACE, null);
  // An open page changes to a newer build by itself, because the game's own line about it lies behind this screen. The order is kept in the browser.
  let asked = performance.now(), loading = false;
  const renew = async () => {
    if (loading || document.hidden || busy || picked || dragged || box.contains(document.activeElement) && document.activeElement!.matches('input, select')) return;
    asked = performance.now(); loading = true;
    try {
      const { build, made } = await (await fetch(VERSION, { cache: 'no-store' })).json() as { build: string; made: number };
      if (made > __MADE__ && build !== __BUILD__ && await fetchPage(build) && !busy && !picked && !dragged) { keptHere.write(PLACE, box.scrollTop); location.reload(); }
    } catch { /* the next time */ } finally { loading = false; }
  };
  setInterval(() => { if (performance.now() - asked > ASKS_MS) void renew(); }, 5000);
  document.addEventListener('visibilitychange', () => { void renew(); });
  return true;
}
