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
for n in ['priya', 'priya-talk', 'priya-warm', 'priya-cross']:
    p = f'public/art/{n}.webp'; im = Image.open(p).convert('RGBA'); box = (0, 962, 683, 1008); part = im.crop(box); a = part.getchannel('A'); soft = part.convert('RGB').filter(ImageFilter.MedianFilter(17)).convert('RGBA'); soft.putalpha(a); im.paste(soft, box); im.save(p, quality=88)
import glob
os.makedirs('public/art/v', exist_ok=True)
for f in glob.glob('art/raw/v/[0-9]*.png'):
    o = 'public/art/v/' + os.path.basename(f)[:-4] + '.webp'
    if not os.path.exists(o) or os.path.getmtime(o) < os.path.getmtime(f): Image.open(f).convert('RGB').save(o, quality=80)
