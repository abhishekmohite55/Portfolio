"""Measure which way the head is turned in every frame and add it to meta.json.

Run after build_sheet.py, from the abhishek-mohite folder (fast, a minute or so):
  python scripts/yaw.py ../frames public/character

For each frame, in the band where the head is, it compares the centre of the
face (skin-coloured pixels) with the centre of the whole head (hair, face and
headphones). Face left of centre = looking screen-left (negative), right =
looking screen-right (positive). Values are scaled to -1..1 and written as
"yaw" in meta.json; components/Character.tsx picks frames by it.
If the head turns away from the cursor, set character.mirror: true in config.yaml.
"""
import glob, json, os, sys
import numpy as np
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
files = sorted(glob.glob(os.path.join(src, 'frame_*.png')))
if not files:
    sys.exit(f'no frame_*.png in {src}')

def measure(path):
    im = Image.open(path).convert('RGB')
    im = im.resize((im.width // 4, im.height // 4))
    a = np.asarray(im).astype(np.int16)
    H, W = a.shape[:2]
    band = a[int(H * 0.06):int(H * 0.50), int(W * 0.30):int(W * 0.75)]  # head region
    r, g, b = band[..., 0], band[..., 1], band[..., 2]
    figure = band.max(axis=2) < 200                                         # not the white backdrop
    skin = (r > g) & (g > b) & (r - b > 45) & (r > 90)                      # brown skin, not hair or grey headphones
    fx, sx = np.nonzero(figure)[1], np.nonzero(skin)[1]
    if len(fx) < 50 or len(sx) < 50:
        return 0.0
    lo, hi = np.percentile(fx, 5), np.percentile(fx, 95)
    return float((sx.mean() - (lo + hi) / 2) / max(hi - lo, 1))

raw = []
for f in files:
    raw.append(measure(f))
    print('.', end='', flush=True)

raw = np.array(raw)
centre = np.median(raw[:6])  # the clip starts facing the viewer
yaw = raw - centre
yaw = yaw / max(np.abs(yaw).max(), 1e-6)

meta_path = os.path.join(out, 'meta.json')
with open(meta_path) as fh:
    meta = json.load(fh)
meta['yaw'] = [round(float(v), 3) for v in yaw]
with open(meta_path, 'w') as fh:
    json.dump(meta, fh, indent=2)
print(f'\nyaw written for {len(yaw)} frames; min {yaw.min():.2f} max {yaw.max():.2f}')
print('samples (frame: yaw):', ', '.join(f'{i}: {yaw[i]:.2f}' for i in (0, 30, 45, 66, 78, 115, 160, 200) if i < len(yaw)))
