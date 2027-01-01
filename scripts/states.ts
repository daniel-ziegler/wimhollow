// Styles like `#hud:has(#bag:not([hidden])) #offhand` are easy to write, but with one of them about the whole page, Chrome looks at every element again
// after each small change anywhere. That made dragging a patch stutter. So the build writes them as a class of the page or of #hud instead,
// and src/client/ui/states.ts keeps those classes true. Nobody has to think of it: write `body:has(…)`, `#hud:has(…)` or `#hud:not(:has(…))` as always, only not as `&:has(…)`
// inside of one of them. A single one that slips through makes each number that changes in a fight cost the whole interface again (9 ms a picture on a weak computer).
import type { Plugin } from 'vite';

/** `:root`, `body`, `#hud` and the classes of the test pages, which are on the body too, and what else may stand there before the `:has()`. */
const onWhat = (start: string) => (start === '#hud' ? '#hud' : start === ':root' ? ':root' : 'body');
const START = /(^|[\s,({}>+~])(:root|body|#hud|\.trying-[\w-]+|:is\(\s*\.trying-[\w-]+(?:\s*,\s*\.trying-[\w-]+)*\s*\))(?:#hud|\.[\w-]+|:not\([^()]*\))*(?=:(?:has|(?:not|is)\(:has)\()/g;
export type State = [on: string, name: string, about: string];

const nameOf = (about: string) => { let h = 7; for (const c of about) h = (h * 31 + c.charCodeAt(0)) >>> 0; return `has-${h.toString(36)}`; };
/** The end of the bracket that opens at `at`. */
function closes(css: string, at: number): number {
  for (let i = at, deep = 0; i < css.length; i++) { if (css[i] === '(') deep++; else if (css[i] === ')' && !--deep) return i; }
  throw new Error(`A :has( that never closes: ${css.slice(at - 20, at + 60)}`);
}
/** The same styles without those `:has()`, and what each class stands for. */
export function withoutHas(css: string): { css: string; states: State[] } {
  const states: State[] = [];
  let out = '', from = 0;
  START.lastIndex = 0;
  for (let m; (m = START.exec(css));) {
    let at = m.index + m[0].length;
    out += css.slice(from, at);
    /** The class instead of the `:has(` that begins at `at`, which moves on behind it. */
    const swap = () => {
      const end = closes(css, at + 4), about = css.slice(at + 5, end).trim(), name = nameOf(about);
      states.push([onWhat(m[2]!), name, about]); at = end + 1;
      // The second half never matches. It is there so that the rule weighs exactly as much as it did.
      return `:is(.${name}, :is(${about}):not(*))`;
    };
    for (let group; (group = /^:(?:has|(?:not|is)\(:has)\(/.exec(css.slice(at, at + 10)));) {
      if (group[0] === ':has(') { out += swap(); continue; }
      // `:not(:has(…))` and `:is(:has(…), :has(…))`: each one in it by itself.
      const end = closes(css, at); out += css.slice(at, at = css.indexOf('(', at) + 1);
      while (at < end) { if (css.startsWith(':has(', at)) out += swap(); else out += css[at++]; }
      out += css[at++];
    }
    from = START.lastIndex = at;
  }
  return { css: out + css.slice(from), states };
}

/** Kept between builds, because `npm run dev` only reads again what changed. */
export function statesPlugin(): Plugin {
  const files = new Map<string, State[]>();
  return {
    name: 'states', enforce: 'pre',
    transform(code, id) {
      if (!/\.css($|\?)/.test(id)) return;
      const { css, states } = withoutHas(code);
      files.set(id, states);
      return states.length ? { code: css, map: null } : undefined;
    },
    renderChunk(code) {
      if (!code.includes('__STATES__')) return;
      const all = new Map([...files.values()].flat().map(s => [s.join(' '), s]));
      return { code: code.replace(/(["'`])__STATES__\1/, () => JSON.stringify(JSON.stringify([...all.values()]))), map: null };
    },
  };
}
