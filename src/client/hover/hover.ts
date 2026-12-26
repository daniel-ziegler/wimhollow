// Pointing at things: which one the mouse means, its outline, what the top of the screen says about it, and two spells that go to it.
// A page to try four ways of doing this, with arrows between them: SHOW=hover WORLD=gear npm run try. The game itself has none of it yet.
import * as THREE from 'three';
import { Effects } from '../pack/fx';
import { FACING } from '../view/features/combat';
import { freeFist } from '../view/people';
import { inkFill, inkLine, ON_GROUND } from '../view/ink';
import { fightOf } from '../fight';
import type { Game } from '../game';
import type { Mouse } from '../mouse';
import type { Adventuring } from '../adventuring';
import type { View } from '../view/view';
import { picture } from '../ui/pictures';
import { Around, type Target, type Told } from './info';
import { CHOICES, LOOKS, VARIATIONS, type Mix, type Side } from './kinds';
import { Lines, type Lined } from './line';
import { stage } from './stage';
import './hover.css';

/** In points of the screen: how far beside something still counts as on it, the smallest that anything is for the mouse, and how far a magnet and a spell look around. */
const SPARE = 9, LEAST = 19, MAGNET = 110, SPELL = 60;
/** In points: so much better another one has to be before it takes over. */
const HOLDS = 7;
/** In milliseconds: how long a target stays after the mouse slid off, how long the mouse rests before the ribbon unfolds. */
const LINGERS = 320, UNFOLDS = 420;
/** How far spells reach, in tiles, how long they take to come back, and how far a remembered target may go. */
const REACH = 8.5, WAIT = { mend: 1400, seek: 900 }, FORGETS = 16;
type Spell = 'mend' | 'seek';
const SPELLS: Record<Spell, { key: string; code: string; name: string; side: Side }> = { mend: { key: 'Q', code: 'KeyQ', name: 'Mend', side: 'friend' }, seek: { key: 'R', code: 'KeyR', name: 'Seeker', side: 'foe' } };

const LEAF = '<svg viewBox="0 0 32 32"><path d="M6 27C3 13 12 4 27 5c1 14-7 23-19 19" fill="#83ea3e" stroke="#1d1830" stroke-width="2.4" stroke-linejoin="round"/><path d="M5 28C10 20 15 15 21 11" fill="none" stroke="#1d1830" stroke-width="2.2" stroke-linecap="round"/></svg>';
const STAR = '<svg viewBox="0 0 32 32"><path d="M4 27c2-6 5-10 9-13" fill="none" stroke="#c4524a" stroke-width="4" stroke-linecap="round"/><path d="M20 3l2.6 6.6 6.4 2.8-6.4 2.8L20 22l-2.6-6.8-6.4-2.8 6.4-2.8z" fill="#ffdf86" stroke="#1d1830" stroke-width="2.4" stroke-linejoin="round"/></svg>';
const MARKS: Record<Side, string> = {
  foe: '<svg viewBox="0 0 20 20"><path d="M10 1l2.4 4.7L17.6 4l-1.3 5 3 3.5-5 1.2L12 19l-2.5-3.6L4.6 17l.6-5L1 9l4.5-2z" fill="#f0634a" stroke="#1d1830" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  friend: '<svg viewBox="0 0 20 20"><path d="M10 17C3 12 1.5 8.5 3 5.5 4.6 2.8 8.4 3 10 6c1.6-3 5.4-3.2 7-.5 1.5 3 0 6.5-7 11.5z" fill="#59c9a4" stroke="#1d1830" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  folk: '<svg viewBox="0 0 20 20"><path d="M3 4h14v9H10l-4 4v-4H3z" fill="#ffdf86" stroke="#1d1830" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  item: '<svg viewBox="0 0 20 20"><rect x="3" y="3" width="14" height="14" rx="4" fill="#fff3c0" stroke="#1d1830" stroke-width="1.6"/><rect x="5.8" y="5.8" width="8.4" height="8.4" rx="2" fill="none" stroke="#b58a55" stroke-width="1.4" stroke-dasharray="2.6 1.8"/></svg>',
};

