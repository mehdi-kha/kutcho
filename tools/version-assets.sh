#!/usr/bin/env bash
# Ajoute ?v=<version> aux fichiers js et css chargés par le site, et écrit la version de l'app
# (js/version.js pour l'app ouverte, version.json pour savoir ce qui est en ligne). Lancé à la mise en ligne, sur une copie du dépôt.
set -euo pipefail
v=$1
d=$(date -u +%Y-%m-%dT%H:%M:%SZ)
sed -i -E "s#(VERSION = )''#\1'$v'#; s#(BUILT = )''#\1'$d'#" js/version.js
grep -q "VERSION = '$v'" js/version.js && grep -q "BUILT = '$d'" js/version.js
printf '{"version":"%s","date":"%s"}\n' "$v" "$d" > version.json
sed -i -E "s#(from |import\()'(\./[A-Za-z0-9_-]+\.js)'#\1'\2?v=$v'#g" js/*.js
sed -i -E "s#(src|href)=\"(js/[A-Za-z0-9_-]+\.js|css/[A-Za-z0-9_-]+\.css)\"#\1=\"\2?v=$v\"#g" index.html
if grep -nE "(from |import\()'\./[A-Za-z0-9_-]+\.js'" js/*.js; then echo "import sans version" >&2; exit 1; fi
grep -q "js/start.js?v=$v" index.html
