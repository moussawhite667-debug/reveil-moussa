"""Génère toutes les icônes de la PWA Réveil Moussa."""
import math, os
from PIL import Image, ImageDraw, ImageFont

OUT = os.path.join(os.path.dirname(__file__), '..', 'icons')
os.makedirs(OUT, exist_ok=True)

RED = (255, 46, 84)
RED_DARK = (140, 12, 34)
AMBER = (255, 138, 61)
BG = (10, 10, 14)


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def rounded_mask(size, radius):
    m = Image.new('L', (size, size), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return m


def draw_icon(size, padding_ratio=0.0, bg=True, radius_ratio=0.22):
    """Dessine un réveil stylisé. Si padding_ratio>0, réduit le motif (maskable)."""
    S = size
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    if bg:
        # fond dégradé diagonal + halo
        for y in range(S):
            t = y / max(1, S - 1)
            d.line([(0, y), (S, y)], fill=lerp((18, 10, 20), (8, 8, 12), t))
        halo = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        hd = ImageDraw.Draw(halo)
        r0 = int(S * 0.62)
        for i in range(28, 0, -1):
            r = int(r0 * i / 28)
            a = int(30 * (1 - i / 28) ** 1.4)
            hd.ellipse([S // 2 - r, int(S * 0.12) - r, S // 2 + r, int(S * 0.12) + r],
                       fill=(RED[0], RED[1], RED[2], a))
        img = Image.alpha_composite(img, halo)
        d = ImageDraw.Draw(img)

    pad = S * padding_ratio
    box = S - 2 * pad
    cx, cy = S / 2, S / 2

    # corps de l'horloge
    body_r = box * 0.30
    ring_w = max(2, int(box * 0.055))
    # anneau extérieur
    d.ellipse([cx - body_r, cy - body_r + box * 0.03, cx + body_r, cy + body_r + box * 0.03],
              outline=RED, width=ring_w)
    # disque intérieur légèrement plus clair
    inner = body_r - ring_w * 1.15
    d.ellipse([cx - inner, cy - inner + box * 0.03, cx + inner, cy + inner + box * 0.03],
              fill=(24, 18, 26, 255))

    # aiguilles : heures (vers 7 h) et minutes (vers 2 h) -> 6h50
    ccx, ccy = cx, cy + box * 0.03
    def hand(angle_deg, length, width, color):
        a = math.radians(angle_deg - 90)
        x = ccx + math.cos(a) * length
        y = ccy + math.sin(a) * length
        d.line([ccx, ccy, x, y], fill=color, width=max(2, int(width)), joint='curve')
        d.ellipse([x - width * 0.45, y - width * 0.45, x + width * 0.45, y + width * 0.45], fill=color)
        d.ellipse([ccx - width * 0.45, ccy - width * 0.45, ccx + width * 0.45, ccy + width * 0.45], fill=color)

    hand(212, inner * 0.46, box * 0.070, (255, 255, 255))        # heures
    hand(52, inner * 0.70, box * 0.048, (255, 255, 255))         # minutes
    d.ellipse([ccx - box * 0.030, ccy - box * 0.030, ccx + box * 0.030, ccy + box * 0.030], fill=AMBER)

    # marteaux (cloches) du réveil, en haut
    for sx in (-1, 1):
        bx = cx + sx * body_r * 0.72
        by = cy - body_r * 0.72 + box * 0.03
        d.ellipse([bx - body_r * 0.26, by - body_r * 0.26, bx + body_r * 0.26, by + body_r * 0.26],
                  fill=RED_DARK, outline=RED, width=max(2, int(box * 0.022)))

    # pieds
    for sx in (-1, 1):
        fx = cx + sx * body_r * 0.55
        fy = cy + body_r + box * 0.06
        d.line([fx, fy - box * 0.015, fx + sx * box * 0.045, fy + box * 0.035],
               fill=(225, 225, 235), width=max(2, int(box * 0.032)))

    if bg:
        mask = rounded_mask(S, int(S * radius_ratio))
        img.putalpha(mask)

    return img


def save(img, name):
    img.save(os.path.join(OUT, name), optimize=True)
    print('  ', name, img.size)


# --- icônes "any" (coins arrondis) ---
for s in (48, 72, 96, 128, 144, 152, 180, 192, 256, 384, 512):
    save(draw_icon(s), f'icon-{s}.png')

# --- icônes maskable (motif réduit, fond plein bord à bord) ---
for s in (192, 512):
    save(draw_icon(s, padding_ratio=0.14, radius_ratio=0.5 if False else 0.0), f'maskable-{s}.png')

# --- apple touch icon (pas de transparence) ---
ic = draw_icon(180, radius_ratio=0.0)
bg = Image.new('RGB', (180, 180), BG)
bg.paste(ic, (0, 0), ic)
bg.save(os.path.join(OUT, 'apple-touch-icon.png'), optimize=True)
print('   apple-touch-icon.png', bg.size)

# --- favicon ---
fav = draw_icon(64, radius_ratio=0.18)
fav.save(os.path.join(OUT, 'favicon.png'))
print('   favicon.png')

# --- splash screens iOS (portrait) ---
SPLASH = {
    'splash-1170x2532.png': (1170, 2532),
    'splash-1284x2778.png': (1284, 2778),
    'splash-1125x2436.png': (1125, 2436),
    'splash-1242x2688.png': (1242, 2688),
    'splash-750x1334.png': (750, 1334),
    'splash-1536x2048.png': (1536, 2048),
    'splash-1668x2388.png': (1668, 2388),
}
for name, (w, h) in SPLASH.items():
    im = Image.new('RGB', (w, h), BG)
    dd = ImageDraw.Draw(im)
    # halo
    halo = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    hd = ImageDraw.Draw(halo)
    R = int(min(w, h) * 0.55)
    for i in range(30, 0, -1):
        r = int(R * i / 30)
        a = int(26 * (1 - i / 30) ** 1.5)
        hd.ellipse([w // 2 - r, int(h * 0.22) - r, w // 2 + r, int(h * 0.22) + r],
                   fill=(RED[0], RED[1], RED[2], a))
    im = Image.alpha_composite(im.convert('RGBA'), halo)
    logo = draw_icon(int(min(w, h) * 0.34), padding_ratio=0.0, radius_ratio=0.24)
    im.paste(logo, (int((w - logo.width) / 2), int(h * 0.34)), logo)
    dd = ImageDraw.Draw(im)
    try:
        f1 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', int(min(w, h) * 0.062))
        f2 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', int(min(w, h) * 0.028))
    except Exception:
        f1 = f2 = ImageFont.load_default()
    txt = 'RÉVEIL MOUSSA'
    tw = dd.textlength(txt, font=f1)
    dd.text(((w - tw) / 2, h * 0.55), txt, font=f1, fill=(255, 255, 255))
    sub = 'L\'alarme qui ne te laisse pas dormir'
    tw2 = dd.textlength(sub, font=f2)
    dd.text(((w - tw2) / 2, h * 0.55 + min(w, h) * 0.09), sub, font=f2, fill=(150, 150, 168))
    im.convert('RGB').save(os.path.join(OUT, name), optimize=True)
    print('   ', name)
