// Right after an update a script of the page can be missing for some seconds. The page has to get over it by itself, and must never load itself again and again: nobody could stop that.
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

/** Everything that it asks the browser for comes from `page`. */
const run = new Function('page', `with (page) { ${readFileSync('public/still.js', 'utf8')} }`) as (page: object) => void;
class Storage { readonly kept = new Map<string, string>(); getItem(key: string) { return this.kept.get(key) ?? null; } setItem(key: string, value: string) { this.kept.set(key, value); } removeItem(key: string) { this.kept.delete(key); } }

/** Opens the page and every page that it loads after that, until it opens or stops. answers: whether the scripts are there the next time that they are asked for, or null without any answer. newer: whether a newer version answers instead, whose page names other scripts, or null without any answer. */
async function visit(answers: (asked: number) => boolean | null, blocked = false, newer: (asked: number) => boolean | null = () => false) {
  const session = new Storage();
  let pages = 0, asked = 0, said = '';
  for (let again = true; again && pages < 20;) {
    again = false; pages++;
    const opens = answers(asked++), heard: ((event: object) => unknown)[] = [], words = { textContent: '' };
    const page: Record<string, unknown> = {
      Storage, addEventListener: (type: string, then: (event: object) => unknown) => { if (type === 'error') heard.push(then); },
      setTimeout: (then: () => void) => queueMicrotask(then), innerWidth: 1280, innerHeight: 800, performance: { getEntriesByType: () => [{ type: pages > 1 ? 'reload' : 'navigate' }] }, URL, location: { href: 'https://game/', reload: () => { again = true; } },
      document: { querySelector: () => words, querySelectorAll: () => [{ src: 'https://game/assets/index.js' }, { href: 'https://game/assets/part.js' }], documentElement: { style: { setProperty() {} } } },
      fetch: async (file: string) => { if (file === 'https://game/' && newer(asked) === null) throw new Error('offline');
        if (file === 'https://game/') return { ok: true, text: async () => `<script type="module" crossorigin src="/assets/${newer(asked) ? 'newer' : 'index'}.js"></script>` };
        if (file.includes('newer')) return { ok: !!newer(asked) };
        const ok = answers(file.includes('index') ? asked++ : asked); if (ok === null) throw new Error('offline'); return { ok }; },
    };
    page.window = page;
    for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(page, name, { configurable: true, get: () => { if (blocked) throw new Error('blocked'); return session; } });
    run(page);
    // main.ts has run, and takes the mark away.
    if (opens) { session.removeItem('loaded-anew'); return { pages, opened: true, said, asked }; }
    for (const then of heard) { void then({ target: { tagName: 'IMG' } }); await then({ target: { tagName: 'SCRIPT' } }); }
    said = words.textContent;
  }
  return { pages, opened: false, said, asked };
}

it('a page whose script is missing for a moment waits for it and loads itself anew once', async () => {
  for (const blocked of [false, true]) {
    expect(await visit(() => true, blocked)).toMatchObject({ pages: 1, opened: true });
    expect(await visit(asked => asked > 4, blocked)).toMatchObject({ pages: 2, opened: true });
  }
});

it('it never loads itself more than once, whatever happens', async () => {
  for (const blocked of [false, true]) {
    expect(await visit(() => false, blocked)).toMatchObject({ pages: 2, opened: false, said: expect.stringContaining('didn’t load') });
    // There whenever somebody asks, and missing whenever the page needs it.
    let turn = 0; expect(await visit(() => turn++ % 3 > 0, blocked)).toMatchObject({ opened: false, pages: 2 });
    expect(await visit(asked => (asked === 0 ? false : null), blocked, () => null)).toMatchObject({ pages: 1, opened: false, said: expect.stringContaining('connection') });
  }
});

it('it changes to a newer version as soon as that is there to stay, and not while the old one still answers in turn', async () => {
  // The page that it loads then opens.
  let loads = 0; const once = (asked: number) => asked > 0 && loads > 0;
  const quick = await visit(once, false, () => { loads++; return true; });
  expect(quick).toMatchObject({ pages: 2, opened: true }); expect(quick.asked).toBeLessThan(5);
  const waits = await visit(() => false, false, asked => asked % 2 === 0);
  expect(waits).toMatchObject({ pages: 2, opened: false }); expect(waits.asked).toBeGreaterThan(20);
});
