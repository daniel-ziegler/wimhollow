// A switch between Before and New for lines of the second list whose change is small (/?test=rest). Take a line out once it is decided.
import { REST } from '../../address';
import { OWN_MARK } from '../../view/own-mark';
import { side, type Screen } from './screen';
import './look-try.css';
import './before-try.css';

const TRIES: Readonly<Record<string, { readonly name: string; readonly before: (is: boolean) => void }>> = {
  'small-goals': { name: 'Goals box', before: is => document.documentElement.classList.toggle('goals-before', is) },
  'no-name': { name: 'Your name', before: is => { OWN_MARK.name = is; } },
};
const now = TRIES[REST ?? ''];
export const COMPARES = now !== undefined;

export function beforeTry(): Screen {
  const { name, before } = now!, panel = document.createElement('div'), row = document.createElement('div');
  const all = ([['Before', true], ['New', false]] as const).map(([text, old]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = text; b.setAttribute('aria-pressed', String(!old));
    b.addEventListener('click', () => { b.blur(); before(old); for (const o of all) o.setAttribute('aria-pressed', String(o === b)); });
    return b;
  });
  panel.className = 'look-try'; row.append(...all); panel.append(name, row); side().append(panel);
  return {};
}
