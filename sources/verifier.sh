#!/usr/bin/env bash
# Ouvre chaque source officielle et vérifie qu'elle répond et contient la phrase attendue. Sortie : verification.json
cd "$(dirname "$0")"; mkdir -p pages
UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36"
echo "[" > verification.json; first=1
while IFS=$'\t' read -r id url phrase; do
  [ -z "$id" ] && continue
  code=$(curl -sL -A "$UA" -H "Accept-Language: fr-FR,fr" --max-time 25 -o "pages/$id.html" -w "%{http_code} %{url_effective}" "$url")
  st=${code%% *}; fin=${code#* }
  if grep -qiF -- "$phrase" "pages/$id.html" 2>/dev/null; then trouve=true; else trouve=false; fi
  [ $first = 1 ] || echo "," >> verification.json; first=0
  printf '{"id":"%s","url":"%s","http":%s,"url_finale":"%s","phrase":"%s","phrase_trouvee":%s,"verifie_le":"%s"}' "$id" "$url" "$st" "$fin" "$phrase" "$trouve" "$(date -Iseconds)" >> verification.json
  echo "$id $st $trouve"
done < liste.tsv
echo "]" >> verification.json
