"""Génère les icônes de l'APK (mipmap) à partir de l'icône 512 de la PWA."""
import pathlib, shutil
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'icons' / 'icon-512.png'
RES = ROOT / 'android' / 'app' / 'src' / 'main' / 'res'

SIZES = {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}

img = Image.open(SRC).convert('RGBA')
for dpi, size in SIZES.items():
    d = RES / f'mipmap-{dpi}'
    d.mkdir(parents=True, exist_ok=True)
    im = img.resize((size, size), Image.LANCZOS)
    im.save(d / 'ic_launcher.png', optimize=True)
    im.save(d / 'ic_launcher_round.png', optimize=True)
    print('  ', dpi, size)
