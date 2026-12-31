// Where numbers and marks over enemies belong: behind every button, in a layer of their own. They come and go many times a second in a fight. Right in #hud, each one made
// the browser look at the whole interface again, because a rule such as `div > * + *` could be about whatever is beside it.
export function overHeads(): HTMLElement {
  const there = document.getElementById('over-heads');
  if (there) return there;
  const layer = document.createElement('div'); layer.id = 'over-heads';
  // No z-index and no size, so that everything in it lies where it would without it.
  layer.style.cssText = 'position: absolute; left: 0; top: 0; width: 0; height: 0; pointer-events: none';
  document.getElementById('hud')!.prepend(layer);
  return layer;
}
