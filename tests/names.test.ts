// The server numbers people from 1 again whenever it starts, so after an update of the world the same number can be another person.
import * as THREE from 'three';
import { expect, it, vi } from 'vitest';

vi.stubGlobal('__TRY__', '?alone');
vi.stubGlobal('window', {});
vi.stubGlobal('document', { createElement: () => { const label = { textContent: '', hidden: false, style: { setProperty() {} }, classList: { toggle() {}, add() {}, remove() {} }, dataset: {}, remove() { shown.delete(label); } }; return label; } });
const shown = new Set<{ textContent: string }>();

it("shows people's own names after the world started again and they came back in another order", async () => {
  const { PeopleView, captions } = await import('../src/client/view/people'); captions.on = true;
  const labels = { append: (label: { textContent: string }) => { shown.add(label); } } as unknown as HTMLElement;
  const people = new PeopleView(labels), camera = new THREE.PerspectiveCamera();
  const person = (id: number, name: string) => ({ id, name, look: 0, wears: null, samples: [], shown: { x: 5 * id, z: 5, facing: 0 }, walking: false, pose: null, hand: null, holds: null, drawn: 0, flash: 0, aims: false, shield: null, off: null, quiver: null, well: 1 });
  const see = (...names: string[]) => { for (let i = 0; i < 3; i++) people.update(new Map(names.map((name, n) => [n + 1, person(n + 1, name)])) as never, 1, 0.02, camera, 800, 600); return [...shown].map(label => label.textContent).filter(Boolean).sort(); };
  expect(see('Fern', 'Moss')).toEqual(['Fern', 'Moss']);
  const before = people.figureOf(1);
  see('Fern', 'Moss'); expect(people.figureOf(1)).toBe(before);
  const names = () => [1, 2].map(id => (people['figures'].get(id)!.label!.textContent));
  see('Moss', 'Fern'); expect(names()).toEqual(['Moss', 'Fern']);
});
