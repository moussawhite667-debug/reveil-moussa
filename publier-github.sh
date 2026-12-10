#!/usr/bin/env bash
# publier-github.sh — crée le dépôt GitHub et pousse le code.
# Usage : ./publier-github.sh [nom-utilisateur-github]
set -euo pipefail
cd "$(dirname "$0")"

REPO="reveil-moussa"
echo "=== Publication de Réveil Moussa sur GitHub ==="

USER_NAME="${1:-}"
[ -z "$USER_NAME" ] && read -rp "Ton nom d'utilisateur GitHub : " USER_NAME

if [ -z "${GITHUB_TOKEN:-}" ]; then
  echo
  echo "Il faut un token GitHub (classic) avec les cases 'repo' et 'workflow'."
  echo "Crée-le ici : https://github.com/settings/tokens"
  read -rsp "Colle ton token (rien ne s'affiche) : " GITHUB_TOKEN
  echo
fi

if [ -z "$GITHUB_TOKEN" ]; then echo "Token vide — arrêt."; exit 1; fi

# 1. dépôt local
if [ ! -d .git ]; then
  git init -q
  git add -A
  git commit -qm "Réveil Moussa v1.1 — PWA + APK Android" || true
fi
git branch -M main >/dev/null 2>&1 || true

# 2. dépôt distant
echo "→ Création du dépôt $USER_NAME/$REPO…"
curl -sf -X POST https://api.github.com/user/repos \
  -H "Authorization: token $GITHUB_TOKEN" \
  -H "Accept: application/vnd.github+json" \
  -d "{\"name\":\"$REPO\",\"description\":\"Réveil Moussa — l'alarme qui ne te lâche pas : défis, chrono, PWA et APK Android\",\"private\":false,\"has_issues\":true,\"has_wiki\":false}" \
  >/dev/null 2>&1 || echo "  (le dépôt existe déjà, on continue)"

# 3. push
git remote remove origin >/dev/null 2>&1 || true
git remote add origin "https://$USER_NAME:$GITHUB_TOKEN@github.com/$USER_NAME/$REPO.git"
echo "→ Envoi du code…"
git push -u origin main --quiet
git remote set-url origin "https://github.com/$USER_NAME/$REPO.git"   # le token n'est pas conservé

echo
echo "✅ Terminé : https://github.com/$USER_NAME/$REPO"
echo "   → Onglet Actions : lance « APK Android » pour obtenir l'APK."
echo "   → Settings › Pages : source = GitHub Actions, pour l'URL de la PWA."
echo "   → git tag v1.1.0 && git push origin v1.1.0  = release avec APK."
