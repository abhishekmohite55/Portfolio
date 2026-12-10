"""Build the character sprite sheets from the 240 look-clip frames.

Run once from the abhishek-mohite folder:
  pip install "rembg[cpu]" scipy pillow
  python scripts/build_sheet.py ../frames public/character 0.3

Removes the white background (rembg isnet-general-use, largest blob only),
crops every frame to the union box of the character (+5 px), scales it,
packs 80 frames per sheet (10 x 8, each cell inset PAD px so neighbours
don't bleed) and writes sheet-0.webp, sheet-1.webp, ... plus meta.json,
which components/Character.tsx reads. Check the printed box: a stray desk
blob in one frame widens the box for all of them.
"""
import glob, json, os, sys
import numpy as np
from PIL import Image
from rembg import new_session, remove
from scipy import ndimage

src, out, SCALE = sys.argv[1], sys.argv[2], float(sys.argv[3])
COLS, ROWS, PAD, FPS = 10, 8, 2, 24

files = sorted(glob.glob(os.path.join(src, 'frame_*.png')))
if not files:
    sys.exit(f'no frame_*.png in {src}')
os.makedirs(out, exist_ok=True)
session = new_session('isnet-general-use')

masks = []
for f in files:
    a = np.asarray(remove(Image.open(f).convert('RGB'), session=session, only_mask=True)).astype(np.float32) / 255
    lab, n = ndimage.label(a > 0.1)
    if n > 1:  # keep the character only, drop stray specks
        sizes = ndimage.sum(np.ones_like(a), lab, range(1, n + 1))
        a *= ndimage.binary_dilation(lab == np.argmax(sizes) + 1, iterations=3)
    a = np.clip((a - 0.08) / 0.42, 0, 1)  # silver headphones come out half-transparent; harden
    masks.append((a * 255).astype(np.uint8))
    print('.', end='', flush=True)

union = np.max(np.stack(masks), axis=0)
ys, xs = np.where(union > 8)
H, W = union.shape
box = (max(0, xs.min() - 5), max(0, ys.min() - 5), min(W, xs.max() + 6), min(H, ys.max() + 6))

fw, fh = round((box[2] - box[0]) * SCALE), round((box[3] - box[1]) * SCALE)
cw, ch, per = fw + 2 * PAD, fh + 2 * PAD, COLS * ROWS
sheets = [Image.new('RGBA', (cw * COLS, ch * ROWS), (0, 0, 0, 0)) for _ in range((len(files) + per - 1) // per)]

for i, (f, a) in enumerate(zip(files, masks)):
    rgba = np.dstack([np.asarray(Image.open(f).convert('RGB')), a])
    fr = Image.fromarray(rgba, 'RGBA').crop(box).resize((fw, fh), Image.LANCZOS)
    k = i % per
    sheets[i // per].paste(fr, ((k % COLS) * cw + PAD, (k // COLS) * ch + PAD))

names = []
for j, sh in enumerate(sheets):
    names.append(f'sheet-{j}.webp')
    sh.save(os.path.join(out, names[-1]), quality=90, method=6)

meta = {'count': len(files), 'perSheet': per, 'cols': COLS, 'w': fw, 'h': fh, 'pad': PAD, 'fps': FPS, 'sheets': names}
with open(os.path.join(out, 'meta.json'), 'w') as fh_:
    json.dump(meta, fh_, indent=2)
print('\nframes', len(files), 'box', box, 'frame', fw, fh, 'sheets', len(sheets), sheets[0].size)
