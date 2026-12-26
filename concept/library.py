"""python3 concept/library.py PICTURES OLDER OUT  Makes the library page: library-page/index.html with its pictures, and an overview sheet, all in OUT. PICTURES has what outfits.py drew for every lib_ name (up close, behind, scene), OLDER the first versions up close."""
import base64, json, os, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw, ImageFont
here = os.path.dirname(os.path.abspath(__file__)); pics, older, out = sys.argv[1:4]; looks = json.load(open(f'{here}/library.json')); os.makedirs(f'{out}/pictures', exist_ok=True)
def save(job):
    source, target, width = job
    if os.path.exists(source): im = Image.open(source).convert('RGB'); im.resize((width, round(im.height * width / im.width)), Image.LANCZOS).save(target, quality=86)
jobs = [(f'{pics}/{view}-lib_{n}.png', f'{out}/pictures/{n}-{short}.jpg', w) for n in looks for view, short, w in [('up-close', 'front', 900), ('from-behind', 'behind', 900), ('in-the-scene', 'scene', 1280)]] + [(f'{older}/up-close-{n}.png', f'{out}/pictures/{n}-first.jpg', 900) for n in looks]
list(ThreadPoolExecutor(4).map(save, jobs))
everyone = list(looks.items())
# Three phases of eight outfits: PHASES (fourth argument) has what outfits.py drew with TALL=2.45, and in the scene. The middle one is the library's own.
if len(sys.argv) > 4:
    P = sys.argv[4]; more = json.load(open(f'{here}/phases.json')); todo = []
    for n, words in more.items():
        for k, w in enumerate(words, 1):
            i = f'p{k}_{n}'; own = f'lib_{n}' if k == 2 else i; looks[i] = {**looks[n], 'weapon': w, 'kind': 'phase', 'phase': k}
            todo += [(f'{P}/up-close-{own}.png', f'{out}/pictures/{i}-front.jpg', 900), (f'{P}/from-behind-{own}.png', f'{out}/pictures/{i}-behind.jpg', 900), (f'{out}/pictures/{n}-scene.jpg' if k == 2 else f'{P}/in-the-scene-{own}.png', f'{out}/pictures/{i}-scene.jpg', 1100)]
    list(ThreadPoolExecutor(4).map(save, todo))
# One file for each view, so that the page only loads what is looked at.
for short in ['front', 'behind', 'scene', 'first']: json.dump({n: 'data:image/jpeg;base64,' + base64.b64encode(open(f, 'rb').read()).decode() for n in looks if os.path.exists(f := f'{out}/pictures/{n}-{short}.jpg')}, open(f'{out}/{short}.json', 'w'))
data = [{'id': n, **look, 'first': os.path.exists(f'{out}/pictures/{n}-first.jpg')} for n, look in looks.items()]
open(f'{out}/index.html', 'w').write(open(f'{here}/library-page.html').read().replace('/*LOOKS*/[]', json.dumps(data)))
# The overview: everyone in one picture.
s, g, cols = 460, 14, 6; rows = -(-len(everyone) // cols); sheet = Image.new('RGB', (cols * s + (cols + 1) * g, rows * (s + 58) + (rows + 1) * g), '#2d2a2b'); d = ImageDraw.Draw(sheet); f = ImageFont.truetype(f'{here}/fredoka.ttf', 27)
for i, (n, look) in enumerate(everyone):
    x, y = g + i % cols * (s + g), g + i // cols * (s + 58 + g); im = Image.open(f'{out}/pictures/{n}-front.jpg'); k = im.width; sheet.paste(im.crop((round(k * .1), round(k * .08), round(k * .92), round(k * .9))).resize((s, s), Image.LANCZOS), (x, y)); d.text((x + 6, y + s + 28), f'{i + 1}  {look["name"]}', font=f, fill='#eee6d8', anchor='lm')
sheet.save(f'{out}/overview.png')
# The phases: one row for each outfit, from the simplest to the grandest.
if len(sys.argv) > 4:
    s, side = 560, 60; more = list(more); sheet = Image.new('RGB', (2 * (3 * s + 4 * g), side + 4 * (s + 58 + g)), '#2d2a2b'); d = ImageDraw.Draw(sheet); f = ImageFont.truetype(f'{here}/fredoka.ttf', 32)
    for i, n in enumerate(more):
        X, y = i % 2 * (3 * s + 4 * g) + g, side + i // 2 * (s + 58 + g)
        d.text((X + 6, y - 28), looks[n]['name'], font=f, fill='#eee6d8', anchor='lm')
        for k in range(3): x = X + k * (s + g); sheet.paste(Image.open(f'{out}/pictures/p{k + 1}_{n}-front.jpg').resize((s, s), Image.LANCZOS), (x, y))
    sheet.save(f'{out}/phases.png')
