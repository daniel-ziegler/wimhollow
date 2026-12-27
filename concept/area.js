// Makes one of the mountain's areas ready to be drawn into pictures: see bake.js.
import { baker } from './bake.js';
import { AREAS } from './picture.js';
export const area = (g, name, more = {}) => Object.assign(g.scene, more, { span: [name === 'lake' ? 24 : 26, name === 'pillars' ? -18 : -15.5, name === 'lake' ? 25 : name === 'pillars' ? 10 : 15.5], middle: [0, 0], bake: baker({ area: AREAS[name], height: g.height, brink: g.brink, solid: g.solid, spans: g.spans, levels: g.levels, pool: g.pool, snowAt: g.snowAt, water: g.scene.water }) });
