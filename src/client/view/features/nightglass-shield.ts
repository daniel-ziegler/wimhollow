// The light in the Nightglass Shield: one crack for each hit its owner took, on the shield wherever it is drawn, and what happens as all of it comes out. Its ghosts are in nightglass-ghosts.ts.
// Its moves are in combat.ts, its shape in view/gear/nightglass-shield.ts, and the rules in rules/features/nightglass-shield.ts.
import { NIGHT_LIGHT } from '../../makings/nightglass';
import * as THREE from 'three';
import type { Element } from '../../../rules/features/build';
import { CRACKS, type NightglassNews } from '../../../rules/features/nightglass-shield';
import { clamp, smooth } from '../../../rules/numbers';
import { moveIn, WEAPONS } from '../../../rules/features/combat';
import { fightOf, msOf, type Swing } from '../../fight';
import type { Game } from '../../game';
import { fourOf } from '../../makings/mix';
import { hush, share } from '../../others';
import { tuned } from '../../tune';
import { crack } from '../gear/nightglass-shield';
import { carriedOn, onShield } from '../people';
import { tintOf } from '../wind/looks';
import { airOf, type RibbonPoint } from '../wind/wind';
import { chargeOf, ghosts } from './nightglass-ghosts';
import type { FeatureView, Scene } from './scene';

const LOOKS = tuned('nightglass_shield', 'Light in the cracks', { strong: 0.62, wide: 2.6, flash: 260, beams: 1.5 }, { strong: ['Light around them', 0, 1], wide: ['Width of that light', 1, 5], flash: ['How long a new one flares, ms', 60, 800], beams: ['Height of the burst, tiles', 0.3, 3] });
/** The light inside without an element: from its edge to its core. */
const INSIDE = NIGHT_LIGHT;
const colorsOf = (e: Element | null): readonly [number, number, number] => { if (!e) return INSIDE; const [deep, middle, , core] = fourOf(e); return [deep, middle, core]; };

/** The front of air that a shove pushes ahead: how far it gets, in tiles, and how long it is there. */
const GUST = { far: 2.35, ms: 210 };
/** The one of the huge bash at the end: as far as that hits, and much broader. */
const STORM = { far: 3.1, ms: 300 }, LAST = WEAPONS.nightglass_shield.moves.length - 1;

