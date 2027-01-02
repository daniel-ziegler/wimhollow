// Keeps the classes true that the build makes out of `body:has(…)` and `#hud:has(…)`. scripts/states.ts says why.
const LIST = '__STATES__';

/** The parts of a list such as `#goals.clear, #boss-bar:not([hidden])`, but not those of a list in brackets. */
export const listed = (about: string): string[] => about.split(/,(?![^(]*\))/).map(part => part.trim());
/** Whether there is one. A look at everything on the page takes a while, so whatever begins with an id is looked up by that. */
export function finder(about: string): (within: Element) => boolean {
  const all = listed(about).flatMap(part => { const either = /^:is\(([^()]*)\)(.*)$/.exec(part); return either ? either[1]!.split(',').map(one => one.trim() + either[2]!) : [part]; });
  if (!all.every(one => one.startsWith('#'))) return within => within.querySelector(about) !== null;
  const ways = all.map(one => { const [, id, rest] = /^#([\w-]+)(.*)$/s.exec(one)!; return { id: id!, one, alone: !/[\s>+~](?![^(]*\))/.test(rest!), beside: /[+~]/.test(rest!) }; });
  return within => ways.some(({ id, one, alone, beside }) => { const on = document.getElementById(id); return on !== null && within.contains(on) && (alone ? on.matches(one) : (beside ? within : on).querySelector(one) !== null); });
}

export function keepStates() {
  if (!LIST.startsWith('[')) return;
  const list = JSON.parse(LIST) as [string, string, string][], names = new Set(list.flatMap(([, , about]) => [...about.matchAll(/[.#]([\w-]+)/g)].map(m => m[1]!)));
  const states = list.map(([on, name, about]) => ({ on, name, has: finder(about), was: false }));
  let hud: Element | null = null;
  const look = () => {
    hud ??= document.getElementById('hud');
    for (const s of states) {
      const on = s.on === 'body' ? document.body : s.on === ':root' ? document.documentElement : hud, is = on !== null && s.has(on);
      if (is !== s.was && on) { s.was = is; on.classList.toggle(s.name, is); }
    }
  };
  /** Whether a change can matter to any of them. In a fight numbers and bars change all the time, with words and classes that none of them speaks of. */
  const matters = ({ type, target, attributeName, oldValue, addedNodes, removedNodes }: MutationRecord) => {
    if (type === 'childList') return [...addedNodes, ...removedNodes].some(n => n instanceof Element);
    const on = target as Element;
    if (attributeName !== 'class') return true;
    const before = new Set(oldValue?.split(/\s+/)), now = on.classList;
    for (const name of before) if (names.has(name) && !now.contains(name)) return true;
    for (const name of now) if (names.has(name) && !before.has(name)) return true;
    return false;
  };
  // It runs before the next picture, so nobody sees a moment in between.
  new MutationObserver(all => { if (all.some(matters)) look(); }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeOldValue: true, attributeFilter: ['class', 'hidden', 'id'] });
  look();
}
