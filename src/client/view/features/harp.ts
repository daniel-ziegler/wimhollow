// The Moonwood Harp in the world: its notes, which bounce from one to the next with a tail behind them, smaller ones that hop off where they do, small ones around everybody who feels a song, a sign over whoever goes on to another song, and the wave of notes of the right click after Shift.
// Each song has its own note and color (client/songs.ts), so everybody sees which one is played. An element in the harp colors the tail. The rules are in rules/features/harp.ts.
import * as THREE from 'three';
import type { Element } from '../../../rules/features/build';
import type { HarpNews } from '../../../rules/features/harp';
import { clamp, smooth } from '../../../rules/numbers';
import { SONGS } from '../../../rules/songs';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { fourOf } from '../../makings/mix';
import { DREAM_TIME } from '../ink';
import { hush, share } from '../../others';
import { Ribbon } from '../../pack/vine';
import { feelsNow, playsNow, SONG_LOOKS, whoFeels } from '../../songs';
import { tuned } from '../../tune';
import { onBlade } from '../people';
import type { Tint } from '../wind/looks';
import { airOf } from '../wind/wind';
import type { FeatureView, Scene } from './scene';

const LOOKS = tuned('moonwood_lantern', 'Notes that bounce', { size: 0.86, tail: 260, wide: 0.075, high: 0.42, bends: 0.16, around: 0.36, chips: 3, halo: 1.5 }, { size: ['Size of a note, tiles', 0.1, 1.5], tail: ['How long its tail is, ms', 40, 500], wide: ['Width of its tail', 0.02, 0.4], high: ['How high it bounces between two', 0, 2.5], bends: ['How far it swings to the side', 0, 1.5], around: ['Notes around whoever feels a song', 0, 0.8], chips: ['Small notes that hop off where one bounces', 0, 8], halo: ['Light around the harp in a hand', 0, 3] });
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
type Three = readonly [string, string, string];
const tailOf = (song: number, e: Element | null): Three => { if (!e) { const { color, pale } = SONG_LOOKS[song]!; return [color, pale, '#ffffff']; } const [deep, middle, , core] = fourOf(e); return [hex(deep), hex(middle), hex(core)]; };
/** From the camera into the world. */
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ')));
const TAU = Math.PI * 2;

const canvasOf = (wide: number, tall: number, draw: (pen: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = wide; c.height = tall; draw(c.getContext('2d')!); const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; return map; };
/** The picture of a note has room for its light, so it is drawn this much bigger than the note is. */
const ROOM = 2;
/** The note of a song, all light: nearly white, with its color around it. A little of its deep color far out makes it show on bright grass too. There is no ink on it: Tobias wants the notes to look ethereal. */
function stamp(pen: CanvasRenderingContext2D, song: number, x: number, y: number, size: number) {
  const { note, color, pale, deep } = SONG_LOOKS[song]!, path = new Path2D(note);
  pen.save(); pen.translate(x, y); pen.scale(size / 48, size / 48); pen.lineJoin = 'round';
  pen.fillStyle = pen.strokeStyle = color; pen.lineWidth = 3;
  for (const [far, tone, times] of [[size * 0.3, deep, 1], [size * 0.2, color, 2], [size * 0.07, pale, 1]] as const) { pen.shadowBlur = far; pen.shadowColor = tone; for (let i = 0; i < times; i++) pen.fill(path); }
  pen.shadowBlur = 0; pen.stroke(path); const g = pen.createLinearGradient(0, 4, 0, 44); g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, pale); g.addColorStop(1, color); pen.fillStyle = g; pen.fill(path); pen.restore();
}
const noteMap = (song: number) => canvasOf(192, 192, pen => stamp(pen, song, 48, 48, 96));
/** The note and what the song is called, over whoever changes to it. */
const signMap = (song: number) => canvasOf(420, 210, pen => {
  stamp(pen, song, 150, 4, 118); pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineJoin = 'round'; pen.font = `700 48px Fredoka, ${getComputedStyle(document.body).fontFamily || 'sans-serif'}`;
  pen.shadowColor = SONG_LOOKS[song]!.deep; pen.shadowBlur = 16; pen.lineWidth = 5; pen.strokeStyle = SONG_LOOKS[song]!.deep; for (let i = 0; i < 3; i++) pen.strokeText(SONGS[song]!.name, 210, 168); pen.shadowBlur = 0; pen.fillStyle = '#fff'; pen.fillText(SONGS[song]!.name, 210, 168);
});

