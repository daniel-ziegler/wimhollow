// Draws a list of parts into an element, and next time only the parts that changed. Drawing all of a board or a long list again
// makes the browser style, place and paint each of its pieces, which is far slower than working out what they look like.

/** Each part has to be exactly one element. fresh: hears about every new one before it shows. */
export function drawnIn(root: Element, fresh: (node: Element) => void = () => {}) {
  let had: { html: string; node: Element }[] = [];
  return {
    /** Returns whether anything changed. Empty parts are left out. */
    draw(all: readonly string[]): boolean {
      const parts = all.filter(Boolean), most = Math.min(parts.length, had.length);
      let start = 0, end = 0;
      while (start < most && parts[start] === had[start]!.html) start++;
      while (end < most - start && parts[parts.length - 1 - end] === had[had.length - 1 - end]!.html) end++;
      if (start === parts.length && parts.length === had.length) return false;
      const out = had.slice(start, had.length - end), made: typeof had = [], after = had[had.length - end]?.node, places = new Map<string, number[]>();
      out.forEach(({ html }, i) => { const known = places.get(html); if (known) known.push(i); else places.set(html, [i]); });
      let next = 0;
      for (const html of parts.slice(start, parts.length - end)) {
        // One that is still there stays, and those before it that aren't wanted any more go.
        const at = places.get(html)?.find(i => i >= next);
        if (at !== undefined) { while (next < at) out[next++]!.node.remove(); made.push(out[next++]!); continue; }
        const before = out[next]?.node ?? after;
        if (before) before.insertAdjacentHTML('beforebegin', html); else root.insertAdjacentHTML('beforeend', html);
        const node = before ? before.previousElementSibling! : root.lastElementChild!;
        fresh(node); made.push({ html, node });
      }
      while (next < out.length) out[next++]!.node.remove();
      had = [...had.slice(0, start), ...made, ...had.slice(had.length - end)];
      return true;
    },
    /** Everything is drawn anew next time, because something was moved about in it. */
    forget() { root.replaceChildren(); had = []; },
  };
}
