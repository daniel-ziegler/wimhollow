// @ts-nocheck
// One cave as a still. ?a=roots|vault|crystal|guardian&w=1280&h=720
const q = new URLSearchParams(location.search), name = q.get('a').split('_')[0], W = +(q.get('w') || 1280), H = +(q.get('h') || 720);
const { LOOKS } = await import('./cave-looks');
globalThis.__size = 96; globalThis.__ruin = true; globalThis.__reach = 24; globalThis.__fine = 4096; globalThis.__night = true; globalThis.__lamps = 90; globalThis.__cave = LOOKS[name];
globalThis.__state = q.get('s') ?? 'shut'; globalThis.__slabs = !q.has('bare');
const { draw } = await import('./kit'), { CAVES } = await import('./caves');
window.__png = await draw(A => { const set = CAVES[name](A); if (q.has('tall')) { set.tall = +q.get('tall'); set.focus = [+q.get('r'), +q.get('u') + set.up]; } return set; }, W, H); window.ready = true;
