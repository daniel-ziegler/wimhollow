// Screens say in every picture whether a sign shows or a button can be pressed, although that hardly ever changes. Browsers take each time as a change,
// and then work out the style of the page again, which took about as long as a tenth of all the game's code. So what is the same already is passed over here, for all of them at once.
function passOver(kind: { prototype: HTMLElement }, name: 'hidden' | 'disabled') {
  const usual = Object.getOwnPropertyDescriptor(kind.prototype, name);
  if (!usual?.get || !usual.set) return;
  const { get, set } = usual;
  Object.defineProperty(kind.prototype, name, { ...usual, set(this: HTMLElement, value: unknown) { if (get.call(this) !== value) set.call(this, value); } });
}
passOver(HTMLElement, 'hidden');
passOver(HTMLButtonElement, 'disabled');