interface Worn { group: THREE.Group; cores: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[]; glows: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[]; many: number; came: number[]; outAt: number; had: number }
interface Beam { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; at: number; dir: number; x: number; z: number; far: number; ms: number }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), worn = new Map<number, Worn>(), spirits = ghosts(game);
  group.add(spirits.group);
  /** Whose air has been pushed already. */
  const pushed = new WeakSet<Swing>();
  let gusts: { at: number; x: number; z: number; dir: number; by: number; huge: boolean }[] = [];
  let beams: Beam[] = [], shapes: { cores: THREE.BufferGeometry[]; glows: THREE.BufferGeometry[]; beam: THREE.BufferGeometry } | null = null;
  const made = () => {
    if (shapes) return shapes;
    const all = Array.from({ length: CRACKS.most }, (_, i) => i);
    // A shard of light: broad at the ground, pointed at its end, and leaning out.
    const beam = new THREE.ConeGeometry(0.11, 1, 4, 1).translate(0, 0.5, 0).scale(1, 1, 0.45);
    return shapes = { cores: all.map(i => onShield(crack(i))), glows: all.map(i => onShield(crack(i, LOOKS.wide))), beam };
  };
  const wornBy = (who: number): Worn => {
    const had = worn.get(who); if (had) return had;
    const { cores, glows } = made(), on = new THREE.Group(); on.matrixAutoUpdate = false;
    const paint = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
    const w: Worn = { group: on, cores: cores.map(shape => new THREE.Mesh(shape, paint(INSIDE[2], 1))), glows: glows.map(shape => new THREE.Mesh(shape, paint(INSIDE[1], LOOKS.strong))), many: 0, came: [], outAt: -1e9, had: 0 };
    for (const m of w.glows) { m.renderOrder = 4; on.add(m); }
    for (const m of w.cores) { m.renderOrder = 5; on.add(m); }
    // Where the shield is stands only once everyone is posed.
    on.updateMatrixWorld = () => { const has = carriedOn.get(who); if (!has) return; has.joint.updateWorldMatrix(true, false); on.matrixWorld.copy(has.joint.matrixWorld); for (const c of on.children) c.matrixWorld.copy(on.matrixWorld); };
    on.visible = false; group.add(on); worn.set(who, w); return w;
  };
  const gone = (who: number) => { const w = worn.get(who); if (!w) return; group.remove(w.group); for (const m of [...w.cores, ...w.glows]) m.material.dispose(); worn.delete(who); };
  return {
    group,
    welcome() { spirits.welcome(); for (const who of [...worn.keys()]) gone(who); for (const b of beams) { group.remove(b.mesh); b.mesh.material.dispose(); } beams = []; },
    news(news) {
      const m = news as NightglassNews, now = performance.now(), air = airOf(game);
      if (m.t === 'cracks') {
        const w = wornBy(m.by), at = game.people.get(m.by)?.shown;
        if (m.fresh) w.came[m.many - 1] = now;
        w.many = m.many;
        if (m.fresh && at) fight.note({ t: 'cracks', by: m.by, x: at.x, z: at.z, dir: 0, n: m.many });
      } else if (m.t === 'bursts') {
        const w = wornBy(m.by), much = m.many / CRACKS.most, [, middle, core] = colorsOf(m.element); w.had = w.many || m.many; w.many = 0; w.outAt = now;
        hush(m.by !== game.you);
        air.burst({ x: m.x, z: m.z, far: m.far, from: 0.3, at: now, ends: now + 240 + 80 * much, ...(m.element && { element: m.element }), high: 0.5 + 0.4 * much, by: { x: m.x, z: m.z }, tint: tintOf('nightglass_shield', m.element) });
        const count = 5 + 3 * m.many, turn = Math.random() * 6;
        for (let i = 0; i < count; i++) {
          const mesh = new THREE.Mesh(made().beam, new THREE.MeshBasicMaterial({ color: i % 3 ? middle : core, transparent: true, depthWrite: false })); mesh.renderOrder = 7; mesh.visible = false; group.add(mesh);
          beams.push({ mesh, at: now + (i % 3) * 22, dir: turn + i / count * Math.PI * 2 + (Math.random() - 0.5) * 0.25, x: m.x, z: m.z, far: m.far * (0.6 + 0.35 * Math.random()), ms: 280 + 140 * much });
        }
        hush(false);
        fight.note({ t: 'lets-out', by: m.by, x: m.x, z: m.z, dir: 0, n: m.many });
      } else spirits.news(m, now);
    },
    frame(now) {
      spirits.frame(now);
      // The face of it pushes the air ahead in the bash.
      for (const [who, swing] of fight.swings) {
        if (swing.weapon !== 'nightglass_shield' || swing.move !== 2 && swing.move !== LAST || pushed.has(swing) || msOf(swing, now) < moveIn(swing.weapon, swing.move).contact - 25) continue;
        pushed.add(swing); const at = game.people.get(who)?.shown; if (!at || !fight.busy(who, now) || fight.down.has(who)) continue;
        gusts.push({ at: now, x: at.x + Math.sin(swing.dir) * 0.3, z: at.z + Math.cos(swing.dir) * 0.3, dir: swing.dir, by: who, huge: swing.move === LAST });
      }
      gusts = gusts.filter(g => now - g.at < (g.huge ? STORM : GUST).ms);
      for (const g of gusts) {
        const way = g.huge ? STORM : GUST, big = g.huge ? 1.8 : 1, q = clamp((now - g.at) / way.ms), goes = 1 - (1 - q) ** 2.6, r = 0.55 + (way.far - 0.55) * goes, half = (g.huge ? 0.8 : 0.6) + 0.25 * goes;
        hush(g.by !== game.you);
        // One broad front, and a thinner one that comes after it.
        for (const [back, wide, strong] of g.huge ? [[0, 0.34, 1], [0.34, 0.16, 0.85], [0.8, 0.12, 0.7]] as const : [[0, 0.34, 1], [0.34, 0.14, 0.75]] as const) {
          const points: RibbonPoint[] = [], parts = 18, far = Math.max(0.3, r - back * goes);
          for (let i = 0; i <= parts; i++) { const s = i / parts, a = g.dir + (s * 2 - 1) * half * (1 - back * 0.5); points.push({ p: new THREE.Vector3(g.x + Math.sin(a) * far, 0.55, g.z + Math.cos(a) * far), gone: s * 2 * half * far, age: 0.15 + 0.75 * q, wide: wide * big * Math.sin(Math.PI * clamp(0.03 + 0.94 * s)) ** 0.8 * (1 - 0.55 * q) }); }
          airOf(game).ribbon(points, strong * (1 - smooth(clamp((q - 0.55) / 0.45))), 0.3 + back, tintOf('nightglass_shield', null));
        }
        hush(false);
      }
      for (const [who, swing] of fight.swings) if (chargeOf(swing, msOf(swing, now)) > 0 && fight.busy(who, now)) wornBy(who);
      for (const [who, w] of [...worn]) {
        const person = game.people.get(who); if (!person) { gone(who); continue; }
        const out = clamp((now - w.outAt) / 200), left = out < 1 ? w.had : 0, swing = fight.swings.get(who), charge = swing && fight.busy(who, now) && !fight.down.has(who) ? chargeOf(swing, msOf(swing, now)) : 0;
        // While they wind up for the huge bash, one crack after the other fills with light, and all of them blaze before it sets off.
        const filled = charge * 1.25 * CRACKS.most;
        w.group.visible = person.holds === 'nightglass_shield' && carriedOn.has(who) && (w.many > 0 || left > 0 || charge > 0);
        if (!w.group.visible) continue;
        hush(who !== game.you);
        const full = w.many === CRACKS.most, beats = full ? 0.8 + 0.2 * Math.sin(now / 75) : 0.92 + 0.08 * Math.sin(now / 260);
        for (let i = 0; i < CRACKS.most; i++) {
          const fills = clamp(filled - i), is = i < w.many || fills > 0, was = !is && i < left, flares = is ? 1 - smooth(clamp((now - (w.came[i] ?? -1e9)) / LOOKS.flash)) : 0;
          w.cores[i]!.visible = w.glows[i]!.visible = is || was;
          w.cores[i]!.material.opacity = was ? 1 - out : i < w.many ? 1 : fills;
          w.glows[i]!.material.opacity = Math.min(1, (was ? 1 - out : LOOKS.strong * beats * (full ? 1.25 : 1) * (i < w.many ? 1 : fills) + flares + 0.6 * fills * charge)) * Math.max(0.5, share());
          w.glows[i]!.material.color.setHex(INSIDE[1]).lerp(WHITE, Math.max(flares * 0.8, 0.85 * fills * charge));
        }
      }
      hush(false);
      beams = beams.filter(b => {
        const q = (now - b.at) / b.ms; if (q >= 1) { group.remove(b.mesh); b.mesh.material.dispose(); return false; }
        b.mesh.visible = q >= 0; if (q < 0) return true;
        const goes = 1 - (1 - q) ** 2.4, far = 0.35 + (b.far - 0.35) * goes, tall = LOOKS.beams * Math.sin(Math.PI * Math.min(1, 0.18 + q * 0.82)) ;
        b.mesh.position.set(b.x + Math.sin(b.dir) * far, 0.05, b.z + Math.cos(b.dir) * far);
        b.mesh.rotation.set(0.75, b.dir, 0, 'YXZ'); b.mesh.scale.set(1.3 * (1 - 0.5 * q), Math.max(0.01, tall), 1.3 * (1 - 0.5 * q));
        b.mesh.material.opacity = 1 - smooth(clamp((q - 0.55) / 0.45));
        return true;
      });
    },
  };
}
const WHITE = new THREE.Color(0xffffff);
export const nightglassShield = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
