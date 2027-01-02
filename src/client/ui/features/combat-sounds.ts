// Every sound of a fight is made in code. Nothing plays before the first press, because browsers don't allow it.
import { OWN_HIT } from '../../own-hit';
import { fetchStrums, strumOf } from '../harp-strums';
import { elementsOf } from '../../elements';
import { fullAt } from '../../../rules/features/twirl';
import { kinOf, moveIn, WEAPONS } from '../../../rules/features/combat';
import { fightOf, whenOf, type Happening } from '../../fight';
import type { Game } from '../../game';
import { openedOf } from '../../opened';
import { music } from '../../music';
import { soundFiles } from '../../sound-files';
import { soundVolume } from '../../volume';
import { BOSS_SOUNDS } from './boss-sounds';
import { WARTLOCK_SOUNDS } from './wartlock-sounds';
import { SOUND_LAB } from '../../address';
import { kindOf, type ImpKind } from '../../../rules/features/kinds';
import { WHIRL_RISE } from '../../../rules/features/kinds/whirl';
import { slow } from '../../pace';
import { hitOf, strengthOf, swingOf, type Asked, type Sounding } from '../../makings/sounds';
import { newSounds } from '../../makings/new-sounds';
import { BORROWED } from '../../makings/scene-sounds';
import { keyOf, NEW, tuned, tuneOf, type Piece, type Tune } from '../../makings/tunes';
import { takesOf, type Tools } from '../../makings/sound-takes';
import type { Element } from '../../pack/look';
import type { Beat } from './low-health';
import { PuddleSounds } from './puddle-sounds';
import { codedSources, inSeconds, recordings, strikesFrom, weaving, Woven, type Sources } from './woven';
import { doerOf, isHeard, loudness } from '../../others';

const FAR = 14;
/** What enemies do that people have to hear in time. Only with the new sounds. */
const WARNS = /^(boss|wartlock|wind|pounce|brace|blow|crouch|spring|snap|slash|rush|charge)\./;
/** Sounds of enemies that only answer a blow or say that something is over. */
const ANSWERS: ReadonlySet<string> = new Set(['soft', 'untied', 'held', 'chip', 'fray', 'lit', 'wings'].map(sound => `boss.${sound}`));
/** How much is left of what you and others do while an enemy strikes, how quickly it goes and comes back, how long that lasts, in seconds, and how much louder the enemy is. */
const ROOM = { mine: 0.6, theirs: 0.28, falls: 0.015, stays: 0.32, rises: 0.16, warns: 1.5 };
/** Those that were still too soft next to the others in a recorded fight of four, and by how much. */
const SOFT: Readonly<Record<string, number>> = { 'boss.swoosh': 1.8, 'boss.soars': 1.8, 'boss.snap': 2, 'boss.stitch': 1.7, 'boss.storm': 1.5 };
/** What ordinary enemies do, which can come again and again. */
const REPEATS = /^(wind|pounce|brace|blow|crouch|spring|snap|slash|rush|charge|peek|tired)\.|^(slam|struck)$/;
/** How high each kind's voice is, next to an imp's. */
const VOICE: Readonly<Record<ImpKind, number>> = { imp: 1, cub: 1.5, hive: 0.55, totter: 1.25, whirl: 1.7, bellstilt: 0.6, fleecer: 0.8, oompaw: 0.45, moletain: 0.4, netter: 1.15, mender: 1.3, thistlurk: 1.35, huffball: 0.9, prismhorn: 0.5, drizzlepot: 1.1, barkguard: 0.42 };

/** A sound by itself, without a fight around it: the sound lab plays and measures it. */
export interface Alone { move: number; element: Element | null; /** One more enemy of the same swing. */ next?: boolean }
/** For the sound lab (client/ui/sounds/), which plays and mutes single sounds. */
export const desk: { sounds: FightSounds | null } = { sounds: null };

export class FightSounds {
  /** Only these are heard, by their keys. */
  only: ReadonlySet<string> | null = null;
  /** What was changed about each sound. */
  private tunes: (key: string) => Tune = tuneOf;
  /** Hears of every sound as it begins, also of those that `only` leaves out, and what it is made of. */
  heard: ((key: string, pieces: readonly Piece[]) => void) | null = null;
  on = true;
  private audio: AudioContext | null = null;
  private out!: GainNode;
  private noise!: AudioBuffer;
  private readonly puddles = new PuddleSounds();

  constructor() { try { this.on = localStorage.getItem('sound') !== 'off'; } catch { /* private browsing */ } }
  toggle() { this.on = !this.on; try { localStorage.setItem('sound', this.on ? 'on' : 'off'); } catch { /* private browsing */ } soundVolume.tell(); }

  /** Call for any press. */
  wake() { this.prepare(); if (this.audio?.state === 'suspended') void this.audio.resume(); }
  /** Starting the sound can stop the picture for a tenth of a second, so it happens behind the loading screen. It stays silent until the first press. */
  prepare() {
    if (this.audio || typeof AudioContext === 'undefined') return;
    const a = this.audio = new AudioContext();
    this.speakTo(a, soundVolume.speakers(a));
    desk.sounds = this;
    this.noise = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    weaving.hear = (parts, after = 0, first = true) => { this.wake(); void this.weaves().then(woven => { if (first) woven.hush(); if (this.on) woven.play(parts, a.currentTime + 0.03 + after); }); };
    if (weaving.on) void this.weaves();
  }
  /** Where everything of a fight comes together. */
  private speakTo(a: BaseAudioContext, speakers: AudioNode) {
    const out = this.out = a.createGain(), all = a.createDynamicsCompressor(); out.gain.value = 0.4; out.connect(all);
    // The loudest blows of four people pass the first one before it closes, and crackled. Only the new sounds have it until they are approved.
    if (newSounds.offered) { const last = a.createDynamicsCompressor(), less = a.createGain(); last.threshold.value = -4; last.knee.value = 2; last.ratio.value = 20; last.attack.value = 0.001; last.release.value = 0.08; less.gain.value = 0.78; all.connect(last).connect(less).connect(speakers); } else all.connect(speakers);
    this.ways = null;
  }
  /** With the new sounds, what you do and what others do goes through a way of its own, so that both can step back for a moment when an enemy strikes or you are hurt. Four people hit a boss about twenty times a second, and without this nobody hears it draw its sword. */
  private ways: { mine: GainNode; theirs: GainNode } | null = null;
  /** The way that the sound which is being made right now goes. */
  private to: AudioNode | null = null;
  /** How often each sound of an enemy came in a row, with less than 1.4 seconds between two. A Woolgather that leaps on and on sounded like a metronome. */
  private readonly row = new Map<string, { at: number; n: number }>();
  /** What is left of a sound that comes again and again: down to half, so that it still warns. A boss's sounds stay whole. */
  private worn(key: string, t: number): number {
    if (!newSounds.on || !REPEATS.test(key)) return 1;
    const was = this.row.get(key), n = was && t - was.at < 1.4 ? was.n + 1 : 0;
    this.row.set(key, { at: t, n }); return Math.max(0.5, 0.87 ** n);
  }
  /** much: how close it is, and how fresh. */
  private wayOf(h: Happening, game: Game, key: string, alone: boolean, much: number): AudioNode {
    const ouch = OWN_HIT.on && (h.t === 'bit' || h.t === 'fell') && h.who === game.you;
    if ((!newSounds.on && !OWN_HIT.on) || alone) return this.out;
    const a = this.audio!, t = a.currentTime, by = doerOf(h);
    if (!this.ways) { const way = () => { const g = a.createGain(); g.connect(this.out); return g; }; this.ways = { mine: way(), theirs: way() }; }
    // Everything else steps back for a moment, so that the blow on you is heard through a group without being louder.
    if (!newSounds.on && ouch) for (const { gain } of [this.ways.theirs, this.ways.mine]) { gain.cancelScheduledValues(t); gain.setTargetAtTime(OWN_HIT.quiet, t, ROOM.falls); gain.setTargetAtTime(1, t + 0.16, ROOM.rises); }
    if (!newSounds.on) return by === null || ouch ? this.out : by === game.you ? this.ways.mine : this.ways.theirs;
    if (WARNS.test(key) && !ANSWERS.has(key) || ((h.t === 'bit' || h.t === 'fell') && h.who === game.you)) {
      for (const [way, less] of [[this.ways.theirs, ROOM.theirs], [this.ways.mine, ROOM.mine]] as const) { const g = way.gain; g.cancelScheduledValues(t); g.setTargetAtTime(1 - (1 - less) * Math.min(1, much), t, ROOM.falls); g.setTargetAtTime(1, t + ROOM.stays, ROOM.rises); }
      return this.out;
    }
    return by === null && !ANSWERS.has(key) ? this.out : by === game.you ? this.ways.mine : this.ways.theirs;
  }
  /** With the new sounds, blows that fall together make room for each other, so that a crowd doesn't turn into one dull rumble. Your own stay as they are. */
  private amid(h: Happening, game: Game, t: number): number {
    if (!newSounds.on) return 1;
    const mine = doerOf(h) === game.you, key = keyOf(h);
    this.blows = this.blows.filter(b => t - b.at < 0.2);
    // The same blow of somebody else twice in a moment adds nothing but noise.
    const much = mine ? 1 : (this.blows.some(b => b.key === key && t - b.at < 0.16) ? 0.4 : 1) / Math.sqrt(1 + 0.6 * this.blows.length);
    this.blows.push({ at: t, key }); return much;
  }
  /** When each person last hit something, on the clock of the audio: the further enemies of one blow sound softer. */
  private readonly struck = new Map<number, number>();
  /** The last blows, whoever dealt them. */
  private blows: { at: number; key: string }[] = [];
  private woven: Woven | null = null;
  /** The last strum of everyone's harp, which still rings. */
  private readonly rings = new Map<number, GainNode>();
  private weaver: Promise<Woven> | null = null;
  /** The sounds that are put together from parts (woven.ts). Their recordings come when somebody first wants them. */
  private weaves(): Promise<Woven> {
    const a = this.audio!;
    return this.weaver ??= Promise.all([codedSources(a.sampleRate), recordings(a).catch(() => [])]).then(([coded, all]) => this.woven = new Woven(a, this.out, this.sources = { ...coded, ...strikesFrom(all) }));
  }
  private sources: Sources = {};
  /** What this sound looks like as a wave, for the sound lab: the same code, played into a buffer. */
  async render(h: Happening, game: Game, alone: Alone, key: string, tune: Tune, seconds = 3): Promise<{ wave: AudioBuffer; pieces: ReadonlySet<Piece> }> {
    this.prepare(); await Promise.all([this.weaves(), fetchStrums(this.audio!)]);
    const { sampleRate: rate } = this.audio!, a = new OfflineAudioContext(1, Math.round(rate * seconds), rate), twin = new FightSounds(), pieces = new Set<Piece>();
    twin.on = true; twin.tunes = () => tune; twin.audio = a as unknown as AudioContext; twin.noise = this.noise; twin.speakTo(a, a.destination);
    twin.woven = new Woven(a, twin.out, this.sources); twin.only = new Set([key]); twin.heard = (k, all) => { if (k === key) for (const p of all) pieces.add(p); };
    twin.play(h, game, alone);
    return { wave: await a.startRendering(), pieces };
  }
  /** Where a sound goes that was given more or less bass or brightness. */
  private through({ bass, bright, pitch, middle = 1000 }: Tune): AudioNode {
    const a = this.audio!; let last: AudioNode = this.to ?? this.out;
    for (const [type, hertz, db] of [['lowshelf', Math.max(90, middle * pitch * 0.8), bass], ['highshelf', Math.min(9000, middle * pitch * 1.25), bright]] as const) if (db) { const f = a.createBiquadFilter(); f.type = type; f.frequency.value = hertz; f.gain.value = db; f.connect(last); last = f; }
    return last;
  }
  /** Plays parts as the sound with this key, with all that was changed about it. */
  private weaveAs(key: string, parts: readonly Sounding[], at: number, near: number, pace: number) {
    if (!parts.length) return;
    this.heard?.(key, parts.map(p => p.source));
    if (this.only ? !this.only.has(key) : newSounds.only && !newSounds.only.test(key)) return;
    const tune = this.tunes(key), take = tune.take ? takesOf(key).find(one => one.id === tune.take)?.parts : undefined;
    this.woven!.play(tuned(take ? take(parts) : parts, tune), at + tune.late / 1000 / pace, near, pace, { out: this.through(tune), pitch: tune.pitch, long: tune.long, vary: tune.vary });
  }
  /** Whether all of this is heard from parts. A blow on a boss, and falling down, still have today's sound too. */
  private weave(h: Happening, game: Game, t: number, near: number, alone?: Alone): boolean {
    if (h.t !== 'swing' && h.t !== 'hit' && h.t !== 'beaten') return false;
    if (!this.woven) { void this.weaves(); return false; }
    const who = h.t === 'swing' ? h.who : h.by, swing = alone ? undefined : fightOf(game).swings.get(who), same = swing?.weapon === h.weapon ? swing : null, nth = h.t === 'swing' ? h.move : same?.move ?? alone?.move ?? 0, move = moveIn(h.weapon, nth, same?.finale ?? 0);
    const made: readonly Element[] = alone ? alone.element ? [alone.element] : [] : (elementsOf(game).made.get(who) ?? []).slice(0, 3), of: Asked = { weapon: h.weapon, element: made[0] ?? null, foe: h.t === 'swing' ? null : h.kind, long: move.time / (same?.quick ?? 1), strong: strengthOf(move.stagger) }, pace = Math.max(0.05, slow.paused ? 1 : slow.speed);
    const again = alone ? !!alone.next : h.t !== 'swing' && t - (this.struck.get(who) ?? -1) < 0.06, at = h.t === 'swing' ? t + (same ? inSeconds(whenOf(same, move.contact) - performance.now()) : move.contact / 1000) : t;
    if (h.t !== 'swing' && !alone) this.struck.set(who, t);
    if (!alone && h.t !== 'swing') near *= this.amid(h, game, t);
    const parts = (asked: Asked) => (h.t === 'swing' ? swingOf(asked) : hitOf(asked, again)), share = 1 / Math.sqrt(Math.max(1, made.length));
    // The last blow was heard a moment ago, and now only the fall is.
    if (newSounds.on && h.t === 'beaten' && again) return false;
    // Each further element adds only its own layer.
    // The recorded blow of a sword stands for everything but what the element adds.
    const recorded = !SOUND_LAB && !newSounds.on && h.t !== 'swing' && kinOf(h.weapon) === 'thorn_sword' && soundFiles.play('sword-hit', near * (0.8 + 0.25 * of.strong));
    const all = parts(of), rest = recorded ? [] : all.filter(p => p.layer !== 'element');
    this.weaveAs(h.t === 'swing' ? `swing.${h.weapon}.${nth}` : again ? `hit.${h.weapon}.next` : `hit.${h.weapon}.${nth}`, rest.filter(p => !p.foe), at, near, pace);
    if (h.t !== 'swing') this.weaveAs(`body.${h.kind}`, rest.filter(p => p.foe), at, near, pace);
    made.forEach((element, i) => this.weaveAs(`element.${element}`, (i ? parts({ ...of, element }) : all).filter(p => p.layer === 'element').map(p => ({ ...p, loud: p.loud * share })), at, near, pace));
    return h.t !== 'beaten';
  }

