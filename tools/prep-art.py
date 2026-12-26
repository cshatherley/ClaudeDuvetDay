# Cleans cut-out edges and writes game-sized art to public/art.
import os, glob
from PIL import Image
import numpy as np
os.makedirs('public/art', exist_ok=True)
people = ['maureen', 'desmond', 'nerys', 'colin', 'bev', 'kit', 'dot', 'priya', 'samir', 'winnie']
for f in sorted(glob.glob('art/raw/*.png')):
    n = os.path.basename(f)[:-4]; im = Image.open(f)
    if n == 'facade':
        im.convert('RGBA').save(f'public/art/{n}.webp', quality=88); continue
    if n.endswith('-blink'): continue
    if n.split('-')[0] in people:
        im = im.convert('RGBA'); a = np.asarray(im).astype(np.float32).copy()
        a[..., 3] = np.clip((a[..., 3] - 190) / 55, 0, 1) * 255
        im = Image.fromarray(a.astype(np.uint8)).resize((683, 1024), Image.LANCZOS); im.save(f'public/art/{n}.webp', quality=88)
    else:
        im = im.convert('RGB'); size = (768, 512) if n == 'sea' else (1536, 1024) if n == 'sky-dawn' else (512, 768) if n == 'door' else (768, 768) if n.startswith('painting') else (1024, 1024)
        im.resize(size, Image.LANCZOS).save(f'public/art/{n}.webp', quality=84)
print(len(os.listdir('public/art')), 'files', sum(os.path.getsize('public/art/' + x) for x in os.listdir('public/art')) // 1024, 'KB')
# Priya's trainers came out with a maker's logo; smear the uppers so nothing readable is left.
from PIL import ImageFilter
for n in ['priya', 'priya-talk', 'priya-talk2', 'priya-warm', 'priya-cross']:
    p = f'public/art/{n}.webp'; im = Image.open(p).convert('RGBA'); box = (0, 962, 683, 1008); part = im.crop(box); a = part.getchannel('A'); soft = part.convert('RGB').filter(ImageFilter.MedianFilter(17)).convert('RGBA'); soft.putalpha(a); im.paste(soft, box); im.save(p, quality=88)
import glob
os.makedirs('public/art/v', exist_ok=True)
for f in glob.glob('art/raw/v/[0-9]*.png'):
    o = 'public/art/v/' + os.path.basename(f)[:-4] + '.webp'
    if not os.path.exists(o) or os.path.getmtime(o) < os.path.getmtime(f): Image.open(f).convert('RGB').save(o, quality=80)

# Eyelids: only the part of the blink picture that changed, as a small soft-edged patch laid over any expression.
import json
from scipy import ndimage as nd
lids = {}; EYES = {'kit': [(471, 124), (512, 113)], 'nerys': [(483, 107), (533, 103)], 'winnie': [(456, 89), (503, 89)]}
for n in people:
    b = np.asarray(Image.open(f'art/raw/{n}.png').convert('RGBA')).astype(float); im = Image.open(f'art/raw/{n}-blink.png').convert('RGBA'); k = np.asarray(im).astype(float)
    top = np.where(b[..., 3] > 200)[0].min(); d = nd.gaussian_filter(np.abs(b[..., :3] - k[..., :3]).mean(2) * (b[..., 3] > 200) * (k[..., 3] > 200), 5); d[:top + 50] = 0; d[top + 215:] = 0; d[:, :300] = 0; d[:, 700:] = 0
    if n in EYES: # hair and hats moved more than the eyes did
        yy, xx = np.mgrid[:d.shape[0], :d.shape[1]]; d = d * sum(((xx - ex) / 27) ** 2 + ((yy - top - ey) / 21) ** 2 < 1 for ex, ey in EYES[n])
    lab, c = nd.label(d > d.max() * 0.33); size = nd.sum(d, lab, range(1, c + 1)); two = np.argsort(size)[-2:] + 1; m = np.isin(lab, two)
    m = nd.binary_dilation(m, iterations=5); a = np.clip(nd.gaussian_filter(m.astype(float), 3.5) * 1.25, 0, 1); ys, xs = np.where(a > 0.02); y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    k[..., 3] = a * 255; Image.fromarray(k.astype(np.uint8)).crop((x0, y0, x1, y1)).save(f'public/art/{n}-lids.webp', quality=90); H, W = b.shape[:2]; lids[n] = [round(float(v), 4) for v in (((x0 + x1) / 2) / W - 0.5, 1 - ((y0 + y1) / 2) / H, (x1 - x0) / W, (y1 - y0) / H)]; print(n, (x0, y0 - top, x1 - x0, y1 - y0))
open('src/lids.js', 'w').write('// Written by tools/prep-art.py: where each resident\'s eyelids sit on their portrait: centre x, centre y, width, height.\nexport const LIDS = ' + json.dumps(lids) + ';\n')
