import { CAMP_SITES, entranceOf } from '../../src/rules/camps-land';
import { stoneFor } from '../../src/rules/waystones';
import { World } from '../../src/rules/world';
import { LANDS, WORLDS } from '../../src/rules/lands';
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { densOf } from '../../src/rules/features/combat';
import { quiet, random } from './camp-fight';
console.log(WORLDS);
for (const w of Object.keys(LANDS)) { if (!/divid|camp/.test(w)) continue; const land = (new World(LANDS[w as never]() as never)).land; for (const c of CAMP_SITES) { const s = stoneFor(land, c), e = entranceOf(c); console.log(w, c.id, s && Math.round(Math.hypot(s.x - e.x, s.z - e.z)), s && Math.round(Math.hypot(s.x - c.x, s.z - c.z))); } }
const a = new Adventure(new World(LANDS[WORLDS.divided]() as never), NEW_ADVENTURE, { now: () => 1e12, random: random(3), ...quiet() } as never, true, true);
const d = densOf(a).all.map(h => { const s = stoneFor(a.land, h); return s ? Math.hypot(s.x - h.x, s.z - h.z) : null; }).filter(x => x !== null).sort((x, y) => x! - y!) as number[]; console.log('homes', d.length, [0.1, 0.25, 0.5, 0.75, 0.9].map(q => Math.round(d[Math.floor(q * d.length)]!)));
