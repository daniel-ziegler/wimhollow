// Two rows of buttons for choosing the oaks' foot and bark, each with a small picture. Only in the tree field.
import type { View } from '../view/view';
import type { Bark, Foot } from '../view/forest/trunks';
import './tree-picker.css';

const PICTURES = import.meta.glob('./trees/*.webp', { eager: true, import: 'default' });
const FOOT_NAMES: readonly (readonly [Foot, string])[] = [['spikes', 'Now'], ['plain', '1 Plain'], ['flare', '2 Wide'], ['short', '3 Short roots'], ['long', '4 Long roots'], ['dipping', '5 Dipping roots']];
const BARK_NAMES: readonly (readonly [Bark, string])[] = [['flat', 'Now'], ['round', 'A Shaded'], ['lines', 'B Fine lines'], ['ridges', 'C Ridges'], ['knots', 'D Knots'], ['mossy', 'E Mossy']];

export class TreePicker {
  private foot: Foot = 'flare';
  private bark: Bark = 'lines';
  private readonly said = document.createElement('p');
  private readonly buttons: { pressed(): boolean; button: HTMLButtonElement }[] = [];

  constructor(private readonly view: View) {
    const box = document.createElement('div');
    box.id = 'tree-picker';
    box.append(this.row('Bottom', FOOT_NAMES, () => this.foot, foot => { this.foot = foot; }), this.row('Trunk', BARK_NAMES, () => this.bark, bark => { this.bark = bark; }));
    this.said.setAttribute('role', 'status');
    document.getElementById('hud')!.append(this.said, box);
    this.said.id = 'tree-pick';
    view.zoom(innerWidth < innerHeight ? 0.62 : 0.6);
    // For making the pictures.
    Object.assign(window, { trees: { view, set: (foot: Foot, bark: Bark) => { this.foot = foot; this.bark = bark; this.show(); } } });
    this.show();
  }
  private row<T extends string>(title: string, names: readonly (readonly [T, string])[], now: () => T, pick: (name: T) => void) {
    const row = document.createElement('div'), head = document.createElement('b');
    head.textContent = title; row.append(head); row.setAttribute('role', 'group'); row.setAttribute('aria-label', title);
    for (const [name, label] of names) {
      const button = document.createElement('button'), picture = PICTURES[`./trees/${name}.webp`], text = document.createElement('span');
      button.type = 'button'; text.textContent = label;
      if (picture) button.append(Object.assign(document.createElement('img'), { src: picture, alt: '' }));
      button.append(text);
      button.addEventListener('click', () => { pick(name); this.show(); button.blur(); });
      this.buttons.push({ button, pressed: () => now() === name }); row.append(button);
    }
    return row;
  }
  private show() {
    this.view.forest!.dress(this.foot, this.bark);
    for (const { button, pressed } of this.buttons) button.setAttribute('aria-pressed', String(pressed()));
    const name = (names: readonly (readonly [string, string])[], id: string) => names.find(n => n[0] === id)![1];
    this.said.textContent = `Bottom: ${name(FOOT_NAMES, this.foot)}. Trunk: ${name(BARK_NAMES, this.bark)}.`;
  }
}
