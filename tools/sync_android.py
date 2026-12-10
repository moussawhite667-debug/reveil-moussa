"""Copie la PWA dans les assets du projet Android + les sons natifs."""
import pathlib, shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent
ANDROID = ROOT / 'android' / 'app' / 'src' / 'main'
ASSETS = ANDROID / 'assets' / 'www'
RAW = ANDROID / 'res' / 'raw'

FILES = ['index.html', 'manifest.webmanifest', 'css', 'js', 'audio', 'icons', 'voice']

if ASSETS.exists():
    shutil.rmtree(ASSETS)
ASSETS.mkdir(parents=True)

for f in FILES:
    src = ROOT / f
    dst = ASSETS / f
    if src.is_dir():
        shutil.copytree(src, dst)
    else:
        shutil.copy2(src, dst)

# le service worker ne sert à rien dans l'APK : on le retire
sw = ASSETS / 'sw.js'
if sw.exists():
    sw.unlink()

# sons natifs (le MediaPlayer lit res/raw/xxx.mp3-ou-wav)
RAW.mkdir(parents=True, exist_ok=True)
for name, out in [('alarm-soft.wav', 'alarm_soft.wav'),
                  ('alarm-hard.wav', 'alarm_hard.wav'),
                  ('gong.wav', 'gong.wav')]:
    src = ROOT / 'audio' / name
    if src.exists():
        shutil.copy2(src, RAW / out)

print(f'→ assets PWA copiés dans {ASSETS.relative_to(ROOT)}')
print(f'→ sons natifs copiés dans {RAW.relative_to(ROOT)}')
