"""Convertit CONFIDENTIALITE.md en page HTML lisible, 100 % autonome.

Pas de dépendance, pas de feuille de style externe : la page doit s'afficher
partout, y compris dans l'aperçu de l'application et hors ligne.

  python3 tools/md2html.py
"""
import html as H
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent


def inline(s):
    """met en forme une ligne : échappement d'abord, puis balisage léger"""
    s = H.escape(s, quote=False)
    s = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)
    s = re.sub(r'`(.+?)`', r'<code>\1</code>', s)
    s = re.sub(r'\[(.+?)\]\((.+?)\)', r'<a href="\2">\1</a>', s)
    return s


def convert(md):
    out = []
    lines = md.split('\n')
    i = 0
    n = len(lines)
    while i < n:
        line = lines[i]

        # --- tableau ---
        if line.strip().startswith('|'):
            rows = []
            while i < n and lines[i].strip().startswith('|'):
                rows.append(lines[i].strip())
                i += 1
            cells = [[c.strip() for c in r.strip('|').split('|')] for r in rows]
            # 2e ligne = séparateur (---)
            body = [c for k, c in enumerate(cells)
                    if not all(re.fullmatch(r':?-{2,}:?', x or '-') for x in c)]
            out.append('<table>')
            for k, c in enumerate(body):
                tag = 'th' if k == 0 else 'td'
                out.append('<tr>' + ''.join(f'<{tag}>{inline(x)}</{tag}>' for x in c) + '</tr>')
            out.append('</table>')
            continue

        # --- liste ---
        if line.startswith('- '):
            items = []
            while i < n and lines[i].startswith('- '):
                items.append(lines[i][2:])
                i += 1
            out.append('<ul>' + ''.join(f'<li>{inline(x)}</li>' for x in items) + '</ul>')
            continue

        # --- titres ---
        if line.startswith('### '):
            out.append(f'<h3>{inline(line[4:])}</h3>'); i += 1; continue
        if line.startswith('## '):
            out.append(f'<h2>{inline(line[3:])}</h2>'); i += 1; continue
        if line.startswith('# '):
            out.append(f'<h1>{inline(line[2:])}</h1>'); i += 1; continue
        if line.startswith('> '):
            out.append(f'<blockquote>{inline(line[2:])}</blockquote>'); i += 1; continue
        if line.strip() == '---':
            out.append('<hr>'); i += 1; continue
        if line.strip() == '':
            i += 1; continue

        # --- paragraphe : on recolle les lignes jusqu'à la ligne vide ---
        para = []
        while i < n and lines[i].strip() and not lines[i].startswith(('#', '- ', '>', '|')):
            para.append(lines[i].strip())
            i += 1
        out.append('<p>' + inline(' '.join(para)) + '</p>')
    return '\n'.join(out)


CSS = """
:root{color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:#0a0b14;color:#e6e8f0;
 font:16px/1.68 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;
 -webkit-text-size-adjust:100%}
main{max-width:760px;margin:0 auto;padding:34px 22px 90px}
h1{font-size:27px;line-height:1.22;letter-spacing:-.02em;margin:0 0 8px;color:#fff}
h2{font-size:19px;margin:36px 0 10px;color:#fff}
h3{font-size:16px;margin:24px 0 8px}
p{margin:12px 0}
a{color:#8b7bff}
strong{color:#fff}
code{background:#181c2e;padding:2px 6px;border-radius:5px;font-size:13px;
 word-break:break-all}
table{width:100%;border-collapse:collapse;margin:16px 0;font-size:14px;display:block;
 overflow-x:auto}
th,td{text-align:left;padding:9px 10px;border-bottom:1px solid #22283c;vertical-align:top}
th{color:#a9b1c9;font-weight:600;font-size:12px;text-transform:uppercase;
 letter-spacing:.05em;white-space:nowrap}
blockquote{margin:16px 0;padding:12px 16px;border-left:3px solid #ff3f6c;
 background:#12101a;border-radius:0 8px 8px 0;color:#cfd4e6}
blockquote p{margin:0}
hr{border:0;border-top:1px solid #22283c;margin:34px 0}
ul{padding-left:20px;margin:12px 0}
li{margin:7px 0}
"""


def build(src='CONFIDENTIALITE.md', out='confidentialite.html',
          title='Politique de confidentialité — Réveil Moussa'):
    md = (ROOT / src).read_text(encoding='utf-8')
    page = (
        '<!DOCTYPE html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
        f'<title>{title}</title>\n<style>{CSS}</style>\n</head>\n<body><main>\n'
        + convert(md) +
        '\n</main></body>\n</html>\n'
    )
    (ROOT / out).write_text(page, encoding='utf-8')
    return page


if __name__ == '__main__':
    p = build()
    print(f'confidentialite.html : {len(p)/1024:.1f} Ko')
    # contrôles simples
    assert '**' not in p.split('</style>')[1], 'du balisage markdown subsiste'
    assert '<table>' in p and '<h2>' in p
    print('OK : page propre, sans balisage résiduel')
