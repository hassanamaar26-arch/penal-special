# Draws the app icon (scales of justice, gold on navy) at several sizes.
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NAVY, GOLD, GOLD2 = (27, 47, 78), (214, 165, 62), (240, 200, 110)


def draw(size, maskable=False):
    S = 1024
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if maskable:
        d.rectangle([0, 0, S, S], fill=NAVY)
        k = 0.72  # keep the drawing inside the safe zone
    else:
        d.rounded_rectangle([0, 0, S, S], radius=220, fill=NAVY)
        k = 0.86
    def P(x, y):  # map 0..1000 design units into the canvas
        o = (1 - k) / 2 * S
        return (o + x / 1000 * S * k, o + y / 1000 * S * k)
    w = int(26 * k * S / 1000)
    # pole and base
    d.rectangle([*P(482, 170), *P(518, 800)], fill=GOLD)
    d.rounded_rectangle([*P(330, 790), *P(670, 850)], radius=int(20 * k), fill=GOLD)
    d.ellipse([*P(455, 120), *P(545, 210)], fill=GOLD2)
    # beam
    d.rounded_rectangle([*P(170, 250), *P(830, 285)], radius=int(16 * k), fill=GOLD)
    for cx in (230, 770):
        # strings
        d.line([P(cx, 270), P(cx - 110, 560)], fill=GOLD2, width=w // 2)
        d.line([P(cx, 270), P(cx + 110, 560)], fill=GOLD2, width=w // 2)
        # pan
        d.chord([*P(cx - 140, 470), *P(cx + 140, 650)], start=0, end=180, fill=GOLD)
    return im.resize((size, size), Image.LANCZOS)


out = os.path.join(ROOT, 'app', 'icons')
os.makedirs(out, exist_ok=True)
for s in (192, 512):
    draw(s).save(os.path.join(out, f'icon-{s}.png'))
    draw(s, True).save(os.path.join(out, f'maskable-{s}.png'))
draw(180).save(os.path.join(out, 'apple-touch-icon.png'))
draw(64).save(os.path.join(out, 'favicon.png'))
print('icons ok')

# Android launcher/splash sources for `npx @capacitor/assets generate --android`
A = os.path.join(ROOT, 'assets'); os.makedirs(A, exist_ok=True)
draw(1024, True).save(os.path.join(A, 'icon-only.png'))
fg = draw(1024, True).convert('RGBA')
px = fg.load()
for y in range(1024):
    for x in range(1024):
        if px[x, y][:3] == NAVY: px[x, y] = (0, 0, 0, 0)
fg.save(os.path.join(A, 'icon-foreground.png'))
Image.new('RGB', (1024, 1024), NAVY).save(os.path.join(A, 'icon-background.png'))
sp = Image.new('RGB', (2732, 2732), NAVY)
ic = draw(900, True)
sp.paste(ic, ((2732 - 900) // 2, (2732 - 900) // 2), ic)
sp.save(os.path.join(A, 'splash.png')); sp.save(os.path.join(A, 'splash-dark.png'))
print('android assets ok')