  /** The rain that Becca chose. Like the songs, its file has the last second before the loop and the first one after it. `long` is the loop, in seconds, and `loud` keeps it under the music, and `hushed` is what is left of that while a boss's song plays. docs/guide/music.md says where it is from. */
  private readonly drizzle = { file: '/sounds/rain.mp3', long: 48, loud: 0.46, hushed: 0.2 };
  private shower: GainNode | 'coming' | null = null;
  /** No connection: when to try again. */
  private again = 0;
  /** The rain: a recording that repeats without a seam, fetched with the first rain. much: from 0 to 1. */
  rain(much: number) {
    const a = this.audio;
    if (!a || a.state !== 'running' || this.shower === 'coming') return;
    if (this.shower) this.shower.gain.setTargetAtTime(this.on ? much * this.drizzle.loud * (music.dramatic ? this.drizzle.hushed : 1) : 0, a.currentTime, this.on ? 0.7 : 0.25);
    else if (this.on && much > 0 && a.currentTime >= this.again) void this.startRain(a);
  }
  private async startRain(a: AudioContext) {
    this.shower = 'coming';
    try {
      const answer = await fetch(this.drizzle.file);
      if (!answer.ok) throw new Error(String(answer.status));
      const s = a.createBufferSource(), all = a.createGain();
      s.buffer = await new OfflineAudioContext(2, 1, 32000).decodeAudioData(await answer.arrayBuffer());
      s.loop = true; s.loopStart = 0.5; s.loopEnd = 0.5 + this.drizzle.long;
      all.gain.value = 0; s.connect(all).connect(this.out); s.start(0, 1);
      this.shower = all;
    } catch { this.shower = null; this.again = a.currentTime + 10; }
  }

  /** Two soft, deep thumps. The higher tone in each is what small speakers can play. How urgent they are is in low-health.ts. */
  heartbeat({ loud, apart, high }: Beat) {
    // An entry about one sound (client/fresh-sounds.ts) is silent otherwise.
    if (newSounds.only) return;
    const a = this.audio;
    if (!a || !this.on) return;
    for (const [after, volume] of [[0, 0.7], [apart, 0.45]] as const) for (const [from, to, share] of [[82, 44, 1], [165, 88, 0.4]] as const) {
      const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + 0.001 + after;
      o.frequency.setValueAtTime(from * high, t); o.frequency.exponentialRampToValueAtTime(to * high, t + 0.17);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(volume * share * loud, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.19);
    }
  }

