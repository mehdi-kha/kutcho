#!/usr/bin/env bash
# Ajoute ?v=<version> aux fichiers js et css chargés par le site. Lancé à la mise en ligne, sur une copie du dépôt.
set -euo pipefail
v=$1
sed -i -E "s#(from |import\()'(\./[A-Za-z0-9_-]+\.js)'#\1'\2?v=$v'#g" js/*.js
sed -i -E "s#(src|href)=\"(js/[A-Za-z0-9_-]+\.js|css/[A-Za-z0-9_-]+\.css)\"#\1=\"\2?v=$v\"#g" index.html
if grep -nE "(from |import\()'\./[A-Za-z0-9_-]+\.js'" js/*.js; then echo "import sans version" >&2; exit 1; fi
grep -q "js/start.js?v=$v" index.html
