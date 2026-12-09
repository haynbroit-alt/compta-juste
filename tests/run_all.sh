#!/usr/bin/env bash
# Tous les tests de Compta Juste. En local par défaut ; BASE_URL=https://compta-juste.pages.dev pour l'aperçu en ligne.
set -u; cd "$(dirname "$0")"; ko=0
echo "== Worker (env simulé)"; node test_worker.mjs | tail -1 || ko=1
for v in "" 1 2 3; do echo "== Lot ${v:-principal}"; (cd lot && VARIANTE=$v python3 ref.py >/dev/null && VARIANTE=$v node mesure.mjs | tail -1) || ko=1; done
echo "== Parcours complet"; node e2e.mjs | tail -1 || ko=1
echo "== Accessibilité"; node a11y.mjs | tail -1 || ko=1
echo "== Captures"; node shots.mjs | tail -1 || ko=1
exit $ko
