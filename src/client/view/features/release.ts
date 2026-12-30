// Energy that someone let go with Shift. A Rush is quick yellow sparks that rise around them for as long as it lasts. A Surge sits on the weapon until the right click takes it, also while that is on their back: a blue rim around its own shape, light that runs along it, and drops beside it. A ring runs outward as either begins, and as a Surge goes off.
import * as THREE from 'three';
import type { ReleaseNews } from '../../../rules/features/release';
import type { Energy } from '../../../rules/spirit';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { carriedOn, SIZE } from '../people';
import type { FeatureView, Scene } from './scene';

const COLORS: Record<Energy, { light: string; rim: string }> = { yellow: { light: '#ffe36a', rim: '#f0a63c' }, blue: { light: '#7cc4ff', rim: '#2f7fe0' } };
/** many: how many bits. turns: how often they go around each second. out and low: where, in tiles. rises: how far up they go before they begin again. */
const RUSH = { many: 9, size: 0.07, tall: 1.9, turns: 0.9, out: 0.5, low: 0.15, rises: 1.3 };
/** many: how many drops. rim: how far the light stands out around the weapon, in tiles. runs: how often a drop goes along it each second. off: how far beside it the drops are. */
const SURGE = { many: 6, size: 0.075, rim: 0.075, runs: 0.8, off: 0.12 };
/** The weapon's own shape once more: from behind, and larger, it is the rim, and from the front the light that runs along it. `aOut` is where its ink line goes, which has no gaps at hard edges. */
const shine = (color: string, back: boolean) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: back ? THREE.BackSide : THREE.FrontSide, polygonOffset: !back, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  uniforms: { uColor: { value: new THREE.Color(color).convertLinearToSRGB() }, uGrow: { value: back ? SURGE.rim / SIZE : 0 }, uShown: { value: 0 }, uTime: { value: 0 }, uEnds: { value: new THREE.Vector2(0, 1) }, uBack: { value: back } },
  vertexShader: `attribute vec3 aOut; uniform float uGrow; uniform vec2 uEnds; varying float vAt;
    void main() { vAt = (position.y - uEnds.x) / max(.001, uEnds.y - uEnds.x); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position + aOut / max(length(aOut), 1e-4) * uGrow, 1.); }`,
  fragmentShader: `uniform vec3 uColor; uniform float uShown, uTime; uniform bool uBack; varying float vAt;
    void main() { float runs = smoothstep(.72, 1., fract(vAt * .8 - uTime * 1.1)), beat = .5 + .5 * sin(uTime * 7.);
      gl_FragColor = uBack ? vec4(uColor, (.75 + .25 * beat) * uShown) : vec4(mix(uColor, vec3(1.), runs * .7), (.46 + .16 * beat + .4 * runs) * uShown); }`,
});
const TAU = Math.PI * 2, RING = 420, GOES = 260;
interface Aura { kind: Energy; at: number; ends: number; /** When its ring last began. */ rang: number; group: THREE.Group; bits: THREE.Mesh[]; ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; halo: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; /** What sticks to the weapon. */ on: THREE.Group; shells: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), auras = new Map<number, Aura>(), bit = new THREE.OctahedronGeometry(1);
  const flat = (inner: number, color: string) => { const m = new THREE.Mesh(new THREE.RingGeometry(inner, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false })); m.position.y = 0.08; m.renderOrder = 3; return m; };
  const paints = Object.fromEntries(Object.entries(COLORS).map(([k, c]) => [k, [new THREE.MeshBasicMaterial({ color: k === 'blue' ? '#e4f4ff' : c.light }), new THREE.MeshBasicMaterial({ color: k === 'blue' ? c.light : c.rim })]])) as Record<Energy, [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial]>;
  const drop = (who: number) => { const a = auras.get(who); if (!a) return; group.remove(a.group); for (const m of [a.ring, a.halo]) m.geometry.dispose(); for (const m of [a.ring, a.halo, ...a.shells]) m.material.dispose(); auras.delete(who); };
  /** The light and the drops on their weapon. */
  function charged(a: Aura, who: number, age: number, shown: number) {
    const has = carriedOn.get(who); a.on.visible = !!has; if (!has) return;
    const { shape } = has; if (!shape.boundingBox) shape.computeBoundingBox();
    const { min, max } = shape.boundingBox!, far = max.y - min.y;
    for (const m of a.shells) { m.geometry = shape; const u = m.material.uniforms; u.uShown!.value = shown; u.uTime!.value = age; (u.uEnds!.value as THREE.Vector2).set(min.y, max.y); }
    a.bits.forEach((m, i) => {
      const k = (age * SURGE.runs + i / SURGE.many) % 1, turn = k * TAU * 1.5 + i * 2.4, size = SURGE.size * shown * Math.sin(Math.PI * k) / SIZE, off = SURGE.off / SIZE;
      m.position.set((min.x + max.x) / 2 + Math.sin(turn) * (max.x - min.x + off) / 2, min.y + far * 1.1 * k, (min.z + max.z) / 2 + Math.cos(turn) * (max.z - min.z + off) / 2);
      m.scale.set(size, size * 1.8, size);
    });
  }
  /** Goes where the weapon is, which is worked out after everyone is posed. */
  function stuck(who: number) {
    const on = new THREE.Group(); on.matrixAutoUpdate = false;
    on.updateMatrixWorld = () => { const has = carriedOn.get(who); if (!has) return; has.joint.updateWorldMatrix(true, false); on.matrixWorld.copy(has.joint.matrixWorld); for (const c of on.children) { c.updateMatrix(); c.matrixWorld.multiplyMatrices(on.matrixWorld, c.matrix); } };
    return on;
  }
  return {
    group,
    welcome() { for (const who of [...auras.keys()]) drop(who); },
    news(news) {
      const { by, kind, ms, more, drums, again } = news as unknown as ReleaseNews, now = performance.now(), had = auras.get(by);
      if (ms === 0) { if (had) { had.ends = Math.min(had.ends, now + (kind === 'blue' ? RING : GOES)); if (kind === 'blue') had.rang = now; } return; }
      if (again) { if (had) had.rang = now; fight.note({ t: 'release', who: by, kind, again }); return; }
      if (more && had && ms !== null) { had.ends = now + ms; return; }
      // Your own is shown as you press Shift. What the server says a moment later only corrects it.
      if (had && by === game.you && had.kind === kind && now - had.at < FORETOLD && had.ends > now) { had.ends = ms === null ? Infinity : now + ms; if (drums) had.rang = -1e9; return; }
      drop(by); fight.note({ t: 'release', who: by, kind, again: false });
      const { light, rim } = COLORS[kind], ring = flat(0.86, light), halo = flat(0.8, rim), all = new THREE.Group(), on = stuck(by);
      const bits = Array.from({ length: kind === 'blue' ? SURGE.many : RUSH.many }, (_, i) => { const m = new THREE.Mesh(bit, paints[kind][i % 2]); m.frustumCulled = false; (kind === 'blue' ? on : all).add(m); return m; });
      const shells = kind === 'blue' ? [true, false].map(back => { const m = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(bit, shine(back ? '#3f9fff' : '#56b0ff', back)); m.frustumCulled = false; on.add(m); return m; }) : [];
      halo.visible = kind === 'yellow'; all.add(ring, halo, on); group.add(all);
      auras.set(by, { kind, at: now, ends: ms === null ? Infinity : now + ms, rang: drums ? -1e9 : now, group: all, bits, ring, halo, on, shells });
    },
    frame(now) {
      for (const [who, a] of auras) {
        const person = game.people.get(who);
        if (!person || now >= a.ends) { drop(who); continue; }
        const { x, z } = person.shown, age = (now - a.at) / 1000, flares = a.kind === 'blue' && a.ends === Infinity && a.rang > a.at ? Math.max(0, 1 - (now - a.rang) / RING) : 0, shown = (1 + 0.8 * flares) * Math.min(1, age * 6) * Math.min(1, (a.ends - now) / GOES), run = Math.min(1, (now - a.rang) / RING);
        a.ring.position.set(x, 0.08, z); a.ring.visible = run < 1; a.ring.scale.setScalar(0.4 + 1.9 * (1 - (1 - run) ** 3)); a.ring.material.opacity = 0.9 * (1 - run * run);
        if (a.kind === 'blue') { charged(a, who, age, shown); continue; }
        a.halo.position.set(x, 0.08, z); a.halo.scale.setScalar(0.62 + 0.03 * Math.sin(age * 7)); a.halo.material.opacity = 0.75 * shown;
        a.bits.forEach((m, i) => {
          const k = (age * 0.9 + i / RUSH.many) % 1, turn = age * RUSH.turns * TAU + i / RUSH.many * TAU, size = RUSH.size * shown * Math.sin(Math.PI * k);
          m.position.set(x + Math.sin(turn) * RUSH.out, RUSH.low + k * RUSH.rises, z + Math.cos(turn) * RUSH.out);
          m.scale.set(size, size * RUSH.tall, size); m.rotation.y = turn;
        });
      }
    },
  };
}
/** So many milliseconds later the server's own news may come. No cooldown is shorter. */
const FORETOLD = 1500;
export const release = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
