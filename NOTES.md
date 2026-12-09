# Compta Juste — notes
Aperçu : https://compta-juste.pages.dev (projet Pages « compta-juste », séparé de Paie Juste). Worker de lecture : https://compta-juste-lecture.lasto.workers.dev (KV séparé, 400 neurones/jour max).
Code : public/ (appli), worker/, tests/ (run_all.sh), tools/ (déploiement), sources/ (31 sources officielles vérifiées), costs/couts.jsonl.
Lancer : `tests/run_all.sh` (local) ou `BASE_URL=https://compta-juste.pages.dev tests/run_all.sh`.
Déployer : `node tools/make_deploy.mjs` puis connecteur Cloudflare execute avec deploy/deploy-preview.js ; idem tools/make_worker_deploy.mjs.
Le journal scellé n'est PAS une preuve légale.

## Test photos en ligne (tests/live_photos.mjs)
- 5 déc. 2026, 12:10 (Europe/Paris) : 429 quota_ia (quota gratuit du compte épuisé). Détail : tests/live-photos.json d’alors (remplacé depuis).
- 6 déc. 2026, 13:22 (Europe/Paris) [mesuré, une seule passe, 3 photos fictives, pas de relance] :
  - Quota worker avant : 0 / 400 neurones, 5 photos restantes. Après : 409 / 400, 0 photo restante.
  - ticket-T08.pdf : HTTP 200, 19 276 ms. Total et date justes (2/2). 0 doute. Modèles : mistral-small-3.1-24b-instruct (100 neurones) puis qwen3.8-27b (109) — 209 neurones. [PROUVÉ]
  - achat-FOUR-FF-2026-103.pdf : HTTP 502, 15 454 ms, erreur lecture_impossible. Total et date faux (0/2). [ÉCHEC]
  - urssaf-2026-03.pdf : HTTP 502, 15 658 ms, erreur lecture_impossible. CA, cotisations et période faux (0/3). [ÉCHEC]
  - Bilan : 1/3 photos lues. 409 neurones consommés (budget worker 400 dépassé). Pas de 429 quota_ia. Détail : tests/live-photos.json.

## 502 lecture_impossible (achat-FOUR et urssaf) — 6 déc. 2026
Cause [PROUVÉ en local, 0 neurone, reproduction du compteur 209] :
- Le 502 `lecture_impossible` est renvoyé quand aucun objet JSON n’a pu être lu (`best` reste null).
- Après le ticket (209 neurones réels), il restait 191 neurones. Assez pour le modèle principal (estimé alors à 70, réel 100) mais pas pour le précis (estimé 167) une fois le principal déjà consommé (209+100+167=476 > 400).
- Les deux photos suivantes ont chacune consommé 100 neurones (modèle principal seul) puis renvoyé 502 : la réponse n’était pas un objet JSON exploitable, et le modèle précis (qwen) n’était pas appelé. 209+100+100=409 [mesuré, KV neurones:2026-12-06 = 409, jour = 3].
- Ce n’était pas un timeout 15 s dur (le ticket a duré 19 s avec deux modèles), ni un 429 quota_ia, ni une image trop lourde (910×1287 px, 27–42 Ko, sous la limite de 4 Mo). Journaux Worker indisponibles (observability et logpush désactivés, volontairement, pour ne pas journaliser le contenu). wrangler absent ; diagnostic sur le code + reproduction locale + KV.
- Facteur aggravant : l’estimation du principal (70) était inférieure au réel (100), ce qui a laissé passer la 3e photo (309+70 ≤ 400) et fait dépasser le budget (409).
- Cause probable de la réponse illisible du principal [hypothèse, non relue en live] : JSON tronqué (max_tokens était à 900) ou format non parsé. Sans journal du contenu, ce point n’est pas prouvé.

Correctif (worker d’aperçu seulement, version 2, id af1bd5a9-d998-430c-ae9e-cc605955b4e3, déployé le 6 déc. 2026 à 13:28 Europe/Paris ; Paie Juste intact, pas de production) :
- `choisirModeles` : si les deux modèles ne tiennent plus, appeler le précis seul tant qu’il tient (après 209 : qwen seul, 209+167 ≤ 400).
- Estimation du principal portée à 100 (valeur mesurée) pour respecter le plafond de 400.
- `extraireJson` plus robuste (objet déjà parsé, markdown, accolades appariées).
- `max_tokens` porté à 1800 (comme Paie Juste).
- `douteux` : champs CA / cotisations / période pour l’Urssaf.
- Tests unitaires : 16/16, dont reproduction du 502 d’avant et preuve que le même cas (209 neurones, JSON illisible du principal) appelle le précis et répond 200 (0 neurone).

Relance live des 2 fichiers fictifs : non faite [ÉCHEC de la relance, pas du correctif]. Le worker affiche encore 409 / 400, 0 photo restante ; un POST /lire a renvoyé 429 quota_jour sans appeler l’IA [mesuré]. Le KV n’a pas été remis à zéro (protection des 9 600 neurones réservés à Paie Juste). À relancer après 01:00 Europe/Paris (remise à zéro 00:00 UTC) avec uniquement ces 2 photos, budget ≤ 250 neurones.
