// The Moonwood Harp in the world: its light, which builds up in the strings until they let go of a note, its notes, which bounce from one to the next with a tail behind them, small ones around everybody who feels a song, a sign over whoever goes on to another song, and the lines of music that swirl out with the right click after Shift.
// Each song has its own note and color (client/songs.ts), so everybody sees which one is played. An element in the harp colors the tail. The rules are in rules/features/harp.ts.
import * as THREE from 'three';
import type { Element } from '../../../rules/features/build';
import { moveIn, WEAPONS } from '../../../rules/features/combat';
import type { HarpNews } from '../../../rules/features/harp';
import { clamp, smooth } from '../../../rules/numbers';
import { SONG, SONGS } from '../../../rules/songs';
import { fightOf, msOf } from '../../fight';
import type { Game } from '../../game';
import { fourOf } from '../../makings/mix';
import { DREAM_TIME } from '../ink';
import { hush, inFight, share } from '../../others';
import { legible, YOU } from '../../legible';
import { Ribbon } from '../../pack/vine';
import { feelsNow, playsNow, songIn, SONG_LOOKS, whoFeels } from '../../songs';
import { tuned } from '../../tune';
import { onBlade } from '../people';
import type { Pose } from '../../game';
import type { FeatureView, Scene } from './scene';

const LOOKS = tuned('moonwood_lantern', 'Notes that bounce', { size: 0.86, tail: 420, wide: 0.06, high: 0.16, bends: 0.05, around: 0.36, halo: 1.5, shine: 1 }, { size: ['Size of a note, tiles', 0.1, 1.5], tail: ['How long its tail is, ms', 40, 500], wide: ['Width of its tail', 0.02, 0.4], high: ['How high it bounces between two', 0, 2.5], bends: ['How far it swings to the side', 0, 1.5], around: ['Notes around whoever feels a song', 0, 0.8], halo: ['Light around the harp in a hand', 0, 3], shine: ['How bright the strings and the wood get', 0, 2] });
const WALKS = tuned('moonwood_lantern', 'Walking', { walks: WEAPONS.moonwood_lantern.walks }, { walks: ['Walking speed while you play', 0, 1] }, () => { Object.assign(WEAPONS.moonwood_lantern, { walks: WALKS.walks }); });
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
type Three = readonly [string, string, string];
const tailOf = (song: number, e: Element | null): Three => { if (!e) { const { color, pale } = SONG_LOOKS[song]!; return [color, pale, '#ffffff']; } const [deep, middle, , core] = fourOf(e); return [hex(deep), hex(middle), hex(core)]; };
/** From the camera into the world. */
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ')));
/** To the right on the screen. */
const EYE_SIDE = new THREE.Vector3(1, 0, 0).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ')));
const TAU = Math.PI * 2;

