// The screenshots that go with feedback (report.ts): chosen, pasted or dropped, shown small, and taken away again before anything is sent.
import { MOST_PICTURE, MOST_PICTURES, REPORT_PICTURE_PATH, WIDEST } from '../../rules/reports';
import { hands } from '../hands';

/** Draws it anew, small enough to send. That also leaves behind all that a file says beside the picture, such as where a photo was taken. */
async function small(file: Blob): Promise<Blob> {
  const image = await createImageBitmap(file), canvas = document.createElement('canvas'), on = canvas.getContext('2d')!;
  try {
    for (const [side, good] of [[WIDEST, .85], [WIDEST, .65], [1200, .6], [800, .5]] as const) {
      const by = Math.min(1, side / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * by)); canvas.height = Math.max(1, Math.round(image.height * by));
      on.fillStyle = '#fff'; on.fillRect(0, 0, canvas.width, canvas.height); // what was see-through would be black
      on.imageSmoothingQuality = 'high'; on.drawImage(image, 0, 0, canvas.width, canvas.height);
      const jpeg = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/jpeg', good));
      if (jpeg?.type === 'image/jpeg' && jpeg.size <= MOST_PICTURE) return jpeg;
    }
  } finally { image.close(); }
  throw new Error('No small picture');
}

/** form: where they can be pasted and dropped. tell: says what went wrong, or nothing. */
export function shotPicker(form: HTMLElement, tell: (text: string) => void) {
  const row = document.createElement('div'), add = document.createElement('button'), hint = document.createElement('small'), files = document.createElement('input');
  row.className = 'shots'; add.type = 'button'; hint.textContent = hands.touch ? '' : 'or paste one here';
  files.type = 'file'; files.accept = 'image/*'; files.multiple = true; files.hidden = true;
  let shots: { jpeg: Blob; shown: HTMLElement; url: string }[] = [], busy = false;
  const draw = () => {
    add.textContent = shots.length ? 'Add another' : 'Add a screenshot'; add.hidden = shots.length >= MOST_PICTURES; hint.hidden = shots.length > 0;
    row.replaceChildren(...shots.map(s => s.shown), add, hint, files);
  };
  const drop = (gone: typeof shots) => { shots = shots.filter(s => !gone.includes(s)); for (const { url } of gone) URL.revokeObjectURL(url); draw(); };
  const take = async (list: Iterable<File>) => {
    tell('');
    for (const file of list) {
      if (busy) return;
      const jpeg = await small(file).catch(() => null);
      if (!jpeg) { tell('That file didn’t open as a picture. Try a PNG or JPEG.'); continue; }
      if (busy) return;
      if (shots.length >= MOST_PICTURES) { tell(`${MOST_PICTURES} screenshots are the most.`); return; }
      const shown = document.createElement('span'), picture = document.createElement('img'), no = document.createElement('button'), shot = { jpeg, shown, url: URL.createObjectURL(jpeg) };
      picture.src = shot.url; picture.alt = 'Your screenshot';
      no.type = 'button'; no.textContent = '×'; no.title = 'Remove'; no.setAttribute('aria-label', 'Remove this screenshot');
      no.addEventListener('click', () => { if (!busy) { drop([shot]); tell(''); } });
      shown.append(picture, no); shots.push(shot); draw();
    }
  };
  const pictures = (from: DataTransfer | null) => [...from?.files ?? []].filter(f => f.type.startsWith('image/'));
  add.addEventListener('click', () => files.click());
  files.addEventListener('change', () => { const chosen = [...files.files ?? []]; files.value = ''; void take(chosen); });
  form.addEventListener('paste', e => { const found = pictures(e.clipboardData); if (found.length) { e.preventDefault(); void take(found); } });
  // Without this the browser would leave the game to show a file that is dropped.
  form.addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
  form.addEventListener('drop', e => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); void take(pictures(e.dataTransfer)); } });
  draw();
  return {
    row,
    get count() { return shots.length; },
    clear() { drop(shots); },
    /** One after the other. Those that arrive are gone from here, and the number of the others comes back. */
    async send(key: string): Promise<number> {
      busy = true;
      for (const shot of [...shots]) if (await fetch(`${REPORT_PICTURE_PATH}?key=${encodeURIComponent(key)}`, { method: 'POST', body: shot.jpeg, signal: AbortSignal.timeout(30_000) }).then(r => r.ok, () => false)) drop([shot]);
      busy = false;
      return shots.length;
    },
  };
}
