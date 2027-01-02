// How fast the game runs here: times each picture, and says in words what holds it back. ui/speed.ts and ui/speed-test.ts show it.

/** One picture. gap: milliseconds since the one before. code: what our own code took. chip: what the graphics chip took, which not every browser tells, and only a few pictures later. */
export interface Picture { gap: number; code: number; chip: number | null }

export interface Pace {
  /** Pictures a second. */
  rate: number;
  /** Milliseconds between two pictures: the middle one, one of the slow ones (1 in 20 is slower), and the slowest. */
  usual: number; slow: number; worst: number;
  /** The middle one of each. */
  code: number; chip: number | null;
  /** How many took longer than 50 milliseconds, which people see as a stutter. */
  stutters: number;
}
const at = (sorted: readonly number[], share: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? 0;
const inOrder = (numbers: readonly number[]) => [...numbers].sort((a, b) => a - b);

export function paceOf(pictures: readonly Picture[]): Pace {
  const gaps = inOrder(pictures.map(p => p.gap)), chips = inOrder(pictures.flatMap(p => p.chip ?? [])), sum = gaps.reduce((a, b) => a + b, 0);
  return { rate: sum ? (1000 * gaps.length) / sum : 0, usual: at(gaps, 0.5), slow: at(gaps, 0.95), worst: gaps.at(-1) ?? 0,
    code: at(inOrder(pictures.map(p => p.code)), 0.5), chip: chips.length ? at(chips, 0.5) : null, stutters: gaps.filter(g => g > 50).length };
}

/** What a picture waits for. Without the chip's own time it is only a guess, and says so. */
export function holdsBack({ usual, code, chip }: Pace): string {
  if (!usual) return 'nothing measured yet';
  if (chip !== null && chip > usual * 0.75) return 'the graphics chip';
  if (code > usual * 0.75) return 'the game’s own code';
  if (chip !== null) return 'perhaps the screen’s own limit, because neither the code nor the graphics chip is busy all the time';
  // No usual screen shows fewer than 60 a second, which is 16.7 milliseconds.
  return usual > 22 ? 'probably the graphics chip, which this browser doesn’t time' : 'perhaps the screen’s own limit, or the graphics chip, which this browser doesn’t time';
}

export type ChipKind = 'software' | 'built-in' | 'other';
/** What kind of graphics chip a name means. 'other' is a separate one, a phone's, or one we can't tell. */
export function chipKind(name: string): ChipKind {
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)) return 'software';
  // Intel's separate cards have a letter and a number, like "Arc A770", but B370 and B390 are built in. AMD's built-in ones have no "RX" or "Pro".
  if (/intel/i.test(name) && !/arc(\(tm\))? (pro )?(?!b3[79]0)[ab]\d/i.test(name)) return 'built-in';
  // Firefox only names an old chip that is alike. This one stands for every Radeon without a number, which are the built-in ones. "Radeon R9 200 Series" can be either.
  if (/radeon hd 3200 graphics/i.test(name)) return 'built-in';
  if (/radeon ?(\(tm\))? (r[2-7]|rx vega ([2-9]|1[01])) graphics/i.test(name)) return 'built-in';
  if (/radeon(\(tm\))? (vega \d+ |\d{3}m )?graphics|radeon(\(tm\))? \d{3}m\b/i.test(name) && !/\b(rx|pro)\b/i.test(name)) return 'built-in';
  return 'other';
}
export const CHIP_WARNING: Record<ChipKind, string> = {
  software: 'The browser draws without any graphics chip, which is very slow. In Chrome, turn on graphics acceleration at chrome://settings/system and restart it.',
  'built-in': 'This is the chip built into the processor. If this computer has a separate one too, the browser isn’t using it. On Windows: Settings, System, Display, Graphics, choose the browser, High performance, then restart the browser.',
  other: '',
};
/** Every canvas in 3D asks for the strong chip, also small ones: on a Mac with two, one that doesn't may bring in the weak one. Chrome, Edge and Firefox don't listen to it on Windows (ui/chip-tip.ts). */
export const STRONG: WebGLContextAttributes = { powerPreference: 'high-performance' };
export function chipName(gl: WebGL2RenderingContext): string {
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  return String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
}

const TIME_ELAPSED = 0x88bf, DISJOINT = 0x8fbb, MOST_WAITING = 8;

/** Times the pictures while someone wants to know. */
export class Meter {
  /** Each gets every picture. Without any, nothing is timed. */
  readonly listeners = new Set<(picture: Picture) => void>();
  private timed: boolean;
  private readonly waiting: { query: WebGLQuery; picture: Picture }[] = [];
  private readonly spare: WebGLQuery[] = [];
  private now: { picture: Picture; since: number; query: WebGLQuery | null } | null = null;
  private skip = true;

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.timed = gl.getExtension('EXT_disjoint_timer_query_webgl2') !== null;
    // A hidden page draws nothing, and that wait is not a slow picture.
    document.addEventListener('visibilitychange', () => { this.skip = true; });
  }

  /** The graphics chip was lost and is back. What was asked of it before never gets an answer. */
  renew() {
    this.waiting.length = this.spare.length = 0; this.now = null; this.skip = true;
    this.timed = this.gl.getExtension('EXT_disjoint_timer_query_webgl2') !== null;
  }

  begin(gap: number) {
    if (!this.listeners.size) { this.skip = true; return; }
    const { gl } = this;
    this.collect();
    const query = this.timed && this.waiting.length < MOST_WAITING ? this.spare.pop() ?? gl.createQuery() : null;
    if (query) gl.beginQuery(TIME_ELAPSED, query);
    this.now = { picture: { gap, code: 0, chip: null }, since: performance.now(), query };
  }
  end() {
    if (!this.now) return;
    const { picture, since, query } = this.now;
    this.now = null;
    picture.code = performance.now() - since;
    if (query) { this.gl.endQuery(TIME_ELAPSED); this.waiting.push({ query, picture }); }
    if (this.skip) this.skip = false; else for (const listen of this.listeners) listen(picture);
  }
  private collect() {
    const { gl, waiting } = this;
    if (!waiting.length) return;
    // Something else, such as saving power, upset the clock.
    const wrong = gl.getParameter(DISJOINT) as boolean;
    while (waiting[0] && gl.getQueryParameter(waiting[0].query, gl.QUERY_RESULT_AVAILABLE)) {
      const { query, picture } = waiting.shift()!;
      if (!wrong) picture.chip = Number(gl.getQueryParameter(query, gl.QUERY_RESULT)) / 1e6;
      this.spare.push(query);
    }
  }
}