/** One panel at the top. It keeps its parts, so that health glides and only a new target pops up. */
class Plate {
  readonly root = document.createElement('div');
  private key = ''; private said = ''; private readonly part;
  constructor(home: HTMLElement, place: string) {
    this.root.className = `hover-plate ${place}`; this.root.hidden = true;
    this.root.innerHTML = '<div class="face"></div><div class="body"><p class="name"><span class="mark"></span><b></b><small></small></p><div class="well"><i class="late"></i><i class="now"></i><span></span></div><div class="more"><div><p class="text"></p><p class="chips"></p></div></div></div>';
    const find = (q: string) => this.root.querySelector<HTMLElement>(q)!;
    this.part = { face: find('.face'), mark: find('.mark'), name: find('b'), what: find('small'), well: find('.well'), late: find('.late'), bar: find('.now'), count: find('.well span'), text: find('.text'), chips: find('.chips') };
    home.append(this.root);
  }
  show(target: Target | null, told: Told | null, face: string, state: { open: boolean; far: boolean; faint: boolean }) {
    const { root, part } = this;
    if (!target || !told) { if (this.key) { this.key = ''; root.classList.remove('on'); } return; }
    root.hidden = false;
    if (this.key !== target.key) {
      this.key = target.key; this.said = '';
      root.dataset.side = target.side; root.classList.toggle('light', !!target.shape && 'soft' in target.shape); part.mark.innerHTML = MARKS[target.side];
      root.classList.remove('on', 'open', 'still'); void root.offsetWidth; root.classList.add('on', 'still');
      requestAnimationFrame(() => root.classList.remove('still'));
    }
    const { health } = told, share = health ? Math.max(0, Math.min(1, health.now / health.most)) : 0, words = JSON.stringify([told.name, told.what, told.text, told.chips, face.length, health?.now, state.far]);
    root.classList.toggle('open', state.open); root.classList.toggle('faint', state.faint); root.classList.toggle('low', share < 0.35);
    if (words === this.said) return;
    this.said = words;
    part.face.innerHTML = face; part.name.textContent = told.name; part.what.textContent = state.far && target.side !== 'item' && target.side !== 'folk' ? 'Too far away' : told.what;
    part.what.classList.toggle('far', state.far && (target.side === 'foe' || target.side === 'friend'));
    part.well.hidden = !health; part.bar.style.width = part.late.style.width = `${share * 100}%`; part.count.textContent = health && !health.part ? `${health.now} / ${health.most}` : '';
    part.text.textContent = told.text;
    part.chips.replaceChildren(...told.chips.map(c => { const chip = document.createElement('span'); chip.innerHTML = c.item ? picture(c.item, false, true) : ''; chip.append(c.text); return chip; }));
  }
  refuse() { this.root.classList.remove('no'); void this.root.offsetWidth; this.root.classList.add('no'); }
}

/** The ring on the ground: thorns for an enemy, leaves for a friend. */
class Ring {
  readonly mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, ...ON_GROUND, uniforms: { uR: { value: 0.5 }, uBox: { value: 1 }, uTime: { value: 0 }, uShow: { value: 0 }, uSide: { value: 0 }, uC: { value: new THREE.Color() }, uPale: { value: new THREE.Color() } },
    vertexShader: 'varying vec2 vP; uniform float uBox; void main() { vP = position.xz*uBox; gl_Position = projectionMatrix*modelViewMatrix*vec4(position*vec3(uBox, 1., uBox), 1.); }',
    fragmentShader: `varying vec2 vP; uniform float uR, uTime, uShow; uniform int uSide; uniform vec3 uC, uPale;
void main() { float r = length(vP), d = r - uR*(1.35 - .35*uShow), w = fwidth(r)*.9, turn = atan(vP.y, vP.x)/6.28318 + .5 + uTime*.035, n = floor(uR*(uSide == 0 ? 26. : 22.)), k = fract(turn*n), out_ = 0., stitch = 1.;
  if (uSide == 0) out_ = .17*pow(k < .7 ? k/.7 : (1. - k)/.3, 1.6);
  if (uSide == 1) out_ = .11*pow(abs(sin(k*3.14159)), .7);
  if (uSide == 3) { float s = fract(turn*floor(uR*20.)); stitch = smoothstep(0., .08, s)*(1. - smoothstep(.6, .68, s)); }
  float ink = smoothstep(-.075 - w, -.075, d)*(1. - smoothstep(.075 + out_, .075 + out_ + w, d)), fill = smoothstep(-.035 - w, -.035, d)*(1. - smoothstep(.03 + out_*.8, .03 + out_*.8 + w, d))*stitch, inside = (1. - smoothstep(-.2, 0., d))*.16;
  vec3 c = mix(vec3(.114, .094, .188), mix(uC, uPale, smoothstep(.02, -.03, d)*.6), fill); float a = max(max(ink*.85*max(stitch, .0), fill), 0.);
  c = mix(uC, c, step(.02, a)); gl_FragColor = vec4(c, max(a, inside)*uShow); }` }));
  private key = '';
  constructor() { this.mesh.renderOrder = 3; this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.position.y = 0.04; }
  show(target: Target | null, now: number, elapsed: number) {
    const u = this.mesh.material.uniforms;
    if (target && target.key !== this.key) { this.key = target.key; u.uShow!.value = 0; }
    const show = u.uShow!.value = Math.max(0, Math.min(1, u.uShow!.value + (target ? elapsed / 170 : -elapsed / 140)));
    this.mesh.visible = show > 0;
    if (!target) return;
    this.mesh.position.x = target.x; this.mesh.position.z = target.z;
    const r = Math.max(0.36, target.wide + 0.16);
    u.uR!.value = r; u.uBox!.value = r * 1.4 + 0.35; u.uTime!.value = now / 1000 % 1000; u.uSide!.value = LOOKS.order.indexOf(target.side);
    (u.uC!.value as THREE.Color).setHex(LOOKS.sides[target.side].color, THREE.LinearSRGBColorSpace); (u.uPale!.value as THREE.Color).setHex(LOOKS.sides[target.side].pale, THREE.LinearSRGBColorSpace);
  }
}

