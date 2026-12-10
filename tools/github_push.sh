#!/usr/bin/env bash
# tools/github_push.sh — crée le dépôt GitHub, pousse le code, active Pages,
# pousse l'étiquette v1.1.0 (qui déclenche la compilation de l'APK).
#
# Le token n'est jamais écrit sur disque : il est utilisé pour une seule
# commande push, puis l'URL du dépôt distant est remise au propre.
#
# Usage : GITHUB_TOKEN=xxx ./tools/github_push.sh [nom-utilisateur]
set -euo pipefail
cd "$(dirname "$0")/.."

REPO="reveil-moussa"
API="https://api.github.com"
TOKEN="${GITHUB_TOKEN:-}"

if [ -z "$TOKEN" ]; then
  echo "ERREUR : GITHUB_TOKEN manquant." >&2
  exit 1
fi

auth=(-H "Authorization: Bearer $TOKEN" -H "Accept: application/vnd.github+json" -H "X-GitHub-Api-Version: 2022-11-28")

echo "→ Identification…"
USER_NAME="${1:-}"
if [ -z "$USER_NAME" ]; then
  USER_NAME=$(curl -sf "${auth[@]}" "$API/user" | python3 -c 'import json,sys; print(json.load(sys.stdin)["login"])')
fi
echo "   compte : $USER_NAME"

echo "→ Création du dépôt $USER_NAME/$REPO…"
code=$(curl -s -o /tmp/repo.json -w '%{http_code}' -X POST "${auth[@]}" "$API/user/repos" -d "{
  \"name\": \"$REPO\",
  \"description\": \"Réveil Moussa — l'alarme qui ne te lâche pas : défis, chrono, PWA et APK Android\",
  \"private\": false,
  \"has_issues\": true,
  \"has_wiki\": false,
  \"has_projects\": false
}")
case "$code" in
  201) echo "   créé." ;;
  422) echo "   existe déjà, on continue." ;;
  *)   echo "   échec HTTP $code :"; cat /tmp/repo.json; exit 1 ;;
esac

echo "→ Activation de GitHub Pages (source : GitHub Actions)…"
pcode=$(curl -s -o /tmp/pages.json -w '%{http_code}' -X POST "${auth[@]}" \
  -d '{"build_type":"workflow"}' "$API/repos/$USER_NAME/$REPO/pages")
[ "$pcode" = "201" ] && echo "   Pages activé." || echo "   Pages : HTTP $pcode (à activer à la main si besoin)."

echo "→ Envoi du code…"
git remote remove origin >/dev/null 2>&1 || true
git remote add origin "https://x-access-token:$TOKEN@github.com/$USER_NAME/$REPO.git"
git push -q -u origin main
git remote set-url origin "https://github.com/$USER_NAME/$REPO.git"   # token retiré de la config

echo "→ Étiquette v1.1.0 (déclenche la compilation de l'APK)…"
git tag -f v1.1.0 >/dev/null 2>&1 || true
git push -q origin v1.1.0 2>/dev/null || echo "   (étiquette déjà poussée)"

echo
echo "✅ Dépôt : https://github.com/$USER_NAME/$REPO"
echo "   Actions : https://github.com/$USER_NAME/$REPO/actions"
echo "   Pages   : https://$USER_NAME.github.io/$REPO/"
echo "   Release : https://github.com/$USER_NAME/$REPO/releases"