  /** alone: as loud as your own, whoever does it and wherever. */
  play(h: Happening, game: Game, alone?: Alone) {
    const a = this.audio;
    if (!a || !this.on) return;
    const at = 'x' in h ? h : game.people.get(h.who)?.shown, me = game.position, close = alone ? 1 : (at ? 1 - Math.hypot(at.x - me.x, at.z - me.z) / FAR : 0) * loudness(h) * (OWN_HIT.on && (h.t === 'bit' || h.t === 'fell') && h.who === game.you ? 0.7 + 0.5 * (fightOf(game).ownHurt?.much ?? 0.6) : 1);
    if (close <= 0 || (!alone && !isHeard(h, performance.now(), h.t === 'swing' && h.move > 0 && h.move === WEAPONS[h.weapon].moves.length - 1))) return;
    const t = a.currentTime + 0.001;
    const key = keyOf(h), tired = alone ? 1 : this.worn(key, t); this.to = this.wayOf(h, game, key, !!alone, h.t === 'bit' || h.t === 'fell' ? 1 : tired * Math.sqrt(close));
    if (weaving.on && this.weave(h, game, t, close, alone)) return;
    const tune = this.tunes(key), p = 1 + (Math.random() * 0.12 - 0.06) * Math.min(1, tune.vary);
    // More than the usual difference is for all of it, also for what always sounds the same by itself.
    const more = Math.max(0, tune.vary - 1), other = (1 + (Math.random() * 2 - 1) * Math.min(0.45, 0.05 * more)) * (tired < 1 || (newSounds.on && !alone && h.t === 'thud' && h.by !== game.you) ? 0.92 + Math.random() * 0.16 : 1), louder = 1 + (Math.random() * 2 - 1) * Math.min(0.6, 0.12 * more);
    if (!SOUND_LAB && !newSounds.on && NEW.has(key)) return;
    this.heard?.(key, ['tone', 'noise']);
    if (this.only ? !this.only.has(key) : newSounds.only && !newSounds.only.test(key)) return;
    const loud = close * tired * tune.loud * louder * (h.t === 'thud' && !alone ? this.amid(h, game, t) : newSounds.on && !alone && WARNS.test(key) && !ANSWERS.has(key) ? ROOM.warns * (SOFT[key] ?? 1) : 1), out = this.through(tune), { tone: tones = 1, noise: noises = 1 } = tune.parts;
    /** Everything about a sound's times goes by this: `when` counts from t. */
    const then = (when: number) => Math.max(a.currentTime, t + (when - t) * tune.long + tune.late / 1000), high = (hertz: number) => Math.min(a.sampleRate * 0.49, Math.max(10, hertz * tune.pitch * other));
    const hiss = (at: number, lasts: number, from: number, to: number, much: number, rises = 0.01) => {
      const when = then(at), length = lasts * tune.long, volume = much * noises, attack = rises * tune.long; if (volume * loud < 0.0002) return;
      const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      s.buffer = this.noise; s.loop = tune.long > 1; f.type = 'bandpass'; f.Q.value = 1;
      f.frequency.setValueAtTime(high(from), when); f.frequency.exponentialRampToValueAtTime(high(to), when + length);
      g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(volume * loud, when + attack); g.gain.exponentialRampToValueAtTime(0.0001, when + length);
      s.connect(f).connect(g).connect(out); s.start(when, Math.random() * 0.5, length + 0.05);
    };
    const tone = (at: number, lasts: number, from: number, to: number, much: number, type: OscillatorType = 'sine') => {
      const when = then(at), length = lasts * tune.long, volume = much * tones; if (volume * loud < 0.0002) return;
      const o = a.createOscillator(), g = a.createGain();
      o.type = type; o.frequency.setValueAtTime(high(from), when); o.frequency.exponentialRampToValueAtTime(high(to), when + length);
      g.gain.setValueAtTime(volume * loud, when); g.gain.exponentialRampToValueAtTime(0.0001, when + length);
      o.connect(g).connect(out); o.start(when); o.stop(when + length + 0.02);
    };
    const hum = (at: number, lasts: number, from: number, to: number, much: number, rise = 0.1) => {
      const when = then(at), length = lasts * tune.long, volume = much * tones * loud; if (volume < 0.0002) return;
      const o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(high(from), when); o.frequency.exponentialRampToValueAtTime(high(to), when + length);
      g.gain.setValueCurveAtTime(Float32Array.from({ length: 40 }, (_, i) => { const x = i / 39 * lasts; return volume * Math.sin(Math.PI / 2 * (x < rise ? x / rise : Math.max(0, (lasts - x) / (lasts - rise)))) ** 2; }), when, length); o.connect(g).connect(out); o.start(when); o.stop(when + length + 0.01);
    };
    /** The strum of a song's chord, as it was recorded. A hand on the strings ends the strum before, so they never pile up. */
    const strum = (song: number, by: number, much: number, again = false) => {
      const sound = strumOf(song), when = then(t); if (!sound) { if (!again) void fetchStrums(a).then(() => { if (a.currentTime < when + 0.3) strum(song, by, much, true); }); return; }
      const volume = much * tones * loud; if (volume < 0.0002) return;
      const s = a.createBufferSource(), g = a.createGain(), was = this.rings.get(by); s.buffer = sound; s.playbackRate.value = tune.pitch; g.gain.value = volume; s.connect(g).connect(out); s.start(Math.max(when, a.currentTime));
      if (was && was.context === a) was.gain.setTargetAtTime(0, when, 0.06);
      this.rings.set(by, g);
    };
    /** Each crack in the shield is a little higher than the last, but far too little for a tune. Only the turns of a Golden Thread go up a scale. */
    const climbs = h.t === 'scene' && h.n ? 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][Math.min(10, h.n - 1)]! / 12) : h.t === 'cracks' ? 1 + 0.02 * Math.min(4, h.n - 1) : 1, much = h.t === 'lets-out' ? 0.4 + 0.12 * h.n : 1;
    const made = tune.take ? takesOf(key).find(one => one.id === tune.take)?.made : undefined; const tools: Tools = { t, p, tone, hiss, hum, play: parts => this.woven?.play(tuned(parts, { ...tune, loud: 1 }), t + tune.late / 1000, loud * much, 1, { out, pitch: tune.pitch * other * climbs, long: tune.long, vary: tune.vary }) }; if (made) { made(tools); return; }
    /** Whether lightning is in what they strike with. */
    const shocks = (who: number) => elementsOf(game).edges.get(who) === 'lightning';
    // The Drizzlepot is all water: it gurgles as it fills, and hisses and splashes as it pours. The deep ones are for when it is the last one left (kinds/drizzlepot-rage.ts).
    if ('kind' in h && h.kind === 'drizzlepot') {
      const gulp = (when: number, deep: number, loud: number) => { tone(when, 0.16, 130 * deep, 420 * deep, loud, 'sine'); hiss(when + 0.05, 0.14, 500, 1300, loud * 0.5, 0.03); };
      switch (h.t) {
        case 'swell': gulp(t, 1.2 * p, 0.16); return;
        case 'toot': hiss(t, 0.6, 2400, 1100, 0.3, 0.06); return;
        case 'brace': [0.3, 0.6, 0.9].forEach((d, i) => gulp(t + d, 0.62 + i * 0.16, 0.5)); hiss(t, 1.4, 250, 1500, 0.4, 1.1); tone(t + 1.32, 0.3, 120, 42, 0.8); return;
        case 'wind': gulp(t, 0.7 * p, 0.4); hiss(t + 0.1, 0.75, 400, 2600, 0.3, 0.65); return;
        case 'blow': hiss(t, 0.7, 3200, 900, 0.95, 0.01); hiss(t, 0.65, 700, 300, 0.6, 0.02); tone(t, 0.25, 160, 55, 0.6); return;
        case 'snarl': gulp(t, 0.6 * p, 0.45); gulp(t + 0.22, 0.75 * p, 0.45); return;
        case 'crouch': [0, 0.22, 0.42, 0.58, 0.7].forEach((d, i) => gulp(t + d, 0.55 + i * 0.12, 0.35)); return;
        case 'snap': hiss(t, 0.5, 2600, 500, 1, 0.005); tone(t, 0.35, 150, 40, 1); return;
      }
    }
    switch (h.t) {
      case 'pulse': {
        // Only a staff with life in it sings.
        if (elementsOf(game).edges.get(h.who) !== 'life') { const big = h.n === 2; tone(t, big ? 0.2 : 0.12, big ? 420 : 520, big ? 150 : 230, big ? 0.16 : 0.1, 'triangle'); hiss(t, big ? 0.2 : 0.12, 2600, 700, big ? 0.2 : 0.12, 0.004); if (shocks(h.who)) hiss(t, 0.09, 6000, 2400, 0.16, 0.002); break; }
        const f = [523, 659, 784][h.n]!; tone(t, 0.3, f, f * 1.01, 0.09, 'triangle'); break; }
      // Dull and short, and it falls: nothing came.
      case 'fizzle': hiss(t, 0.16, 900, 220, 0.34 * h.part, 0.008); tone(t, 0.13, 175, 88, 0.2 * h.part, 'triangle'); break;
      // A strike from far away: air, and a high soft tone that answers it.
      case 'echo': hiss(t, 0.16, 900 * p, 3200 * p, 0.2 + 0.15 * h.heavy, 0.05); tone(t + 0.03, 0.26, 1175 * p, 880 * p, 0.05, 'sine'); if (h.heavy > 0.5) tone(t + 0.02, 0.2, 120, 55, 0.3); break;
      case 'swing':
        if (h.weapon === 'fists') hiss(t, h.move === 2 ? 0.16 : 0.11, 500 * p, 1500 * p, 0.3, 0.04);
        // The waves of light have a sound of their own, see 'wave'. Before the large one it draws in the air.
        else if (h.weapon === 'cloud_staff') { if (!h.move) hiss(t + 0.08, 0.16, 700 * p, 2600 * p, 0.26, 0.05); else if (h.move === 2) hiss(t + 0.04, 0.22, 300, 1900, 0.22, 0.16); else { hiss(t + 0.06, 0.46, 300, 2200, 0.2, 0.38); hiss(t + 0.46, 0.2, 600, 2800, 0.34, 0.06); } }
        // Its stroke has a sound of its own, see 'hop', and nothing else with it.
        else if (h.weapon === 'moonwood_lantern') void fetchStrums(a);
        // It hums through the air. Its ray has a sound of its own.
        else if (h.weapon === 'storm_staff') {
          if (!h.move) hiss(t + 0.11, 0.14, 500 * p, 2300 * p, 0.55, 0.05);
          else if (h.move === 1) hiss(t + 0.12, 0.14, 460 * p, 2700 * p, 0.8, 0.07);
          // The twirl is one rush of air just before it strikes.
          else if (h.move === 2) { hiss(t + 0.145, 0.14, 560 * p, 2900 * p, 0.9, 0.07); tone(t + 0.105, 0.2, 140, 230, 0.12, 'triangle'); }
          // The back end only whispers past. Then it hums higher until it is let go.
          else if (h.move === 3) { hiss(t + 0.07, 0.14, 640 * p, 2600 * p, 0.35, 0.07); tone(t + 0.25, 0.16, 250, 460, 0.13, 'triangle'); hiss(t + 0.25, 0.14, 1200, 3800, 0.13, 0.11); hiss(t + 0.28, 0.2, 400 * p, 2500 * p, 0.75, 0.09); }
          // The last one draws in the air, and then everything goes at once.
          else if (h.move === 4) { hiss(t + 0.04, 0.17, 900, 3400, 0.16, 0.13); hiss(t + 0.17, 0.27, 340 * p, 3100 * p, 1.05, 0.09); tone(t + 0.22, 0.36, 100, 36, 0.85); }
          // The throw of the right click sounds once they swing forward, see 'throws'.
        }
        // Each pulse of the Wooden Staff has its own sound, see 'pulse'.
        else if (h.weapon === 'bloom_staff') { if (!h.move) break; hiss(t, 0.26, 2600 * p, 300 * p, 1.1, 0.012); tone(t, 0.22, 170, 48, 0.8); [659, 784, 988, 1319].forEach((f, i) => tone(t + 0.06 + i * 0.05, 0.32, f, f, 0.08, 'triangle')); }
        // Two broad swishes. The bash creaks back and pushes a wall of air ahead, each spin whirls higher than the one before, and the throw winds up with a whistle.
        else if (kinOf(h.weapon) === 'acorn_shield') {
          // Two quick cuts through the air, the second higher, a push, a whirl that hums higher as it charges, and one huge push with all of its weight. Its ghost has sounds of its own, see 'sends' and 'comes'.
          if (h.weapon === 'nightglass_shield') {
            if (h.move < 2) { const up = h.move ? 1.14 : 1; hiss(t + 0.11, 0.15, 420 * up * p, 2700 * up * p, 0.8, 0.07); tone(t + 0.14, 0.16, 130 * up, 220 * up, 0.18, 'triangle'); tone(t + 0.18, 0.18, 1320 * up * p, 1300 * up * p, 0.04, 'triangle'); }
            else if (h.move === 2) { hiss(t + 0.15, 0.15, 220 * p, 1100 * p, 0.8, 0.08); tone(t + 0.17, 0.2, 95, 44, 0.6); }
            else if (h.move === 3) { hiss(t + 0.04, 0.34, 320 * p, 3000 * p, 0.8, 0.22); tone(t + 0.04, 0.52, 95, 330, 0.2, 'triangle'); }
            else if (h.move === 4) { tone(t, 0.17, 330, 400, 0.12, 'triangle'); hiss(t + 0.13, 0.2, 180 * p, 1700 * p, 1.2, 0.07); tone(t + 0.16, 0.5, 105, 28, 1.15); [1245, 1661].forEach((f, i) => tone(t + 0.18 + i * 0.012, 0.3, f * p, f * 0.99 * p, 0.05, 'triangle')); }
            else hiss(t + 0.05, 0.13, 500 * p, 1900 * p, 0.3, 0.07);
          }
          else if (h.weapon === 'silver_shield' && !h.move) { hiss(t + 0.15, 0.15, 240 * p, 1200 * p, 0.8, 0.08); tone(t + 0.17, 0.2, 100, 46, 0.55); }
          else if (h.weapon === 'silver_shield' && h.move < 3) { hiss(t + 0.05, 0.16, 420 * p, 2900 * p, 0.6, 0.07); tone(t + 0.05, 0.16, 120 * p, 210 * p, 0.14, 'triangle'); }
          // The last bash creaks back for longer, and has more air and weight.
          else if (h.weapon === 'acorn_shield' && h.move < 3) { const last = h.move === 2, later = last ? 0.105 : 0; tone(t + 0.02, 0.16 + later, 130, last ? 215 : 190, last ? 0.16 : 0.12, 'triangle'); hiss(t + 0.18 + later, 0.17, 220 * p, (last ? 1350 : 1100) * p, last ? 1.05 : 0.8, 0.09); tone(t + 0.2 + later, last ? 0.3 : 0.2, 95, last ? 36 : 45, last ? 0.95 : 0.55); }
          else if (h.weapon === 'silver_shield' && h.move < 6) { const n = h.move - 3, after = n ? 0 : 0.12; hiss(t + after, 0.21, (380 + 90 * n) * p, (2300 + 500 * n) * p, 0.6 + 0.12 * n, 0.1); tone(t + after, 0.2, (120 + 25 * n) * p, (220 + 45 * n) * p, 0.2, 'triangle'); if (n === 2) tone(t + 0.1, 0.24, 110, 42, 0.6); }
          else { hiss(t + 0.05, 0.2, 500, 1500, 0.2, 0.15); hiss(t + 0.23, 0.18, 700 * p, 3600 * p, 0.85, 0.11); }
        }
        // Short and high, each hand a little different, then two for the turn and one for the stab. The sound of the figure is under 'sends'. The dash to it swallows the air, and comes out of it.
        else if (h.weapon === 'nightglass_daggers') {
          // A snap of air for each cut, a longer breath for a turn, and for a stab a deeper one with a ring.
          if (h.move < 6) { const up = 1 + h.move * 0.06, turns = h.move > 3; hiss(t + (turns ? 0.07 : 0.055), turns ? 0.12 : 0.06, 1500 * p * up, 6000 * p * up, turns ? 0.5 : 0.6, turns ? 0.04 : 0.015); }
          else if (h.move < 8) { const at = h.move === 6 ? 0.1 : 0.06; hiss(t + at, 0.09, 1100 * p, 5600 * p, h.move === 6 ? 0.6 : 0.8, 0.02); tone(t + at + 0.03, 0.16, (h.move === 6 ? 1400 : 1560) * p, (h.move === 6 ? 1380 : 1540) * p, 0.08, 'triangle'); }
          else if (h.move > 8) { if (h.move === 9) { hiss(t, 0.13, 3200, 320, 0.6, 0.02); tone(t, 0.16, 240, 70, 0.3, 'triangle'); } hiss(t + (h.move === 9 ? 0.07 : 0.01), 0.14, 1000 * p, (h.move === 9 ? 4600 : 6000) * p, 0.7, 0.05); }
        }
        // One straight push through the air.
        else if (h.weapon === 'edelweiss_spear') { const [after, long, loud] = ([[0.06, 0.13, 0.55], [0.06, 0.13, 0.55], [0.14, 0.13, 0.65], [0.24, 0.18, 0.85], [0.03, 0.1, 0.65], [0.03, 0.1, 0.75], [0.05, 0.18, 0.95]] as const)[h.move]!; hiss(t + after, long, 900 * p, (h.move % 2 ? 4300 : 3800) * p, loud, long * 0.4); }
        // Wood that creaks a little while the string goes back. The shot itself is under 'bow'.
        // A crossbow is drawn already. Before the huge bolt it creaks as they brace.
        else if (h.weapon === 'emberwood_crossbow') { if (h.move === 5) { tone(t + 0.03, 0.26, 120 * p, 210 * p, 0.05, 'sawtooth'); hiss(t + 0.02, 0.28, 300, 900, 0.14, 0.2); } else if (h.move > 5) hiss(t, 0.2, 500 * p, 2200 * p, 0.4, 0.08); }
        else if (kinOf(h.weapon) === 'willow_bow') { const great = h.weapon === 'emberwood_greatbow', long = great ? h.move === 2 ? 0.56 : 0.32 : h.weapon === 'ramhorn_bow' ? 0.58 : 0.38; if (h.move === 2 || great) { tone(t + 0.03, long - 0.04, 150 * p, 330 * p, 0.05, 'sawtooth'); hiss(t + 0.02, long, 380, 1500, 0.14, long - 0.06); } else hiss(t, 0.08, 600 * p, 1500 * p, 0.12, 0.06); }
        // It scrapes over the ground, comes around with a deep hum, and falls back to the ground. The last one hangs in the air and comes down with all its weight.
        else if (h.weapon === 'bellringer') {
          if (h.move < 2) { const at = h.move ? 0.115 : 0.11; hiss(t + 0.02, 0.3 + at, 160, 420, 0.22, 0.2); hiss(t + 0.29 + at, 0.3, 170 * p, 1300 * p, 0.85, 0.17); tone(t + 0.29 + at, 0.34, 62 * p, 150 * p, 0.5, 'triangle'); hiss(t + 0.68 + at, 0.14, 420, 120, 0.3, 0.01); }
          // The jump of the right click lands sooner.
          else { const at = h.move > 2 ? t - 0.4 : t; if (h.move > 2) hiss(t + 0.1, 0.2, 260 * p, 900 * p, 0.45, 0.06); else tone(t + 0.1, 0.5, 120, 260, 0.16, 'triangle'); hiss(at + 0.74, 0.17, 220 * p, 1800 * p, 0.9, 0.13); tone(at + 0.88, 0.55, 98, 24, 1.5); tone(at + 0.88, 0.16, 190, 60, 0.8, 'triangle'); hiss(at + 0.88, 0.3, 900, 110, 0.9, 0.004); }
        }
        else if (h.weapon === 'frostfang') {
          const [after, long, low] = ([[0.215, 0.2, 480], [0.16, 0.2, 540], [0.29, 0.3, 300], [0.39, 0.17, 280], [0.04, 0.24, 200]] as const)[h.move]!;
          hiss(t + after, long, low * p, 2100 * p, 0.7, long * 0.5); tone(t + after, long, 95 * p, (h.move < 2 ? 280 : 180) * p, 0.3, 'triangle');
          if (h.move === 3) { tone(t + 0.48, 0.42, 115, 26, 1.4); hiss(t + 0.48, 0.24, 1000, 140, 0.8, 0.004); }
        }
        // A long pole: low air that lasts, a heave, and glass that rings as the axe bites. The hook clicks in, and then the whole turn hums louder and louder.
        else if (h.weapon === 'nightglass_halberd') {
          if (h.move === 1 || h.move === 2) { const at = h.move === 2 ? 0.26 : 0.27; hiss(t + at, 0.22, 280 * p, 2300 * p, 0.85, 0.1); tone(t + at, 0.24, 80 * p, 230 * p, 0.32, 'triangle'); }
          else if (h.move === 0) hiss(t + 0.09, 0.1, 800 * p, 3600 * p, 0.5, 0.04);
          else if (h.move === 3) { hiss(t + 0.19, 0.14, 500 * p, 3200 * p, 0.85, 0.08); tone(t + 0.21, 0.16, 110 * p, 280 * p, 0.4, 'triangle'); }
          // Torn back out: it scrapes, and the air goes the other way.
          else if (h.move === 4) { hiss(t + 0.02, 0.18, 2600 * p, 500 * p, 0.8, 0.03); tone(t + 0.03, 0.16, 620 * p, 240 * p, 0.16, 'sawtooth'); }
          else if (h.move === 5) { tone(t + 0.08, 0.32, 90, 230, 0.14, 'triangle'); hiss(t + 0.29, 0.15, 260 * p, 2200 * p, 0.85, 0.11); tone(t + 0.415, 0.46, 112, 25, 1.5); hiss(t + 0.415, 0.26, 1100, 130, 0.85, 0.004); tone(t + 0.42, 0.5, 1480 * p, 1420 * p, 0.09, 'triangle'); }
          else { hiss(t + 0.12, 0.09, 900 * p, 3600 * p, 0.55, 0.05); tone(t + 0.2, 0.12, 1250 * p, 700 * p, 0.2, 'triangle'); hiss(t + 0.22, 0.42, 170 * p, 2700 * p, 0.9, 0.34); tone(t + 0.22, 0.42, 60 * p, 270 * p, 0.45, 'triangle'); }
        }
        else if (h.weapon === 'moonsliver') { const [after, long, high] = ([[0.07, 0.12, 4400], [0.03, 0.11, 3000], [0.03, 0.11, 3500], [0.03, 0.11, 3200], [0.3, 0.2, 4600], [0.05, 0.2, 3600]] as const)[h.move]!; hiss(t + after, long, 800 * p, high * p, [0.65, 0.42, 0.42, 0.45, 0.85, 0.75][h.move]!, long * 0.4); }
        else if (kinOf(h.weapon) === 'acorn_maul') { hiss(t + 0.24, 0.2, 300 * p, 1200 * p, 0.55, 0.12); tone(t + 0.42, 0.3, 105, 32, 1); hiss(t + 0.42, 0.18, 700, 160, 0.5, 0.004); }
        // Big and slow: more air, and lower.
        else if (kinOf(h.weapon) === 'greatsword') {
          if (h.move === 3) { hiss(t + 0.17, 0.12, 1100 * p, 260, 0.5, 0.004); tone(t + 0.17, 0.14, 130, 60, 0.5, 'triangle'); hiss(t + 0.3, 0.24, 260 * p, 1500 * p, 0.6, 0.1); }
          else { if (h.move === 2) tone(t + 0.1, 0.42, 70 * p, 130 * p, 0.14, 'triangle'); const at = [0.13, 0.1, 0.52][h.move]!, long = h.move === 2 ? 0.22 : 0.28; hiss(t + at, long, (h.move === 1 ? 420 : 340) * p, 1900 * p, 0.7, long * 0.5); tone(t + at, long, 95 * p, 180 * p, 0.25, 'triangle'); }
        }
        else if (h.weapon === 'harvest_sickle') { if (h.move < 3) hiss(t + (h.move ? 0.045 : 0.08), h.move ? 0.16 : 0.13, (h.move ? 900 : 700) * p, (h.move ? 3400 : 2600) * p, 0.5, 0.03); else { if (h.move === 3) tone(t + 0.02, 0.2, 260 * p, 620 * p, 0.06, 'triangle'); hiss(t + (h.move === 3 ? 0.2 : 0), 0.21, 600 * p, (h.move === 3 ? 2800 : 3500) * p, 0.6, 0.1); } }
        else if (h.move === 2) { tone(t + 0.05, 0.4, 330 * p, 990 * p, 0.07, 'triangle'); hiss(t + 0.31, 0.14, 400 * p, 1900 * p, 0.65, 0.08); tone(t + 0.4, 0.24, 130, 38, 0.8); hiss(t + 0.4, 0.16, 900, 200, 0.4, 0.004); }
        else hiss(t + (kinOf(h.weapon) === 'thorn_sword' ? h.move ? 0.055 : 0.04 : 0.08), 0.15, (h.move ? 850 : 700) * p, (h.move ? 3100 : 2600) * p, 0.5, 0.03);
        break;
      // It rises out of the pendant and arrives in the weapon with a soft ring. A Rush is quicker and brighter. Pressed again, only the ring comes.
      case 'release': {
        // Two quick breaths of air, the second higher.
        if (h.kind === 'white') { [0, 0.08].forEach((later, i) => hiss(t + later, 0.15, (500 + 260 * i) * p, (1700 + 800 * i) * p, 0.26 + 0.05 * i, 0.04)); tone(t, 0.12, 150 * p, 70, 0.35); break; }
        const blue = h.kind === 'blue', rings = blue ? 0.24 : 0.12;
        if (!h.again) { hiss(t, rings + 0.1, blue ? 380 : 900, blue ? 2100 : 4200, 0.34, rings * 0.8); tone(t, rings + 0.08, blue ? 165 : 330, blue ? 495 : 880, 0.2, 'triangle'); }
        const at = t + (h.again ? 0 : rings); tone(at, 0.34, blue ? 494 : 880, blue ? 494 : 880, 0.13, 'triangle'); tone(at, 0.22, blue ? 988 : 1319, blue ? 988 : 1319, 0.06);
        break;
      }
      case 'splash': this.puddles.play(a, out, this.noise, h.who, h.big >= 1, loud); break;
      case 'cast': hiss(t, 0.26, 300 * p, 1500 * p, 0.28, 0.05); tone(t, 0.18, 240 * p, 560 * p, 0.09, 'triangle'); break;
      case 'boom': tone(t, 0.26, 130 * p, 44, 0.5); hiss(t, 0.26, 1000, 200, 0.36, 0.01); break;
      case 'bow': {
        const step = (n: number) => 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21][Math.min(9, n - 1)]! / 12);
        switch (h.does) {
          // The wood gives a dry knock as the bow springs forward, the string hums on, and the air rushes after the arrow.
          case 'quick': tone(t, 0.07, 190 * p, 58, 1); tone(t, 0.13, 400 * p, 150 * p, 0.6, 'triangle'); tone(t, 0.025, 1900 * p, 500, 0.32, 'square'); hiss(t, 0.03, 6500, 2600, 0.9, 0.001); hiss(t + 0.008, 0.13, 4400 * p, 900, 0.42, 0.004); break;
          case 'fan': tone(t, 0.13, 165 * p, 40, 1.4); tone(t, 0.26, 270 * p, 92, 0.95, 'triangle'); tone(t, 0.03, 1700 * p, 380, 0.38, 'square'); hiss(t, 0.035, 6500, 2200, 1.1, 0.001); [0, 0.018, 0.036].forEach(d => hiss(t + d, 0.19, 4800 * p, 800, 0.42, 0.003)); break;
          case 'twin': tone(t, 0.08, 185 * p, 54, 1.1); [0, 0.022].forEach(d => { tone(t + d, 0.12, 440 * p, 160 * p, 0.45, 'triangle'); hiss(t + d, 0.12, 4600 * p, 1000, 0.38, 0.003); }); hiss(t, 0.03, 6500, 2600, 0.9, 0.001); break;
          // One long bright arrow, with the ring of its metal.
          case 'ray': tone(t, 0.2, 150 * p, 32, 1.6); tone(t, 0.34, 230 * p, 66, 1, 'triangle'); hiss(t, 0.04, 6800, 2200, 1.2, 0.001); hiss(t, 0.36, 5200 * p, 600, 0.65, 0.004); [880, 1320, 1760].forEach((f, i) => tone(t + i * 0.02, 0.55, f, f * 0.997, 0.11, 'triangle')); break;
          // The same with everything they have: a crack, all the weight of the bow, and a longer, deeper ring.
          case 'finale': tone(t, 0.34, 130 * p, 26, 2); tone(t, 0.4, 250 * p, 52, 1.2, 'triangle'); tone(t, 0.03, 2100 * p, 420, 0.4, 'square'); hiss(t, 0.05, 7600, 1800, 1.5, 0.001); hiss(t + 0.01, 0.6, 4200 * p, 260, 0.9, 0.006); [660, 990, 1320, 1980].forEach((f, i) => tone(t + i * 0.018, 0.85, f, f * 0.997, 0.11, 'triangle')); break;
          case 'pierce': if (h.n < 5) { tone(t, 0.09, 420 * p * step(h.n), 170, 0.6, 'triangle'); hiss(t, 0.05, 5200, 1800, 0.6, 0.002); } break;
          // A short hard clack of wood. The huge one is all weight, and glass breaks where it bursts.
          case 'bolt': tone(t, 0.05, 240 * p, 80, 1); tone(t, 0.018, 1300 * p, 500, 0.3, 'square'); hiss(t, 0.025, 5200, 2000, 0.8, 0.001); hiss(t + 0.008, 0.09, 5200 * p, 1500, 0.35, 0.003); break;
          case 'huge': tone(t, 0.3, 135, 30, 1.7); tone(t, 0.12, 260, 70, 0.9, 'triangle'); hiss(t, 0.05, 5600, 1400, 1.2, 0.001); hiss(t + 0.01, 0.34, 2600, 240, 0.65, 0.004); break;
          case 'hops': tone(t, 0.12, 180 * p, 48, 1.2); [0, 0.022, 0.044].forEach(d => { tone(t + d, 0.05, 260 * p, 90, 0.55, 'triangle'); hiss(t + d, 0.11, 5000 * p, 1300, 0.4, 0.003); }); break;
          case 'winds': tone(t, 0.022, 900 * p, 420, 0.13, 'square'); tone(t, 0.04, 260 * p, 160, 0.26, 'triangle'); hiss(t, 0.018, 3600, 1500, 0.24, 0.001); break;
          case 'bursts': tone(t, 0.32, 150, 36, 1.1); hiss(t, 0.28, 4800, 420, 0.75, 0.003); [0, 0.03, 0.055, 0.09].forEach((d, i) => { hiss(t + d, 0.04, 7600 - i * 500, 3400, 0.4 - i * 0.07, 0.001); tone(t + d, 0.1, (2100 + i * 330) * p, (2000 + i * 330) * p, 0.05, 'triangle'); }); break;
          // A breath drawn in along the line, faster and faster, and then a heavy thud with a soft ring as everyone stands on it.
          case 'roots': tone(t, 0.4, 62 * p, 210 * p, 0.9, 'triangle'); hiss(t, 0.42, 380 * p, 2600 * p, 0.8, 0.34); hiss(t + 0.06, 0.36, 900 * p, 5200 * p, 0.55, 0.3); break;
          case 'slams': tone(t, 0.34, 140 * p, 30, 1.9); tone(t, 0.1, 320 * p, 90, 0.8, 'triangle'); hiss(t, 0.14, 1900 * p, 240, 0.8, 0.002); [495, 660, 990].forEach((f, i) => tone(t + 0.02 + i * 0.03, 0.8, f, f * 0.997, 0.1, 'triangle')); break;
          case 'stick': tone(t, 0.07, 250 * p, 110, 0.28, 'triangle'); hiss(t, 0.04, 1500, 500, 0.16, 0.002); break;
        }
        break;
      }
      // Earth tears as the blade comes up under them, a rising whistle while they fly, and a heavy thud for each that falls.
      case 'scooped': hiss(t, 0.24, 300 * p, 1500 * p, 0.8, 0.02); tone(t, 0.2, 80, 210 * p, 0.8, 'triangle'); if (h.many) { tone(t + 0.04, 0.46, 260 * p, 640 * p, 0.09, 'triangle'); hiss(t + 0.1, 0.42, 500 * p, 1700 * p, 0.2, 0.2); } break;
      case 'crashed': tone(t, 0.3, 120 * p, 32, 1.1); hiss(t, 0.16, 900 * p, 170, 0.6, 0.003); break;
      // The silver of the second tier rings like a small bell.
      case 'feather': hiss(t, 0.24, 3000 * p, 1200, 0.4, 0.02); [1175, 1480, 1760].forEach((f, i) => tone(t + i * 0.035, 0.34, f, f * 0.995, 0.1, 'triangle')); break;
      case 'bolt': hiss(t, 0.05, 7500, 2600, 0.9, 0.001); tone(t, 0.13, 1500 * p, 170 * p, 0.3, 'sawtooth'); tone(t + 0.03, 0.1, 900 * p, 240 * p, 0.2, 'square'); if (h.n > 1) hiss(t + 0.07, 0.08, 5200, 1800, 0.4, 0.002); break;
      // A magic bolt hums away, like a finger on the rim of a glass, and opens with a chime over a deep knock where it hits. Small ones and those that hit nobody only fade.
      // The same rush of air as the big swing, loudest as the ball leaves.
      case 'throws': hiss(t + 0.02, 0.24, 420 * p, 2900 * p, 0.8, 0.12); break;
      case 'shot': { const much = h.n / 10; tone(t, 0.3 + 0.2 * much, (520 - 160 * much) * p, 1040 * p, 0.2, 'triangle'); tone(t, 0.16, 210 * p, 90, 0.35 + 0.4 * much); hiss(t, 0.22 + 0.16 * much, 1800, 5200, 0.3 + 0.2 * much, 0.02); break; }
      case 'lands': { if (!h.n) { hiss(t, 0.16, 3600, 1200, 0.16, 0.01); break; } const much = (h.n - 1) / 10; [1175, 1760, 2349].forEach((f, i) => tone(t + i * 0.02, 0.3 + 0.35 * much, f * p, f * p * 0.995, 0.13, 'triangle')); tone(t, 0.2 + 0.25 * much, 190, 40, 0.6 + 0.6 * much); hiss(t, 0.12 + 0.16 * much, 4800, 900, 0.45 + 0.25 * much, 0.002); break; }
      // One tick higher for each enemy more that it will jump on to.
      case 'caught': tone(t, 0.09, 260 * p, 130, 0.4, 'triangle'); hiss(t, 0.05, 1900, 700, 0.3, 0.002); break;
      // n: for how many milliseconds.
      case 'pours': { const long = h.n / 1000; hiss(t, long + 0.2, 700, 420, 0.75, 0.08); hiss(t, long, 2600, 1500, 0.28, 0.05); tone(t, long, 95, 60, 0.35); for (let i = 0; i < long * 9; i++) hiss(t + i / 9 + Math.random() * 0.08, 0.04, 3800 * p, 1800, 0.16, 0.002); break; }
      case 'charged': { const f = 330 * 1.1892 ** (h.n - 1); tone(t, 0.16, f, f * 1.02, 0.2, 'triangle'); hiss(t, 0.05, 5200, 2600, 0.2, 0.002); if (h.n === 6) { tone(t + 0.05, 0.4, f * 1.5, f * 1.5, 0.2, 'triangle'); tone(t + 0.05, 0.4, f * 2, f * 2, 0.14, 'triangle'); } break; }
      case 'blast': { const much = h.n / 10; hiss(t, 0.07, 9000, 1500, 1 + 0.4 * much, 0.001); tone(t, 0.25 + 0.4 * much, 150, 28, 0.7 + 0.8 * much); hiss(t + 0.03, 0.3 + 0.5 * much, 1800, 110, 0.4 + 0.5 * much, 0.01); tone(t, 0.14, 1700, 120, 0.35, 'sawtooth'); break; }
      case 'wave': if (h.n) { hiss(t, 0.7, 2400, 400, 0.34, 0.03); tone(t, 0.35, 150, 55, 0.6); } else hiss(t, 0.34, 2600 * p, 900 * p, 0.2, 0.03); (h.n ? [392, 587, 784, 1175, 1568] : [659, 988, 1319]).forEach((f, i) => tone(t + i * 0.035, h.n ? 0.85 : 0.42, f, f * 1.004, 0.1, 'triangle')); break;
      // One deep rush of air for each turn, which runs into the next, higher and shorter the faster it goes. At the end the air goes out of it, and the silver rings softly.
      case 'turn': {
        if (h.n >= h.of) { hiss(t, 0.5, 620 * p, 130, 0.3, 0.03); tone(t, 0.45, 1175, 1165, 0.07, 'triangle'); break; }
        const long = (fullAt(h.n + 1, h.of) - fullAt(h.n, h.of)) / 1000, fast = (0.4 / long) ** 0.5;
        hiss(t, long * 1.25, 330 * fast * p, 1600 * fast * p, Math.min(0.62, 0.46 * fast), long * 0.55); tone(t, long, 82 * fast * p, 145 * fast * p, 0.24, 'triangle'); break;
      }
      // It hums as it spins, turns with a higher note, and rings as the hand stops it.
      case 'thrown': for (let i = 0; i < 4; i++) hiss(t + i * 0.08, 0.09, 1700 + i * 180, 3000 + i * 180, 0.24 - i * 0.03, 0.03); tone(t, 0.34, 392 * p, 523 * p, 0.09, 'triangle'); break;
      case 'turned': hiss(t, 0.24, 2900, 1300, 0.22, 0.12); tone(t, 0.26, 523 * p, 440 * p, 0.06, 'triangle'); break;
      case 'shield-caught': tone(t, 0.13, 210 * p, 80, 0.6); hiss(t, 0.05, 3600, 1300, 0.45, 0.002); tone(t, 0.3, 1046 * p, 1040 * p, 0.13, 'triangle'); tone(t + 0.01, 0.2, 1568 * p, 1560 * p, 0.07, 'triangle'); break;
      case 'tip': tone(t, 0.22, 1568 * p, 1580 * p, 0.17, 'triangle'); tone(t, 0.12, 180 * p, 60, 0.6); hiss(t, 0.05, 6500, 3000, 0.4, 0.001); break;
      // A big bell, whose parts don't quite fit together, as in any bell.
      // A big drum: the stick, the skin whose tone falls, and what is below. Then the skin once more, softer.
      // A heavy blade far down, hardly changed recordings.
      case 'reaps': this.woven?.play(tuned(([['hew', 1, 0.72], ['pound', 0.9, 0.75], ['gust', 0.35, 0.7, 0.5]] as const).map(([source, loud_, rate, fades]): Sounding => ({ layer: 'hit', source, at: 0, loud: loud_ * (0.7 + 0.5 * h.much), rate, ...(fades && { fades }) })), { ...tune, loud: 1 }), t + tune.late / 1000, loud, 1, { out, pitch: tune.pitch, long: tune.long, vary: tune.vary }); break;
      case 'drum': hiss(t, 0.05, 3200, 500, 1, 0.001); tone(t, 0.62, 168 * p, 58, 1.1); tone(t, 0.34, 252 * p, 96, 0.42, 'triangle'); tone(t, 0.42, 92, 30, 1); hiss(t + 0.02, 0.45, 620, 110, 0.5, 0.01); tone(t + 0.17, 0.4, 132 * p, 56, 0.4); break;
      // Abilities of pendants on trial: each begins with a breath that says which one it is, and ends with its weight.
      case 'power': switch (h.does) {
        // Its light has a sound of its own, see `release`.
        case 'rush': tone(t + 0.08, 0.2, 130 * p, 62, 0.5); break;
        case 'gather': hiss(t, 0.16, 500 * p, 2100 * p, 0.4, 0.06); tone(t, 0.16, 300 * p, 420 * p, 0.14, 'triangle'); break;
        case 'yank': hiss(t, 0.28, 2600 * p, 380 * p, 0.62, 0.01); tone(t, 0.26, 460 * p, 130 * p, 0.34, 'triangle'); break;
        case 'pile': tone(t, 0.3, 150 * p, 42, 1.1); [0, 0.045, 0.085].forEach((later, i) => tone(t + later, 0.12, (230 + i * 40) * p, 80, 0.5)); hiss(t, 0.14, 1700, 240, 0.7, 0.002); break;
        case 'leap': hiss(t, 0.34, 420 * p, 2300 * p, 0.5, 0.05); tone(t, 0.14, 190 * p, 90, 0.5); break;
        case 'slam': tone(t, 0.5, 120 * p, 30, 1.3); tone(t, 0.16, 300 * p, 70, 0.7, 'triangle'); hiss(t, 0.05, 4200, 900, 0.9, 0.001); hiss(t + 0.02, 0.42, 900, 120, 0.7, 0.005); break;
        case 'giant': hiss(t, 0.26, 260 * p, 1300 * p, 0.45, 0.09); tone(t, 0.1, 210 * p, 150 * p, 0.3); tone(t + 0.09, 0.36, 110 * p, 233 * p, 0.55); tone(t + 0.13, 0.4, 220 * p, 466 * p, 0.17, 'triangle'); break;
        case 'huge': tone(t, 0.75, 105 * p, 25, 1.5); tone(t, 0.2, 340 * p, 60, 0.9, 'triangle'); hiss(t, 0.06, 5200, 700, 1.1, 0.001); hiss(t + 0.02, 0.6, 760, 90, 0.8, 0.005); tone(t + 0.02, 0.5, 523 * p, 518 * p, 0.16, 'triangle'); break;
        case 'vanish': hiss(t, 0.42, 3200 * p, 300, 0.42, 0.03); [988, 740, 554].forEach((f, i) => tone(t + i * 0.06, 0.28, f * p, f * 0.985 * p, 0.09, 'triangle')); break;
        case 'appear': hiss(t, 0.14, 700 * p, 2900 * p, 0.3, 0.02); break;
        case 'ambush': tone(t, 0.3, 170 * p, 40, 1.1); hiss(t, 0.05, 6400, 2000, 0.8, 0.001); tone(t, 0.34, 1245 * p, 1230 * p, 0.17, 'triangle'); break;
        case 'banner': hiss(t, 0.18, 500 * p, 1700 * p, 0.3, 0.04); break;
        case 'planted': tone(t, 0.26, 175 * p, 48, 1); hiss(t, 0.07, 2400, 500, 0.6, 0.002); hiss(t + 0.05, 0.3, 900, 2200, 0.22, 0.06); [294, 440, 587].forEach((f, i) => tone(t + 0.1 + i * 0.09, 0.42, f, f * 1.003, 0.15, 'triangle')); break;
      } break;
      case 'toll': [[262, 0.5, 1.3], [524, 0.3, 1], [629, 0.2, 0.8], [786, 0.16, 0.7], [1056, 0.12, 0.5]].forEach(([f, v, long]) => tone(t, long!, f!, f! * 0.995, v!)); tone(t, 0.36, 100, 34, 0.9); hiss(t, 0.3, 500, 2200, 0.3, 0.05); break;
      // In a Flit: the same air, lighter and quicker. It hits nobody, so it has no edge.
      case 'dash': if (h.flit) { const q = 0.9 + Math.random() * 0.2; hiss(t, 0.2, 620 * q, 3000 * q, 0.5, 0.045); hiss(t + 0.09, 0.16, 2600 * q, 900, 0.16, 0.05); } else hiss(t, 0.24, 420 * p, 1900 * p, 0.45, 0.05); break;
      // A fist thumps where a blade would ring.
      case 'thud': case 'hit':
        // The boss is big, so a blow on it has a deep thump under it.
        if (h.t === 'thud') { tone(t, h.heavy ? 0.34 : 0.2, h.heavy ? 120 : 140, 38, h.heavy ? 1 : 0.7); hiss(t, 0.09, 1300, 260, h.heavy ? 0.7 : 0.45, 0.002); }
        if (kinOf(h.weapon) === 'thorn_sword' || kinOf(h.weapon) === 'greatsword' || h.weapon === 'nightglass_daggers' || h.weapon === 'harvest_sickle' || h.weapon === 'edelweiss_spear') { tone(t, 0.16, 210 * p, 60, 0.9); tone(t, 0.05, 900 * p, 300, 0.25, 'triangle'); hiss(t, 0.07, 4200, 1200, 0.8, 0.002); tone(t + 0.03, 0.14, 640 * p, 380 * p, 0.12, 'square'); break; }
        // The Silver Staff rings over the thump, and with lightning in it that cracks.
        if (h.weapon === 'storm_staff' && !shocks(h.by)) { tone(t, 0.24, 1320 * p, 1300 * p, 0.15, 'triangle'); tone(t, 0.16, 1980 * p, 1960 * p, 0.08); tone(t, 0.24, 110, 38, 0.6); }
        else if (h.weapon === 'storm_staff') { hiss(t, 0.05, 7000 * p, 2200, 0.7, 0.001); tone(t, 0.09, 1500 * p, 240, 0.16, 'sawtooth'); tone(t, 0.24, 110, 38, 0.6); }
        tone(t, 0.2, 200 * p, 46, 1.5); tone(t, 0.07, 560 * p, 170, 0.6, 'triangle'); hiss(t, 0.09, 2600, 600, 1.2, 0.002); hiss(t, 0.03, 5200, 3000, 0.5, 0.001); break;
      // The ring of boots hits: a short low thump, once however many it meets, and below the blows of a weapon.
      case 'kick': if (h.first) { tone(t, 0.16, 165 * p, 46, 0.95); tone(t, 0.06, 420 * p, 150, 0.3, 'triangle'); hiss(t, 0.08, 1900, 420, 0.65, 0.002); } break;
      // A deep, soft thump, and a small one for each leg.
      case 'drop': if (h.weight === 1) { tone(t, 0.42, 95, 32, 1.1); hiss(t, 0.22, 520, 120, 0.5, 0.004); } else { tone(t, 0.1, 190 * p, 80, 0.35); hiss(t, 0.05, 800, 300, 0.15, 0.003); } break;
      // Knuckles on a shell: short and dull, with nothing after it.
      case 'clink': tone(t, 0.07, 640 * p, 560, 0.35, 'triangle'); tone(t, 0.05, 1370 * p, 1250, 0.12); hiss(t, 0.03, 1500, 900, 0.25, 0.002); break;
      // A blow that something stops whole: a bright, wooden knock that rings on.
      case 'block': tone(t, 0.12, 300 * p, 150, 0.8); tone(t, 0.3, 1050 * p, 1030 * p, 0.2, 'triangle'); tone(t + 0.02, 0.36, 1575 * p, 1560 * p, 0.12); hiss(t, 0.05, 3000, 1400, 0.5, 0.002); break;
      // The Moonwood Harp: one strum for each stroke, always the chord of the song, and louder for the big third stroke. The bounces are silent, because Tobias wants just one sound for each stroke. Another song begins with its chord too, and under the strong one there is a drum.
      case 'hop': if (!h.hop) strum(h.song, h.by, h.n > 1 ? 0.62 : 0.42); break;
      case 'song': strum(h.song, h.by, 0.55); break;
      case 'chorus': tone(t, 0.34, 118, 46, 0.6); strum(h.song, h.by, 0.95); break;
      // Glass gives a little, one note higher with each crack. When it lets go, all of those notes come at once over a deep blow.
      case 'cracks': { const f = [784, 880, 1047, 1175, 1568][Math.min(4, h.n - 1)]!; hiss(t, 0.05, 6500, 2600, 0.42, 0.001); tone(t, 0.06, f * 2.4, f * 1.9, 0.12, 'square'); tone(t + 0.01, h.n > 4 ? 0.7 : 0.32, f, f * 1.003, 0.09 + 0.015 * h.n, 'triangle'); break; }
      case 'lets-out': { const much = h.n / 5; tone(t, 0.3 + 0.3 * much, 130, 34, 0.7 + 0.6 * much); hiss(t, 0.25 + 0.3 * much, 5200, 320, 0.45 + 0.4 * much, 0.004); [784, 880, 1047, 1175, 1568].slice(0, h.n).forEach((f, i) => tone(t + i * 0.022, 0.55 + 0.4 * much, f, f * 1.004, 0.1, 'triangle')); break; }
      // Its ghost glides away, its owner rushes after it, and a mark breaks.
      case 'sends': hiss(t, 0.24, 900 * p, 3600 * p, 0.5, 0.03); [1175, 1568].forEach((f, i) => tone(t + i * 0.03, 0.4, f, f * 1.01, 0.06, 'triangle')); break;
      case 'comes': hiss(t, 0.26, 300 * p, 2400 * p, 0.9, 0.05); tone(t, 0.24, 90, 210, 0.3, 'triangle'); tone(t + 0.04, 0.3, 784, 1175, 0.06, 'triangle'); break;
      case 'arrives': hiss(t, 0.3, 5600, 300, 0.7, 0.002); tone(t, 0.35, 150, 42, 0.95); [988, 1319, 1760].forEach((f, i) => tone(t + i * 0.018, 0.4, f, f * 1.004, 0.09, 'triangle')); break;
      case 'pops': hiss(t, 0.07, 6500, 2400, 0.45, 0.001); tone(t, 0.18, 170, 60, 0.6); [1175, 1760].forEach((f, i) => tone(t + i * 0.02, 0.35, f, f * 1.003, 0.08, 'triangle')); break;
      case 'healed': [659, 880].forEach((f, i) => tone(t + i * 0.08, 0.28, f, f, 0.12, 'triangle')); break;
      case 'beaten': tone(t, 0.3, 150, 40, 0.9); hiss(t + 0.1, 0.3, 3000, 700, 0.35); [660, 880, 1175].forEach((f, i) => tone(t + 0.16 + i * 0.07, 0.22, f, f, 0.13, 'triangle')); break;
      case 'wind': if (h.kind === 'oompaw') { // A long breath in, a hum that climbs in the horn, and sparks that come faster and faster.
        hiss(t, 0.71, 300, 2100, 0.36, 0.6); tone(t, 0.76, 70, 210, 0.16, 'triangle'); tone(t + 0.35, 0.41, 140, 420, 0.07, 'sawtooth'); [0.24, 0.39, 0.5, 0.58, 0.64, 0.68, 0.72, 0.75].forEach(d => tone(t + d, 0.03, 2300 * p, 900, 0.07, 'square')); break; }
        tone(t, kindOf(h).wind / 1200, 170 * VOICE[h.kind], 520 * VOICE[h.kind], 0.12, 'sawtooth'); break;
      case 'flop': tone(t, 0.16, 105, 44, 0.55); hiss(t, 0.13, 700, 180, 0.32, 0.004); break;
      case 'pounce': tone(t, 0.2, 700 * VOICE[h.kind], 260 * VOICE[h.kind], 0.18, 'square'); hiss(t, 0.2, 1600, 500, 0.3); break;
      case 'tired': tone(t, 0.12, 120, 50, 0.45); hiss(t, 0.1, 700, 250, 0.25); break;
      case 'bit': case 'fell': tone(t, 0.26, 150, 42, h.who === game.you ? 1 : 0.4); tone(t, 0.2, 320, 90, 0.6, 'triangle'); hiss(t, 0.12, 1800, 400, 0.7, 0.002); if (h.t === 'fell') [440, 370, 294].forEach((f, i) => tone(t + 0.1 + i * 0.13, 0.2, f, f * 0.96, 0.2, 'triangle')); break;
      case 'woke': [392, 523, 659].forEach((f, i) => tone(t + i * 0.07, 0.2, f, f, 0.2, 'triangle')); break;
      case 'tuft': [784, 988, 1319].forEach((f, i) => tone(t + 0.6 + i * 0.08, 0.25, f, f, 0.16, 'triangle')); break;
      // A soft puff, and a bubble in it that rises with each one.
      case 'fume': hiss(t, 0.16 + 0.14 * h.much, 420 + 300 * h.much, 1500 + 900 * h.much, 0.1 + 0.16 * h.much, 0.05); tone(t + 0.02, 0.12, 150 + 130 * h.much, 260 + 260 * h.much, 0.07 + 0.08 * h.much); break;
      case 'slam': tone(t, 0.42, 120, 32, 0.9); hiss(t, 0.3, 700, 160, 0.6); hiss(t + 0.05, 0.7, 2600, 900, 0.22, 0.08); break;
      // The cub's game: a small growl as it crouches, a curious "mip?", and a giggle as it runs.
      // A Fleecer that plays the sheep says baa, a little too low.
      case 'lurk': if (h.kind === 'fleecer') { for (let i = 0; i < 7; i++) tone(t + i * 0.07, 0.075, (i % 2 ? 268 : 236) * p, (i % 2 ? 236 : 262) * p, 0.13, 'sawtooth'); break; }
        [0, 0.06, 0.12, 0.18].forEach((d, i) => tone(t + d, 0.05, (330 + i * 25) * p, 260, 0.13, 'triangle')); break;
      case 'peek': tone(t, 0.1, 760 * p, 1240, 0.16); break;
      // The Whirligill hums as it spins, up for as long as it gets faster (WHIRL_RISE) and then slowly down.
      case 'rush': if (h.kind === 'whirl') { const up = WHIRL_RISE.over / 1000; hum(t, up + 0.15, 170 * p, 620 * p, 0.14, up); tone(t + up, 1.6, 600 * p, 300 * p, 0.1, 'triangle'); hiss(t, up + 1, 500, 1700, 0.15, up); break; }
        [980, 1240, 1040, 1320, 1120].forEach((f, i) => tone(t + i * 0.075, 0.065, f * p, f * 1.18, 0.2, 'triangle')); break;
      case 'slash': if (h.kind === 'whirl') { tone(t, 0.4, 1500 * p, 500 * p, 0.2, 'triangle'); hiss(t, 0.35, 3200, 900, 0.3, 0.02); break; }
        // It strikes as soon as this begins, only the cub turns into it a moment longer.
        hiss(h.kind === 'cub' ? t + 0.02 : t, 0.13, 1400 * p, 4200, 0.5, 0.03); tone(t, 0.14, 620 * p, 1080, 0.18, 'triangle'); break;
      // The Totterstack: three little hops up, a spring for the bounce, and a squeak from the one that flies off.
      case 'gather': [520, 660, 830].forEach((f, i) => tone(t + 0.05 + i * 0.2, 0.09, f * p, f * 1.4, 0.18, 'triangle')); break;
      case 'bounce': tone(t, 0.24, 210 * p, 640, 0.22, 'triangle'); break;
      case 'tumble': if (h.kind === 'mender') { [0.15, 0.56, 0.89, 1.18].forEach((d, i) => { hiss(t + d, 0.3 - i * 0.03, 420 + i * 90, 1500 + i * 350, 0.3 + i * 0.07, 0.14); tone(t + d, 0.22, 262 + i * 60, 392 + i * 90, 0.07, 'triangle'); }); break; } tone(t, 0.3, 1150 * p, 480, 0.18, 'triangle'); break;
      // The Grumblehive: a gurgle that rises while it swells, then a wet plop and quick little feet.
      // The Healer imp has a voice of its own: a small breath as its beam starts, a whirr that gets faster with the twirl, and then a blow, with bells as the wave runs over its flowers.
      case 'swell': if (h.kind === 'mender') { hiss(t, 0.16, 900, 2600, 0.1, 0.08); break; } [0, 0.13, 0.25, 0.36, 0.46, 0.55, 0.63, 0.7].forEach((d, i) => tone(t + d, 0.09, (110 + i * 24) * p, 190 + i * 45, 0.24, 'triangle')); break;
      case 'scoot': if (h.kind === 'oompaw') { hiss(t, 0.75, 1700, 700, 0.45, 0.06); tone(t, 0.22, 330 * p, 620, 0.16, 'triangle'); break; }
        tone(t, 0.2, 420, 70, 0.7); hiss(t, 0.28, 900, 220, 0.6, 0.02); for (let i = 0; i < 8; i++) tone(t + 0.26 + i * 0.09, 0.05, (i % 2 ? 300 : 250) * p, 170, 0.14, 'triangle'); break;
      // A low mumble from inside a shell, and the roar that begins the fight.
      case 'grumble': [0, 0.13, 0.27, 0.42, 0.6].forEach((d, i) => tone(t + d, 0.15, (82 - i * 5) * p, 58 - i * 4, 0.5, 'sawtooth')); hiss(t, 0.7, 240, 130, 0.35, 0.05); break;
      case 'roar': tone(t, 1.1, 150, 46, 0.7, 'sawtooth'); tone(t, 1.0, 98, 38, 0.8, 'square'); hiss(t, 1.0, 900, 180, 0.8, 0.08); tone(t, 0.5, 90, 30, 1); break;
      // The Fleecer: a growl that drops as it crouches, a bark for each leap, a bite, and a howl when its coat is gone.
      case 'snarl': [0, 0.07, 0.14, 0.21, 0.28, 0.35].forEach((d, i) => tone(t + d, 0.08, (150 + (i % 2) * 28) * p, 118, 0.22, 'sawtooth')); break;
      case 'snap': hiss(t, 0.05, 3400, 1800, 0.6, 0.002); tone(t, 0.07, 520 * p, 190, 0.35, 'triangle'); break;
      // The Blarebell draws a short breath and zaps. The Thistle imp rattles and shrieks, the Thistlurk winds itself up higher and higher, and the Totterstack creaks and shoots up.
      case 'crouch': if (h.kind === 'oompaw') { hiss(t, 0.55, 500, 3200, 0.34, 0.45); tone(t, 0.56, 300, 1300, 0.1, 'triangle'); break; }
        if (h.kind === 'imp') { for (let i = 0; i < 9; i++) tone(t + 0.6 * (i / 9) ** 0.8, 0.045, (150 + i * 9) * p, 105, 0.26, 'sawtooth'); hiss(t, 0.5, 500, 1500, 0.22, 0.3); break; }
        if (h.kind === 'thistlurk') { tone(t, 0.98, 120 * p, 620, 0.2, 'triangle'); hiss(t, 0.98, 400, 3000, 0.32, 0.8); break; }
        if (h.kind === 'totter') { [0, 0.16, 0.3, 0.42, 0.52, 0.6].forEach((d, i) => tone(t + d, 0.09, (240 - i * 22) * p, 120 - i * 8, 0.3, 'triangle')); break; } tone(t, 0.1, 150, 60, 0.6); hiss(t, 0.1, 900, 300, 0.35); break;
      case 'spring': if (h.kind === 'oompaw') { tone(t, 0.16, 2100, 240, 0.34, 'sawtooth'); hiss(t, 0.14, 6000, 1800, 0.7, 0.002); for (let i = 0; i < 4; i++) hiss(t + 0.16 + i * 0.07, 0.03, 5200, 3000, 0.25, 0.002); break; }
        if (h.kind === 'totter') { tone(t, 0.3, 130 * p, 480, 0.4, 'triangle'); hiss(t, 0.4, 500, 1600, 0.35, 0.05); break; }
        if (h.kind === 'thistlurk') { hiss(t, 0.6, 1500, 4200, 0.75, 0.04); tone(t, 0.5, 520 * p, 880, 0.18, 'sawtooth'); break; }
        if (h.kind === 'imp') { tone(t, 0.32, 880 * p, 420, 0.3, 'sawtooth'); tone(t, 0.3, 905 * p, 400, 0.2, 'square'); hiss(t, 0.35, 1200, 3200, 0.45, 0.05); break; }
        tone(t, 0.17, 620 * p, 330, 0.16, 'square'); hiss(t, 0.2, 1500, 500, 0.3); break;
      case 'peel': hiss(t, 0.22, 2600, 700, 0.55, 0.01); for (const [f, v] of [[1, 0.3], [2.01, 0.09]] as const) { tone(t + 0.32, 0.2, 250 * f * p, 470 * f, v, 'triangle'); tone(t + 0.46, 0.75, 470 * f * p, 350 * f, v, 'triangle'); } hiss(t + 0.32, 0.6, 700, 1100, 0.12, 0.2); break;
      // The Oompaw: it breathes in, one big toot, and a long sad one when it is plugged.
      case 'brace': hiss(t, 0.84, 400, 1900, 0.34, 0.7); break;
      case 'toot': if (h.kind === 'mender') { tone(t, 0.45, 587 * p, 784 * p, 0.09, 'triangle'); tone(t + 0.04, 0.5, 880 * p, 1175 * p, 0.05); break; } for (const f of [110, 165, 220]) tone(t, 0.5, f, f * 0.94, 0.2, 'triangle'); hiss(t, 0.5, 2600, 380, 0.85, 0.02); hiss(t + 0.06, 0.8, 900, 3000, 0.26, 0.12); break;
      case 'plug': if (h.kind === 'mender') { tone(t, 0.32, 140, 40, 0.8); hiss(t, 0.16, 1100, 220, 0.5, 0.004); hiss(t + 0.35, 0.8, 500, 2400, 0.28, 0.2); [784, 880, 1047, 1175, 1319, 1568].forEach((f, i) => tone(t + 0.42 + i * 0.13, 0.5, f, f, 0.1, 'sine')); break; } tone(t, 0.9, 130, 420, 0.24, 'sawtooth'); hiss(t, 0.9, 400, 2200, 0.2, 0.6); break;
      case 'topple': if (h.kind === 'bellstilt') { tone(t, 0.14, 160, 60, 0.6); [0, 0.13, 0.3].forEach((d, i) => tone(t + 0.05 + d, 0.5, 880 - i * 90, 860 - i * 90, 0.14, 'sine')); break; } tone(t, 0.09, 900, 300, 0.5, 'square'); [196, 185, 175, 147].forEach((f, i) => tone(t + 0.16 + i * 0.17, i === 3 ? 0.5 : 0.16, f, f * 0.97, 0.22, 'sawtooth')); tone(t + 0.4, 0.2, 110, 45, 0.7); break;
      case 'blow': break;
      // The Moletain: soil that rumbles, a slap with both hands, and a groan when it is dizzy.
      case 'emerge': hiss(t, 0.45, 260, 700, 0.6, 0.1); tone(t, 0.4, 60, 105, 0.5); break;
      case 'dive': hiss(t, 0.5, 700, 200, 0.55, 0.05); tone(t, 0.4, 100, 45, 0.5); break;
      case 'slap': tone(t + 0.035, 0.36, 130, 34, 1.1); hiss(t + 0.035, 0.2, 900, 200, 0.7, 0.004); break;
      case 'dizzy': tone(t, 0.7, 210 * p, 120, 0.25, 'triangle'); [0, 0.14, 0.28].forEach((d, i) => tone(t + d, 0.12, 1050 + i * 160, 1050 + i * 160, 0.09, 'triangle')); break;
      case 'crag':
        switch (h.sound) {
          case 'crack': hiss(t, 0.5, 1500, 260, 0.45, 0.02); [0, 0.09, 0.16, 0.27, 0.36].forEach(d => tone(t + d, 0.04, 240 * p, 90, 0.3, 'square')); break;
          case 'rise': tone(t, 0.16, 180 * p, 70, 0.55); hiss(t, 0.14, 1300, 420, 0.5, 0.004); break;
          case 'crumble': hiss(t, 0.35, 1100, 240, 0.45, 0.01); [0, 0.07, 0.15].forEach(d => tone(t + d, 0.05, 210 * p, 90, 0.3)); break;
          // A blare that drops, with a crack on top that tears the air, and a rumble that rolls away.
          case 'blast': tone(t, 0.5, 330, 92, 0.42, 'sawtooth'); tone(t, 0.42, 497, 139, 0.24, 'sawtooth'); tone(t, 0.3, 120, 34, 0.9); hiss(t, 0.09, 6500, 1800, 0.8, 0.002); hiss(t + 0.07, 0.6, 1500, 130, 0.45, 0.02); [0.05, 0.1, 0.17].forEach(d => tone(t + d, 0.05, 1900 * p, 420, 0.12, 'square')); break;
          case 'bounce': hiss(t, 0.07, 5200, 1400, 0.55, 0.002); tone(t, 0.26, 620 * p, 190, 0.26, 'sawtooth'); tone(t, 0.14, 150, 50, 0.5); break;
        }
        break;
      // What a camp's prize sounds like is the chest's own (client/chest-sounds.ts).
      case 'boss': { if (h.sound === 'thread' && openedOf(game).justNow) break; const sound = BOSS_SOUNDS[h.sound]; sound?.(tools); break; }
      case 'wartlock': WARTLOCK_SOUNDS[h.sound](tools); break;
      case 'scene': { const borrowed = BORROWED[h.sound]; if (borrowed) BOSS_SOUNDS[borrowed]?.(tools); break; }
      case 'sprout': break;
    }
  }
}