const canvasOf = (wide: number, tall: number, draw: (pen: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = wide; c.height = tall; draw(c.getContext('2d')!); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; return map; };
/** The picture of a note has room for its light, so it is drawn this much bigger than the note is. */
const ROOM = 2;
/** A note of a song or another of its shapes, all light: nearly white, with its color around it. A little of its deep color far out makes it show on bright grass too. There is no ink on it: Tobias wants the notes to look ethereal. */
function stamp(pen: CanvasRenderingContext2D, song: number, x: number, y: number, size: number, shape: 'note' | 'sign' | 'broken' = 'note') {
  const { color, pale, deep, tilt } = SONG_LOOKS[song]!, path = new Path2D(SONG_LOOKS[song]![shape]);
  pen.save(); pen.translate(x, y); pen.scale(size / 48, size / 48); if (shape !== 'note') { pen.translate(24, 24); pen.rotate(tilt * Math.PI / 180); pen.translate(-24, -24); } pen.lineJoin = 'round';
  pen.fillStyle = pen.strokeStyle = color; pen.lineWidth = 3;
  for (const [far, tone, times] of [[size * 0.3, deep, 1], [size * 0.2, color, 2], [size * 0.07, pale, 1]] as const) { pen.shadowBlur = far; pen.shadowColor = tone; for (let i = 0; i < times; i++) pen.fill(path, 'evenodd'); }
  pen.shadowBlur = 0; const g = pen.createLinearGradient(0, 4, 0, 44); g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, pale); g.addColorStop(1, color);
  // A sign has to be read. A note is more like mist with light in it: what was filled for its glow is taken out again, and only part of it comes back, a little less toward the bottom.
  if (shape === 'note') { pen.globalCompositeOperation = 'destination-out'; pen.globalAlpha = 0.7; pen.fillStyle = '#000'; pen.fill(path, 'evenodd'); pen.globalCompositeOperation = 'source-over'; const mist = pen.createLinearGradient(0, 2, 0, 46); mist.addColorStop(0, '#ffffffff'); mist.addColorStop(0.5, `${pale}e0`); mist.addColorStop(1, `${pale}b0`); pen.globalAlpha = 1; pen.shadowBlur = size * 0.05; pen.shadowColor = pale; pen.fillStyle = mist; pen.fill(path, 'evenodd'); }
  else { pen.stroke(path); pen.fillStyle = g; pen.fill(path, 'evenodd'); }
  pen.restore();
}
const noteMap = (song: number) => canvasOf(192, 192, pen => stamp(pen, song, 48, 48, 96));
/** What the song does to whoever it comes to, see `sign` and `broken` in client/songs.ts. */
const worksMap = (song: number, broken: boolean) => canvasOf(192, 192, pen => stamp(pen, song, 48, 48, 96, broken ? 'broken' : 'sign'));
/** What the song does and what it is called, over you as you change to it. Over a friend it shows without the name: with two or three harps those words lay over the fight all the time. */
const signMap = (song: number) => canvasOf(420, 210, pen => {
  stamp(pen, song, 150, 6, 116, 'sign'); pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineJoin = 'round'; pen.font = `700 48px Fredoka, ${getComputedStyle(document.body).fontFamily || 'sans-serif'}`;
  pen.shadowColor = SONG_LOOKS[song]!.deep; pen.shadowBlur = 16; pen.lineWidth = 5; pen.strokeStyle = SONG_LOOKS[song]!.deep; for (let i = 0; i < 3; i++) pen.strokeText(SONGS[song]!.name, 210, 168); pen.shadowBlur = 0; pen.fillStyle = '#fff'; pen.fillText(SONGS[song]!.name, 210, 168);
});

