#!/usr/bin/env bash
# Construit la version web déployable (dossier deploy/ascii, prêt pour Vercel
# ou GitHub Pages) : JS+CSS minifiés, icône SVG, zéro fichier binaire.
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -x node_modules/.bin/esbuild ]; then
  echo "→ installation d'esbuild"
  npm install --no-save --no-audit --no-fund esbuild@0.23.1 >/dev/null
fi

python3 tools/build_deploy.py
python3 tools/build_ascii_deploy.py

echo
echo "✅ Prêt :"
echo "   deploy/          → version lisible (index.html, sw.js, manifest…)"
echo "   deploy/ascii/    → version publiée, 100 % ASCII (58 Ko)"
