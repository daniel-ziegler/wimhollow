import { draw } from './engine.js';
const q = new URLSearchParams(location.search), W = +(q.get('w') || 1280), H = +(q.get('h') || 720);
const { make } = await import(/* @vite-ignore */ `./biome-${q.get('b')}.js`), t = performance.now(), scene = make(q);
if (q.get('close')) { const [u, v, tall] = q.get('close').split(',').map(Number); scene.middle = [u, v]; scene.tall = tall; delete scene.bake; }
const c = await draw(scene, W, H, +(q.get('s') || 2)); window.__png = c.toDataURL('image/png'); window.__info.ms = performance.now() - t; window.ready = true;
