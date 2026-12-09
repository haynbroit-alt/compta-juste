# Une relecture juridique par Claude Sonnet (plafond 3 $). La clé vient de l'environnement et n'est jamais affichée.
# Aucun document ni donnée personnelle n'est envoyé : seulement le code des règles (fictif, public).
import json, os, time, urllib.request, pathlib
R = pathlib.Path(__file__).resolve().parents[2]
lire = lambda p: (R / p).read_text()
corps = f"""Vous relisez, en juriste spécialiste des micro-entrepreneurs français (régime micro-social, franchise de TVA, facturation, délais de paiement, CFE), les règles d'une appli gratuite qui aide des micro-entrepreneurs et des particuliers à tenir leurs comptes et à repérer les anomalies et arnaques. Date : 5 décembre 2026.
Pour chaque règle, chiffre ou texte affiché : est-il juste en droit français au 5/12/2026 ? la source citée est-elle la bonne ? le niveau (anomalie / à vérifier / info) est-il approprié ? y a-t-il un risque d'induire l'utilisateur en erreur (fausse alerte, montant exagéré, conseil dangereux) ? Relisez aussi les lettres types.
Répondez en français, UNIQUEMENT en JSON : {{"erreurs_bloquantes":[{{"ou":"...","probleme":"...","correction":"..."}}],"a_corriger":[...même format...],"ok":["..."],"avis_global":"..."}}. Soyez concret et bref (au plus 12 éléments par liste). N'inventez aucun numéro d'article ni chiffre : si vous n'êtes pas sûr, dites-le explicitement.

=== pays/fr.js (chiffres, sources, mentions) ===
{lire("public/js/pays/fr.js")}
=== moteur.js (cotisations, rapprochement, livres, bilan) ===
{lire("public/js/moteur.js")}
=== controles.js (tous les contrôles et leurs textes) ===
{lire("public/js/controles.js")}
=== sorties.js (CSV et lettres types) ===
{lire("public/js/sorties.js")}
"""
req = {"model": os.environ.get("MODELE", "claude-sonnet-4-6"), "max_tokens": 6000, "messages": [{"role": "user", "content": corps}]}
t0 = time.time()
r = urllib.request.Request("https://api.anthropic.com/v1/messages", data=json.dumps(req).encode(), headers={"x-api-key": os.environ["ANTHROPIC_API_KEY"], "anthropic-version": "2023-06-01", "content-type": "application/json"})
d = json.loads(urllib.request.urlopen(r, timeout=600).read())
u = d.get("usage", {})
cout = u.get("input_tokens", 0) * 3e-6 + u.get("output_tokens", 0) * 15e-6  # [hypothèse] tarif public Sonnet : 3 $/M jetons entrée, 15 $/M sortie
texte = "".join(b.get("text", "") for b in d.get("content", []) if b.get("type") == "text")
(R / "tests/review/reponse.md").write_text(texte)
log = {"ts": time.strftime("%Y-%m-%dT%H:%M%z"), "provider": "anthropic", "model": d.get("model"), "input_tokens": u.get("input_tokens"), "output_tokens": u.get("output_tokens"), "cost_usd_estime": round(cout, 4), "secondes": round(time.time() - t0, 1), "objet": "relecture juridique Compta Juste", "stop": d.get("stop_reason")}
with open(R / "costs/couts.jsonl", "a") as f: f.write(json.dumps(log) + "\n")
print(json.dumps(log)); print(len(corps), "caractères envoyés")
