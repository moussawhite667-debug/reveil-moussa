#!/usr/bin/env bash
# ===========================================================
# Réveil Moussa — construit la version « fichier unique »
#   livraison/reveil-moussa.html  → une seule page, ouvrable par double-clic
#   livraison/www/                 → la PWA complète prête à héberger
# ===========================================================
set -e
cd "$(dirname "$0")"

echo "→ construction de livraison/"
rm -rf dist livraison
mkdir -p livraison/www

# --- 1. copie de la PWA (fichiers séparés, recommandé pour l'installation) ---
cp -r index.html manifest.webmanifest sw.js css js audio icons livraison/www/

# --- 2. bundling du JS en un seul fichier ---
./node_modules/.bin/esbuild js/app.js \
  --bundle --format=iife --target=es2019 --minify \
  --outfile=livraison/bundle.js --log-level=warning

# --- 3. page unique : CSS + JS + polices/icônes + sons en data URI ---
python3 tools/build_single.py

# --- 4. synchro vers le projet Android (assets + sons natifs) ---
python3 tools/sync_android.py

echo "→ terminé."
ls -lh livraison/reveil-moussa.html livraison/www/index.html
