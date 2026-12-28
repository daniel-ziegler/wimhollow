/** How large an element is on the page, kept up to date by the browser. Asking the element itself in every picture makes the browser lay out the whole page again, which took a sixth of the game's own time while standing still. changed: called with each new size. */
export function sizeOf(element: Element, changed?: () => void): { readonly wide: number; readonly high: number } {
  const size = { wide: 0, high: 0 };
  new ResizeObserver(() => { size.wide = element.clientWidth; size.high = element.clientHeight; changed?.(); }).observe(element);
  return size;
}