interface Flight { at: number; run: () => void }

export class Hover {
  private mix: Mix = { ...VARIATIONS[0]! };
  private which = 0;
  private readonly around; private readonly lines = new Lines(); private readonly ring = new Ring(); private readonly fx = new Effects(); private readonly group = new THREE.Group();
  /** What the mouse means now, and the friend and the enemy that are remembered. */
  private current: Target | null = null; private friend: Target | null = null; private foe: Target | null = null;
  private seen = 0; private rest = 0;
  private restAt = { x: 0, y: 0 };
  private touched: { x: number; y: number } | null = null;
  private targets: Target[] = [];
  private readonly drawn = new Map<string, Lined>();
  private readonly plates; private readonly faces = new Map<string, string>(); private wanted: Target[] = [];
  private readonly ready: Record<Spell, number> = { mend: 0, seek: 0 };
  private readonly buttons = {} as Record<Spell, HTMLElement>;
  private later: Flight[] = [];
  private readonly box = document.createElement('div');
  private readonly bar: HTMLElement | null;

  constructor(private readonly game: Game, private readonly view: View, private readonly links: Adventuring, private readonly mouse: Mouse, canvas: HTMLElement) {
    this.around = new Around(game, view, links);
    const hud = document.getElementById('hud')!; this.bar = document.getElementById('toad-bar');
    this.plates = { middle: new Plate(hud, 'middle'), left: new Plate(hud, 'left'), right: new Plate(hud, 'right') };
    this.fx.element = 'life'; this.group.add(this.ring.mesh, this.fx.group); view.things.group.add(this.group);
    view.over = { see: batch => this.lines.see(batch), draw: (renderer, camera, width, height) => { this.portraits(renderer); this.lines.draw(renderer, camera, width, height, performance.now()); } };
    const spells = document.createElement('div'); spells.id = 'hover-spells'; hud.append(spells);
    for (const spell of ['mend', 'seek'] as const) {
      const b = document.createElement('button'), { key, name } = SPELLS[spell]; b.type = 'button'; b.className = spell; b.innerHTML = `<kbd>${key}</kbd>${spell === 'mend' ? LEAF : STAR}<i></i><span>${name}</span>`;
      b.addEventListener('click', () => { this.cast(spell); b.blur(); }); this.buttons[spell] = b; spells.append(b);
    }
    this.switcher(hud);
    // Before the game hears of them, because the wand has Q too.
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const spell = (['mend', 'seek'] as const).find(s => SPELLS[s].code === e.code);
      if (spell) { if (!e.repeat) this.cast(spell); } else if (e.code === 'Tab') this.turn(e.shiftKey ? -1 : 1); else return;
      e.preventDefault(); e.stopImmediatePropagation();
    }, true);
    canvas.addEventListener('pointerdown', e => { this.touched = e.pointerType === 'mouse' ? null : { x: e.clientX, y: e.clientY }; });
    canvas.addEventListener('pointerleave', () => { this.away = true; }); canvas.addEventListener('pointermove', () => { this.away = false; });
  }
  private away = false;

  // ---- the page's own buttons ----
  private switcher(hud: HTMLElement) {
    const { box } = this; box.id = 'hover-try'; hud.append(box);
    box.innerHTML = `<div class="turn"><button type="button" data-turn="-1" aria-label="The one before">◀</button><div><small></small><strong></strong></div><button type="button" data-turn="1" aria-label="The next one">▶</button></div><p class="says"></p>
<div class="scene"><button type="button" data-do="fight">Start a fight</button><button type="button" data-do="boss">Call the boss</button><button type="button" data-do="mix">Mix your own</button></div><div class="mix" hidden></div>`;
    const mix = box.querySelector('.mix')!;
    for (const [part, { title, of }] of Object.entries(CHOICES)) {
      const row = document.createElement('div'); row.innerHTML = `<small>${title}</small>`;
      for (const [value, name] of Object.entries(of)) { const b = document.createElement('button'); b.type = 'button'; b.dataset.part = part; b.dataset.value = value; b.textContent = name; row.append(b); }
      mix.append(row);
    }
    box.addEventListener('click', e => {
      const b = (e.target as Element).closest('button'); if (!b) return;
      b.blur();
      if (b.dataset.turn) this.turn(Number(b.dataset.turn));
      else if (b.dataset.part) { this.mix = { ...this.mix, [b.dataset.part]: b.dataset.value }; this.forget(); }
      else if (b.dataset.do === 'mix') (mix as HTMLElement).hidden = !(mix as HTMLElement).hidden;
      else if (b.dataset.do === 'fight') { if (stage.now?.boss) stage.now.callBoss(false); stage.now?.fight(!stage.now.fighting); this.forget(); }
      else if (b.dataset.do === 'boss') { stage.now?.callBoss(!stage.now.boss); this.forget(); }
      this.label();
    });
    this.label();
  }
  private turn(by: number) { this.which = (this.which + by + VARIATIONS.length) % VARIATIONS.length; this.mix = { ...VARIATIONS[this.which]! }; this.forget(); this.label(); }
  private forget() { this.friend = this.foe = this.current = null; this.drawn.clear(); }
  private label() {
    const { box, mix, which } = this, now = VARIATIONS.findIndex(v => v.aim === mix.aim && v.look === mix.look && v.panel === mix.panel), v = VARIATIONS[now];
    const say = (q: string, text: string) => { box.querySelector(q)!.textContent = text; };
    say('.turn small', v ? `${now + 1} of ${VARIATIONS.length}` : 'Your own mix'); say('.turn strong', v?.name ?? 'Mixed'); say('.says', v?.says ?? `Started from ${VARIATIONS[which]!.name}.`);
    say('[data-do=fight]', stage.now?.fighting ? 'End the fight' : 'Start a fight'); say('[data-do=boss]', stage.now?.boss ? 'Send the boss away' : 'Call the boss');
    for (const b of box.querySelectorAll<HTMLElement>('[data-part]')) b.setAttribute('aria-pressed', String(mix[b.dataset.part as keyof Mix] === b.dataset.value));
    const { panel } = mix; for (const plate of Object.values(this.plates)) for (const p of Object.keys(CHOICES.panel.of)) plate.root.classList.toggle(p, p === panel);
  }

  // ---- which one the mouse means ----
  /** How far the mouse is from something in points, less than 0 inside it. The shape is a rounded post from its feet to its head. */
  private gap(t: Target, at: { x: number; y: number }, perTile: number) {
    const r = Math.max(LEAST - SPARE, t.wide * perTile), a = this.view.onScreen({ x: t.x, y: t.low, z: t.z }), b = this.view.onScreen({ x: t.x, y: t.tall, z: t.z });
    const from = a.y - r * 0.55, to = Math.min(from, b.y + r * 0.7), y = Math.max(to, Math.min(from, at.y));
    return { gap: Math.hypot(at.x - a.x, at.y - y) - r, r, front: a.y };
  }
  private pick(at: { x: number; y: number }, within: number, fits: (t: Target) => boolean = () => true): Target | null {
    const perTile = innerHeight / this.view.zoomed; let best: Target | null = null, least = Infinity;
    const inside = this.targets.filter(fits).map(t => ({ t, ...this.gap(t, at, perTile) })).filter(o => o.gap < within);
    const front = Math.max(...inside.filter(o => o.gap <= 0).map(o => o.front));
    for (const { t, gap, r, front: mine } of inside) {
      // On something, the one in front wins, unless the mouse is much nearer the middle of the one behind.
      let far = gap <= 0 ? (1 + gap / r) * 8 + Math.min(10, (front - mine) * 0.2) : 10 + gap;
      if (t.side === 'item') far += 5; // creatures come before what lies at their feet
      if (t.key === this.current?.key) far -= HOLDS;
      if (far < least) { least = far; best = t; }
    }
    return best;
  }

  /** Call for each picture, after the game's own. */
  frame(now: number, elapsed: number) {
    for (const f of this.later.filter(f => f.at <= now)) { this.later.splice(this.later.indexOf(f), 1); f.run(); }
    this.targets = this.around.targets();
    const fresh = (t: Target | null) => (t ? this.targets.find(o => o.key === t.key) ?? null : null);
    this.current = fresh(this.current); this.friend = fresh(this.friend); this.foe = fresh(this.foe);
    const at = this.touched ?? (this.away ? null : this.mouse.at), { aim } = this.mix, me = this.game.position, fight = fightOf(this.game);
    if (at) {
      const found = this.pick(at, this.touched ? 26 : aim === 'magnet' ? MAGNET : SPARE);
      if (found) { this.seen = now; if (found.key !== this.current?.key) this.rest = now; this.current = found; }
      // A resting hand trembles a little.
      if (Math.hypot(at.x - this.restAt.x, at.y - this.restAt.y) > 14) { this.restAt = { ...at }; if (!this.unfolded) this.rest = now; }
    }
    if (this.current && now - this.seen > (at ? LINGERS : 120)) this.current = null;
    if (aim === 'keeps') {
      if (this.current?.side === 'friend') this.friend = this.current;
      if (this.current?.side === 'foe') this.foe = this.current;
      const lost = (t: Target | null) => (t && Math.hypot(t.x - me.x, t.z - me.z) < FORGETS ? t : null);
      this.friend = lost(this.friend); this.foe = lost(this.foe);
    } else this.friend = this.foe = null;
    const busy = fight.nearest(me.x, me.z, 6, true) !== null || !!fight.boss;
    this.unfolded = this.current !== null && now - this.rest > UNFOLDS;
    this.panels(busy); this.outlines(now, elapsed);
    this.ring.show(this.mix.look === 'thin' ? this.current : null, now, elapsed);
    this.fx.facing.copy(FACING); this.fx.frame(Math.min(elapsed, 100));
    for (const spell of ['mend', 'seek'] as const) { const left = Math.max(0, this.ready[spell] - now) / WAIT[spell], b = this.buttons[spell]; b.style.setProperty('--left', left.toFixed(3)); b.classList.toggle('waits', left > 0); b.classList.toggle('aimed', this.aimed(spell) !== null); }
  }
  private unfolded = false;
  private far(t: Target) { const me = this.game.position; return Math.hypot(t.x - me.x, t.z - me.z) - t.wide > REACH; }

  private panels(busy: boolean) {
    const { panel, aim } = this.mix, { middle, left, right } = this.plates, open = panel === 'card' || panel === 'calm' ? !busy : panel === 'ribbon' ? this.unfolded && !busy : panel === 'letters' ? !busy : false;
    const both = panel === 'plates', { current } = this;
    const put = (plate: Plate, t: Target | null, faint = false, wide = open) => {
      // A boss has its bar already, so that lights up instead.
      const shown = t && !t.boss ? t : null, told = shown?.tell() ?? null;
      plate.show(shown, told, told ? this.face(shown!, told) : '', { open: (wide || (both && t?.key === current?.key && this.unfolded && !busy)) && !!told, far: !!shown && this.far(shown), faint });
    };
    const friend = aim === 'keeps' ? this.friend : current?.side === 'friend' ? current : null, foe = aim === 'keeps' ? this.foe : current?.side === 'foe' ? current : null;
    if (both) { put(left, friend, friend?.key !== current?.key); put(right, foe, foe?.key !== current?.key); put(middle, current && (current.side === 'item' || current.side === 'folk') ? current : null, false, this.unfolded && !busy); }
    else { put(left, null); put(right, null); put(middle, current ?? this.foe ?? this.friend); }
    this.bar?.classList.toggle('hover-aimed', !!(current?.boss || this.foe?.boss));
  }
  private outlines(now: number, elapsed: number) {
    const want = new Map<string, Target>();
    for (const t of [this.friend, this.foe, this.current]) if (t?.shape) want.set(t.key, t);
    for (const [key, t] of want) {
      const had = this.drawn.get(key);
      if (had) { had.shape = t.shape!; had.far = (t.side === 'foe' || t.side === 'friend') && this.far(t); had.stays = 1; } else this.drawn.set(key, { key, shape: t.shape!, side: t.side, far: false, since: now, sent: -1e9, stays: 1 });
    }
    for (const [key, line] of this.drawn) if (!want.has(key) && (line.stays -= elapsed / 130) <= 0) this.drawn.delete(key);
    this.lines.look = this.mix.look; this.lines.all = [...this.drawn.values()]; this.lines.begin();
    // The game's own white line around what E uses makes room.
    const { current } = this; if (current) { const { shape } = current; if (shape && !('soft' in shape)) this.view.outline.hush(shape); }
  }

  // ---- the spells ----
  /** Whom a spell would go to: who is picked, or whoever of the right kind is near the mouse. */
  private aimed(spell: Spell): Target | null {
    const { side } = SPELLS[spell], { current } = this, kept = side === 'friend' ? this.friend : this.foe;
    if (current?.side === side) return current;
    if (kept) return kept;
    const at = this.touched ?? this.mouse.at;
    return at ? this.pick(at, SPELL, t => t.side === side) : null;
  }
  private cast(spell: Spell) {
    const now = performance.now(), { game, fx } = this, me = game.me;
    if (!me || !stage.now || now < this.ready[spell] || fightOf(game).isDown) return;
    const target = this.aimed(spell), button = this.buttons[spell];
    if (target && this.far(target)) { for (const p of Object.values(this.plates)) p.refuse(); button.classList.remove('no'); void button.offsetWidth; button.classList.add('no'); this.links.say('Too far away'); return; }
    this.ready[spell] = now + WAIT[spell];
    const e = spell === 'mend' ? 'life' : 'fire', from = freeFist(me.shown, me.pose);
    from.y = Math.max(from.y, 0.8);
    if (spell === 'mend' && !target) { stage.now.mend(null); this.mended(() => ({ x: game.position.x, z: game.position.z })); return; }
    if (!target) {
      // At nobody it flies straight ahead, like any other shot.
      const to = this.links.pointer, dir = to ? Math.atan2(to.x - me.shown.x, to.z - me.shown.z) : me.shown.facing, end = stage.now.along(me.shown, dir, 7), flat = { x: end.x, y: 0.6, z: end.z }, life = 40 + Math.hypot(end.x - from.x, end.z - from.z) * 55;
      fightOf(game).looks.set(game.you, dir); fx.lobbed(e, from, () => flat, life, 0.75, 0);
      this.later.push({ at: now + life, run: () => { if (end.foe !== null && stage.now?.seek(end.foe)) fx.open(e, () => flat, dir, 0.75, 0.9, []); else fx.spark(e, flat); } });
      return;
    }
    // It follows whoever it is for, over everyone in between. If they are gone by then, it ends where they were.
    let last = { x: target.x, z: target.z }; const { key, id } = target, high = Math.min(1.1, target.tall * 0.55);
    const where = () => { const t = this.targets.find(o => o.key === key); if (t) last = { x: t.x, z: t.z }; return { ...last, y: high }; };
    const dir = Math.atan2(last.x - me.shown.x, last.z - me.shown.z), far = Math.hypot(last.x - from.x, last.z - from.z), life = 170 + far * 48;
    fightOf(game).looks.set(game.you, dir);
    fx.lobbed(e, from, where, life, spell === 'mend' ? 0.7 : 0.8, Math.min(1.7, 0.35 + far * 0.24));
    const line = this.drawn.get(key); if (line) line.sent = now;
    this.later.push({ at: now + life, run: () => {
      const line = this.drawn.get(key); if (line) line.sent = performance.now();
      if (spell === 'mend') { stage.now?.mend(id); this.mended(where); } else if (stage.now?.seek(target.boss ? 0 : id)) fx.open('fire', where, dir, 0.85, 1, []); else fx.spark('fire', where());
    } });
  }
  private mended(at: () => { x: number; z: number }) { const { fx } = this; fx.bloom('life', () => ({ ...at(), y: 0.05 }), 0.75, 800, true); fx.coil('life', at, 850, { r: 0.42, high: 1.4, loose: 0.3, turns: 1.8 }); fx.lift('life', at, 5, 850); }

  // ---- portraits ----
  private face(t: Target, told: Told): string {
    if (told.item) return picture(told.item, false, true);
    const key = `${t.side} ${told.name}`, had = this.faces.get(key);
    if (had === undefined && !this.wanted.some(w => w.key === t.key)) this.wanted.push(t);
    return had ? `<img src="${had}" alt="">` : '';
  }
  /** Draws whoever has no portrait yet, alone and once. */
  private portraits(renderer: THREE.WebGLRenderer) {
    for (const t of this.wanted.splice(0, 1)) {
      const { shape } = t; if (!shape) continue;
      const scene = new THREE.Scene(), size = 160, { lookFrom } = PORTRAIT, tall = Math.max(0.5, t.tall - t.low);
      let subject: THREE.Object3D | null = null, home: THREE.Object3D | null = null;
      if ('figure' in shape) { subject = shape.figure; home = subject.parent; }
      else if ('thing' in shape) { const parts = this.lines.shapeOf(shape.thing); if (!parts) { continue; } subject = new THREE.Group(); for (const p of parts) for (const paint of [PORTRAIT.fill, PORTRAIT.line]) { const m = new THREE.Mesh(p.shape, paint); m.matrixAutoUpdate = false; m.matrix.copy(p.place); subject.add(m); } }
      else { subject = new THREE.Group(); for (const s of shape.soft) { const m = new THREE.Mesh(s.geometry, s.material); m.renderOrder = s.renderOrder; m.matrixAutoUpdate = false; m.matrix.copy(s.matrixWorld); subject.add(m); } }
      // A flame reaches further up than its height for the mouse, so it is measured.
      const flame = 'soft' in shape ? new THREE.Box3() : null;
      if (flame && 'soft' in shape) for (const m of shape.soft) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); flame.union(m.geometry.boundingBox!.clone().applyMatrix4(m.matrixWorld)); }
      const half = flame ? (flame.max.y - flame.min.y) * 0.5 : Math.max(tall, t.wide * 1.7) * (t.side === 'friend' ? 0.36 : 0.56), high = flame ? (flame.max.y + flame.min.y) / 2 : t.side === 'friend' ? t.tall * 0.74 : t.low + tall * 0.5, eye = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 60);
      // Where it is drawn right now, which on the mountain is not on the flat ground.
      eye.position.set(t.x, high, t.z).addScaledVector(lookFrom, 20); eye.lookAt(t.x, high, t.z);
      const buffer = new THREE.WebGLRenderTarget(size, size, { samples: 4, stencilBuffer: true }), shadows = renderer.shadowMap.autoUpdate, color = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), clear = renderer.autoClear;
      renderer.shadowMap.autoUpdate = false; renderer.autoClear = true; renderer.setClearColor(0, 0); renderer.setRenderTarget(buffer);
      const facing = subject.rotation.y;
      if ('figure' in shape) subject.rotation.y = 0.5;
      scene.add(subject); renderer.render(scene, eye);
      if ('figure' in shape) { subject.rotation.y = facing; home?.add(subject); subject.updateMatrixWorld(true); }
      const data = new Uint8Array(size * size * 4); renderer.readRenderTargetPixels(buffer, 0, 0, size, size, data);
      renderer.setRenderTarget(null); renderer.setClearColor(color, alpha); renderer.shadowMap.autoUpdate = shadows; renderer.autoClear = clear; buffer.dispose();
      const c = document.createElement('canvas'), pen = c.getContext('2d')!, image = pen.createImageData(size, size); c.width = c.height = size;
      for (let y = 0; y < size; y++) image.data.set(data.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);
      // Light has no body of its own, so how bright it is says how much of it there is.
      if ('soft' in shape) for (let i = 0; i < image.data.length; i += 4) image.data[i + 3] = Math.max(image.data[i]!, image.data[i + 1]!, image.data[i + 2]!);
      pen.putImageData(image, 0, 0);
      this.faces.set(`${t.side} ${t.tell().name}`, c.toDataURL());
    }
  }
}
/** Portraits look a little more from the front than the game does. */
const PORTRAIT = { lookFrom: new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(66), THREE.MathUtils.degToRad(42)), fill: inkFill(), line: inkLine() };
