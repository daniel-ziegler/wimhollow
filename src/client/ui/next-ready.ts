// The next line of the list at ?test=rest is a page of its own, and opening it takes nearly as long as the first. So Chrome and Edge make it ready in the background while somebody tries this one,
// and it stands still there until they come to it (`whileWaiting` in client/waiting.ts). Any other browser opens it as always. The page's rules allow this only here, with 'inline-speculation-rules' (server/lab.ts).
/** The world here should run smoothly first. */
const AFTER_MS = 4000;
const strong = (navigator.hardwareConcurrency ?? 1) >= 4 && ((navigator as { deviceMemory?: number }).deviceMemory ?? 0) >= 4 && matchMedia('(pointer: fine)').matches;
const list = ['rest', 'screens', 'tonight'].includes(new URLSearchParams(location.search).get('test') ?? ''), can = list && strong && 'supports' in HTMLScriptElement && HTMLScriptElement.supports('speculationrules');
// Browsers keep a page that you left for a while, in case you go back to it. Each has a whole world, so after ten lines of the list that was several gigabytes. A page that they keep goes as soon as another asks for the lock that it holds.
if (list && 'locks' in navigator) void navigator.locks.request('list-page', () => new Promise(() => {})).catch(() => {});

let rules: HTMLScriptElement | null = null, wanted: string | null = null, timer = 0;

/** Makes this page ready, in place of the one before. It is only used if exactly this address is opened. null: none, such as once a newer version is there. */
export function makeReady(link: string | null) {
  if (!can || link === wanted) return;
  wanted = link; clearTimeout(timer);
  if (link === null) { rules?.remove(); rules = null; return; }
  const begin = () => {
    // Not while this page is itself still made ready, or behind its loading screen.
    if (document.visibilityState === 'hidden' || document.getElementById('loading')) { timer = window.setTimeout(begin, AFTER_MS); return; }
    // Only now: a press on “Next” already names the one after it, and without its rules the page that is just opening would be thrown away.
    rules?.remove();
    rules = document.createElement('script'); rules.type = 'speculationrules';
    rules.textContent = JSON.stringify({ prerender: [{ source: 'list', urls: [link], eagerness: 'immediate' }] });
    document.head.append(rules);
  };
  timer = window.setTimeout(begin, AFTER_MS);
}