type V = THREE.Vector3;
interface Fly { by: number; song: number; ribbon: Ribbon; sprite: THREE.Sprite; from: V; to: V; who: number | null; foe: number | null; at: number; ms: number; side: number; was: { at: number; p: V }[]; ended: number; sizes: number }
/** A small one that hops off where a note bounces, on along its way. */
interface Chip { sprite: THREE.Sprite; from: V; way: number; speed: number; up: number; turn: number; at: number; by: number }
/** One of those that fly out with the strong song. */
interface Burst { sprite: THREE.Sprite; x: number; z: number; way: number; far: number; at: number; by: number }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), flies = new Map<number, Fly>(), notes: THREE.Texture[] = [], names: THREE.Texture[] = [];
  const mapOf = (song: number) => notes[song] ??= noteMap(song);
  /** Those around people, taken again for each picture. */
  const small: THREE.Sprite[] = [];
  /** The light around each harp that somebody holds, in the color of their song. */
  const halos = new Map<number, THREE.Sprite>();
  let halo: THREE.Texture | null = null;
  let signs: { sprite: THREE.Sprite; at: number; who: number }[] = [], bursts: Burst[] = [], chips: Chip[] = [];
  /** What each played last, and which note of the melody comes next. */
  const last = new Map<number, number>(), counts = new Map<number, number>();
  const spriteOf = (map: THREE.Texture, order: number) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false })); s.renderOrder = order; group.add(s); return s; };
  const away = (s: THREE.Sprite) => { group.remove(s); s.material.dispose(); };
  const drop = (id: number, f: Fly) => { group.remove(f.ribbon.mesh); f.ribbon.dispose(); away(f.sprite); flies.delete(id); };
  const tints = SONG_LOOKS.map(({ pale, color }): Tint => [new THREE.Color(pale), new THREE.Color(color)]);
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
    welcome() { for (const s of halos.values()) away(s); halos.clear(); for (const [id, f] of [...flies]) drop(id, f); for (const s of signs) away(s.sprite); for (const b of [...bursts, ...chips]) away(b.sprite); for (const s of small.splice(0)) away(s); signs = []; bursts = []; chips = []; last.clear(); counts.clear(); },
    news(news) {
      const m = news as HarpNews, now = performance.now(), air = airOf(game);
      if (m.t === 'hops') {
        const song = playsNow(game, m.by).song, n = counts.get(m.by) ?? 0;
        let f = flies.get(m.id);
        if (!f) {
          const ribbon = new Ribbon(tailOf(song, m.element)), sprite = spriteOf(mapOf(song), 10), from = harp(m.by, m.x, m.z);
          ribbon.mesh.visible = false; ribbon.mesh.material.opacity = 0.6; group.add(ribbon.mesh);
          flies.set(m.id, f = { by: m.by, song, ribbon, sprite, from, to: new THREE.Vector3(m.x, 0.65, m.z), who: null, foe: null, at: now, ms: m.ms, side: 1, was: [], ended: 0, sizes: m.nth === 2 ? 1.3 : 1 });
        } else {
          f.from = place(f, now);
          // Only the big note of the third stroke sends out a ring. With one for each, there was always a circle under everybody's feet.
          const big = f.sizes > 1, many = Math.round(LOOKS.chips * (big ? 1.7 : 1)), way = Math.atan2(m.x - f.from.x, m.z - f.from.z);
          if (big) air.ring({ x: f.from.x, z: f.from.z, far: 0.8 * f.sizes, from: 0.15, at: now, ends: now + 170, tint: tints[f.song]!, early: 2, strong: 0.8 });
          for (let i = 0; i < many; i++) chips.push({ sprite: spriteOf(mapOf(f.song), 9), from: f.from.clone(), way: way + ((i + 0.5) / many - 0.5) * 2.6 + (Math.random() - 0.5) * 0.4, speed: 1.9 + Math.random() * 1.1, up: 2.6 + Math.random() * 1.2, turn: (Math.random() - 0.5) * 1.6, at: now, by: m.by });
        }
        Object.assign(f, { who: m.who, foe: m.foe, at: now, ms: m.ms, side: m.hop % 2 ? -1 : 1 }); f.to.set(m.x, 0.65, m.z);
        counts.set(m.by, n + 1); fight.note({ t: 'hop', by: m.by, x: f.from.x, z: f.from.z, song: f.song, n, hop: m.hop });
        // Nobody was there, so it goes out at the end of its way.
        if (m.who === null && m.foe === null) f.ended = now + m.ms;
      } else if (m.t === 'ends') { const f = flies.get(m.id); if (f && !f.ended) f.ended = now; }
      else if (m.t === 'plays') {
        const had = last.get(m.who), at = game.people.get(m.who)?.shown; last.set(m.who, m.song);
        if ((had ?? 0) === m.song || (had === undefined && m.who !== game.you) || !at) return;
        counts.set(m.who, 0);
        for (const s of signs) if (s.who === m.who) s.at = -Infinity;
        const sprite = spriteOf(names[m.song] ??= signMap(m.song), 40); sprite.material.depthTest = false; signs.push({ sprite, at: now, who: m.who });
        air.ring({ x: at.x, z: at.z, far: 1.3, from: 0.3, at: now, ends: now + 230, tint: tints[m.song]!, early: 2 });
        fight.note({ t: 'song', by: m.who, x: at.x, z: at.z, song: m.song, n: 0 });
      } else if (m.t === 'chorus') {
        for (const [i, part] of [1, 0.78, 0.55].entries()) air.ring({ x: m.x, z: m.z, far: m.far * part, from: 0.4, at: now + i * 70, ends: now + 420 + i * 90, tint: tints[m.song]!, early: 2.2 });
        for (let i = 0; i < 14; i++) bursts.push({ sprite: spriteOf(mapOf(m.song), 10), x: m.x, z: m.z, way: i / 14 * TAU, far: m.far * (i % 2 ? 0.62 : 0.95), at: now + (i % 2) * 60, by: m.by });
        fight.note({ t: 'chorus', by: m.by, x: m.x, z: m.z, song: m.song, n: 0 });
      }
    },
    frame(now) {
      DREAM_TIME.value = now / 1000 % 1000;
      for (const [who, s] of [...halos]) if (game.people.get(who)?.holds !== 'moonwood_lantern') { away(s); halos.delete(who); }
      for (const p of game.people.values()) {
        if (p.holds !== 'moonwood_lantern' || !p.pose) continue;
        let s = halos.get(p.id); if (!s) { s = spriteOf(halo ??= canvasOf(64, 64, pen => { const g = pen.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(0.4, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); pen.fillStyle = g; pen.fillRect(0, 0, 64, 64); }), 8); s.material.blending = THREE.AdditiveBlending; halos.set(p.id, s); }
        hush(p.id !== game.you);
        const { ready, song } = playsNow(game, p.id); s.position.copy(harp(p.id, p.shown.x, p.shown.z)); s.material.color.set(SONG_LOOKS[song]!.color); s.scale.setScalar(LOOKS.halo * (ready ? 1.35 : 1) * (1 + 0.07 * Math.sin(now / 420))); s.material.opacity = share() * (ready ? 0.75 : 0.42);
      }
      hush(false);
      for (const [id, f] of [...flies]) {
        const gone = f.ended ? clamp((now - f.ended) / LOOKS.tail) : 0;
        if (gone >= 1) { drop(id, f); continue; }
        hush(f.by !== game.you && f.who !== game.you);
        const p = place(f, now); f.was.push({ at: now, p }); while (f.was.length > 2 && now - f.was[1]!.at > LOOKS.tail) f.was.shift();
        const { was } = f, end = was.length - 1, tall = bounce(f, now), size = ROOM * LOOKS.size * f.sizes * (1 - gone) * (1 + 0.06 * Math.sin(now / 45 + id));
        if (end > 0) f.ribbon.show(t => { const k = t * end, i = Math.min(end - 1, Math.floor(k)); return was[i]!.p.clone().lerp(was[i + 1]!.p, k - i); }, 0, 1, t => LOOKS.wide * f.sizes * t ** 0.8 * (1 - gone), EYE); else f.ribbon.mesh.visible = false;
        f.sprite.position.copy(p); f.sprite.scale.set(size * (2 - tall), size * tall, 1); f.sprite.material.rotation = f.side * 0.28 * Math.cos(Math.PI * clamp((now - f.at) / f.ms)); f.sprite.material.opacity = share();
      }
      chips = chips.filter(c => {
        const t = (now - c.at) / 1000, q = t / 0.42; if (q >= 1) { away(c.sprite); return false; }
        hush(c.by !== game.you);
        c.sprite.position.set(c.from.x + Math.sin(c.way) * c.speed * t, c.from.y + c.up * t - 5.5 * t * t, c.from.z + Math.cos(c.way) * c.speed * t); c.sprite.scale.setScalar(ROOM * 0.32 * (1 - smooth(clamp((q - 0.55) / 0.45)))); c.sprite.material.rotation = c.turn * q; c.sprite.material.opacity = share(); return true;
      });
      hush(false);
      let used = 0;
      for (const who of whoFeels(game)) {
        const at = game.people.get(who)?.shown, felt = at ? feelsNow(game, who, now) : [];
        if (!at || !felt.length || !LOOKS.around) continue;
        hush(who !== game.you);
        // Two of each song go around them, and five larger ones while it is strong.
        for (const [k, { song, strong, left }] of felt.entries()) for (let i = 0, many = strong ? 5 : 2; i < many; i++) {
          const s = small[used] ??= spriteOf(mapOf(song), 9), way = now / (strong ? 420 : 900) + (i / many + k / felt.length / many) * TAU, beat = Math.abs(Math.sin(now / (strong ? 150 : 260) + i * 1.7));
          used++; s.visible = true; if (s.material.map !== mapOf(song)) s.material.map = mapOf(song);
          s.position.set(at.x + Math.sin(way) * 0.62, 0.5 + 0.1 * beat, at.z + Math.cos(way) * 0.62); s.scale.setScalar(ROOM * LOOKS.around * (strong ? 1.45 : 1)); s.material.opacity = share() * clamp(left / 500) * (strong ? 1 : 0.62 + 0.28 * Math.sin(now / 380 + i * 3 + k));
        }
      }
      hush(false);
      for (let i = used; i < small.length; i++) small[i]!.visible = false;
      bursts = bursts.filter(b => {
        const q = (now - b.at) / 620; if (q >= 1) { away(b.sprite); return false; }
        const out = 1 - (1 - clamp(q)) ** 2.4, far = 0.5 + (b.far - 0.5) * out, way = b.way + out * 0.7; hush(b.by !== game.you);
        b.sprite.position.set(b.x + Math.sin(way) * far, 0.75 + 0.5 * Math.sin(Math.PI * q), b.z + Math.cos(way) * far); b.sprite.scale.setScalar(ROOM * 0.75 * smooth(clamp(q * 6)) * (1 - 0.3 * q)); b.sprite.material.opacity = share() * (1 - clamp((q - 0.7) / 0.3)); return true;
      });
      hush(false);
      signs = signs.filter(s => {
        const ms = now - s.at, at = game.people.get(s.who)?.shown; if (ms > 1300 || !at) { away(s.sprite); return false; }
        const pops = clamp(ms / 120), size = (s.who === game.you ? 1.3 : 0.95) * (0.5 + 0.5 * pops + 0.3 * Math.sin(Math.PI * clamp(ms / 240)));
        s.sprite.position.set(at.x, 3 + 0.25 * smooth(clamp(ms / 1300)), at.z); s.sprite.scale.set(size * 2, size, 1); s.sprite.material.opacity = 1 - clamp((ms - 950) / 350); return true;
      });
    },
  };
}
export const harp = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
