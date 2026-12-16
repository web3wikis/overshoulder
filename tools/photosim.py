"""Turn flat screen renders into believable phone photos of a screen.

Tilt, bezel, glare, moire, blur, noise and a warm cast, like pointing a phone
at a monitor or TV. Every element box is pushed through the same perspective
transform, so tests know where the right answer is in the photo.

Usage: python3 tools/photosim.py SCREENS_DIR OUT_DIR
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC = Path(sys.argv[1])
OUT = Path(sys.argv[2])
OUT.mkdir(parents=True, exist_ok=True)
PW, PH = 1440, 1920  # portrait phone photo, 3:4


def homography(src, dst):
    a = []
    for (x, y), (u, v) in zip(src, dst):
        a.append([x, y, 1, 0, 0, 0, -u * x, -u * y, -u])
        a.append([0, 0, 0, x, y, 1, -v * x, -v * y, -v])
    _, _, vt = np.linalg.svd(np.array(a, dtype=float))
    h = vt[-1].reshape(3, 3)
    return h / h[2, 2]


def apply(h, x, y):
    p = h @ np.array([x, y, 1.0])
    return p[0] / p[2], p[1] / p[2]


# Each kind of screen gets its own framing, like a different person's photo.
SHOTS = {
    "router": dict(quad=[(150, 560), (1330, 610), (1300, 1330), (120, 1300)],
                   bezel=34, wall=((214, 208, 196), (160, 152, 140)), glare=(1050, 700), seed=3),
    "tv": dict(quad=[(90, 640), (1360, 600), (1385, 1335), (70, 1300)],
               bezel=22, wall=((96, 90, 84), (44, 40, 38)), glare=(380, 760), seed=7),
}

meta = json.loads((SRC / "screens.json").read_text())
truth = {}
for name, info in meta.items():
    kind = name.split("-")[0]
    shot = SHOTS[kind]
    rng = np.random.default_rng(shot["seed"] + int(name.split("-")[1]))
    sw, sh = info["size"]
    # Small jitter so consecutive photos are not identical, as with a hand-held phone.
    jit = [(x + rng.normal(0, 6), y + rng.normal(0, 6)) for x, y in shot["quad"]]
    src = [(0, 0), (sw, 0), (sw, sh), (0, sh)]
    h = homography(src, jit)
    hinv = np.linalg.inv(h)

    # Wall / room background
    top, bot = np.array(shot["wall"][0]), np.array(shot["wall"][1])
    t = np.linspace(0, 1, PH)[:, None, None]
    bg = (top * (1 - t) + bot * t) * np.ones((PH, PW, 3))
    bg += rng.normal(0, 4, bg.shape)
    photo = Image.fromarray(np.clip(bg, 0, 255).astype(np.uint8))

    # Bezel: the screen quad pushed outward
    cxq = sum(p[0] for p in jit) / 4
    cyq = sum(p[1] for p in jit) / 4
    def grow(p, d):
        vx, vy = p[0] - cxq, p[1] - cyq
        n = math.hypot(vx, vy)
        return (p[0] + vx / n * d * 1.4, p[1] + vy / n * d)
    d = ImageDraw.Draw(photo)
    d.polygon([grow(p, shot["bezel"]) for p in jit], fill=(18, 18, 20))
    if kind == "tv":
        d.rectangle([660, 1360, 780, 1460], fill=(22, 22, 24))
        d.rectangle([520, 1450, 920, 1480], fill=(26, 26, 28))
    else:
        d.polygon([(40, 1380), (1400, 1400), (1440, 1920), (0, 1920)], fill=(58, 60, 66))

    # Screen content, perspective-warped (PIL wants output->input coefficients)
    screen = Image.open(SRC / f"{name}.png").convert("RGB")
    coeffs = (hinv / hinv[2, 2]).flatten()[:8]
    warped = screen.transform((PW, PH), Image.PERSPECTIVE, tuple(coeffs), Image.BICUBIC)
    mask = Image.new("L", (PW, PH), 0)
    ImageDraw.Draw(mask).polygon(jit, fill=255)
    photo.paste(warped, (0, 0), mask)

    arr = np.asarray(photo).astype(float)
    yy, xx = np.mgrid[0:PH, 0:PW]
    # Moire: faint interference stripes from the pixel grid
    m = np.sin((xx * 0.9 + yy * 0.35) * 0.55) * np.sin((xx * 0.2 - yy * 0.8) * 0.47)
    arr += (m * 5)[..., None] * (np.asarray(mask)[..., None] / 255)
    # Glare
    gx, gy = shot["glare"]
    g = np.exp(-(((xx - gx) / 330) ** 2 + ((yy - gy) / 200) ** 2))
    arr += (g * 60)[..., None]
    # Vignette and warm cast
    v = 1 - 0.35 * (((xx - PW / 2) / (PW / 2)) ** 2 + ((yy - PH / 2) / (PH / 2)) ** 2) / 2
    arr *= v[..., None]
    arr *= np.array([1.04, 1.0, 0.93])
    arr += rng.normal(0, 3.5, arr.shape)
    photo = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.1))
    photo.save(OUT / f"{name}.jpg", quality=84)

    boxes = {}
    for k, (x1, y1, x2, y2) in info["boxes"].items():
        pts = [apply(h, x, y) for x, y in [(x1, y1), (x2, y1), (x2, y2), (x1, y2)]]
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        boxes[k] = [round(min(xs)), round(min(ys)), round(max(xs)), round(max(ys))]
    truth[name] = {"size": [PW, PH], "boxes": boxes}

(OUT / "truth.json").write_text(json.dumps(truth, indent=1))
print("photographed", len(truth), "screens into", OUT)
