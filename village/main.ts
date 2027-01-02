// @ts-nocheck
// One village as a still. ?a=name&w=1280&h=720, and for a closer view tall, r and u (its middle).
const q = new URLSearchParams(location.search), name = q.get('a'), W = +(q.get('w') || 1280), H = +(q.get('h') || 720);
if (['town', 'domes', 'brooks', 'temple', 'ruins'].includes(name)) globalThis.__size = 144;
if (name === 'ruins') { globalThis.__size = 200; globalThis.__ruin = globalThis.__cliff = true; globalThis.__reach = 90; globalThis.__fine = 8192; }
if (name === 'spiritRuins') { globalThis.__size = 200; globalThis.__ruin = true; globalThis.__reach = 90; globalThis.__fine = 8192; }
if (q.has('night')) globalThis.__night = true;
const { draw } = await import('./kit'), { VILLAGES } = await import('./villages'), { town } = await import('./town'), { domes, brooks, temple } = await import('./pair');
const { ruins } = await import('./ruins'), { spiritRuins } = await import('./spirit-ruins');
const make = { ...VILLAGES, town, domes, brooks, temple, ruins, spiritRuins }[name];
window.__png = await draw(A => { const set = make(A); if (q.has('tall')) { set.tall = +q.get('tall'); set.focus = [+q.get('r'), +q.get('u')]; } return set; }, W, H); window.ready = true;