type V = THREE.Vector3;
interface Fly { by: number; song: number; ribbon: Ribbon; sprite: THREE.Sprite; from: V; to: V; who: number | null; foe: number | null; at: number; ms: number; side: number; was: { at: number; p: V }[]; ended: number; sizes: number; /** When the strings let go of it. */ left: number }
/** The light in a harp: its strings, and its wood, which glows wider and fainter. Each runs through a few places on it, as in gear/harp.ts: to the side and along. */
interface Shine { song: number; lines: Ribbon[] }
const STRINGS: readonly (readonly [side: number, along: number])[][] = [[[0.08, 0.44], [0.08, 1.11]], [[0.16, 0.54], [0.16, 1.09]], [[0.24, 0.65], [0.24, 1]], [[0.32, 0.77], [0.32, 0.96]]];
const FRAME: readonly (readonly [side: number, along: number])[][] = [[[0, 0.1], [-0.045, 0.6], [-0.03, 0.95], [0.02, 1.12], [0.13, 1.14], [0.24, 1.02], [0.36, 0.97], [0.49, 1.06]], [[-0.01, 0.3], [0.16, 0.5], [0.33, 0.76], [0.49, 1.06]]];
/** After a note has left, the light goes out of the harp again in so many milliseconds. */
const FADES = 320;
/** A plucked string of light that goes after a note as it leaves, bowed forward in the middle. */
interface Pluck { ribbon: Ribbon; from: V; way: number; wide: number; far: number; at: number; by: number }
/** What the song does, as it jumps out of somebody it came to: up from a friend, and broken and down again from an enemy. */
interface Works { sprite: THREE.Sprite; who: number | null; foe: number | null; x: number; z: number; side: number; big: boolean; at: number; by: number }
/** Lines of music that swirl out from somebody, with notes on them: three arms of light with open ends, never a closed ring. */
interface Swirl { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; notes: { sprite: THREE.Sprite; arm: number; u: number; line: number }[]; x: number; z: number; far: number; at: number; ms: number; by: number }
/** reach: how far around each arm goes, in radians. inner: where it begins, as a share of how far it ends. gap: between two lines, as a share of how far out they are, and at most `wide` tiles. */
const STAFF = { arms: 3, reach: 2.5, inner: 0.62, gap: 0.04, wide: 0.2, turns: 1.1, waves: 0.07, high: 0.4 };
/** How far out the middle line of an arm is, at `u` from 0 to 1 along it, when its end is `far` out. The shader does the same. */
const staffAt = (u: number, far: number, s: number) => far * (STAFF.inner + (1 - STAFF.inner) * u + STAFF.waves * Math.sin(u * 8 - s * 9));
const swirlPaint = (song: number) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uFar: { value: 1 }, uSize: { value: 1 }, uTurn: { value: 0 }, uTime: { value: 0 }, uShows: { value: 1 }, uColor: { value: new THREE.Color(SONG_LOOKS[song]!.color) }, uPale: { value: new THREE.Color(SONG_LOOKS[song]!.pale) } },
  vertexShader: 'varying vec2 vAt; uniform float uSize; void main() { vAt = position.xy*uSize; gl_Position = projectionMatrix*modelViewMatrix*vec4(vAt, 0., 1.); }',
  fragmentShader: /* glsl */`varying vec2 vAt; uniform float uFar, uTurn, uTime, uShows; uniform vec3 uColor, uPale;
void main() {
  float r = length(vAt), a = atan(vAt.x, -vAt.y) - uTurn, each = ${(TAU / STAFF.arms).toFixed(5)}, glow = 0., core = 0.;
  // An arm reaches past the beginning of the next one, so each place looks at two of them.
  float first = mod(a, each);
  for (int i = 0; i < 2; i++) {
    float u = (first + float(i)*each)/${STAFF.reach.toFixed(2)}; if (u >= 1.) continue;
    float ends = smoothstep(0., .3, u)*(1. - smoothstep(.72, 1., u)), gap = min(${STAFF.wide.toFixed(3)}, uFar*${STAFF.gap.toFixed(3)})*(.3 + .7*sin(3.1416*u));
    float off = r - uFar*(${STAFF.inner.toFixed(2)} + ${(1 - STAFF.inner).toFixed(2)}*u + ${STAFF.waves.toFixed(3)}*sin(u*8. - uTime*9.)), near = abs(off - clamp(floor(off/gap + .5), -2., 2.)*gap), px = fwidth(r);
    core = max(core, ends*(1. - smoothstep(.012, .012 + px*1.2, near))); glow = max(glow, ends*(.6*exp(-near*near/.0022) + .42*exp(-off*off/(gap*gap*6.))));
  }
  gl_FragColor = vec4(mix(uColor, mix(uPale, vec3(1.), .45), core), clamp(max(core, glow), 0., 1.)*uShows);
  #include <colorspace_fragment>
}` });

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), flies = new Map<number, Fly>(), notes: THREE.Texture[] = [], names: THREE.Texture[] = [];
  const mapOf = (song: number) => notes[song] ??= noteMap(song);
  /** Those around people, taken again for each picture. */
  const small: THREE.Sprite[] = [];
  /** The light around each harp that somebody holds, in the color of their song. */
  const halos = new Map<number, THREE.Sprite>(), shines = new Map<number, Shine>();
  let halo: THREE.Texture | null = null;
  let signs: { sprite: THREE.Sprite; at: number; who: number; named: boolean }[] = [], swirls: Swirl[] = [], plucks: Pluck[] = [], works: Works[] = [];
  /** What each played last. */
  const last = new Map<number, number>();
  const spriteOf = (map: THREE.Texture, order: number) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false })); s.renderOrder = order; group.add(s); return s; };
  const away = (s: THREE.Sprite) => { group.remove(s); s.material.dispose(); };
  const drop = (id: number, f: Fly) => { group.remove(f.ribbon.mesh); f.ribbon.dispose(); away(f.sprite); flies.delete(id); };
  const gone = (r: Ribbon) => { group.remove(r.mesh); r.dispose(); };
  /** How much light is in somebody's harp, from 0 to 1, and how long ago the strings let go, in milliseconds. It gathers until a hand crosses them. */
  const builds = (who: number, now: number) => {
    const s = fight.swings.get(who); if (!s || s.weapon !== 'moonwood_lantern') return { light: 0, since: Infinity, big: false };
    const ms = msOf(s, now), { contact } = moveIn(s.weapon, s.move), big = s.move > 1, top = big ? 1 : 0.8;
    return ms < contact ? { light: top * smooth(clamp(ms / contact)) ** 1.4, since: Infinity, big } : { light: top * (1 - smooth(clamp((ms - contact) / FADES))), since: ms - contact, big };
  };
  const ORIGIN = new THREE.Vector3(), UP = new THREE.Vector3(), SIDE = new THREE.Vector3();
  const shine = (p: { id: number; shown: { x: number; z: number; facing: number }; pose: Pose }, song: number, now: number, ready: boolean) => {
    const { light, since, big } = builds(p.id, now), much = Math.max(light, ready ? 0.45 + 0.1 * Math.sin(now / 160) : 0) * LOOKS.shine;
    let own = shines.get(p.id); if (own && own.song !== song) { for (const r of own.lines) gone(r); own = undefined; }
    if (!own) { const { color, pale } = SONG_LOOKS[song]!; own = { song, lines: [...STRINGS, ...FRAME].map((_, i) => { const r = new Ribbon(i < STRINGS.length ? [color, pale, '#ffffff'] : [color, color, pale], 9, 14); group.add(r.mesh); return r; }) }; shines.set(p.id, own); }
    onBlade(p.shown, p.pose, 0, ORIGIN); onBlade(p.shown, p.pose, 1, UP).sub(ORIGIN); onBlade(p.shown, p.pose, 0, SIDE, 1).sub(ORIGIN);
    // The strings swing after the hand has crossed them, one after the other.
    for (const [i, way] of [...STRINGS, ...FRAME].entries()) {
      const r = own.lines[i]!, string = i < STRINGS.length, last = way.length - 1, late = since - i * 18, swings = string && late > 0 && late < FADES * 1.4 ? (big ? 0.085 : 0.06) * (1 - late / (FADES * 1.4)) * Math.sin(late / 13) : 0;
      if (much < 0.02) { r.mesh.visible = false; continue; }
      r.show(t => { const k = Math.min(last - 1e-6, t * last), n = Math.floor(k), a = way[n]!, b = way[n + 1]!, f = k - n; return ORIGIN.clone().addScaledVector(SIDE, a[0] + (b[0] - a[0]) * f + swings * Math.sin(Math.PI * t)).addScaledVector(UP, a[1] + (b[1] - a[1]) * f); }, 0, 1, t => string ? 0.018 + 0.03 * much : (0.05 + 0.07 * much) * (0.55 + 0.45 * Math.sin(Math.PI * t)), EYE);
      r.mesh.material.opacity = share() * clamp(string ? 0.25 + much : much * 0.5);
    }
  };
  /** The strings let go of a note: one bowed line of light goes after it, wider for the big one. Only one, so that nobody takes them for more notes. */
  const pluck = (song: number, from: V, way: number, big: boolean, by: number) => {
    const { color, pale } = SONG_LOOKS[song]!;
    const ribbon = new Ribbon([color, pale, '#ffffff'], 9, 16); ribbon.mesh.visible = false; group.add(ribbon.mesh); plucks.push({ ribbon, from: from.clone(), way, wide: big ? 0.66 : 0.46, far: big ? 1.5 : 1.05, at: performance.now(), by });
  };
  const flat = new THREE.PlaneGeometry(2, 2);
  const swirl = (song: number, x: number, z: number, far: number, ms: number, many: number, by: number) => {
    const mesh = new THREE.Mesh(flat, swirlPaint(song)); mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, STAFF.high, z); mesh.renderOrder = 7; mesh.frustumCulled = false; group.add(mesh);
    const each = Math.ceil(many / STAFF.arms);
    swirls.push({ mesh, x, z, far, at: performance.now(), ms, by, notes: Array.from({ length: many }, (_, i) => ({ sprite: spriteOf(mapOf(song), 10), arm: i % STAFF.arms, u: 0.2 + 0.68 * (Math.floor(i / STAFF.arms) + 0.5) / each, line: (i * 3) % 5 - 2 })) });
  };
  const shapes: (THREE.Texture | undefined)[] = [], worksOf = (song: number, broken: boolean) => shapes[song * 2 + (broken ? 1 : 0)] ??= worksMap(song, broken);
  /** When something last jumped out of each, by what they are, so that two notes at once show one. */
  const jumped = new Map<string, number>();
  const jumps = (song: number, who: number | null, foe: number | null, by: number, big = false) => {
    // On enemies as little as possible: one broken sign as your own song first weighs on one of them, and no more while it still does.
    if (foe !== null && by !== game.you) return;
    const now = performance.now(), key = foe === null ? `${who}` : `foe ${foe} ${song}`, at = who !== null ? game.people.get(who)?.shown : foe === 0 ? fight.boss : fight.imps.get(foe!);
    if (!at) return;
    const was = jumped.get(key) ?? -Infinity, rest = foe !== null ? SONG.lasts : big ? 60 : 700;
    if (foe !== null || now - was >= rest) jumped.set(key, now);
    if (now - was < rest) return;
    works.push({ sprite: spriteOf(worksOf(song, foe !== null), 12), who, foe, x: at.x, z: at.z, side: works.length % 2 ? 1 : -1, big, at: now, by });
  };
  const endSwirl = (w: Swirl) => { group.remove(w.mesh); w.mesh.material.dispose(); for (const n of w.notes) away(n.sprite); };
  /** Where the strings are. */
  const harp = (who: number, x: number, z: number): V => { const p = game.people.get(who); return p?.pose && p.holds === 'moonwood_lantern' ? onBlade(p.shown, p.pose, 0.86, new THREE.Vector3()).clone() : new THREE.Vector3(p?.shown.x ?? x, 1.1, p?.shown.z ?? z); };
  const goal = (f: Fly) => { const at = f.who !== null ? game.people.get(f.who)?.shown : f.foe === 0 ? fight.boss : f.foe !== null ? fight.imps.get(f.foe) : null; if (at) f.to.set(at.x, f.foe === 0 ? 1 : 0.65, at.z); return f.to; };
  const place = (f: Fly, now: number) => {
    const q = clamp((now - f.at) / f.ms), to = goal(f), arch = 4 * q * (1 - q), across = new THREE.Vector3(to.z - f.from.z, 0, f.from.x - to.x).normalize(), gap = Math.hypot(to.x - f.from.x, to.z - f.from.z);
    return f.from.clone().lerp(to, q).addScaledVector(across, arch * f.side * LOOKS.bends).setY(f.from.y + (to.y - f.from.y) * q + arch * LOOKS.high * Math.min(1, 0.35 + gap / 4));
  };
  /** It gives a little as it lands. Light has no weight, so it is less than a ball does. */
  const bounce = (f: Fly, now: number) => { const ms = now - f.at, q = clamp(ms / f.ms); return 0.9 + 0.13 * Math.sin(Math.PI * Math.min(1, 0.12 + q)) + 0.05 * Math.max(0, 1 - ms / 60); };
  return {
    group,
    welcome() { for (const s of halos.values()) away(s); halos.clear(); for (const s of shines.values()) s.lines.forEach(gone); shines.clear(); for (const [id, f] of [...flies]) drop(id, f); for (const s of signs) away(s.sprite); for (const w of works) away(w.sprite); works = []; jumped.clear(); for (const c of plucks) gone(c.ribbon); for (const w of swirls) endSwirl(w); for (const s of small.splice(0)) away(s); signs = []; swirls = []; plucks = []; last.clear(); },
    news(news) {
      const m = news as HarpNews, now = performance.now();
      if (m.t === 'hops') {
        const song = playsNow(game, m.by).song;
        let f = flies.get(m.id);
        if (!f) {
          const ribbon = new Ribbon(tailOf(song, m.element)), sprite = spriteOf(mapOf(song), 10), from = harp(m.by, m.x, m.z);
          ribbon.mesh.visible = false; ribbon.mesh.material.opacity = 0.42; group.add(ribbon.mesh);
          flies.set(m.id, f = { by: m.by, song, ribbon, sprite, from, to: new THREE.Vector3(m.x, 0.65, m.z), who: null, foe: null, at: now, ms: m.ms, side: 1, was: [], ended: 0, sizes: m.nth === 2 ? 1.3 : 1, left: now });
          pluck(song, from, Math.atan2(m.x - from.x, m.z - from.z), m.nth === 2, m.by);
        } else {
          f.from = place(f, now);
          if (f.who !== null || f.foe !== null) jumps(f.song, f.who, f.foe, f.by);
          // Only the big note of the third stroke sends out lines of music. With something for each, there was always a circle under everybody's feet.
          const big = f.sizes > 1;
          if (big) swirl(f.song, f.from.x, f.from.z, 1.15, 380, 0, f.by);
        }
        Object.assign(f, { who: m.who, foe: m.foe, at: now, ms: m.ms, side: m.hop % 2 ? -1 : 1 }); f.to.set(m.x, 0.65, m.z);
        fight.note({ t: 'hop', by: m.by, x: f.from.x, z: f.from.z, song: f.song, n: m.nth, hop: m.hop });
        // Nobody was there, so it goes out at the end of its way.
        if (m.who === null && m.foe === null) f.ended = now + m.ms;
      } else if (m.t === 'ends') { const f = flies.get(m.id); if (f && !f.ended) { f.ended = now; if (f.who !== null || f.foe !== null) jumps(f.song, f.who, f.foe, f.by); } }
      else if (m.t === 'feels') { if (m.strong > SONG.chorus.lasts * 0.9) jumps(m.song, m.who, null, m.who, true); }
      else if (m.t === 'weighs') { if (m.strong > SONG.chorus.lasts * 0.9) jumps(m.song, null, m.foe, m.by, true); }
      else if (m.t === 'plays') {
        const song = songIn(game, m), had = last.get(m.who), at = game.people.get(m.who)?.shown; last.set(m.who, song);
        if ((had ?? 0) === song || (had === undefined && m.who !== game.you) || !at) return;
        for (const s of signs) if (s.who === m.who) s.at = -Infinity;
        const named = m.who === game.you || !legible.you, sprite = named ? spriteOf(names[song] ??= signMap(song), 40) : spriteOf(worksOf(song, false), 40); sprite.material.depthTest = false; signs.push({ sprite, at: now, who: m.who, named });
        for (const w of swirls) if (w.by === m.who && !w.notes.length) w.at = -Infinity;
        swirl(song, at.x, at.z, 1.7, 560, 0, m.who);
        fight.note({ t: 'song', by: m.who, x: at.x, z: at.z, song, n: 0 });
      } else if (m.t === 'chorus') {
        swirl(m.song, m.x, m.z, m.far, 900, 12, m.by);
        fight.note({ t: 'chorus', by: m.by, x: m.x, z: m.z, song: m.song, n: 0 });
      }
    },
    frame(now) {
      // In a fight notes don't cover you: those in front of you are faint, and a friend's gets so as it comes to you.
      const clear = legible.you && inFight();
      DREAM_TIME.value = now / 1000 % 1000;
      for (const [who, s] of [...halos]) if (game.people.get(who)?.holds !== 'moonwood_lantern') { away(s); halos.delete(who); shines.get(who)?.lines.forEach(gone); shines.delete(who); }
      for (const p of game.people.values()) {
        if (p.holds !== 'moonwood_lantern' || !p.pose) continue;
        let s = halos.get(p.id); if (!s) { s = spriteOf(halo ??= canvasOf(64, 64, pen => { const g = pen.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(0.4, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); pen.fillStyle = g; pen.fillRect(0, 0, 64, 64); }), 8); s.material.blending = THREE.AdditiveBlending; halos.set(p.id, s); }
        hush(p.id !== game.you);
        const { ready, song } = playsNow(game, p.id); s.position.copy(harp(p.id, p.shown.x, p.shown.z)); s.material.color.set(SONG_LOOKS[song]!.color); const { light } = builds(p.id, now); s.scale.setScalar(LOOKS.halo * ((ready ? 1.35 : 1) + 0.55 * light) * (1 + 0.07 * Math.sin(now / 420))); s.material.opacity = share() * Math.min(1, (ready ? 0.75 : 0.36) + 0.6 * light);
        shine({ id: p.id, shown: p.shown, pose: p.pose }, song, now, ready);
      }
      hush(false);
      for (const [id, f] of [...flies]) {
        const gone = f.ended ? clamp((now - f.ended) / LOOKS.tail) : 0;
        if (gone >= 1) { drop(id, f); continue; }
        hush(f.by !== game.you && f.who !== game.you);
        const p = place(f, now); f.was.push({ at: now, p }); while (f.was.length > 2 && now - f.was[1]!.at > LOOKS.tail) f.was.shift();
        const { was } = f, end = was.length - 1, tall = bounce(f, now), born = clamp((now - f.left) / 110), size = ROOM * LOOKS.size * f.sizes * (0.45 + 0.55 * born + 0.35 * Math.sin(Math.PI * born)) * (1 + 0.35 * gone) * (1 + 0.05 * Math.sin(now / 170 + id));
        if (end > 0) f.ribbon.show(t => { const k = t * end, i = Math.min(end - 1, Math.floor(k)); return was[i]!.p.clone().lerp(was[i + 1]!.p, k - i); }, 0, 1, t => LOOKS.wide * f.sizes * t ** 0.8 * (1 - gone), EYE); else f.ribbon.mesh.visible = false;
        f.sprite.position.copy(p); f.sprite.scale.set(size * (2 - tall), size * tall, 1); f.sprite.material.rotation = f.side * 0.28 * Math.cos(Math.PI * clamp((now - f.at) / f.ms)); f.sprite.material.opacity = share() * (clear && f.who === game.you && f.by !== game.you ? 1 - (1 - YOU.notes) * smooth(clamp((now - f.at) / f.ms * 2 - 1)) : 1) * (1 - smooth(gone)) * (0.9 + 0.1 * Math.sin(now / 110 + id));
      }
      plucks = plucks.filter(c => {
        const q = (now - c.at) / 240; if (q >= 1) { gone(c.ribbon); return false; }
        if (q <= 0) return true;
        hush(c.by !== game.you);
        const out = c.far * (1 - (1 - q) ** 2.2), wide = c.wide * (0.55 + 0.45 * q), bow = 0.3 * wide + 0.12, sin = Math.sin(c.way), cos = Math.cos(c.way);
        c.ribbon.show(t => { const a = t * 2 - 1, ahead = out + bow * (1 - a * a) - bow * 0.5; return new THREE.Vector3(c.from.x + sin * ahead + cos * a * wide, c.from.y - 0.05, c.from.z + cos * ahead - sin * a * wide); }, 0, 1, t => 0.045 * Math.sin(Math.PI * t) * (1 - 0.5 * q), EYE);
        c.ribbon.mesh.material.opacity = share() * (1 - q ** 2); return true;
      });
      hush(false);
      works = works.filter(w => {
        const ms = now - w.at, q = ms / (w.big ? 1150 : 850); if (q >= 1) { away(w.sprite); return false; }
        const at = w.who !== null ? game.people.get(w.who)?.shown : w.foe === 0 ? fight.boss : fight.imps.get(w.foe!); if (at) { w.x = at.x; w.z = at.z; }
        hush(w.by !== game.you && w.who !== game.you);
        // It pops out of them, bigger than it stays. A friend's floats up from there, and an enemy's tips over and falls.
        const pops = clamp(ms / 130), size = (w.big ? 0.82 : w.foe === null ? 0.62 : 0.48) * (0.3 + 0.7 * pops + 0.32 * Math.sin(Math.PI * clamp(ms / 260))), out = 1 - (1 - clamp(q * 2.4)) ** 3, sinks = w.foe === null ? 0 : smooth(clamp((q - 0.3) / 0.7)), tall = w.foe === 0 ? 1.5 : 0;
        w.sprite.position.set(w.x + w.side * 0.5 * out * EYE_SIDE.x, 1 + tall + (w.foe === null ? 0.75 * out + 0.35 * q : 0.6 * out - 0.75 * sinks), w.z + w.side * 0.5 * out * EYE_SIDE.z);
        w.sprite.scale.setScalar(ROOM * size); w.sprite.material.rotation = w.foe === null ? 0 : -w.side * 0.7 * sinks; w.sprite.material.opacity = share() * (1 - smooth(clamp((q - 0.62) / 0.38))); return true;
      });
      hush(false);
      let used = 0;
      for (const who of whoFeels(game)) {
        const at = game.people.get(who)?.shown, felt = at ? feelsNow(game, who, now) : [];
        if (!at || !felt.length || !LOOKS.around) continue;
        hush(who !== game.you);
        // Two go around them, or one of each song when they hear more, and five larger ones while it is strong.
        for (const [k, { song, strong, left }] of felt.entries()) for (let i = 0, many = strong ? 5 : felt.length > 1 ? 1 : 2; i < many; i++) {
          const s = small[used] ??= spriteOf(mapOf(song), 9), way = now / (strong ? 420 : 900) + (i / many + k / felt.length / many) * TAU, beat = Math.abs(Math.sin(now / (strong ? 150 : 260) + i * 1.7));
          used++; s.visible = true; if (s.material.map !== mapOf(song)) s.material.map = mapOf(song);
          s.position.set(at.x + Math.sin(way) * 0.62, 0.5 + 0.1 * beat, at.z + Math.cos(way) * 0.62); s.scale.setScalar(ROOM * LOOKS.around * (strong ? 1.45 : 1)); s.material.opacity = share() * (clear && who === game.you ? 1 - (1 - YOU.notes) * smooth(clamp(0.5 - (Math.sin(way) * EYE.x + Math.cos(way) * EYE.z) * 1.4)) : 1) * clamp(left / 500) * (strong ? 1 : 0.62 + 0.28 * Math.sin(now / 380 + i * 3 + k));
        }
      }
      hush(false);
      for (let i = used; i < small.length; i++) small[i]!.visible = false;
      swirls = swirls.filter(w => {
        const t = (now - w.at) / 1000, q = clamp((now - w.at) / w.ms); if (q >= 1) { endSwirl(w); return false; }
        const out = 1 - (1 - q) ** 2.6, far = 0.3 + (w.far - 0.3) * out, turn = STAFF.turns * out + w.by, shows = clamp(q * 8) * (1 - smooth(clamp((q - 0.55) / 0.45))), { uniforms: u } = w.mesh.material;
        hush(w.by !== game.you);
        u.uFar!.value = far; u.uSize!.value = far * 1.15 + 0.4; u.uTurn!.value = turn; u.uTime!.value = t; u.uShows!.value = shows * share();
        for (const n of w.notes) {
          const way = turn + n.arm / STAFF.arms * TAU + n.u * STAFF.reach, r = staffAt(n.u, far, t) + n.line * Math.min(STAFF.wide, far * STAFF.gap) * (0.3 + 0.7 * Math.sin(Math.PI * n.u));
          n.sprite.position.set(w.x + Math.sin(way) * r, STAFF.high + 0.25, w.z + Math.cos(way) * r); n.sprite.scale.setScalar(ROOM * 0.72 * smooth(clamp(q * 5))); n.sprite.material.opacity = shows * share();
        }
        return true;
      });
      hush(false);
      signs = signs.filter(s => {
        const ms = now - s.at, at = game.people.get(s.who)?.shown; if (ms > 1300 || !at) { away(s.sprite); return false; }
        const pops = clamp(ms / 120), size = (s.who === game.you ? 1.3 : 0.95) * (0.5 + 0.5 * pops + 0.3 * Math.sin(Math.PI * clamp(ms / 240)));
        s.sprite.position.set(at.x, (s.who === game.you ? 3.7 : 3) + 0.25 * smooth(clamp(ms / 1300)), at.z); s.sprite.scale.set(size * (s.named ? 2 : 1), size, 1); s.sprite.material.opacity = 1 - clamp((ms - 950) / 350); return true;
      });
    },
  };
}
export const harp = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
