// The page as it looks right now, for the picture of a note: open windows, buttons and names over the world. A browser won't photograph its own page,
// so a copy of it is drawn as an SVG, with everything it needs inside, because such a picture may not load anything.
const LEFT_OUT = '#view, #door, #loading, #lost, #still, #note, script, iframe';
/** What the page's own files are as text, once each. Fonts and pictures of the interface don't change while it is open. */
const inside = new Map<string, Promise<string>>();
const asText = (url: string) => {
  let it = inside.get(url);
  if (!it) inside.set(url, it = fetch(url).then(r => r.ok ? r.blob() : Promise.reject(new Error(url))).then(blob => new Promise<string>((done, fail) => { const read = new FileReader(); read.onload = () => done(String(read.result)); read.onerror = fail; read.readAsDataURL(blob); })).catch(() => ''));
  return it;
};
const LINK = /url\((["']?)(?!data:|#)([^"')]+)\1\)/g;
const filled = async (css: string, base: string) => {
  const links = [...new Set([...css.matchAll(LINK)].map(m => m[2]!))], texts = new Map(await Promise.all(links.map(async l => { const url = new URL(l, base); return [l, url.origin === location.origin || url.protocol === 'blob:' ? await asText(url.href) : ''] as const; })));
  return css.replace(LINK, (_, _q, l: string) => `url("${texts.get(l) || 'data:,'}")`);
};
/** As they were written, once each: what the browser makes of a grid's short form doesn't read back as the same grid. */
const sheets = new Map<string, Promise<string>>();
const styles = () => Promise.all([...document.querySelectorAll<HTMLElement>('link[rel=stylesheet], style')].map(from => {
  const key = from instanceof HTMLLinkElement ? from.href : from.textContent; let css = sheets.get(key);
  if (!css) sheets.set(key, css = from instanceof HTMLLinkElement ? fetch(key).then(r => r.ok ? r.text() : '').then(text => filled(text, key), () => '') : filled(key, location.href));
  return css;
}));

/** Copies the page at once, and gives back what draws that copy over a picture of the world, as wide as the window. */
export function pageNow(): (over: HTMLCanvasElement) => Promise<void> {
  const { innerWidth: wide, innerHeight: high } = window, { body, documentElement: root } = document, copy = body.cloneNode(true) as HTMLElement;
  // Both lists have the same order, so the same place in them is the same thing.
  const was = body.querySelectorAll<HTMLElement>('*'), is = copy.querySelectorAll<HTMLElement>('*');
  was.forEach((from, i) => {
    const to = is[i]!;
    if (from instanceof HTMLCanvasElement) {
      if (from.id === 'view') return;
      // Its copy is empty, so what was on it goes behind that. It stays a canvas, because the page's own rules place it and cut it as one.
      try { to.style.background = `url("${from.toDataURL()}") 0 0 / 100% 100% no-repeat`; } catch { /* one that may not be read stays empty */ }
    } else if (from instanceof HTMLImageElement && from.src.startsWith('blob:') && from.naturalWidth) {
      // A portrait of whoever people point at. The page may show it but not fetch it (`connect-src`), so it is painted again.
      const paper = document.createElement('canvas'); paper.width = from.naturalWidth; paper.height = from.naturalHeight;
      paper.getContext('2d')!.drawImage(from, 0, 0); to.setAttribute('src', paper.toDataURL());
    } else if (from instanceof HTMLInputElement) { if (from.type !== 'password') to.setAttribute('value', from.value); to.toggleAttribute('checked', from.checked); }
    else if (from instanceof HTMLTextAreaElement) to.textContent = from.value;
    else if (from instanceof HTMLSelectElement) [...to.querySelectorAll('option')].forEach((o, n) => o.toggleAttribute('selected', n === from.selectedIndex));
    if (from.scrollTop || from.scrollLeft) for (const child of to.children) if (child instanceof HTMLElement) child.style.translate = `${-from.scrollLeft}px ${-from.scrollTop}px`;
  });
  copy.querySelectorAll(LEFT_OUT).forEach(e => e.remove());
  const fingers = matchMedia('(pointer: coarse)').matches, classes = root.className, own = root.style.cssText;
  // Such as the look of the windows (data-look), which many rules ask for.
  const data = [...root.attributes].filter(a => a.name.startsWith('data-')).map(a => [a.name, a.value] as const);
  return async over => {
    // Pictures in the page, and those inside drawings such as the pieces on the Patchwork.
    const carry = (e: Element, name: string) => async () => { const src = e.getAttribute(name); if (src && !/^(data:|#)/.test(src)) e.setAttribute(name, await asText(new URL(src, location.href).href) || 'data:,'); };
    const pictures = [...copy.querySelectorAll('img')].map(e => { e.removeAttribute('loading'); return carry(e, 'src'); }), drawings = [...copy.querySelectorAll('image')].map(e => carry(e, e.hasAttribute('href') ? 'href' : 'xlink:href'));
    const [css] = await Promise.all([styles(), ...[...pictures, ...drawings].map(go => go()), ...[...copy.querySelectorAll<HTMLElement>('[style*="url("]')].map(async e => e.setAttribute('style', await filled(e.getAttribute('style')!, location.href)))]);
    const style = document.createElement('style');
    // Whatever slides or fades in has arrived, and nothing hides the world behind.
    // The root of the drawing is an svg, so the page's rules about `html` are about that.
    style.textContent = `${css.join('\n').replace(/(^|[\s,}(])html(?=[\s.:#[{,>)])/g, '$1:where(:root)').replace(/\(pointer:\s*coarse\)/g, fingers ? '(min-width: 0)' : '(width < 0px)')}\n*, *::before, *::after { animation-delay: -99s !important; animation-play-state: paused !important; transition: none !important; } svg.page, .page body { background: none !important; }`;
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), room = document.createElementNS(NS, 'foreignObject');
    svg.setAttribute('class', `${classes} page`); svg.setAttribute('style', own); for (const [name, value] of data) svg.setAttribute(name, value); for (const on of [svg, room]) { on.setAttribute('width', String(wide)); on.setAttribute('height', String(high)); }
    copy.style.width = `${wide}px`; copy.style.height = `${high}px`; room.append(style, copy); svg.append(room);
    const image = new Image(); image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
    await image.decode();
    over.getContext('2d')!.drawImage(image, 0, 0, over.width, over.height);
  };
}
