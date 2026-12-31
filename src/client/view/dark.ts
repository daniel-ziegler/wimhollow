// Notices when the world goes dark for a moment and comes back, on the computer where it happens. Whoever looks for the cause has no graphics chip, and people can't tell what a picture of a few milliseconds was.
// Each picture is shrunk to a few points, which are read some pictures later, once the graphics chip has them.
// Even so, reading them can wait for all that the browser has yet to draw, which on a Mac fits pictures of up to 0.7 seconds. So it stops where that happens.
// Only for the team (`OURS`). It stays in this page, and goes along with a note and the report of F2.

const WIDE = 16, HIGH = 9, POINTS = WIDE * HIGH;
/** The sum of red, green and blue up to which a point is dark, and from which it was not. */
const DARK = 36, LIT = 90;
/** As much of the picture has to go dark at once, and be back after so many milliseconds. Otherwise it is only another place. */
const SHARE = 0.1, BACK = 1500;
const MOST = 5, MOST_WAITING = 6;
/** A read that takes longer than this holds the game up, in milliseconds. After so many of them it stops until the page is loaded again. */
const HELD_UP = 8, ENOUGH = 2;

/** What was going on in one picture. */
export interface Moment { x: number; z: number; /** Milliseconds since the picture before. */ gap: number; /** How many things were left out because their shaders weren't built. */ late: number; draws: number }
interface Flicker { at: number; lasted: number; pictures: number; share: number; where: string[]; moment: Moment }

const flickers: Flicker[] = [], happened: { at: number; what: string }[] = [];
const add = <T>(to: T[], one: T) => { to.push(one); if (to.length > MOST) to.shift(); };
const clock = (at: number) => new Date(at).toISOString().slice(11, 23);
/** Something that could have to do with it, such as another size of the picture. */
export function mayFlicker(what: string) { add(happened, { at: Date.now(), what }); }
/** For notes and the report, newest last. */
export const lastDark = (): string[] => [
  ...flickers.map(({ at, lasted, pictures, share, where, moment: m }) => `${clock(at)} dark for ${Math.round(lasted)} ms, ${pictures} pictures, ${Math.round(share * 100)}% of it, at ${m.x.toFixed(1)}, ${m.z.toFixed(1)}, ${Math.round(m.gap)} ms after the one before, ${m.late} things left out, ${m.draws} draws: ${where.join('/')}`),
  ...happened.map(({ at, what }) => `${clock(at)} ${what}`),
];

/** Tells short dark moments from other changes. It knows no clock but what it is told. */
export class DarkTeller {
  /** The last picture as it should be, and what went dark since. */
  private good: Uint8Array | null = null;
  private now: Flicker | null = null;
  /** points: red, green, blue and alpha of each, from the bottom left. Says what flickered, once it is over. */
  picture(points: Uint8Array, at: number, moment: Moment): Flicker | null {
    const { good, now } = this, sum = (of: Uint8Array, i: number) => of[i * 4]! + of[i * 4 + 1]! + of[i * 4 + 2]!;
    const fell = good ? Array.from({ length: POINTS }, (_, i) => sum(good, i) >= LIT && sum(points, i) <= DARK) : [], share = fell.filter(Boolean).length / POINTS;
    if (share >= SHARE && !(now && at - now.at > BACK)) {
      if (!now) this.now = { at, lasted: 0, pictures: 1, share, where: Array.from({ length: HIGH }, (_, y) => fell.slice((HIGH - 1 - y) * WIDE, (HIGH - y) * WIDE).map(f => (f ? '#' : '.')).join('')), moment };
      else now.pictures++;
      return null;
    }
    this.good = points.slice(); this.now = null;
    return now && share < SHARE ? { ...now, lasted: at - now.at } : null;
  }
}

export class DarkWatch {
  private readonly teller = new DarkTeller();
  private small: WebGLFramebuffer | null = null;
  private heldUp = 0;
  private readonly waiting: { buffer: WebGLBuffer; sync: WebGLSync; at: number; moment: Moment }[] = [];
  constructor(private readonly gl: WebGL2RenderingContext) {}
  /** The graphics chip lost everything. */
  renew() { this.small = null; this.waiting.length = 0; mayFlicker('the graphics chip lost the picture and is back'); }

  /** Call when a picture is finished, while the page itself is what is drawn to. */
  drawn(moment: Moment) {
    const { gl } = this;
    if (this.heldUp >= ENOUGH) return;
    this.collect();
    if (this.heldUp >= ENOUGH || this.waiting.length >= MOST_WAITING || gl.isContextLost()) return;
    if (!this.small) {
      this.small = gl.createFramebuffer(); const to = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, to); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, WIDE, HIGH); gl.bindRenderbuffer(gl.RENDERBUFFER, null);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.small); gl.framebufferRenderbuffer(gl.DRAW_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, to);
    }
    // A new one each time: Chrome gives up its quick way of reading for one that is written again.
    const buffer = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer); gl.bufferData(gl.PIXEL_PACK_BUFFER, POINTS * 4, gl.STREAM_READ);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.small);
    gl.blitFramebuffer(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, 0, 0, WIDE, HIGH, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.small);
    gl.readPixels(0, 0, WIDE, HIGH, gl.RGBA, gl.UNSIGNED_BYTE, 0);
    // As Three.js left it.
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (sync) this.waiting.push({ buffer, sync, at: Date.now(), moment }); else gl.deleteBuffer(buffer);
  }
  private stop(took: number) {
    const { gl, waiting } = this;
    for (const { buffer, sync } of waiting) { gl.deleteSync(sync); gl.deleteBuffer(buffer); }
    waiting.length = 0; mayFlicker(`no longer looking for dark moments, because that held the game up for ${Math.round(took)} ms`);
  }
  private collect() {
    const { gl, waiting } = this;
    while (waiting[0] && gl.getSyncParameter(waiting[0].sync, gl.SYNC_STATUS) === gl.SIGNALED) {
      const { buffer, sync, at, moment } = waiting.shift()!, points = new Uint8Array(POINTS * 4);
      gl.deleteSync(sync); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
      const began = performance.now(); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, points); const took = performance.now() - began;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      gl.deleteBuffer(buffer);
      const flicker = this.teller.picture(points, at, moment);
      if (flicker) add(flickers, flicker);
      if (took > HELD_UP && ++this.heldUp === ENOUGH) { this.stop(took); return; }
    }
  }
}
