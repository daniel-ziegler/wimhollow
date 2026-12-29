// Keeps the classes true that the build makes out of `body:has(…)` and `#hud:has(…)`. scripts/states.ts says why.
const LIST = '__STATES__';

/** Whether there is one. A look at everything on the page takes a while, so whatever begins with an id is looked up by that. */
function finder(about: string): (within: Element) => boolean {
  const either = /^:is\(([^()]*)\)(.*)$/.exec(about), all = either ? either[1]!.split(',').map(one => one.trim() + either[2]!) : [about];
  if (!all.every(one => one.startsWith('#'))) return within => within.querySelector(about) !== null;
  const ways = all.map(one => { const [, id, rest] = /^#([\w-]+)(.*)$/s.exec(one)!; return { id: id!, one, alone: !/[\s>+~](?![^(]*\))/.test(rest!) }; });
  return within => ways.some(({ id, one, alone }) => { const on = document.getElementById(id); return on !== null && within.contains(on) && (alone ? on.matches(one) : within.querySelector(one) !== null); });
}

export function keepStates() {
  if (!LIST.startsWith('[')) return;
  const states = (JSON.parse(LIST) as [string, string, string][]).map(([on, name, about]) => ({ on, name, has: finder(about), was: false }));
  let hud: Element | null = null;
  const look = () => {
    hud ??= document.getElementById('hud');
    for (const s of states) {
      const on = s.on === 'body' ? document.body : hud, is = on !== null && s.has(on);
      if (is !== s.was && on) { s.was = is; on.classList.toggle(s.name, is); }
    }
  };
  // It runs before the next picture, so nobody sees a moment in between.
  new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'id'] });
  look();
}
