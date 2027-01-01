// Whether someone plays with their fingers or with a mouse and keys. This is the only place that decides it, for the code (`hands.touch`) and for the CSS (the class `by-touch` on the page's root).
// It goes by what people really use, because many computers have a touch screen too, and browsers then call a finger their main pointer (`pointer: coarse`), which only fits phones.

/** Before anyone has touched or moved anything: fingers where there is no mouse. Some phones with a pen say that they have one. */
const guess = () => matchMedia('(pointer: coarse)').matches && (!matchMedia('(any-pointer: fine)').matches || /Android|iPhone|iPod/.test(navigator.userAgent));

class Hands {
  private now = false;
  private readonly told: (() => void)[] = [];
  constructor() {
    if (typeof document === 'undefined' || typeof matchMedia === 'undefined') return; // in a test, which may have half a document
    this.set(guess());
    // Browsers send a mouse that hasn't moved by themselves, for example once a page is drawn, on tablets too. That one says nothing.
    const still = (e: PointerEvent) => e.type === 'pointermove' && e.pointerType === 'mouse' && e.movementX === 0 && e.movementY === 0;
    for (const type of ['pointerdown', 'pointermove'] as const) window.addEventListener(type, e => { if (!still(e)) this.set(e.pointerType !== 'mouse'); }, { capture: true, passive: true });
  }
  /** Ask each time that you need it, because people may change over. */
  get touch() { return this.now; }
  /** Runs now, and whenever people change over. For what CSS can't do. */
  follow(does: () => void) { this.told.push(does); does(); }
  private set(touch: boolean) {
    document.documentElement.classList.toggle('by-touch', touch);
    if (touch === this.now) return;
    this.now = touch;
    for (const does of this.told) does();
  }
}
export const hands = new Hands();
