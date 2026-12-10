"""Construit voice/manifest.json : l'index qui associe chaque phrase de l'app
au clip audio enregistré de Moussa (voice/clips/<id>.mp3).

Les clips sont ajoutés au fil de l'eau (10 par tour de conversation, limite de
l'outil de synthèse). Ce script ne référence que les fichiers réellement
présents : si un clip manque, l'app retombe sur la voix du téléphone.

  python3 tools/build_clip_index.py            # régénère l'index
  python3 tools/build_clip_index.py --pending  # liste ce qui reste à enregistrer
"""
import json, pathlib, re, sys, unicodedata

ROOT = pathlib.Path(__file__).resolve().parent.parent
CLIPS = ROOT / 'voice' / 'clips'
OUT = ROOT / 'voice' / 'manifest.json'


def key(text):
    s = unicodedata.normalize('NFD', str(text or '').lower())
    s = ''.join(c for c in s if not unicodedata.combining(c))
    s = re.sub(r'[^a-z0-9]+', ' ', s)
    return s.strip()


def js_array(path, regex):
    src = (ROOT / path).read_text(encoding='utf-8')
    return [m.replace("\\'", "'") for m in re.findall(regex, src)]


def collect():
    """Toutes les phrases que l'app peut prononcer, avec leur groupe."""
    out = []

    # répliques écrites dans store.js (wake / wrong / right / close / snooze)
    store = (ROOT / 'js' / 'store.js').read_text(encoding='utf-8')
    for grp in ('wake', 'wrong', 'right', 'close', 'snooze'):
        m = re.search(grp + r': \[(.*?)\n  \]', store, re.S)
        if not m:
            continue
        for raw in re.findall(r"'((?:[^'\\]|\\.)*)'", m.group(1)):
            out.append((key(raw.replace("\\'", "'")), 'lines'))

    # tâches du matin (DEFAULT_TASKS dans store.js)
    mt = re.search(r'export const DEFAULT_TASKS = \[(.*?)\n\];', store, re.S)
    if mt:
        for raw in re.findall(r"'((?:[^'\\]|\\.)*)'", mt.group(1)):
            out.append((key(raw.replace("\\'", "'")), 'tasks'))

    # questions de culture générale
    for q in js_array('js/challenges.js',
                      r"\{ q: '((?:[^'\\]|\\.)*)', a: '(?:[^'\\]|\\.)*', lvl: \d \}"):
        out.append((key(q), 'questions'))

    # phrases à recopier
    src = (ROOT / 'js' / 'challenges.js').read_text(encoding='utf-8')
    m = re.search(r'export const SPELLING = \[(.*?)\n\];', src, re.S)
    if m:
        for raw in re.findall(r"'((?:[^'\\]|\\.)*)'", m.group(1)):
            out.append((key(raw.replace("\\'", "'")), 'spelling'))

    # mots à traduire (français et anglais)
    for fr, en in re.findall(r"\{ fr: '((?:[^'\\]|\\.)*)', en: '((?:[^'\\]|\\.)*)' \}", src):
        out.append((key(fr.replace("\\'", "'")), 'translations'))
        out.append((key(en.replace("\\'", "'")), 'translations'))

    # doublons supprimés, ordre stable
    seen, uniq = set(), []
    for k, g in out:
        if k and k not in seen:
            seen.add(k)
            uniq.append((k, g))
    return uniq


def main():
    have = {p.stem for p in CLIPS.glob('*.mp3')} if CLIPS.exists() else set()

    # index manuel : voice/index.json (texte -> id de clip), écrit au fil des lots
    manual = {}
    idxfile = ROOT / 'voice' / 'index.json'
    if idxfile.exists():
        manual = json.loads(idxfile.read_text(encoding='utf-8'))

    phrases = {}
    for text, cid in manual.items():
        if cid in have:
            phrases[key(text)] = cid

    needed = collect()
    missing = [(t, g) for t, g in needed if t not in phrases]

    if '--pending' in sys.argv:
        print(f'{len(missing)} phrases en attente de clip :')
        for t, g in missing:
            print(f'  [{g}] {t}')
        return

    digits = json.loads((ROOT / 'voice' / 'digits.json').read_text(encoding='utf-8')) \
        if (ROOT / 'voice' / 'digits.json').exists() else {}
    ops = json.loads((ROOT / 'voice' / 'ops.json').read_text(encoding='utf-8')) \
        if (ROOT / 'voice' / 'ops.json').exists() else {}

    wordclips = {}
    for label, cid in manual.items():
        pass
    for d, word in digits.items():
        cid = 'd' + d
        if cid in have:
            wordclips[key(word)] = cid
    for op, word in ops.items():
        cid = {'+': 'op-plus', '\u2212': 'op-moins', '\u00d7': 'op-fois',
               '\u00f7': 'op-divise', '%': 'op-pourcent'}.get(op)
        if cid and cid in have:
            wordclips[key(word)] = cid

    chiffres = {}
    for d in digits:
        if 'd' + d in have:
            chiffres[d] = 'd' + d

    # locutions : fragments courts joués pendant une question (sayDigits)
    sayfile = ROOT / 'voice' / 'say.json'
    locutions = {}
    if sayfile.exists():
        for text, cid in json.loads(sayfile.read_text(encoding='utf-8')).items():
            if cid in have:
                locutions[key(text)] = cid

    manifest = {
        'version': 1,
        'locutions': locutions,
        'voice': 'Moussa (voix enregistrée)',
        'phrases': phrases,
        'mots': wordclips,
        'chiffres': chiffres,
        'stats': {
            'clips_disponibles': len(have),
            'phrases_couvertes': len(phrases),
            'phrases_totales': len(needed),
        },
    }
    OUT.write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding='utf-8')
    cov = 100 * len(phrases) / max(1, len(needed))
    print(f"voice/manifest.json : {len(phrases)}/{len(needed)} phrases couvertes ({cov:.0f} %), "
          f"{len(wordclips)} mots, {len(have)} clips")


if __name__ == '__main__':
    main()
