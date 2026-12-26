# Trims the painted furniture and writes game-sized cut-outs to public/art/p, with their proportions in src/painted.js.
import glob, json, os
from PIL import Image
import numpy as np
os.makedirs('public/art/p', exist_ok=True); shape = {}
for f in sorted(glob.glob('art/raw/p/*.png')):
    n = os.path.basename(f)[:-4]; im = Image.open(f).convert('RGBA'); a = np.asarray(im).astype(np.float32).copy()
    a[..., 3] = np.clip((a[..., 3] - 60) / 170, 0, 1) * 255; ys, xs = np.where(a[..., 3] > 90)
    im = Image.fromarray(a.astype(np.uint8)).crop((max(0, xs.min() - 3), max(0, ys.min() - 3), xs.max() + 4, ys.max() + 1))
    k = 720 / max(im.size); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); im.save(f'public/art/p/{n}.webp', quality=86); shape[n] = round(im.width / im.height, 3)
open('src/painted.js', 'w').write('// Written by tools/prep-props.py: width over height of each painted piece.\nexport const SHAPE = ' + json.dumps(shape) + ';\n')
print(len(shape), 'pieces', sum(os.path.getsize('public/art/p/' + x) for x in os.listdir('public/art/p')) // 1024, 'KB')
