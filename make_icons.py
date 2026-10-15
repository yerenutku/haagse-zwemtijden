"""Draw the app icon (water waves on pool-blue) in the sizes browsers and phones ask for."""
import math, os
from PIL import Image, ImageDraw

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "assets")
BG, LANE, WAVE = (10, 124, 149), (255, 214, 102), (255, 255, 255)

def wave_points(cx_from, cx_to, y, amp, period, steps=400):
    return [(x, y + amp * math.sin((x - cx_from) / period * 2 * math.pi))
            for x in (cx_from + (cx_to - cx_from) * i / steps for i in range(steps + 1))]

def draw(size, rounded, safe):
    S = size * 4  # supersample for smooth edges
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if rounded:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=BG)
    else:
        d.rectangle([0, 0, S, S], fill=BG)
    inset = S * (1 - safe) / 2          # keep artwork inside the maskable safe zone
    w = S - 2 * inset
    x0, x1 = inset + w * 0.12, inset + w * 0.88
    # lane rope: a row of floats across the top
    ry, r = inset + w * 0.24, w * 0.045
    n = 7
    for i in range(n):
        cx = x0 + (x1 - x0) * i / (n - 1)
        d.ellipse([cx - r, ry - r, cx + r, ry + r], fill=LANE)
    # three waves
    for i, y in enumerate((0.47, 0.63, 0.79)):
        # stamp discs densely along the curve: a solid, round-capped stroke
        layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer)
        rr = w * 0.0375
        for px, py in wave_points(x0, x1, inset + w * y, w * 0.045, w * 0.38, steps=1500):
            ld.ellipse([px - rr, py - rr, px + rr, py + rr], fill=WAVE + (255,))
        if i == 2:
            layer.putalpha(layer.getchannel("A").point(lambda a: a * 170 // 255))
        img.alpha_composite(layer)
    return img.resize((size, size), Image.LANCZOS)

draw(192, True, 1.0).save(f"{OUT}/icon-192.png")
draw(512, True, 1.0).save(f"{OUT}/icon-512.png")
draw(512, False, 0.78).save(f"{OUT}/icon-maskable-512.png")
draw(180, False, 0.9).convert("RGB").save(f"{OUT}/apple-touch-icon.png")
draw(64, True, 1.0).save(f"{OUT}/favicon-64.png")
print("icons written")
