// The quiet sound of waves near every beach. The waves that are drawn there come up at the same moments (view/coast/waves.ts).
import type { Land } from '../rules/land';
import type { Game } from './game';
import { music } from './music';
import { SWELLS } from './view/coast/waves';
import { soundVolume } from './volume';

/** How loud, next to the file: 20 of the 100 on Becca's listening page, so that it stays well behind the song. And what is left of that while a boss's song plays. */
const LOUD = 0.16, HUSHED = 0.2;
/** Up to this many tiles from a beach's water it is as loud as it gets, and from `far` on nobody hears it. */
const NEAR = 3, FAR = 20;
/** Where a beach is looked for, in tiles around someone, the nearest first. */
const AROUND = [0, 2, 4, 6, 8, 11, 14, 17, 20].flatMap(far => Array.from({ length: far ? 12 : 1 }, (_, i) => ({ far, x: far * Math.sin(i * Math.PI / 6 + far), z: far * Math.cos(i * Math.PI / 6 + far) })));
/** How far the sound and the picture may drift apart, in seconds, before the sound follows. */
const APART = 0.3;

/** How much of the waves is heard at a place, from 0 to 1. */
export function surfAt(land: Land, x: number, z: number): number {
  const coast = land.map.wild?.coast;
  if (!coast || land.beyond(x, z)) return 0;
  const found = AROUND.find(a => { const px = x + a.x, pz = z + a.z; return Math.abs(coast.land(px, pz)) < 1.5 && coast.sand(px, pz) > 0 && coast.misty(px, pz) < 0.4; });
  return found ? Math.min(1, (FAR - found.far) / (FAR - NEAR)) ** 1.5 : 0;
}

class Shore {
  private audio: AudioContext | null = null;
  private buffer: AudioBuffer | 'coming' | null = null;
  private playing: { readonly source: AudioBufferSourceNode; readonly gain: GainNode; /** When its beginning was, by the sound's own time. */ readonly from: number } | null = null;
  private lookedAt = -Infinity;
  /** How much was heard at the last place, for whoever stands still. */
  private heard: { readonly land: Land; readonly x: number; readonly z: number; readonly surf: number } | null = null;
  /** The picture's and the sound's time at the last look. */
  private last = { seen: 0, heard: 0 };
  /** No connection: when to try again. */
  private again = 0;

  /** Browsers allow no sound before the first press, so it waits for one. */
  begin() {
    if (typeof AudioContext === 'undefined') return;
    const go = () => { this.audio ??= new AudioContext(); if (this.audio.state !== 'running' && !document.hidden) void this.audio.resume(); };
    for (const type of ['pointerdown', 'pointerup', 'keydown'] as const) addEventListener(type, go, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) void this.audio?.suspend(); else void this.audio?.resume(); });
    if (navigator.userActivation?.hasBeenActive) go();
  }
  /** Call for every picture. */
  frame(game: Game, now: number) {
    const a = this.audio;
    if (!a || a.state !== 'running' || now - this.lookedAt < 400) return;
    this.lookedAt = now;
    const { land, position: { x, z } } = game;
    if (!this.heard || this.heard.land !== land || this.heard.x !== x || this.heard.z !== z) this.heard = { land, x, z, surf: surfAt(land, x, z) };
    const loud = this.heard.surf * LOUD * (music.dramatic ? HUSHED : 1);
    if (!this.buffer) { if (loud && a.currentTime >= this.again) void this.fetch(a); return; }
    if (this.buffer === 'coming') return;
    // While the world stands still behind the menu, so do the waves. The sound goes on, and finds them again afterwards.
    const seen = now / 1000, heard = a.currentTime, steady = Math.abs(seen - this.last.seen - (heard - this.last.heard)) < 0.1;
    this.last = { seen, heard };
    const { long } = SWELLS, into = (at: number) => ((at % long) + long) % long;
    if (this.playing) {
      const off = into(heard - this.playing.from - seen + long / 2) - long / 2;
      if (steady && Math.abs(off) > APART) { this.fade(a, 0, 0.3); this.playing.source.stop(heard + 2); this.playing = null; }
    }
    if (!this.playing && loud) {
      const source = a.createBufferSource(), gain = a.createGain();
      source.buffer = this.buffer; source.loop = true; source.loopStart = 0.5; source.loopEnd = 0.5 + long; gain.gain.value = 0;
      // The file has its last second once more before its beginning, and its first one after its end.
      source.connect(gain).connect(soundVolume.speakers(a)); source.start(0, 1 + into(seen) > 0.5 + long ? 1 + into(seen) - long : 1 + into(seen));
      this.playing = { source, gain, from: heard - into(seen) };
    }
    this.fade(a, loud, 0.8);
  }
  private fade(a: AudioContext, to: number, slowly: number) { this.playing?.gain.gain.setTargetAtTime(to, a.currentTime, slowly); }
  private async fetch(a: AudioContext) {
    this.buffer = 'coming';
    try {
      const answer = await fetch('/sounds/shore.mp3');
      if (!answer.ok) throw new Error(String(answer.status));
      this.buffer = await new OfflineAudioContext(2, 1, 32000).decodeAudioData(await answer.arrayBuffer());
    } catch { this.buffer = null; this.again = a.currentTime + 10; }
  }
}
export const shore = new Shore();
